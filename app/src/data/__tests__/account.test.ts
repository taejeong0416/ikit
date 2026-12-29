import { codeIn, stepOf } from '../account';

jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('expo-web-browser', () => ({}));

test('로그인 안 함, 가입 중, 가입 끝에 맞는 화면을 고른다', () => {
  expect(stepOf({ member: false, session: false })).toBe('login');
  expect(stepOf({ member: false, session: true })).toBe('signup');
  expect(stepOf({ member: true, session: true })).toBe('home');
});

test('가입을 마친 휴대폰은 서버에서 로그인을 읽지 못해도 홈을 연다', () => {
  expect(stepOf({ member: true, session: false })).toBe('home');
});

test('돌아온 주소에서 코드나 알릴 말을 읽는다', () => {
  expect(codeIn('ikit://login?code=abc-1')).toEqual({ code: 'abc-1' });
  expect(codeIn('ikit://login?code=abc-1#')).toEqual({ code: 'abc-1' });
  expect(codeIn('ikit://login?error=access_denied&error_description=x')).toEqual({ error: '로그인을 취소했어요.' });
  expect(codeIn('ikit://login?error=server_error')).toEqual({ error: '로그인하지 못했어요. 다시 해 주세요.' });
  expect(codeIn('ikit://login')).toEqual({ error: '로그인하지 못했어요. 다시 해 주세요.' });
});
