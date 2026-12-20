import { requireNativeModule } from 'expo';

type MediaTools = {
  saveFrame(video: string, seconds: number, output: string): Promise<void>;
};

export default requireNativeModule<MediaTools>('MediaTools');
