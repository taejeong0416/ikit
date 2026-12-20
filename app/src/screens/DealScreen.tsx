import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

import Button from '../components/Button';
import TextSheet from '../components/editor/TextSheet';
import { Bubble, kit, Mark, Section } from '../components/kit';
import { MarkedText } from '../components/Marker';
import { useToast } from '../components/Toast';
import type { Deal } from '../data/example';
import type { Replies } from '../data/useReplies';
import { colors, fonts, fontSize, hitArea, size, space } from '../theme';

type Line = { label: string; value: string; missing?: boolean };

const Lines = ({ lines }: { lines: Line[] }) =>
  lines.map(({ label, value, missing }) => (
    <View key={label} style={styles.line}>
      <Text style={[kit.sub, styles.key]}>{label}</Text>
      <Text style={[kit.strong, styles.fill, missing && styles.missing]}>{value}</Text>
    </View>
  ));

type Props = {
  deal: Deal;
  replies: Replies;
  hasReel: boolean;
  // 답장을 쓰는 창이 열려 있는지. 시스템 뒤로 가기를 App이 처리한다
  writing: boolean;
  onWriting: (writing: boolean) => void;
  onEdit: () => void;
  onBack: () => void;
};

export default function DealScreen({ deal, replies, hasReel, writing, onWriting, onEdit, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const guide = deal.reelGuide;
  const sent = replies.isSent(deal.id);
  const reply = replies.textOf(deal.id, deal.draft);
  const footer = guide !== undefined || (deal.draft !== undefined && !sent);

  return (
    <View style={styles.fill}>
      <View style={styles.bar}>
        <Pressable style={hitArea} onPress={onBack} accessibilityRole="button" accessibilityLabel="뒤로">
          <ChevronLeft size={28} color={colors.text} />
        </Pressable>
        <Text style={[kit.sub, styles.example]}>예시 화면</Text>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.body, { paddingBottom: space.xl + (footer ? 0 : insets.bottom) }]}
      >
        <View style={styles.head}>
          <Mark>{deal.brand[0]}</Mark>
          <View style={styles.fill}>
            <Text style={kit.strong}>{deal.brand}</Text>
            <Text style={kit.sub}>{deal.source}</Text>
          </View>
        </View>
        <View style={styles.money}>
          <MarkedText style={styles.fee}>{`*${deal.fee}*`}</MarkedText>
        </View>
        <Text style={kit.sub}>{`${deal.work}, ${sent ? '답장을 보냈어요' : deal.due}`}</Text>

        {deal.original && (
          <View style={styles.talk}>
            <Bubble>{deal.original}</Bubble>
            <Text style={[kit.sub, kit.right]}>
              {sent ? '보낸 답장' : replies.isEdited(deal.id) ? '내가 고친 답장' : 'AI가 쓴 답장'}
            </Text>
            <Bubble mine>{reply}</Bubble>
          </View>
        )}

        <Section>{deal.original ? '제안에서 찾은 조건' : '조건'}</Section>
        <Lines lines={deal.conditions} />

        {guide && (
          <>
            <Section>영상에 지킬 것</Section>
            <Lines
              lines={[
                { label: '넣을 문구', value: guide.phrases.join(', ') },
                { label: '찍을 장면', value: guide.scenes.join(', ') },
                { label: '못 쓰는 말', value: guide.banned.join(', ') },
              ]}
            />
          </>
        )}
      </ScrollView>

      {footer && (
        <View style={[styles.footer, { paddingBottom: space.md + insets.bottom }]}>
          {guide ? (
            <View style={styles.fill}>
              <Button label={hasReel ? '이어서 편집하기' : '영상 고르기'} onPress={onEdit} />
            </View>
          ) : (
            <>
              <View style={styles.fill}>
                <Button label="고치기" kind="secondary" onPress={() => onWriting(true)} />
              </View>
              <View style={styles.main}>
                <Button
                  label="답장 보내기"
                  onPress={() => {
                    replies.send(deal.id);
                    toast('예시 화면이라 실제로 보내지는 않았어요.');
                    onBack();
                  }}
                />
              </View>
            </>
          )}
        </View>
      )}

      {writing && (
        <TextSheet
          title="답장"
          placeholder="보낼 답장을 입력해요"
          multiline
          initialText={reply}
          onDone={(text) => {
            if (text.trim() !== '') replies.edit(deal.id, text.trim());
            onWriting(false);
          }}
          onClose={() => onWriting(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  main: { flex: 2 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: size.topBar,
    paddingHorizontal: space.xs,
  },
  example: { marginRight: space.lg },
  body: { paddingHorizontal: space.page },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  money: { marginTop: space.md, marginBottom: space.sm },
  fee: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: fontSize.number,
    lineHeight: 48,
  },
  talk: { gap: space.sm, marginTop: space.xl },
  line: { flexDirection: 'row', paddingVertical: space.sm },
  key: { width: 112, lineHeight: 22 },
  missing: { color: colors.warn },
  footer: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.page, paddingTop: space.md },
});
