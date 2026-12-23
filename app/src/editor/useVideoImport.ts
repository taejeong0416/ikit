import { useCallback, useState } from 'react';

import { useDialog } from '../components/Dialog';
import { importMedia, pickAssets } from './importMedia';
import type { Media } from './project';

// 고른 영상을 시스템이 앱으로 복사하는 동안에는 개수를 몰라 total이 0이다
export type ImportProgress = { current: number; total: number };

export const importText = ({ current, total }: ImportProgress) =>
  total === 0 ? '가져오고 있어요' : `가져오고 있어요 ${current}/${total}`;

export function useVideoImport() {
  const dialog = useDialog();
  const [progress, setProgress] = useState<ImportProgress | null>(null);

  // 고르기를 취소하면 null이다
  const pick = useCallback(async (reelId: string, limit?: number): Promise<Media[] | null> => {
    setProgress({ current: 0, total: 0 });
    try {
      const assets = await pickAssets(['images', 'videos'], limit);
      if (assets.length === 0) return null;
      const media = await importMedia(reelId, assets, (current) => setProgress({ current, total: assets.length }));
      if (media.length === 0) dialog({ title: '열 수 있는 영상이나 사진이 없어요', body: '다른 것을 골라 주세요.' });
      else if (media.length < assets.length) {
        dialog({ title: `${assets.length - media.length}개는 열 수 없어서 뺐어요` });
      }
      return media;
    } finally {
      setProgress(null);
    }
  }, [dialog]);

  return { progress, pick };
}
