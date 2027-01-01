import { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';
import { loadAsync } from 'expo-font';
import { Skia, type SkTypefaceFontProvider } from 'react-native-skia';

import { TEXT_FONTS, TITLE_FONTS } from './textFonts';

async function load(): Promise<SkTypefaceFontProvider> {
  const fontMgr = Skia.TypefaceFontProvider.Make();
  // 글꼴 견본 같은 화면 글자도 같은 이름으로 쓰게 한다. 실패하면 견본만 기본 글꼴로 보인다
  const screenFonts = loadAsync(Object.fromEntries(TEXT_FONTS.map(({ family, module }) => [family, module]))).catch(
    () => {},
  );
  await Promise.all([
    screenFonts,
    ...[...TEXT_FONTS, ...TITLE_FONTS].map(async ({ family, module }) => {
      const asset = Asset.fromModule(module);
      await asset.downloadAsync();
      const typeface = Skia.Typeface.MakeFromData(await Skia.Data.fromURI(asset.localUri ?? asset.uri));
      if (!typeface) throw new Error('글꼴을 읽지 못함');
      fontMgr.registerFont(typeface, family);
    }),
  ]);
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
