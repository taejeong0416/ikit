import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ellipsis } from 'lucide-react-native';

import { colors, space } from '../../theme';
import type { Tool } from './ToolBar';
import ToolItem, { ICON_SIZE, ITEM_WIDTH } from './ToolItem';

const GAP = space.xs;

// 미리보기 오른쪽의 세로 도구. 높이에 들어가지 않는 도구는 더 보기로 넘긴다
export default function Rail({ tools, onMore }: { tools: Tool[]; onMore: (shown: number) => void }) {
  const [room, setRoom] = useState(0);
  const [item, setItem] = useState(0);
  const slots = room > 0 && item > 0 ? Math.floor((room + GAP) / (item + GAP)) : 1;
  const shown = Math.min(tools.length, Math.max(0, slots - 1));
  return (
    <View style={styles.root} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
      {tools.slice(0, shown).map(({ label, icon: Icon, disabled, onPress }) => (
        <ToolItem key={label} label={label} disabled={disabled} onPress={onPress}>
          <Icon size={ICON_SIZE} color={colors.text} />
        </ToolItem>
      ))}
      <View onLayout={(e) => setItem(e.nativeEvent.layout.height)}>
        <ToolItem label="더 보기" onPress={() => onMore(shown)}>
          <Ellipsis size={ICON_SIZE} color={colors.text} />
        </ToolItem>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: ITEM_WIDTH, justifyContent: 'space-between', gap: GAP, overflow: 'hidden' },
});
