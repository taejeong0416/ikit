import { ScrollView, StyleSheet } from 'react-native';

import { colors, space } from '../../theme';
import type { Tool } from './ToolBar';
import ToolItem, { ICON_SIZE, ITEM_WIDTH } from './ToolItem';

// 미리보기 오른쪽의 세로 도구. 화면이 낮으면 위아래로 민다
export default function Rail({ tools }: { tools: Tool[] }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      {tools.map(({ label, icon: Icon, disabled, onPress }) => (
        <ToolItem key={label} label={label} disabled={disabled} onPress={onPress}>
          <Icon size={ICON_SIZE} color={colors.text} />
        </ToolItem>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 0, width: ITEM_WIDTH },
  body: { flexGrow: 1, justifyContent: 'space-between', gap: space.xs },
});
