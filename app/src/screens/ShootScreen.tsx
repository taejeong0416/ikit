import { Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Screen, Section, Slot } from '../components/kit';
import { totalSeconds, type Shoot } from '../data/shoot';
import type { Media } from '../editor/project';
import { formatTime } from '../editor/timeline';
import { colors, hitArea, space } from '../theme';

type Props = {
  shoot: Shoot;
  coverOf: (media: Media) => string;
  onPick: () => void;
  onDrop: (media: Media) => void;
  onEdit: () => void;
  onBack: () => void;
};

export default function ShootScreen({ shoot, coverOf, onPick, onDrop, onEdit, onBack }: Props) {
  const { name, scenes, media } = shoot;
  const some = media.length > 0;
  return (
    <Screen
      onBack={onBack}
      headline={some ? '더 넣거나\n바로 편집해요' : '편하게 찍고\n영상만 넣어 주세요'}
      footer={some ? <Button label="편집 시작하기" onPress={onEdit} /> : <Button label="영상 넣기" onPress={onPick} />}
    >
      {some && (
        <>
          <Section>{`찍은 영상 ${media.length}`}</Section>
          <View style={styles.grid}>
            {media.map((one, i) => (
              <View key={one.id} style={styles.tile}>
                <Pic cover={coverOf(one)} style={styles.pic} />
                <Text style={kit.sub}>{one.kind === 'image' ? '사진' : formatTime(one.duration)}</Text>
                <Pressable
                  style={({ pressed }) => [hitArea, styles.drop, pressed && styles.dim]}
                  onPress={() => onDrop(one)}
                  accessibilityRole="button"
                  accessibilityLabel={`${i + 1}번째 영상 빼기`}
                >
                  <View style={styles.dropCircle}>
                    <X size={16} color={colors.onVideo} />
                  </View>
                </Pressable>
              </View>
            ))}
            <Pressable
              style={({ pressed }) => [styles.tile, pressed && styles.dim]}
              onPress={onPick}
              accessibilityRole="button"
              accessibilityLabel="영상 더 넣기"
            >
              <Slot style={styles.pic} />
            </Pressable>
          </View>
        </>
      )}

      <Section>{`${name} 대본, 약 ${totalSeconds(scenes)}초`}</Section>
      <Body style={kit.sub}>참고만 하세요. 순서나 개수는 달라도 돼요.</Body>
      <View style={styles.script}>
        {scenes.map(({ line, title, guide, seconds }, i) => (
          <View key={i} style={styles.scene}>
            <Text style={[kit.title, styles.number]}>{i + 1}</Text>
            <View style={styles.fill}>
              <View style={styles.head}>
                <View style={styles.fill}>
                  <Body style={kit.strong}>{title}</Body>
                </View>
                <Text style={kit.sub}>{`${seconds}초`}</Text>
              </View>
              {title !== line && (
                <>
                  <Body style={kit.sub}>{`찍는 법: ${guide}`}</Body>
                  <Body>{`할 말: ${line}`}</Body>
                </>
              )}
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: 0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '4%', rowGap: space.md },
  tile: { width: '30.6%' },
  pic: { height: 120, marginBottom: space.xs },
  drop: { position: 'absolute', top: 0, right: 0 },
  dropCircle: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.overlay,
  },
  script: { gap: space.lg, marginTop: space.md },
  scene: { flexDirection: 'row', gap: space.sm },
  number: { minWidth: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
