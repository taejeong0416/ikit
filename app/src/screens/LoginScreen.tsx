import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Assistant from '../components/Assistant';
import { Brand } from '../components/Brand';
import { BODY, LOGIN_BOTTOM, LOGO, LOGO_BELOW, useHero } from '../components/hero';
import { Body, kit } from '../components/kit';
import { MarkedText } from '../components/Marker';
import Press from '../components/Press';
import { Entrance, Rise } from '../components/Rise';
import { useToast } from '../components/Toast';
import { READY, type Provider } from '../data/account';
import { disabledOpacity, fonts, fontSize, hand, size, space } from '../theme';

// 색은 각 회사의 로그인 버튼 규정을 따른다
const WAYS: { name: Provider; label: string; bg: string; text: string; line: string }[] = [
  { name: 'kakao', label: '카카오로 시작하기', bg: '#FEE500', text: '#191600', line: '#FEE500' },
  { name: 'apple', label: 'Apple로 시작하기', bg: '#000000', text: '#FFFFFF', line: '#000000' },
  { name: 'google', label: 'Google로 시작하기', bg: '#FFFFFF', text: '#1F1F1F', line: '#747775' },
];

export default function LoginScreen({ onLogIn }: { onLogIn: (provider: Provider) => Promise<string | null> }) {
  const { top, bottom } = useSafeAreaInsets();
  const { middle, scale } = useHero();
  const body = { width: BODY.width * scale, height: BODY.height * scale };
  const logo = LOGO * scale;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const start = async ({ name, label }: (typeof WAYS)[number]) => {
    if (!READY[name]) {
      toast(`${label.split('로 ')[0]} 로그인은 아직 준비하고 있어요.`);
      return;
    }
    setBusy(true);
    const said = await onLogIn(name).catch(() => '로그인하지 못했어요. 다시 해 주세요.');
    setBusy(false);
    if (said) toast(said);
  };
  return (
    <Entrance>
      <View style={[styles.root, { paddingBottom: LOGIN_BOTTOM + bottom }]}>
        {/* 스플래시의 비서와 로고가 멈추는 자리 */}
        <Image
          source={require('../../assets/splash-icon.png')}
          style={[styles.placed, { width: logo, height: logo, top: middle - top + LOGO_BELOW * scale - logo / 2 }]}
          fadeDuration={0}
          accessibilityLabel="I-KIT"
        />
        <View style={[styles.placed, { top: middle - top - body.height / 2 }]}>
          <Assistant mood="happy" box={body} />
        </View>
        <Rise order={1} style={styles.words}>
          <MarkedText style={kit.headline} center>
            {'크리에이터의 모든 업무를\nAI와 *한곳에서*'}
          </MarkedText>
          <Body style={[kit.sub, styles.center]}>릴스 편집부터 댓글 답장, 협찬 정리까지</Body>
        </Rise>
        <Rise order={2} style={styles.ways}>
          {WAYS.map((way) => (
            <Press
              key={way.name}
              style={[styles.way, { backgroundColor: way.bg, borderColor: way.line }, busy && styles.dim]}
              onPress={() => start(way)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy }}
            >
              <Brand name={way.name} />
              <Text style={[styles.label, { color: way.text }]}>{way.label}</Text>
            </Press>
          ))}
        </Rise>
      </View>
    </Entrance>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', gap: space.xl, paddingHorizontal: space.page },
  placed: { position: 'absolute', alignSelf: 'center' },
  words: { gap: space.md },
  center: { textAlign: 'center' },
  ways: { gap: space.md },
  way: { flexDirection: 'row', height: size.cta, alignItems: 'center', justifyContent: 'center', gap: space.sm, borderWidth: 1, ...hand.button },
  label: { fontFamily: fonts.semibold, fontSize: fontSize.large },
  dim: { opacity: disabledOpacity },
});
