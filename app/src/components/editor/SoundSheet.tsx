import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { FileMusic, Film, Play, Plus, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EFFECT_GROUPS, EFFECTS, type Effect } from '../../editor/effects';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../../theme';
import SourceSearch from './SourceSearch';

type Props = {
  kind: 'music' | 'effect';
  onPickMusic: (from: 'file' | 'video') => void;
  onPickEffect: (effect: Effect) => void;
  onClose: () => void;
};

const MUSIC: { from: 'file' | 'video'; label: string; icon: LucideIcon }[] = [
  { from: 'file', label: '휴대폰의 음악 파일', icon: FileMusic },
  { from: 'video', label: '갤러리 영상의 소리', icon: Film },
];

function Effects({ onPick, onClose }: { onPick: (effect: Effect) => void; onClose: () => void }) {
  const player = useAudioPlayer(null);
  const [heard, setHeard] = useState<string | null>(null);
  const listen = ({ key, asset }: Effect) => {
    setHeard(key);
    player.replace(asset);
    player.play();
  };
  return (
    <SourceSearch title="효과음" items={EFFECTS} groups={EFFECT_GROUPS} onClose={onClose}>
      {(found) =>
        found.map((effect) => (
          <View key={effect.key} style={[styles.row, heard === effect.key && styles.heard]}>
            <Pressable
              style={styles.main}
              onPress={() => listen(effect)}
              accessibilityRole="button"
              accessibilityLabel={`${effect.label} 듣기`}
            >
              <Play size={20} color={colors.sub} />
              <Text style={styles.label}>{effect.label}</Text>
            </Pressable>
            <Pressable
              style={hitArea}
              onPress={() => onPick(effect)}
              accessibilityRole="button"
              accessibilityLabel={`${effect.label} 넣기`}
            >
              <Plus size={24} color={colors.text} />
            </Pressable>
          </View>
        ))
      }
    </SourceSearch>
  );
}

export default function SoundSheet({ kind, onPickMusic, onPickEffect, onClose }: Props) {
  const insets = useSafeAreaInsets();
  if (kind === 'effect') return <Effects onPick={onPickEffect} onClose={onClose} />;
  return (
    <View style={styles.root}>
      <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="소리 닫기" />
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>음악</Text>
          <Pressable style={hitArea} onPress={onClose} accessibilityRole="button">
            <Text style={styles.close}>닫기</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: space.lg + insets.bottom }}>
          {MUSIC.map(({ from, label, icon: Icon }) => (
            <Pressable
              key={from}
              style={[styles.row, styles.main]}
              onPress={() => onPickMusic(from)}
              accessibilityRole="button"
            >
              <Icon size={24} color={colors.text} />
              <Text style={styles.label}>{label}</Text>
            </Pressable>
          ))}
          <Text style={styles.note}>협찬 릴스에는 광고에 써도 되는 음악만 쓸 수 있어요.</Text>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  fill: { flex: 1 },
  sheet: {
    maxHeight: '60%',
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingTop: space.sm,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.large,
  },
  close: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.body,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.hit + space.sm,
    paddingRight: space.sm,
  },
  heard: { backgroundColor: colors.raised },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.hit + space.sm,
    paddingLeft: space.lg,
  },
  label: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  note: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
});
