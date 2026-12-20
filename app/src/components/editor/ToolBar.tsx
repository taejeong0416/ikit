import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ALargeSmall,
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  AudioLines,
  Blend,
  BringToFront,
  Captions,
  Copy,
  Film,
  FoldHorizontal,
  Gauge,
  GalleryHorizontal,
  Grid3x3,
  ImageIcon,
  ListOrdered,
  Mic,
  Move,
  MoveVertical,
  Music,
  Palette,
  Pencil,
  Proportions,
  Replace,
  ScissorsLineDashed,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  SplitSquareHorizontal,
  Star,
  SunMedium,
  Trash2,
  TrendingUp,
  Type,
  Volume1,
  Volume2,
  VolumeX,
  WandSparkles,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react-native';

import { OVERLAY_NAME, type Content } from '../../editor/overlays';
import type { Project, Selection } from '../../editor/project';
import { SOUND_NAME } from '../../editor/sounds';
import { colors, fonts, fontSize, hitArea, size, space } from '../../theme';
import type { PanelKey } from './Panel';
import ToolItem, { ICON_SIZE } from './ToolItem';

export type ToolKey =
  | 'split'
  | 'merge'
  | 'cutStart'
  | 'cutEnd'
  | 'silence'
  | 'addMedia'
  | 'addCaption'
  | 'autoCaption'
  | 'addText'
  | 'addSticker'
  | 'addPhoto'
  | 'addBlur'
  | 'addMusic'
  | 'addEffect'
  | 'record'
  | 'freeze'
  | 'cover'
  | 'mute'
  | 'replace'
  | 'duplicate'
  | 'raise'
  | 'forward'
  | 'backward'
  | 'delete'
  | 'text';

type Group = 'cut' | 'deco' | 'sound' | 'screen';
const GROUPS: { key: Group; label: string }[] = [
  { key: 'cut', label: '자르기' },
  { key: 'deco', label: '꾸미기' },
  { key: 'sound', label: '소리' },
  { key: 'screen', label: '화면' },
];

type Props = {
  project: Project;
  selection: Selection;
  can: { split: boolean; splitSound: boolean; cutStart: boolean; cutEnd: boolean; silence: boolean };
  // 재생선이 자막 위에 있는지
  onCaption: boolean;
  onTool: (key: ToolKey) => void;
  onPanel: (key: PanelKey) => void;
  onDone: () => void;
};

export default function ToolBar({ project, selection, can, onCaption, onTool, onPanel, onDone }: Props) {
  const [group, setGroup] = useState<Group>('cut');

  const item = (label: string, Icon: LucideIcon, disabled: boolean, onPress: () => void) => (
    <ToolItem key={label} label={label} disabled={disabled} onPress={onPress}>
      <Icon size={ICON_SIZE} color={colors.text} />
    </ToolItem>
  );
  const tool = (key: ToolKey, label: string, icon: LucideIcon, disabled = false) =>
    item(label, icon, disabled, () => onTool(key));
  const panel = (key: PanelKey, label: string, icon: LucideIcon, disabled = false) =>
    item(label, icon, disabled, () => onPanel(key));

  const single = project.clips.length === 1;
  const split = tool('split', '나누기', SplitSquareHorizontal, !can.split);
  // 이어지지 않는 클립이면 누를 때 이유를 알린다
  const merge = tool('merge', '합치기', FoldHorizontal, single);
  const order = panel('order', '순서', ListOrdered, single);
  const silence = tool('silence', '쉬는 곳', ScissorsLineDashed, !can.silence);
  const freeze = tool('freeze', '정지 화면', Snowflake);

  const groupTools: Record<Group, () => React.ReactNode[]> = {
    cut: () => [
      split,
      tool('cutStart', '앞 지우기', ArrowLeftToLine, !can.cutStart),
      tool('cutEnd', '뒤 지우기', ArrowRightToLine, !can.cutEnd),
      silence,
      merge,
      order,
      tool('addMedia', '장면 추가', Film),
    ],
    deco: () => [
      tool('addCaption', onCaption ? '자막 수정' : '자막', Captions),
      tool('autoCaption', '자동 자막', WandSparkles),
      tool('addText', '텍스트', Type),
      tool('addSticker', '스티커', Star),
      tool('addPhoto', '사진', ImageIcon),
      tool('addBlur', '모자이크', Grid3x3),
    ],
    sound: () => [
      tool('addMusic', '음악', Music),
      tool('addEffect', '효과음', AudioLines),
      tool('record', '녹음', Mic),
    ],
    screen: () => [
      panel('ratio', '비율', Proportions),
      panel('filter', '필터', Blend),
      panel('adjust', '보정', SunMedium),
      freeze,
      tool('cover', '커버', GalleryHorizontal),
    ],
  };

  const clipTools = (index: number) => {
    const clip = project.clips[index];
    const still = project.media.find((m) => m.id === clip.mediaId)!.kind === 'image';
    const last = index === project.clips.length - 1;
    return [
      split,
      !still && silence,
      panel('speed', '속도', Gauge, still),
      !still && tool('mute', clip.muted ? '소리 켜기' : '소리 끄기', clip.muted ? Volume2 : VolumeX),
      !still && panel('volume', '소리 크기', Volume1),
      tool('delete', '삭제', Trash2, single),
      panel('place', '크기', Move),
      panel('filter', '필터', Blend),
      panel('adjust', '보정', SunMedium),
      panel('transition', '전환', SlidersHorizontal, last),
      panel('motion', '움직임', ZoomIn),
      tool('duplicate', '복제', Copy),
      tool('replace', '교체', Replace),
      freeze,
      merge,
      tool('forward', '앞으로', ArrowLeft, index === 0),
      tool('backward', '뒤로', ArrowRight, last),
      order,
    ];
  };

  const captionTools = [
    tool('text', '문구', Pencil),
    panel('style', '스타일', Type),
    panel('font', '글꼴', ALargeSmall),
    panel('color', '색', Palette),
    panel('size', '크기', ZoomIn),
    panel('position', '위치', MoveVertical),
    tool('delete', '삭제', Trash2),
  ];

  const overlayTools = ({ kind }: Content) => [
    kind === 'text' && tool('text', '문구', Pencil),
    kind === 'text' && panel('style', '스타일', Type),
    kind === 'text' && panel('font', '글꼴', ALargeSmall),
    (kind === 'text' || kind === 'sticker') && panel('color', '색', Palette),
    kind === 'blur' && panel('shape', '모양', Grid3x3),
    panel('place', '크기', Move),
    kind !== 'blur' && panel('appear', '나타나기', Sparkles),
    tool('duplicate', '복제', Copy),
    kind !== 'blur' && tool('raise', '맨 위로', BringToFront, project.overlays.length === 1),
    tool('delete', '삭제', Trash2),
  ];

  const soundTools = [
    panel('volume', '소리 크기', Volume1),
    panel('fade', '서서히', TrendingUp),
    tool('split', '나누기', SplitSquareHorizontal, !can.splitSound),
    tool('duplicate', '복제', Copy),
    tool('delete', '삭제', Trash2),
  ];

  const index = selection?.type === 'clip' ? project.clips.findIndex((c) => c.id === selection.id) : -1;
  const overlay = selection?.type === 'overlay' ? project.overlays.find((o) => o.id === selection.id) : undefined;
  const sound = selection?.type === 'sound' ? project.sounds.find((s) => s.id === selection.id) : undefined;
  const name = overlay
    ? OVERLAY_NAME[overlay.content.kind]
    : sound
      ? SOUND_NAME[sound.kind]
      : index >= 0
        ? `클립 ${index + 1}`
        : '자막';

  return (
    <View style={styles.root}>
      {selection ? (
        <View style={styles.header}>
          <Text style={styles.name}>{name}</Text>
          <Pressable style={styles.tab} onPress={onDone} accessibilityRole="button">
            <Text style={styles.selectedTab}>완료</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.tabs} accessibilityRole="tablist">
          {GROUPS.map(({ key, label }) => (
            <Pressable
              key={key}
              style={styles.tab}
              onPress={() => setGroup(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: key === group }}
            >
              <Text style={key === group ? styles.selectedTab : styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <ScrollView
        key={selection?.id ?? group}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {!selection
          ? groupTools[group]()
          : overlay
            ? overlayTools(overlay.content)
            : sound
              ? soundTools
              : index >= 0
                ? clipTools(index)
                : captionTools}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: size.hit + size.toolRow, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: size.hit,
    paddingLeft: space.lg,
    paddingRight: space.xs,
  },
  name: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  tabs: { flexDirection: 'row', height: size.hit, paddingHorizontal: space.xs },
  tab: { ...hitArea, paddingHorizontal: space.md },
  tabText: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  selectedTab: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  row: { minWidth: '100%', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: space.sm },
});
