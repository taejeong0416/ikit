import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check } from 'lucide-react-native';

import Button from '../components/Button';
import { useDialog } from '../components/Dialog';
import { Body, kit, Screen, Section } from '../components/kit';
import { useToast } from '../components/Toast';
import { birthdayOf, birthdayText, canJoin } from '../data/birthday';
import { PRIVACY, TERMS, type Legal } from '../data/legal';
import { dayKey } from '../data/plans';
import { colors, fonts, fontSize, hand, hitArea, outline, size, space } from '../theme';
import LegalScreen from './LegalScreen';

const AGREE: { key: 'terms' | 'privacy'; title: string; legal: Legal }[] = [
  { key: 'terms', title: '이용약관에 동의해요', legal: TERMS },
  { key: 'privacy', title: '개인정보 수집과 이용에 동의해요', legal: PRIVACY },
];

type Props = {
  onJoin: (birthday: string) => Promise<string | null>;
  // 가입하지 않고 방금 만든 계정을 지운다. 지웠으면 true
  onCancel: () => Promise<boolean>;
};

export default function SignupScreen({ onJoin, onCancel }: Props) {
  const toast = useToast();
  const dialog = useDialog();
  const [text, setText] = useState('');
  const [agreed, setAgreed] = useState({ terms: false, privacy: false });
  const [reading, setReading] = useState<Legal | null>(null);
  const [busy, setBusy] = useState(false);
  const today = dayKey(new Date());
  const birthday = birthdayOf(text, today);
  const wrong = birthdayText(text).length === birthdayText('00000000').length && !birthday;

  const cancel = async () => {
    setBusy(true);
    if (!(await onCancel())) toast('연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.');
    setBusy(false);
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (reading) setReading(null);
      else if (!busy) cancel();
      return true;
    });
    return () => subscription.remove();
  });

  const join = async () => {
    if (!birthday) return;
    if (!canJoin(birthday, today)) {
      dialog({
        title: '만 14세부터 가입할 수 있어요',
        body: '적은 생년월일은 저장하지 않고, 방금 만든 계정은 지워요.',
        action: { label: '계정 지우기', onPress: cancel },
      });
      return;
    }
    setBusy(true);
    const said = await onJoin(birthday);
    setBusy(false);
    if (said) toast(said);
  };

  if (reading) return <LegalScreen legal={reading} onBack={() => setReading(null)} />;
  return (
    <Screen
      onBack={busy ? undefined : cancel}
      headline={'시작하기 전에\n확인해 주세요'}
      footer={<Button label="시작하기" onPress={join} disabled={busy || !birthday || !agreed.terms || !agreed.privacy} />}
    >
      <Section>생년월일</Section>
      <TextInput
        style={styles.input}
        value={birthdayText(text)}
        onChangeText={setText}
        placeholder="예: 1998. 03. 04"
        placeholderTextColor={colors.sub}
        keyboardType="number-pad"
        maxLength={birthdayText('00000000').length}
        accessibilityLabel="생년월일 여덟 자리"
      />
      <Body style={[kit.sub, wrong && styles.wrong]}>{wrong ? '날짜를 다시 확인해 주세요' : '만 14세가 넘었는지 확인할 때만 써요'}</Body>
      <Section>약관</Section>
      {AGREE.map(({ key, title, legal }) => (
        <View key={key} style={styles.line}>
          <Pressable
            style={styles.agree}
            onPress={() => setAgreed((old) => ({ ...old, [key]: !old[key] }))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed[key] }}
          >
            <View style={[styles.box, agreed[key] && styles.on]}>{agreed[key] && <Check size={18} color={colors.bg} strokeWidth={3} />}</View>
            <Body style={[kit.strong, styles.fill]}>{title}</Body>
          </Pressable>
          <Pressable style={hitArea} onPress={() => setReading(legal)} accessibilityRole="button" accessibilityLabel={`${legal.title} 보기`}>
            <Text style={kit.sub}>보기</Text>
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  input: {
    height: size.cta,
    marginTop: space.xs,
    marginBottom: space.sm,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.large,
    ...outline,
    ...hand.button,
  },
  wrong: { color: colors.warn },
  line: { flexDirection: 'row', alignItems: 'center' },
  agree: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.cta },
  box: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', ...outline, ...hand.small },
  on: { backgroundColor: colors.text },
});
