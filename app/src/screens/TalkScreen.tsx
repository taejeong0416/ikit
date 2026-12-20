import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import Button from '../components/Button';
import { Draft, kit, Segments, TabScreen } from '../components/kit';
import { useNotReady } from '../components/Toast';
import { KINDS, MESSAGES, type Kind } from '../data/example';
import { colors, fonts, fontSize, hitArea, space } from '../theme';

export default function TalkScreen({ initialKind }: { initialKind: Kind }) {
  const notReady = useNotReady();
  const [kind, setKind] = useState(initialKind);
  // 위험이 낮은 칭찬 답장만 미리 골라 둔다
  const [checked, setChecked] = useState<string[]>(() =>
    MESSAGES.filter((m) => m.kind === '칭찬' && m.reply).map((m) => m.id),
  );
  const shown = MESSAGES.filter((m) => m.kind === kind);
  const picked = shown.filter((m) => checked.includes(m.id)).length;
  const toggle = (id: string) =>
    setChecked((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  return (
    <TabScreen
      title="소통"
      example
      right={<Button label="모든 플랫폼" small kind="outline" onPress={notReady} />}
      top={
        <Segments
          items={KINDS}
          count={(item) => MESSAGES.filter((m) => m.kind === item).length}
          value={kind}
          onChange={setKind}
        />
      }
      bottom={
        picked > 0 && (
          <View style={styles.send}>
            <View style={styles.fill}>
              <Text style={kit.strong}>{`답장 ${picked}건 선택`}</Text>
              <Text style={kit.sub}>고른 답장만 보내요</Text>
            </View>
            <Button label={`${picked}건 보내기`} onPress={notReady} />
          </View>
        )
      }
    >
      <View>
        {shown.map((m, i) => {
          const on = checked.includes(m.id);
          return (
            <View key={m.id} style={[styles.message, i > 0 && styles.divided]}>
              {m.reply && (
                <Pressable
                  style={[hitArea, styles.check]}
                  onPress={() => toggle(m.id)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${m.name} 답장 고르기`}
                  accessibilityState={{ checked: on }}
                >
                  <View style={[styles.box, on && styles.boxOn]}>
                    {on && <Check size={16} color={colors.bg} strokeWidth={3} />}
                  </View>
                </Pressable>
              )}
              <View style={styles.content}>
                <View style={kit.between}>
                  <Text style={styles.name}>{m.name}</Text>
                  <Text style={kit.sub}>{m.when}</Text>
                </View>
                <Text style={kit.text}>{m.text}</Text>
                {m.reply && <Draft text={m.reply} />}
                {m.note && <Text style={kit.sub}>{m.note}</Text>}
              </View>
            </View>
          );
        })}
      </View>
    </TabScreen>
  );
}

// 체크 칸이 없는 메시지도 글이 같은 자리에서 시작하게 둔다
const CHECK_WIDTH = 36;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  message: { paddingLeft: CHECK_WIDTH, paddingVertical: space.md },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  check: { position: 'absolute', left: -space.md, top: 0 },
  box: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.sub,
  },
  boxOn: { borderColor: colors.text, backgroundColor: colors.text },
  content: { gap: space.xs },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.small },
  send: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
});
