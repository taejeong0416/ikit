// patch-package는 파일 이름에서 패키지와 버전을 읽는다. 작업 하네스가 @와 +가 든 경로를 읽지 못해
// 저장소에는 짧은 이름으로 두고, 적용할 때만 patch-package가 찾는 이름으로 복사한다
import { execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';

const PATCHES = { 'skia-video.patch': '@azzapp+react-native-skia-video+1.0.0-rc.4.patch' };
const dir = 'node_modules/.patches';

rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
for (const [file, name] of Object.entries(PATCHES)) copyFileSync(`patches/${file}`, `${dir}/${name}`);
execSync(`npx patch-package --error-on-fail --patch-dir ${dir}`, { stdio: 'inherit' });
