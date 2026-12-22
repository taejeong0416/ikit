import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { searchSources, type Findable } from '../../editor/sources';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

type Props<T extends Findable> = {
  title: string;
  items: readonly T[];
  groups: readonly string[];
  placeholder?: string;
  emptyText?: string;
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  // 목록 아래에 고정하는 버튼
  footer?: ReactNode;
  children: (found: T[]) => ReactNode;
  onClose: () => void;
};

const SHEET_SHARE = 0.6;

// 검색 칸과 분류 칩을 둔 소스 시트. 키보드가 올라오면 시트를 키보드 위로 올린다
export default function SourceSearch<T extends Findable>({
  title,
  items,
  groups,
  placeholder = '이름이나 쓰임으로 찾기',
  emptyText = '맞는 것이 없어요. 다른 낱말로 찾아 보세요.',
  scrollRef,
  footer,
  children,
  onClose,
}: Props<T>) {
  const insets = useSafeAreaInsets();
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop = useRef<number | null>(null);
  const [rootHeight, setRootHeight] = useState(0);
  const [bottom, setBottom] = useState(0);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);

  // 키보드 위 가장자리와 이 화면 아래 가장자리의 차이만큼 띄운다. 창이 줄어드는 기기에서는 0이다
  const place = useCallback(() => {
    rootRef.current?.measureInWindow((_x, y, _w, height) => {
      setRootHeight(height);
      const top = keyboardTop.current;
      setBottom(top === null ? 0 : Math.max(0, Math.round(y + height - top)));
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      place();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setBottom(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [place]);

  const underList = space.lg + (bottom === 0 ? insets.bottom : 0);
  const found = searchSources(items, query, group);
  // 키보드가 올라와도 시트 위에 영상이 조금 보이게 남긴다
  const height = Math.min(rootHeight * SHEET_SHARE, rootHeight - bottom - size.topBar);

  return (
    <View ref={rootRef} style={styles.root} onLayout={place}>
      <Pressable style={styles.fill} onPress={onClose} accessibilityLabel={`${title} 닫기`} />
      <View style={[styles.sheet, { bottom, height: rootHeight ? height : `${SHEET_SHARE * 100}%` }]}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Pressable style={hitArea} onPress={onClose} accessibilityRole="button">
            <Text style={styles.close}>닫기</Text>
          </Pressable>
        </View>
        <View style={styles.search}>
          <Search size={20} color={colors.sub} />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.sub}
            returnKeyType="search"
            accessibilityLabel={`${title} 찾기`}
          />
          {query !== '' && (
            <Pressable
              style={hitArea}
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
            >
              <X size={20} color={colors.sub} />
            </Pressable>
          )}
        </View>
        {groups.length > 0 && (
          <View style={styles.chipBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.chips}
            >
              {[null, ...groups].map((value) => {
                const selected = value === group;
                return (
                  <Pressable
                    key={value ?? '전체'}
                    style={styles.chipTouch}
                    onPress={() => setGroup(value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <View style={[styles.chip, selected && styles.chipSelected]}>
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{value ?? '전체'}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
        <ScrollView
          ref={scrollRef}
          style={[styles.list, groups.length === 0 && styles.listAlone]}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: footer ? space.sm : underList }}
        >
          {found.length > 0 ? (
            children(found)
          ) : (
            <Text style={styles.empty}>{emptyText}</Text>
          )}
        </ScrollView>
        {footer && <View style={{ paddingBottom: underList }}>{footer}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  fill: { flex: 1 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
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
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.hit,
    marginHorizontal: space.lg,
    paddingLeft: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  input: {
    flex: 1,
    paddingVertical: space.sm,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  chipBar: { height: size.hit },
  list: { flex: 1 },
  listAlone: { marginTop: space.sm },
  chips: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.md },
  chipTouch: {
    height: size.hit,
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  chip: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    backgroundColor: colors.high,
  },
  chipSelected: { backgroundColor: colors.text },
  chipText: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  chipTextSelected: { color: colors.bg, fontFamily: fonts.semibold },
  empty: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
});
