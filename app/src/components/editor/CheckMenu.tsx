import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSize, radius, size, space } from '../../theme';

type Props = {
  openTestLabel: string;
  onClose: () => void;
  onLineBreak: () => void;
  onToggleProject: () => void;
  onLoadFail: () => void;
  onExportFail: () => void;
};

export default function CheckMenu({
  openTestLabel,
  onClose,
  onLineBreak,
  onToggleProject,
  onLoadFail,
  onExportFail,
}: Props) {
  const items = [
    { label: '줄바꿈 점검', press: onLineBreak },
    { label: openTestLabel, press: onToggleProject },
    { label: '불러오기 실패 보기', press: onLoadFail },
    { label: '내보내기 실패 보기', press: onExportFail },
  ];
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="점검 메뉴 닫기"
      />
      <View style={styles.menu}>
        {items.map((item) => (
          <Pressable
            key={item.label}
            style={styles.item}
            onPress={item.press}
            accessibilityRole="button"
          >
            <Text style={styles.text}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    top: size.topBar,
    left: space.sm,
    width: 240,
    paddingVertical: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  item: { minHeight: size.hit, justifyContent: 'center', paddingHorizontal: space.lg },
  text: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
