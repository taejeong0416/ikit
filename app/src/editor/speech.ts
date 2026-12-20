import { Directory, File, Paths } from 'expo-file-system';
import { initWhisper } from 'whisper.rn';

import MediaTools from '../../modules/media-tools';
import { toFilePath } from '../video/composition';
import { speechSources, toLines, windowsOf, type Line, type Placed, type Segment } from './autoCaption';
import { newId, type Project } from './project';
import { LEVEL_RATE, quietSpans } from './silence';
import { reelFile } from './store';

// OpenAI Whisper small을 8bit로 줄인 파일(MIT)
const MODEL_URL =
  'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q8_0.bin';
const MODEL_BYTES = 264_464_607;
export const MODEL_SIZE = '264MB';

// 소리 사이를 띄워 앞뒤 말이 섞이지 않게 한다
const GAP_SECONDS = 0.5;
// 큰 소리도 이보다 작으면 말이 없는 소리로 본다
const QUIET_DB = -40;

export type SpeechStep = 'download' | 'prepare' | 'write';
export type SpeechError = 'space' | 'download' | 'write';
type Options = {
  // 맞게 써야 하는 이름
  hint: string[];
  signal: AbortSignal;
  // ratio는 0-1
  onStep: (step: SpeechStep, ratio: number) => void;
};

const modelFile = () => new File(Paths.document, 'models', 'ggml-small-q8_0.bin');
export const hasModel = () => modelFile().exists;

async function downloadModel({ signal, onStep }: Options): Promise<File> {
  const model = modelFile();
  if (model.exists) return model;
  if (Paths.availableDiskSpace < MODEL_BYTES * 1.1) throw new Error('space' satisfies SpeechError);
  new Directory(Paths.document, 'models').create({ intermediates: true, idempotent: true });
  // 다 받은 파일만 모델 이름을 갖는다
  const part = new File(Paths.cache, 'ggml-small-q8_0.part');
  if (part.exists) part.delete();
  try {
    onStep('download', 0);
    await File.createDownloadTask(MODEL_URL, part, {
      signal,
      onProgress: ({ bytesWritten }) => onStep('download', bytesWritten / MODEL_BYTES),
    }).downloadAsync();
    if (part.size !== MODEL_BYTES) throw new Error('size');
    await part.move(model);
  } catch {
    if (part.exists) part.delete();
    throw new Error('download' satisfies SpeechError);
  }
  return modelFile();
}

let running: Promise<unknown> = Promise.resolve();

// 릴스에 든 말을 자막 줄로 받아쓴다. 말이 없으면 비어 있다.
// 그만둔 받아쓰기가 메모리를 비운 뒤에 시작한다
export function writeLines(project: Project, options: Options): Promise<Line[]> {
  const next = running.catch(() => {}).then(() => run(project, options));
  running = next;
  return next;
}

async function run(project: Project, options: Options): Promise<Line[]> {
  const { hint, signal, onStep } = options;
  if (signal.aborted) return [];
  const model = await downloadModel(options);
  if (signal.aborted) return [];
  onStep('prepare', 0);
  const sources = speechSources(project);
  const wav = new File(Paths.cache, `${newId('speech')}.wav`);
  try {
    const places = await MediaTools.writeSpeech(
      sources.map(({ file, from, to }) => ({ path: toFilePath(reelFile(project.id, file).uri), from, to })),
      GAP_SECONDS,
      QUIET_DB,
      LEVEL_RATE,
      toFilePath(wav.uri),
    );
    const placed = places.flatMap((place, i): Placed[] => {
      if (!place) return [];
      const { at, length, levels } = place;
      return [{ source: sources[i], at, length, quiet: quietSpans(levels, at) }];
    });
    if (signal.aborted || placed.length === 0) return [];
    const total = placed[placed.length - 1].at + placed[placed.length - 1].length;

    // NPU로 돌리면 어절의 시각을 얻을 수 없다
    const whisper = await initWhisper({ filePath: model.uri, useGpu: false, dtwAheadsPreset: 'small' });
    try {
      if (signal.aborted) return [];
      const segments: Segment[] = [];
      for (const { start, end } of windowsOf(placed)) {
        onStep('write', start / total);
        const job = whisper.transcribe(wav.uri, {
          language: 'ko',
          prompt: hint.join(', '),
          offset: Math.round(start * 1000),
          duration: Math.round((end - start) * 1000),
          includeTokens: true,
          // 구간으로 나누면 끝 시각을 잘못 어림할 때 그 뒤 어절의 시각이 한곳에 몰린다
          singleSegment: true,
          suppressNst: true,
        });
        const stop = () => void job.stop();
        signal.addEventListener('abort', stop);
        segments.push(...(await job.promise).segments);
        signal.removeEventListener('abort', stop);
        if (signal.aborted) return [];
      }
      return toLines(segments, placed);
    } finally {
      await whisper.release();
    }
  } catch {
    throw new Error('write' satisfies SpeechError);
  } finally {
    if (wav.exists) wav.delete();
  }
}
