import { ScrollView, StyleSheet, View } from 'react-native';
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
  Highlighter,
  FoldHorizontal,
  Gauge,
  GalleryHorizontal,
  Grid3x3,
  Heading,
  ImageIcon,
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
  Timer,
  SplitSquareHorizontal,
  Star,
  Tag,
  SunMedium,
  Trash2,
  TrendingUp,
  Type,
  Volume1,
  Waves,
  WandSparkles,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react-native';

import type { Content } from '../../editor/overlays';
import type { Project, Selection } from '../../editor/project';
import { colors, size, space } from '../../theme';
import type { PanelKey } from './Panel';
import ToolItem, { ICON_SIZE } from './ToolItem';

export type ToolKey =
  | 'split'
  | 'merge'
  | 'cutStart'
  | 'cutEnd'
  | 'silence'
  | 'addText'
  | 'addTitle'
  | 'addTag'
  | 'addSticker'
  | 'addPhoto'
  | 'addBlur'
  | 'addMusic'
  | 'addEffect'
  | 'record'
  | 'freeze'
  | 'cover'
  | 'replace'
  | 'duplicate'
  | 'raise'
  | 'forward'
  | 'backward'
  | 'delete'
  | 'text'
  | 'timing'
  | 'addCaption'
  | 'autoCaption';

export type Tool = { label: string; icon: LucideIcon; disabled?: boolean; onPress: () => void };
export type ToolGroup = { name: string; tools: Tool[] };

type Options = {
  project: Project;
  selection: Selection;
  can: { splitSound: boolean; cutStart: boolean; cutEnd: boolean; silence: boolean };
  onTool: (key: ToolKey) => void;
  onPanel: (key: PanelKey) => void;
};

const some = (tools: (Tool | false)[]) => tools.filter((tool) => tool !== false);

// 화면마다 보이는 도구
export function toolsOf({ project, selection, can, onTool, onPanel }: Options) {
  const tool = (key: ToolKey, label: string, icon: LucideIcon, disabled = false): Tool => ({
    label,
    icon,
    disabled,
    onPress: () => onTool(key),
  });
  const panel = (key: PanelKey, label: string, icon: LucideIcon, disabled = false): Tool => ({
    label,
    icon,
    disabled,
    onPress: () => onPanel(key),
  });

  const single = project.clips.length === 1;

  // main은 컷 화면 옆에, more는 더 보기에 묶어서 둔다
  const cut = (id: string) => {
    const index = project.clips.findIndex((c) => c.id === id);
    const clip = project.clips[index];
    const still = project.media.find((m) => m.id === clip.mediaId)!.kind === 'image';
    const last = index === project.clips.length - 1;
    const replace = tool('replace', '교체', Replace);
    const place = panel('place', '크기', Move);
    const motion = panel('motion', '움직임', ZoomIn);
    const main = still
      ? [place, motion, replace]
      : [panel('speed', '속도', Gauge), panel('volume', '소리', Volume1), replace];
    const more: ToolGroup[] = [
      {
        name: '자르기',
        tools: some([
          !still && tool('silence', '쉬는 곳', ScissorsLineDashed, !can.silence),
          tool('cutStart', '앞 지우기', ArrowLeftToLine, !can.cutStart),
          tool('cutEnd', '뒤 지우기', ArrowRightToLine, !can.cutEnd),
          // 이어지지 않는 클립이면 누를 때 이유를 알린다
          tool('merge', '합치기', FoldHorizontal, single),
        ]),
      },
      {
        name: '모양',
        tools: some([
          !still && place,
          !still && motion,
          panel('transition', '전환', SlidersHorizontal, last),
          tool('freeze', '정지 화면', Snowflake),
        ]),
      },
      {
        name: '순서',
        tools: [
          tool('duplicate', '복제', Copy),
          tool('forward', '앞으로', ArrowLeft, index === 0),
          tool('backward', '뒤로', ArrowRight, last),
        ],
      },
    ];
    return { main, more };
  };

  const overlay = ({ kind }: Content) =>
    some([
      (kind === 'text' || kind === 'title') && tool('text', '문구', Pencil),
      kind === 'text' && panel('style', '스타일', Type),
      kind === 'text' && panel('font', '글꼴', ALargeSmall),
      (kind === 'text' || kind === 'sticker') && panel('color', '색', Palette),
      kind === 'blur' && panel('shape', '모양', Grid3x3),
      panel('place', '크기', Move),
      kind !== 'blur' && panel('loop', '움직임', Waves),
      kind !== 'blur' && panel('appear', '나타나기', Sparkles),
      tool('duplicate', '복제', Copy),
      kind !== 'blur' && tool('raise', '맨 위로', BringToFront, project.overlays.length === 1),
      tool('delete', '삭제', Trash2),
    ]);

  const deco = [
    tool('addTitle', '제목', Heading),
    tool('addTag', '이름표', Tag),
    tool('addText', '텍스트', Type),
    tool('addSticker', '스티커', Star),
    tool('addPhoto', '사진', ImageIcon),
    tool('addBlur', '모자이크', Grid3x3),
  ];
  const captions =
    selection?.type === 'caption'
      ? [
          tool('text', '문구', Pencil),
          panel('emphasis', '강조', Highlighter),
          panel('style', '모양', Type),
          tool('timing', '시간', Timer),
          tool('delete', '삭제', Trash2),
        ]
      : [tool('addCaption', '직접 쓰기', Pencil), tool('autoCaption', '자동 자막', Captions)];
  const sound =
    selection?.type === 'sound'
      ? [
          panel('volume', '소리 크기', Volume1),
          panel('fade', '서서히', TrendingUp),
          tool('split', '나누기', SplitSquareHorizontal, !can.splitSound),
          tool('duplicate', '복제', Copy),
          tool('delete', '삭제', Trash2),
        ]
      : [tool('addMusic', '음악', Music), tool('addEffect', '효과음', AudioLines), tool('record', '녹음', Mic)];
  const screen = [
    panel('ratio', '비율', Proportions),
    panel('filter', '필터', Blend),
    panel('adjust', '보정', SunMedium),
    tool('cover', '커버', GalleryHorizontal),
  ];
  const chosen = selection?.type === 'overlay' && project.overlays.find((o) => o.id === selection.id);
  return { cut, deco: chosen ? overlay(chosen.content) : deco, captions, sound, screen };
}

// 화면 맨 아래의 가로 도구
export default function ToolBar({ id, tools }: { id: string; tools: Tool[] }) {
  return (
    <View style={styles.root}>
      <ScrollView
        key={id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {tools.map(({ label, icon: Icon, disabled, onPress }) => (
          <ToolItem key={label} label={label} disabled={disabled} onPress={onPress}>
            <Icon size={ICON_SIZE} color={colors.text} />
          </ToolItem>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: size.toolRow + space.lg },
  row: { minWidth: '100%', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: space.sm },
});
