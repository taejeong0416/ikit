import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ALargeSmall,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Ban,
  Expand,
  CaretsToAxisDashedVertical,
  Maximize,
  Minimize,
  RotateCcw,
  Shrink,
  Sparkles,
  Square,
  type LucideIcon,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SkTypefaceFontProvider } from 'react-native-skia';

import { ADJUSTS, DEFAULT_LOOK, type AdjustKey } from '../../editor/color';
import { SCALE_LIMIT } from '../../editor/geometry';
import { EMPHASES, LABEL_STYLES, styleOf, toggleMark, wordsOf, type LabelStyle } from '../../editor/labels';
import {
  editContent,
  updateOverlay,
  type BlurShape,
  type Overlay,
  type OverlayMotion,
  type Place,
} from '../../editor/overlays';
import {
  applyClipToAll,
  applyLookToAll,
  canSpeed,
  DEFAULT_FRAME,
  editCaption,
  SPEEDS,
  toggleMute,
  updateClip,
  type CaptionPosition,
  type CaptionSize,
  type ClipMotion,
  type Project,
  type Ratio,
  type Selection,
} from '../../editor/project';
import { MAX_FADE_SECONDS, updateSound, type Sound } from '../../editor/sounds';
import { TEXT_COLORS, TEXT_FONTS, type FontKey } from '../../editor/textFonts';
import { TRANSITION_SECONDS, TRANSITIONS } from '../../editor/transition';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';
import FilterStrip from './FilterStrip';
import LabelStrip from './LabelStrip';
import LoopStrip from './LoopStrip';
import Slider from './Slider';
import ToolItem, { ICON_SIZE } from './ToolItem';

export type PanelKey =
  | 'speed'
  | 'place'
  | 'filter'
  | 'adjust'
  | 'motion'
  | 'transition'
  | 'ratio'
  | 'font'
  | 'color'
  | 'style'
  | 'emphasis'
  | 'size'
  | 'position'
  | 'appear'
  | 'loop'
  | 'shape'
  | 'volume'
  | 'fade';

const TITLE: Record<PanelKey, string> = {
  speed: '속도',
  place: '크기와 위치',
  filter: '필터',
  adjust: '보정',
  motion: '움직임',
  transition: '다음 클립으로 전환',
  ratio: '비율',
  font: '글꼴',
  color: '색',
  style: '스타일',
  emphasis: '단어 강조',
  size: '크기',
  position: '위치',
  appear: '나타나기',
  loop: '움직임',
  shape: '모양',
  volume: '소리 크기',
  fade: '서서히',
};

// 자막 모양에서 칩으로 오가는 것
const CAPTION_LOOKS: PanelKey[] = ['style', 'font', 'color', 'size', 'position'];

type Change = (project: Project) => Project;
export type Edit = {
  // 바로 반영한다
  apply: (change: Change) => void;
  // 손잡이를 끄는 동안 보이기만 하고 놓을 때 반영한다
  begin: () => void;
  preview: (change: Change) => void;
  end: () => void;
};

type Props = {
  panel: PanelKey;
  // 끄는 동안 바뀌는 값까지 담은 릴스
  project: Project;
  selection: Selection;
  scene: string;
  // 글꼴을 아직 읽지 못했으면 null이다
  fontMgr: SkTypefaceFontProvider | null;
  edit: Edit;
  onPanel: (key: PanelKey) => void;
  onClose: () => void;
};

const POSITIONS: { value: CaptionPosition; label: string; icon: LucideIcon }[] = [
  { value: 'top', label: '위', icon: AlignVerticalJustifyStart },
  { value: 'middle', label: '가운데', icon: AlignVerticalJustifyCenter },
  { value: 'bottom', label: '아래', icon: AlignVerticalJustifyEnd },
];
const SIZES: { value: CaptionSize; label: string; icon: number }[] = [
  { value: 'small', label: '작게', icon: 16 },
  { value: 'medium', label: '보통', icon: 20 },
  { value: 'large', label: '크게', icon: 26 },
];
const MOTIONS: { value: ClipMotion; label: string; icon: LucideIcon }[] = [
  { value: 'none', label: '없음', icon: Ban },
  { value: 'zoomIn', label: '다가가기', icon: Expand },
  { value: 'zoomOut', label: '물러나기', icon: Shrink },
];
const APPEARS: { value: OverlayMotion; label: string }[] = [
  { value: 'none', label: '바로' },
  { value: 'fade', label: '서서히' },
  { value: 'pop', label: '톡 튀기' },
  { value: 'rise', label: '올라오기' },
];
const SHAPES: { value: BlurShape; label: string }[] = [
  { value: 'circle', label: '동그라미' },
  { value: 'square', label: '네모' },
  { value: 'wide', label: '긴 네모' },
];
const RATIOS: { value: Ratio; label: string; width: number; height: number }[] = [
  { value: '9:16', label: '릴스', width: 16, height: 28 },
  { value: '4:5', label: '피드', width: 22, height: 28 },
  { value: '3:4', label: '프로필', width: 21, height: 28 },
  { value: '1:1', label: '정사각', width: 26, height: 26 },
];

type FadeKey = 'fadeIn' | 'fadeOut';
const FADES: { key: FadeKey; label: string }[] = [
  { key: 'fadeIn', label: '처음에 커지기' },
  { key: 'fadeOut', label: '끝에 작아지기' },
];

type PlaceKey = keyof Place;
const PLACES: { key: PlaceKey; label: string }[] = [
  { key: 'scale', label: '크기' },
  { key: 'rotation', label: '각도' },
  { key: 'x', label: '가로' },
  { key: 'y', label: '세로' },
];

const percent = (value: number) => `${Math.round(value * 100)}%`;
const signed = (value: number) => {
  const shown = Math.round(value * 100);
  return shown > 0 ? `+${shown}` : String(shown);
};

function Chip(props: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const { label, selected, disabled = false, onPress } = props;
  return (
    <Pressable
      style={styles.chipTouch}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
    >
      <View style={[styles.chip, selected && styles.chipSelected, disabled && styles.disabled]}>
        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
    {children}
  </ScrollView>
);

function Colors({ value, onPick }: { value: string; onPick: (color: string) => void }) {
  return (
    <Row>
      {TEXT_COLORS.map(({ value: color, label }) => (
        <Pressable
          key={color}
          style={styles.swatchTouch}
          onPress={() => onPick(color)}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: color === value }}
        >
          <View style={[styles.swatchRing, color === value && styles.swatchSelected]}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
          </View>
        </Pressable>
      ))}
    </Row>
  );
}

export default function Panel(props: Props) {
  const { panel, project, selection, scene, fontMgr, edit, onPanel, onClose } = props;
  const insets = useSafeAreaInsets();
  const [adjustKey, setAdjustKey] = useState<AdjustKey>('brightness');
  const [placeKey, setPlaceKey] = useState<PlaceKey>('scale');
  const [fadeKey, setFadeKey] = useState<FadeKey>('fadeIn');

  const id = selection?.id ?? '';
  const clip = selection?.type === 'clip' ? project.clips.find((c) => c.id === id) : undefined;
  const caption = selection?.type === 'caption' ? project.captions.find((c) => c.id === id) : undefined;
  const overlay = selection?.type === 'overlay' ? project.overlays.find((o) => o.id === id) : undefined;
  const sound = selection?.type === 'sound' ? project.sounds.find((s) => s.id === id) : undefined;
  const content = overlay?.content;

  const looks = caption !== undefined && CAPTION_LOOKS.includes(panel);

  const slide = { onStart: edit.begin, onEnd: edit.end };
  const toAll = (change: Change, count: number) =>
    count > 1 && (
      <Pressable style={styles.headerButton} onPress={() => edit.apply(change)} accessibilityRole="button">
        <Text style={styles.headerText}>모두 적용</Text>
      </Pressable>
    );

  const placeSlider = (place: Place, center: number, set: (patch: Partial<Place>) => Change) => {
    const shift = placeKey === 'x' || placeKey === 'y';
    // 크기는 작은 쪽도 넉넉히 고를 수 있게 배로 늘어나는 눈금을 쓴다
    const scale = placeKey === 'scale';
    return (
      <>
        <Row>
          {PLACES.map(({ key, label }) => (
            <Chip key={key} label={label} selected={key === placeKey} onPress={() => setPlaceKey(key)} />
          ))}
        </Row>
        <Slider
          key={placeKey}
          label={PLACES.find(({ key }) => key === placeKey)!.label}
          value={scale ? Math.log2(place.scale) : place[placeKey]}
          min={scale ? Math.log2(SCALE_LIMIT.min) : shift ? center - 0.5 : -180}
          max={scale ? Math.log2(SCALE_LIMIT.max) : shift ? center + 0.5 : 180}
          rest={shift ? center : 0}
          format={(v) => (scale ? percent(2 ** v) : shift ? signed((v - center) * 2) : `${Math.round(v)}°`)}
          {...slide}
          onChange={(v) => edit.preview(set({ [placeKey]: scale ? 2 ** v : v }))}
        />
      </>
    );
  };

  const body = () => {
    if (panel === 'ratio') {
      return (
        <Row>
          {RATIOS.map(({ value, label, width, height }) => (
            <ToolItem
              key={value}
              label={`${label} ${value}`}
              selected={project.ratio === value}
              onPress={() => edit.apply((p) => ({ ...p, ratio: value }))}
            >
              <View style={[styles.ratio, { width, height }]} />
            </ToolItem>
          ))}
        </Row>
      );
    }
    if (clip) return clipBody(clip);
    if (caption) {
      const set = (patch: Parameters<typeof editCaption>[2]) => edit.apply((p) => editCaption(p, id, patch));
      if (panel === 'font') return fontRow(caption.font, (font) => set({ font }));
      if (panel === 'color') return <Colors value={caption.color} onPick={(color) => set({ color })} />;
      if (panel === 'style') {
        return styleStrip(caption, (style) => set({ style, emphasis: styleOf(style).emphasis }));
      }
      if (panel === 'emphasis') {
        const { text, marks, style, color, font, emphasis, accent } = caption;
        return (
          <>
            <Row>
              {wordsOf(text).map((word, i) => (
                <Chip
                  key={i}
                  label={word}
                  selected={marks.includes(i)}
                  onPress={() => set({ marks: toggleMark(marks, i) })}
                />
              ))}
            </Row>
            {fontMgr && (
              <LabelStrip
                samples={EMPHASES.map(({ value, label }) => ({
                  value,
                  label,
                  look: { style, color, font, accent, emphasis: value, marks: [0] },
                }))}
                text="강조"
                fontMgr={fontMgr}
                selected={emphasis}
                onPick={(next) => set({ emphasis: next })}
              />
            )}
            <Colors value={accent} onPick={(next) => set({ accent: next })} />
          </>
        );
      }
      if (panel === 'size') {
        return (
          <Row>
            {SIZES.map(({ value, label, icon }) => (
              <ToolItem key={value} label={label} selected={caption.size === value} onPress={() => set({ size: value })}>
                <ALargeSmall size={icon} color={colors.text} />
              </ToolItem>
            ))}
          </Row>
        );
      }
      return iconRow(POSITIONS, caption.position, (position) => set({ position }));
    }
    if (sound) return soundBody(sound);
    return overlay ? overlayBody(overlay) : null;
  };

  const chip = <T extends string>(value: T, label: string, current: string, pick: (value: T) => void) => (
    <Chip key={value} label={label} selected={value === current} onPress={() => pick(value)} />
  );
  const iconRow = <T extends string | number>(
    items: { value: T; label: string; icon: LucideIcon }[],
    current: T,
    pick: (value: T) => void,
  ) => (
    <Row>
      {items.map(({ value, label, icon: Icon }) => (
        <ToolItem key={value} label={label} selected={value === current} onPress={() => pick(value)}>
          <Icon size={ICON_SIZE} color={colors.text} />
        </ToolItem>
      ))}
    </Row>
  );
  const styleStrip = (
    { style, color, font }: { style: LabelStyle; color: string; font: FontKey },
    pick: (style: LabelStyle) => void,
  ) =>
    fontMgr && (
      <LabelStrip
        samples={LABEL_STYLES.map(({ value, label }) => ({ value, label, look: { style: value, color, font } }))}
        text="자막"
        fontMgr={fontMgr}
        selected={style}
        onPick={pick}
      />
    );
  const fontRow = (current: string, pick: (font: FontKey) => void) => (
    <Row>
      {TEXT_FONTS.map(({ key, label, family, sample = '가나' }) => (
        <ToolItem key={key} label={label} selected={key === current} onPress={() => pick(key)}>
          <Text style={[styles.sample, { fontFamily: family }]}>{sample}</Text>
        </ToolItem>
      ))}
    </Row>
  );

  const clipBody = (current: Project['clips'][number]) => {
    const { look, frame, transition } = current;
    const still = project.media.find((m) => m.id === current.mediaId)!.kind === 'image';
    const setLook = (patch: Partial<typeof look>): Change => (p) =>
      updateClip(p, id, { look: { ...p.clips.find((c) => c.id === id)!.look, ...patch } });
    const setFrame = (patch: Partial<typeof frame>): Change => (p) =>
      updateClip(p, id, { frame: { ...p.clips.find((c) => c.id === id)!.frame, ...patch } });

    if (panel === 'volume') {
      return (
        <>
          <Row>
            <Chip label="소리 끄기" selected={current.muted} onPress={() => edit.apply((p) => toggleMute(p, id))} />
          </Row>
          {volumeSlider(current.muted ? 0 : current.volume, (volume) => (p) =>
            updateClip(p, id, { volume, muted: volume === 0 }),
          )}
        </>
      );
    }
    if (panel === 'speed') {
      return (
        <Row>
          {SPEEDS.map((speed) => (
            <Chip
              key={speed}
              label={`${speed}배`}
              selected={current.speed === speed}
              disabled={still || !canSpeed(current, speed)}
              onPress={() => edit.apply((p) => updateClip(p, id, { speed }))}
            />
          ))}
        </Row>
      );
    }
    if (panel === 'filter') {
      return (
        <>
          <FilterStrip
            scene={scene}
            selected={look.filter}
            onSelect={(filter) => edit.apply(setLook({ filter, strength: 1 }))}
          />
          {look.filter !== 'none' && (
            <Slider
              label="필터 세기"
              value={look.strength}
              min={0}
              max={1}
              format={percent}
              {...slide}
              onChange={(strength) => edit.preview(setLook({ strength }))}
            />
          )}
        </>
      );
    }
    if (panel === 'adjust') {
      return (
        <>
          <Row>
            {ADJUSTS.map(({ key, label }) => (
              <Chip key={key} label={label} selected={key === adjustKey} onPress={() => setAdjustKey(key)} />
            ))}
            <Chip
              label="처음으로"
              selected={false}
              onPress={() => edit.apply(setLook({ ...DEFAULT_LOOK, filter: look.filter, strength: look.strength }))}
            />
          </Row>
          <Slider
            key={adjustKey}
            label={ADJUSTS.find(({ key }) => key === adjustKey)!.label}
            value={look[adjustKey]}
            min={-1}
            max={1}
            rest={0}
            format={signed}
            {...slide}
            onChange={(value) => edit.preview(setLook({ [adjustKey]: value }))}
          />
        </>
      );
    }
    if (panel === 'motion') {
      return iconRow(MOTIONS, current.motion, (motion) => edit.apply((p) => updateClip(p, id, { motion })));
    }
    if (panel === 'transition') {
      const seconds = transition?.seconds ?? TRANSITION_SECONDS.start;
      const set = (next: typeof transition): Change => (p) => updateClip(p, id, { transition: next });
      return (
        <>
          <Row>
            <Chip label="없음" selected={transition === null} onPress={() => edit.apply(set(null))} />
            {TRANSITIONS.map(({ key, label }) => (
              <Chip
                key={key}
                label={label}
                selected={transition?.kind === key}
                onPress={() => edit.apply(set({ kind: key, seconds }))}
              />
            ))}
          </Row>
          {transition && (
            <Slider
              label="전환 길이"
              value={seconds}
              min={TRANSITION_SECONDS.min}
              max={TRANSITION_SECONDS.max}
              format={(v) => `${v.toFixed(1)}초`}
              {...slide}
              onChange={(v) => edit.preview(set({ ...transition, seconds: Math.round(v * 10) / 10 }))}
            />
          )}
        </>
      );
    }
    return (
      <>
        <Row>
          <ToolItem label="채우기" selected={frame.fit === 'cover'} onPress={() => edit.apply(setFrame({ fit: 'cover' }))}>
            <Maximize size={ICON_SIZE} color={colors.text} />
          </ToolItem>
          <ToolItem
            label="맞추기"
            selected={frame.fit === 'contain'}
            onPress={() => edit.apply(setFrame({ fit: 'contain' }))}
          >
            <Minimize size={ICON_SIZE} color={colors.text} />
          </ToolItem>
          <ToolItem
            label="검은 배경"
            selected={frame.backdrop === 'black'}
            onPress={() => edit.apply(setFrame({ backdrop: 'black' }))}
          >
            <Square size={ICON_SIZE} color={colors.text} />
          </ToolItem>
          <ToolItem
            label="흐린 배경"
            selected={frame.backdrop === 'blur'}
            onPress={() => edit.apply(setFrame({ backdrop: 'blur' }))}
          >
            <Sparkles size={ICON_SIZE} color={colors.text} />
          </ToolItem>
          <ToolItem label="좌우 반전" selected={frame.flip} onPress={() => edit.apply(setFrame({ flip: !frame.flip }))}>
            <CaretsToAxisDashedVertical size={ICON_SIZE} color={colors.text} />
          </ToolItem>
          <ToolItem label="처음으로" onPress={() => edit.apply(setFrame(DEFAULT_FRAME))}>
            <RotateCcw size={ICON_SIZE} color={colors.text} />
          </ToolItem>
        </Row>
        {placeSlider(frame, 0, setFrame)}
      </>
    );
  };

  const volumeSlider = (value: number, set: (volume: number) => Change) => (
    <Slider
      label="소리 크기"
      value={value}
      min={0}
      max={1}
      format={percent}
      {...slide}
      onChange={(v) => edit.preview(set(Math.round(v * 100) / 100))}
    />
  );
  const soundBody = (current: Sound) => {
    if (panel === 'volume') return volumeSlider(current.volume, (volume) => (p) => updateSound(p, id, { volume }));
    return (
      <>
        <Row>
          {FADES.map(({ key, label }) => (
            <Chip key={key} label={label} selected={key === fadeKey} onPress={() => setFadeKey(key)} />
          ))}
        </Row>
        <Slider
          key={fadeKey}
          label={FADES.find(({ key }) => key === fadeKey)!.label}
          value={current[fadeKey]}
          min={0}
          max={MAX_FADE_SECONDS}
          format={(v) => `${v.toFixed(1)}초`}
          {...slide}
          onChange={(v) => edit.preview((p) => updateSound(p, id, { [fadeKey]: Math.round(v * 10) / 10 }))}
        />
      </>
    );
  };

  const overlayBody = (current: Overlay) => {
    if (panel === 'appear') {
      return (
        <Row>
          {APPEARS.map(({ value, label }) =>
            chip(value, label, current.motion, (motion) =>
              edit.apply((p) => updateOverlay(p, id, (o) => ({ ...o, motion }))),
            ),
          )}
        </Row>
      );
    }
    if (panel === 'loop') {
      return (
        <LoopStrip
          selected={current.loop}
          art={content?.kind === 'art' ? content.name : undefined}
          onPick={(loop) => edit.apply((p) => updateOverlay(p, id, (o) => ({ ...o, loop })))}
        />
      );
    }
    if (content?.kind === 'text') {
      if (panel === 'font') return fontRow(content.font, (font) => edit.apply((p) => editContent(p, id, { font })));
      if (panel === 'style') {
        return styleStrip(content, (style) => edit.apply((p) => editContent(p, id, { style })));
      }
    }
    if (panel === 'color' && content && 'color' in content) {
      return <Colors value={content.color} onPick={(color) => edit.apply((p) => editContent(p, id, { color }))} />;
    }
    if (panel === 'shape' && content?.kind === 'blur') {
      return (
        <Row>
          {SHAPES.map(({ value, label }) =>
            chip(value, label, content.shape, (shape) => edit.apply((p) => editContent(p, id, { shape }))),
          )}
        </Row>
      );
    }
    return placeSlider(current, 0.5, (patch) => (p) => updateOverlay(p, id, (o) => ({ ...o, ...patch })));
  };

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {panel === 'emphasis' && caption?.marks.length === 0 ? '강조할 단어를 누르세요' : looks ? '자막 모양' : TITLE[panel]}
        </Text>
        <View style={styles.actions}>
          {clip && (panel === 'filter' || panel === 'adjust') &&
            toAll((p) => applyClipToAll(p, id, 'look'), project.clips.length)}
          {clip && panel === 'volume' && toAll((p) => applyClipToAll(p, id, 'volume'), project.clips.length)}
          {clip && panel === 'transition' && toAll((p) => applyClipToAll(p, id, 'transition'), project.clips.length)}
          {caption && toAll((p) => applyLookToAll(p, id), project.captions.length)}
          <Pressable style={styles.headerButton} onPress={onClose} accessibilityRole="button">
            <Text style={styles.headerText}>닫기</Text>
          </Pressable>
        </View>
      </View>
      {looks && (
        <Row>
          {CAPTION_LOOKS.map((key) => (
            <Chip key={key} label={TITLE[key]} selected={key === panel} onPress={() => onPanel(key)} />
          ))}
        </Row>
      )}
      <View style={[styles.body, looks && styles.looksBody]}>{body()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  // 아래에 깔린 도구 줄을 모두 덮는다
  body: { minHeight: size.toolRow, justifyContent: 'center', paddingBottom: space.sm },
  // 칩을 바꿔도 높이가 그대로다
  looksBody: { minHeight: size.toolRow + space.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: size.hit,
    paddingLeft: space.lg,
    paddingRight: space.sm,
  },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  actions: { flexDirection: 'row' },
  headerButton: { ...hitArea, paddingHorizontal: space.sm },
  headerText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  row: { minWidth: '100%', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md },
  chipTouch: { height: size.hit, justifyContent: 'center', paddingHorizontal: space.xs },
  chip: { height: 36, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.high },
  chipSelected: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  chipTextSelected: { color: colors.bg, fontFamily: fonts.semibold },
  disabled: { opacity: disabledOpacity },
  swatchTouch: { ...hitArea },
  swatchRing: { padding: 3, borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
  swatchSelected: { borderColor: colors.text },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: colors.line },
  sample: { height: 28, lineHeight: 28, fontSize: fontSize.title, color: colors.text },
  ratio: { borderWidth: 2, borderRadius: 3, borderColor: colors.text },
});
