import { requireNativeModule } from 'expo';

type MediaTools = {
  saveFrame(video: string, seconds: number, output: string): Promise<void>;
  // peaks는 1초를 perSecond로 나눈 구간마다 가장 큰 소리(0-100)
  readWave(path: string, perSecond: number): Promise<{ duration: number; peaks: number[] }>;
};

export default requireNativeModule<MediaTools>('MediaTools');
