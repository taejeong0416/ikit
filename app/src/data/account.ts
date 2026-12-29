import { useEffect, useState } from 'react';
import { openAuthSessionAsync } from 'expo-web-browser';

import { TERMS_VERSION } from './legal';
import { supabase } from './supabase';

export type Provider = 'kakao' | 'apple' | 'google';
export type Step = 'login' | 'signup' | 'home';

// 콘솔 설정을 마친 로그인. 나머지는 준비 중이라고 알린다
export const READY: Record<Provider, boolean> = { kakao: true, google: true, apple: false };

const RETURN = 'ikit://login';
// 카카오에는 회원 번호만 받는다. 비우지 않으면 Supabase가 이메일을 함께 요청하고, 비즈 앱이 아니면 카카오가 거절한다
const KAKAO_ONLY_ID = { scope: '' };
// 가입을 마친 휴대폰이라는 기록. 인터넷이 없어도 이것을 보고 홈을 연다
const MEMBER = 'member';
const FAILED = '연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.';

export const stepOf = ({ member, session }: { member: boolean; session: boolean }): Step => (member ? 'home' : session ? 'signup' : 'login');

// 로그인하고 돌아온 주소에서 읽은 것
export function codeIn(url: string): { code: string } | { error: string } {
  const query = new URLSearchParams(url.split('#')[0].split('?')[1] ?? '');
  const code = query.get('code');
  if (code) return { code };
  return { error: query.get('error') === 'access_denied' ? '로그인을 취소했어요.' : '로그인하지 못했어요. 다시 해 주세요.' };
}

// 이 휴대폰에서만 로그아웃한다
async function leave() {
  localStorage.removeItem(MEMBER);
  await supabase.auth.signOut({ scope: 'local' });
}

export function useAccount() {
  // 저장된 로그인을 읽기 전에는 null
  const [step, setStep] = useState<Step | null>(() => (localStorage.getItem(MEMBER) ? 'home' : null));

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') setStep(stepOf({ member: localStorage.getItem(MEMBER) !== null, session: session !== null }));
      // 서버에서 로그인이 끊겼을 때도 온다
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem(MEMBER);
        setStep('login');
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const enter = () => {
    localStorage.setItem(MEMBER, '1');
    setStep('home');
  };

  return {
    step,
    // 알릴 말이 있으면 돌려준다
    logIn: async (provider: Provider): Promise<string | null> => {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: RETURN, skipBrowserRedirect: true, queryParams: provider === 'kakao' ? KAKAO_ONLY_ID : undefined },
      });
      if (error) return FAILED;
      const back = await openAuthSessionAsync(data.url, RETURN);
      if (back.type !== 'success') return null;
      const found = codeIn(back.url);
      if ('error' in found) return found.error;
      if ((await supabase.auth.exchangeCodeForSession(found.code)).error) return FAILED;
      const profile = await supabase.from('profiles').select('id').maybeSingle();
      if (profile.error) {
        await leave();
        return FAILED;
      }
      if (profile.data) enter();
      else setStep('signup');
      return null;
    },
    join: async (birthday: string): Promise<string | null> => {
      const { error } = await supabase.from('profiles').insert({ birthday, terms_version: TERMS_VERSION });
      // 23505는 이미 가입한 회원이다
      if (error && error.code !== '23505') return FAILED;
      enter();
      return null;
    },
    logOut: leave,
    // 서버의 계정을 지운다. 지웠으면 true
    quit: async () => {
      if ((await supabase.rpc('delete_me')).error) return false;
      await leave();
      return true;
    },
  };
}

export type Account = ReturnType<typeof useAccount>;
