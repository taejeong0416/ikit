// 앱이 모르는 필드는 index signature로 남긴다
export interface Asset {
  id: string;
  kind: 'font' | 'image' | 'video' | 'audio' | 'sticker';
  uri: string;
  version: number;
  license: string;
  [key: string]: unknown;
}

export interface Transform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  [key: string]: unknown;
}

export interface Slot {
  id: string;
  accepts: string[];
  maxLength?: number;
  maxDuration?: number;
  fit?: string;
  cropRatio?: number;
  group?: string;
  [key: string]: unknown;
}

export interface Locks {
  removable: boolean;
  movable: boolean;
  contentEditable: boolean;
  styleEditable: boolean;
  [key: string]: unknown;
}

export interface TextStyle {
  range: [number, number];
  font?: string;
  size?: number;
  color?: string;
  stroke?: unknown;
  shadow?: unknown;
  [key: string]: unknown;
}

export interface TextContent {
  content: string;
  rangeUnit: 'utf16';
  styles: TextStyle[];
  [key: string]: unknown;
}

export interface Clip {
  id: string;
  assetId?: string;
  start: number;
  duration: number;
  trimStart?: number;
  transform?: Transform;
  slot?: Slot;
  locks?: Locks;
  text?: TextContent;
  [key: string]: unknown;
}

export interface Track {
  id: string;
  kind: 'video' | 'overlay' | 'text' | 'audio';
  clips: Clip[];
  [key: string]: unknown;
}

export interface Page {
  id: string;
  duration: number;
  slotCount?: { min: number; max: number };
  tracks: Track[];
  [key: string]: unknown;
}

export interface Template {
  schemaVersion: number;
  canvas: { width: number; height: number; fps: [number, number]; [key: string]: unknown };
  assets: Asset[];
  pages: Page[];
  [key: string]: unknown;
}

export interface SlotInfo {
  slotId: string;
  pageId: string;
  clipId: string;
  accepts: string[];
  maxLength?: number;
}

// text와 assetUri 가운데 하나만 둔다
export interface FillItem {
  slotId: string;
  text?: string;
  assetUri?: string;
}

export interface Brief {
  productName: string;
  keyMessage: string;
  bannedWords: string[];
}

export interface PhotoCandidate {
  uri: string;
  description: string;
}

export type ParseFillResult = { ok: true; fills: unknown[] } | { ok: false; error: string };
