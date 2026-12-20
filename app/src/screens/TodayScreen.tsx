import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell } from 'lucide-react-native';

import Button from '../components/Button';
import { AiLabel, Dot, Draft, kit, Row, Rows, TabScreen } from '../components/kit';
import { useNotReady } from '../components/Toast';
import { dealOf, MESSAGES, SORTED_BY_AI } from '../data/example';
import { formatDay } from '../editor/timeline';
import { colors, fonts, fontSize, hitArea, space } from '../theme';

type Props = {
  hasReel: (dealId: string) => boolean;
  onOpenDeal: (dealId: string) => void;
  onEditDeal: (dealId: string) => void;
  onOpenPraise: () => void;
};

const WEEKDAYS = '일월화수목금토';

export default function TodayScreen({ hasReel, onOpenDeal, onEditDeal, onOpenPraise }: Props) {
  const notReady = useNotReady();
  const [opened, setOpened] = useState(false);
  const now = new Date();
  const offer = dealOf('greenday')!;
  const making = dealOf('dailyfit')!;
  const talking = dealOf('monoroom')!;
  const praise = MESSAGES.filter((m) => m.kind === '칭찬' && m.reply);

  return (
    <TabScreen
      title="오늘"
      over={`${formatDay(now)} ${WEEKDAYS[now.getDay()]}요일`}
      example
      right={
        <View style={styles.right}>
          <Pressable style={hitArea} onPress={notReady} accessibilityRole="button" accessibilityLabel="알림">
            <Bell size={24} color={colors.text} />
          </Pressable>
          <Pressable style={hitArea} onPress={notReady} accessibilityRole="button" accessibilityLabel="내 프로필">
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>나</Text>
            </View>
          </Pressable>
        </View>
      }
    >
      <Text style={kit.strong}>할 일 4건</Text>

      <View style={kit.card}>
        <Pressable onPress={() => onOpenDeal(offer.id)} accessibilityRole="button">
          <View style={kit.between}>
            <Text style={kit.sub}>{`협찬 답장, ${offer.source}`}</Text>
            <Dot tone="accent">오늘 18:00까지</Dot>
          </View>
          <Text style={kit.cardTitle}>{`${offer.brand} 제안에 답장`}</Text>
        </Pressable>
        <View style={styles.facts}>
          {[
            ['요구', offer.work],
            ['제안 금액', offer.fee],
            ['내 단가', '80만 원'],
          ].map(([label, value], i) => (
            <View key={label} style={i === 0 ? styles.wide : styles.fact}>
              <Text style={kit.sub}>{label}</Text>
              <Text style={kit.strong}>{value}</Text>
            </View>
          ))}
        </View>
        <Dot tone="warn">광고 활용 기간이 원문에 없어 초안에서 물어봐요</Dot>
        <Draft text={offer.draft!} lines={2} />
        <View style={kit.actions}>
          <View style={kit.minor}>
            <Button label="고치기" kind="outline" onPress={notReady} />
          </View>
          <View style={kit.major}>
            <Button label="이대로 보내기" onPress={notReady} />
          </View>
        </View>
      </View>

      <Rows>
        {[
          <Row
            key="edit"
            title={`${making.brand} 릴스 편집`}
            sub={making.due}
            onPress={() => onOpenDeal(making.id)}
            action={
              <Button
                label={hasReel(making.id) ? '이어서' : '편집'}
                small
                kind="outline"
                accessibilityLabel={`${making.brand} 릴스 편집하기`}
                onPress={() => onEditDeal(making.id)}
              />
            }
          />,
          <Row
            key="praise"
            title={`칭찬 댓글 답장 ${praise.length}건`}
            sub="짧은 감사 답장, 고칠 것만 열기"
            onPress={onOpenPraise}
            action={<Button label="훑어보기" small kind="outline" onPress={onOpenPraise} />}
          />,
          <Row
            key="fee"
            title={`${talking.brand} 단가 조율`}
            sub={`${talking.source}, ${talking.status}`}
            onPress={() => onOpenDeal(talking.id)}
            action={
              <Button
                label="열기"
                small
                kind="outline"
                accessibilityLabel={`${talking.brand} 협찬 열기`}
                onPress={() => onOpenDeal(talking.id)}
              />
            }
          />,
        ]}
      </Rows>

      <View style={[kit.card, styles.sorted]}>
        <View style={kit.between}>
          <AiLabel>{`AI가 정리해 둔 일 ${SORTED_BY_AI.length}건`}</AiLabel>
          <Button label={opened ? '접기' : '펼치기'} small kind="text" onPress={() => setOpened(!opened)} />
        </View>
        {opened &&
          SORTED_BY_AI.map((item) => (
            <View key={item.title}>
              <Text style={kit.strong}>{item.title}</Text>
              <Text style={kit.sub}>{item.sub}</Text>
            </View>
          ))}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  right: { flexDirection: 'row' },
  avatar: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.line,
  },
  avatarText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.small },
  facts: { flexDirection: 'row', gap: space.sm, marginVertical: space.xs },
  wide: { flex: 1.4 },
  fact: { flex: 1 },
  sorted: { backgroundColor: colors.bg, paddingVertical: space.sm, paddingRight: space.sm },
});
