import { requireNativeModule } from 'expo';

type MediaTools = {
  saveFrame(video: string, seconds: number, output: string): Promise<void>;
  // peaks는 1초를 perSecond로 나눈 구간마다 가장 큰 소리(0-100)
  readWave(path: string, perSecond: number): Promise<{ duration: number; peaks: number[] }>;
  // from초부터 to초까지 1초를 perSecond로 나눈 구간마다 평균 소리 크기(dB, -70에서 0). 소리가 없는 영상이면 비어 있다
  readLevels(path: string, from: number, to: number, perSecond: number): Promise<number[]>;
  // 구간들을 gap초씩 띄워 16kHz WAV 하나로 잇는다. at은 WAV에서 구간이 시작하는 초, levels는 readLevels와 같다.
  // 소리가 없거나 큰 소리도 quiet(dB)보다 작은 구간은 null이고, 모두 null이면 파일을 만들지 않는다
  writeSpeech(
    spans: { path: string; from: number; to: number }[],
    gap: number,
    quiet: number,
    perSecond: number,
    output: string,
  ): Promise<({ at: number; length: number; levels: number[] } | null)[]>;
};

export default requireNativeModule<MediaTools>('MediaTools');
