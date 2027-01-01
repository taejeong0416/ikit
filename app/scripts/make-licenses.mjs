// 앱에 든 글꼴과 라이브러리의 라이선스를 모아 src/data/licenses.json을 만든다.
// 패키지를 넣거나 뺀 뒤 안드로이드 릴리스 빌드를 하고 app/에서 돌린다: node scripts/make-licenses.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const MAP = 'android/app/build/generated/sourcemaps/react/release/index.android.bundle.map';
const RAW = 'https://raw.githubusercontent.com';
// 빌드할 때만 쓰는 패키지
const BUILD_ONLY = ['expo-build-properties'];

const FONTS = [
  ['Pretendard', 'assets/fonts/OFL.txt'],
  ['Wanted Sans', 'assets/fonts/OFL-WantedSans.txt'],
  ['Black Han Sans', 'black-han-sans'],
  ['Bagel Fat One', 'bagel-fat-one'],
  ['Do Hyeon', 'do-hyeon'],
  ['Jua', 'jua'],
  ['Nanum Pen Script', 'nanum-pen-script'],
  ['Gaegu', 'gaegu'],
  ['Gowun Batang', 'gowun-batang'],
  ['Nanum Myeongjo', 'nanum-myeongjo'],
  ['Dokdo', 'dokdo'],
  ['Dongle', 'dongle'],
  ['Cormorant Garamond', 'cormorant-garamond'],
];

const APACHE = [
  'AndroidX',
  'Abseil',
  'Android Image Cropper',
  'Apache Commons Codec',
  'Apache Commons IO',
  'Error Prone Annotations',
  'fbjni',
  'Firebase Android SDK',
  'Folly',
  'Gson',
  'Guava',
  'javax.inject',
  'JetBrains Annotations',
  'JSpecify',
  'JSR 305',
  'Kotlin',
  'kotlinx.coroutines',
  'OkHttp',
  'Okio',
  'Perfetto',
  'ShortcutBadger',
  'SoLoader',
  'SPIRV-Tools',
  'Wuffs',
  'zstd-kmp',
];
const COMMONS = `Apache Commons Codec
Copyright 2002-2014 The Apache Software Foundation

Apache Commons IO
Copyright 2002-2017 The Apache Software Foundation

This product includes software developed at The Apache Software Foundation (http://www.apache.org/).`;
const SUFFIXES = `OkHttp에 든 publicsuffixes.gz는 The Public Suffix List로 만든 파일이다.

https://publicsuffix.org/list/public_suffix_list.dat

It is subject to the terms of the Mozilla Public License, v. 2.0:

https://mozilla.org/MPL/2.0/`;

// 네이티브 라이브러리 안에 든 코드. 빌드한 .so 파일과 Gradle 의존성, podspec을 보고 적는다
const NATIVE = [
  [['Skia'], 'BSD-3-Clause', `${RAW}/google/skia/main/LICENSE`],
  [['Dawn'], 'BSD-3-Clause', 'node_modules/react-native-webgpu/android/build/binaries/LICENSE'],
  [['FreeType'], 'FTL', `${RAW}/freetype/freetype/master/docs/FTL.TXT`],
  [['HarfBuzz'], 'MIT', `${RAW}/harfbuzz/harfbuzz/main/COPYING`],
  [['ICU'], 'Unicode-3.0', `${RAW}/unicode-org/icu/main/LICENSE`],
  [['libpng'], 'libpng-2.0', `${RAW}/pnggroup/libpng/libpng16/LICENSE`],
  [['libjpeg-turbo'], 'IJG, BSD-3-Clause, Zlib', `${RAW}/libjpeg-turbo/libjpeg-turbo/main/LICENSE.md`, `${RAW}/libjpeg-turbo/libjpeg-turbo/main/README.ijg`],
  [['libwebp'], 'BSD-3-Clause', `${RAW}/webmproject/libwebp/main/COPYING`],
  [['Expat'], 'MIT', `${RAW}/libexpat/libexpat/master/expat/COPYING`],
  [['zlib'], 'Zlib', `${RAW}/madler/zlib/master/LICENSE`],
  [['GIFLIB'], 'MIT', `${RAW}/mirrorer/giflib/master/COPYING`],
  [['whisper.cpp', 'ggml'], 'MIT', 'node_modules/whisper.rn/vendor/whisper.cpp/LICENSE'],
  [['vad.cpp'], 'MIT', 'node_modules/whisper.rn/vendor/vad.cpp/LICENSE'],
  [['Whisper 모델'], 'MIT', `${RAW}/openai/whisper/main/LICENSE`],
  [['Hermes', 'Fresco'], 'MIT', `${RAW}/facebook/hermes/main/LICENSE`],
  [['Bolts', 'Infer Annotation'], 'MIT', `${RAW}/BoltsFramework/Bolts-Android/master/LICENSE`],
  [['{fmt}'], 'MIT', `${RAW}/fmtlib/fmt/master/LICENSE`],
  [['fast_float'], 'MIT', `${RAW}/fastfloat/fast_float/main/LICENSE-MIT`],
  [['double-conversion'], 'BSD-3-Clause', `${RAW}/google/double-conversion/master/LICENSE`],
  [['glog'], 'BSD-3-Clause', `${RAW}/google/glog/v0.3.5/COPYING`],
  [['Boost'], 'BSL-1.0', `${RAW}/boostorg/boost/master/LICENSE_1_0.txt`],
  [['Zstandard'], 'BSD-3-Clause', `${RAW}/facebook/zstd/dev/LICENSE`],
  [['Brotli'], 'MIT', `${RAW}/google/brotli/master/LICENSE`],
  [['Glide'], 'BSD-2-Clause, MIT, Apache-2.0', `${RAW}/bumptech/glide/master/LICENSE`],
  [['SDWebImage'], 'MIT', `${RAW}/SDWebImage/SDWebImage/master/LICENSE`],
  [['SDWebImageWebPCoder'], 'MIT', `${RAW}/SDWebImage/SDWebImageWebPCoder/master/LICENSE`],
  [APACHE, 'Apache-2.0', { text: COMMONS }, `${RAW}/apache/.github/main/LICENSE`],
  [['Public Suffix List'], 'MPL-2.0', { text: SUFFIXES }],
];

const clean = (text) => text.replace(/\r/g, '').replace(/[ \t]+$/gm, '').trim();

async function textOf(source) {
  if (source.text) return source.text;
  if (!source.startsWith('https:')) return clean(readFileSync(source, 'utf8'));
  const response = await fetch(source);
  if (!response.ok) throw new Error(`${source} ${response.status}`);
  const text = clean(await response.text());
  // README.ijg에서는 이용 조건만 쓴다
  return source.endsWith('README.ijg') ? text.slice(text.indexOf('LEGAL ISSUES\n==='), text.indexOf('REFERENCES\n===')).trim() : text;
}

const licenseIn = (dir) => {
  const file = readdirSync(dir).find((name) => /^licen[sc]e/i.test(name));
  return file && clean(readFileSync(`${dir}/${file}`, 'utf8'));
};

function packages() {
  const { sources } = JSON.parse(readFileSync(MAP, 'utf8'));
  const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
  const direct = Object.keys(dependencies).filter((name) => !name.startsWith('@expo-google-fonts/') && !BUILD_ONLY.includes(name));
  const bundled = sources.map((source) => source.match(/^\/(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean);
  const dirs = [...new Set([...direct.map((name) => `node_modules/${name}`), ...bundled])].filter((dir) => !dir.includes('@expo-google-fonts/'));
  // 본문이 같은 패키지는 한 항목으로 묶는다
  const items = new Map();
  for (const dir of dirs) {
    const { name, license } = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
    // React Native 저장소의 패키지는 본문을 react-native에만 둔다
    const text = licenseIn(dir) ?? (name.startsWith('@react-native/') ? licenseIn('node_modules/react-native') : null);
    if (!text) throw new Error(`${name}의 라이선스 본문이 없다`);
    const item = items.get(text) ?? { names: [], license, text };
    if (!item.names.includes(name)) item.names.push(name);
    items.set(text, item);
  }
  const first = (a, b) => a.length - b.length || a.localeCompare(b);
  return [...items.values()].map((item) => ({ ...item, names: item.names.sort(first) })).sort((a, b) => a.names[0].localeCompare(b.names[0]));
}

if (!existsSync(MAP)) throw new Error('안드로이드 릴리스 빌드를 먼저 한다');
const fonts = FONTS.map(([name, at]) => ({
  names: [name],
  license: 'OFL-1.1',
  text: clean(readFileSync(at.endsWith('.txt') ? at : `node_modules/@expo-google-fonts/${at}/LICENSE_FONT`, 'utf8')),
}));
const native = await Promise.all(
  NATIVE.map(async ([names, license, ...sources]) => ({ names, license, text: (await Promise.all(sources.map(textOf))).join('\n\n') })),
);
const groups = [
  { title: '글꼴', items: fonts },
  { title: '라이브러리', items: packages() },
  { title: '라이브러리 안에 든 코드', items: native },
];
writeFileSync('src/data/licenses.json', `${JSON.stringify(groups, null, 2)}\n`);
for (const { title, items } of groups) console.log(title, items.length, items.map(({ names }) => names.join('+')).join(' | '));
