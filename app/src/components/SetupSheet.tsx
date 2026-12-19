import { useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';

import type { Media } from '../editor/project';
import { formatTime } from '../editor/timeline';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../theme';
import Button from './Button';

type Props = {
  media: Media[];
  coverUri: (media: Media) => string;
  skipped: number;
  onStart: (brand: string | null) => void;
  onClose: () => void;
};

const OPTIONS = [
  { value: true, title: '협찬 영상이에요', body: '#광고 표시를 영상에 고정해요' },
  { value: false, title: '협찬이 아니에요', body: '광고 표시를 넣지 않아요' },
];

export default function SetupSheet({ media, coverUri, skipped, onStart, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [sponsored, setSponsored] = useState<boolean | null>(null);
  const [brand, setBrand] = useState('');
  const total = media.reduce((sum, m) => sum + m.duration, 0);
  const ready = sponsored === false || (sponsored === true && brand.trim() !== '');

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding" keyboardVerticalOffset={insets.top}>
      <View style={styles.header}>
        <Pressable style={hitArea} onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기">
          <X size={24} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView style={styles.fill} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {media.map((m) => (
            <Image key={m.id} source={{ uri: coverUri(m) }} style={styles.cover} resizeMethod="resize" />
          ))}
        </ScrollView>
        <Text style={styles.sub}>
          {`영상 ${media.length}개, ${formatTime(total)}`}
          {skipped > 0 && `. 열 수 없는 영상 ${skipped}개는 뺐어요`}
        </Text>

        <Text style={styles.question}>협찬 영상인가요?</Text>
        {OPTIONS.map((option) => {
          const selected = sponsored === option.value;
          return (
            <Pressable
              key={option.title}
              style={[styles.option, selected && styles.selected]}
              onPress={() => setSponsored(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <View style={styles.fill}>
                <Text style={styles.optionTitle}>{option.title}</Text>
                <Text style={styles.sub}>{option.body}</Text>
              </View>
              {selected && <Check size={24} color={colors.text} />}
            </Pressable>
          );
        })}
        {sponsored && (
          <TextInput
            style={styles.input}
            value={brand}
            onChangeText={setBrand}
            placeholder="브랜드 이름"
            placeholderTextColor={colors.sub}
            accessibilityLabel="브랜드 이름"
            maxLength={20}
            autoFocus
          />
        )}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: space.md + insets.bottom }]}>
        <Button label="편집 시작" disabled={!ready} onPress={() => onStart(sponsored ? brand.trim() : null)} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.bg },
  fill: { flex: 1 },
  header: { height: size.topBar, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: space.sm },
  body: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xl },
  strip: { gap: space.sm },
  cover: { width: 90, height: 160, borderRadius: radius.sm, backgroundColor: colors.raised },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 22 },
  question: { marginTop: space.lg, color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.raised,
  },
  selected: { borderColor: colors.text },
  optionTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  input: {
    height: size.cta,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.large,
  },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md },
});
