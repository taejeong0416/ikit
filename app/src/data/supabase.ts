import 'expo-sqlite/localStorage/install';

import * as Crypto from 'expo-crypto';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Hermes에는 crypto가 없다. 없으면 로그인 코드를 지키는 값을 예측할 수 있는 난수로 만든다
if (typeof globalThis.crypto?.subtle === 'undefined') {
  const subtle = { digest: (_: string, data: BufferSource) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data) };
  Object.defineProperty(globalThis, 'crypto', { value: { getRandomValues: Crypto.getRandomValues, randomUUID: Crypto.randomUUID, subtle }, configurable: true });
}

// 앱에 넣어도 되는 공개용 key다. 회원 정보는 supabase/migrations의 접근 규칙이 지킨다
export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://unset.invalid',
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'unset',
  { auth: { storage: localStorage, flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } },
);

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
