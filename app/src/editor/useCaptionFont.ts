import { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';
import { Skia, type SkTypefaceFontProvider } from 'react-native-skia';

import { CAPTION_FONT_FAMILY } from './drawReel';

const FONT_MODULE: number = require('../../assets/fonts/Pretendard-SemiBold.otf');

async function load(): Promise<SkTypefaceFontProvider> {
  const asset = Asset.fromModule(FONT_MODULE);
  await asset.downloadAsync();
  const typeface = Skia.Typeface.MakeFromData(await Skia.Data.fromURI(asset.localUri ?? asset.uri));
  if (!typeface) throw new Error('글꼴을 읽지 못함');
  const fontMgr = Skia.TypefaceFontProvider.Make();
  fontMgr.registerFont(typeface, CAPTION_FONT_FAMILY);
  return fontMgr;
}

export function useCaptionFont(attempt: number) {
  const [fontMgr, setFontMgr] = useState<SkTypefaceFontProvider | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    load().then(
      (loaded) => !cancelled && setFontMgr(loaded),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  return { fontMgr, failed };
}
