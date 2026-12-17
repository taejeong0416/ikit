// IKIT_CLAUDE_CMD로 성공 경로를 시험하는 가짜 CLI
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = process.env.FAKE_OUT_DIR;
if (!outDir) {
  console.error('FAKE_OUT_DIR가 없다');
  process.exit(1);
}

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = Buffer.concat(chunks).toString('utf8');

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'stdin.txt'), input);
fs.writeFileSync(path.join(outDir, 'cwd.txt'), process.cwd());

const here = path.dirname(fileURLToPath(import.meta.url));
const result = fs.readFileSync(path.join(here, '../src/template/samples/response-example.txt'), 'utf8');
console.log(
  JSON.stringify({ type: 'result', is_error: false, result, modelUsage: { 'fake-model': {} } }),
);
