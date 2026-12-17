import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn, spawnSync } from 'child_process';

import {
  applyFills,
  buildFillPrompt,
  nextRunNumber,
  parseFillResponse,
  validateFills,
} from '../src/template/slots';
import type { Brief, FillItem, PhotoCandidate, Template } from '../src/template/types';

const SAMPLES = path.resolve(__dirname, '../src/template/samples');
const OUTPUT_ROOT = path.resolve(__dirname, '../../output/P003');

const CLAUDE_CMD =
  'claude -p --model claude-sonnet-5-5 --output-format json --tools "" --setting-sources "" ' +
  '--strict-mcp-config --disable-slash-commands --no-session-persistence';

class Failure extends Error {
  constructor(
    readonly exitCode: number,
    message: string,
  ) {
    super(message);
  }
}

const readJson = (file: string): any => JSON.parse(fs.readFileSync(path.join(SAMPLES, file), 'utf8'));

function killTree(pid: number | undefined) {
  if (pid !== undefined) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
}

// CLI를 실행해 표준 출력을 돌려준다. 실패는 Failure(2)로 한 번만 던진다
function runCli(prompt: string): Promise<string> {
  const cmd = process.env.IKIT_CLAUDE_CMD || CLAUDE_CMD;
  const timeoutMs = Number(process.env.IKIT_CLAUDE_TIMEOUT_MS) || 120000;
  const child = spawn(cmd, { shell: true, cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });

  return new Promise((resolve, reject) => {
    let settled = false;
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (child.exitCode === null) killTree(child.pid);
      child.stdin.destroy();
      child.stdout.destroy();
      child.stderr.destroy();
      reject(new Failure(2, message));
    };
    const stderrText = () => {
      const text = Buffer.concat(stderr).toString('utf8').trim();
      return text ? `\nstderr: ${text.slice(0, 2000)}` : '';
    };

    const timer = setTimeout(
      () => fail(`CLI가 제한 시간(${timeoutMs}ms)을 넘어 끝나지 않았다${stderrText()}`),
      timeoutMs,
    );
    child.stdout.on('data', (d: Buffer) => stdout.push(d));
    child.stderr.on('data', (d: Buffer) => stderr.push(d));
    child.on('error', (e) => fail(`CLI를 실행하지 못했다: ${e.message}`));
    child.stdin.on('error', (e) => fail(`CLI 표준 입력에 쓰지 못했다: ${e.message}${stderrText()}`));
    child.on('close', (code) => {
      if (settled) return;
      if (code !== 0) {
        fail(`CLI가 비정상 종료했다. 종료 코드: ${code}${stderrText()}`);
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(Buffer.concat(stdout).toString('utf8'));
    });

    child.stdin.end(prompt, 'utf8');
  });
}

// CLI JSON 출력에서 응답과 모델 ID를 꺼낸다
function readCliOutput(raw: string): { result: string; models: string[] } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Failure(2, `CLI 출력이 JSON이 아니다: ${raw.trim().slice(0, 200)}`);
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    throw new Failure(2, `CLI 출력이 JSON 객체가 아니다: ${raw.trim().slice(0, 200)}`);
  }
  const out = json as Record<string, unknown>;
  if (out.is_error === true) {
    throw new Failure(2, `CLI가 오류를 돌려줬다(is_error true): ${JSON.stringify(out.result)}`);
  }
  if (typeof out.result !== 'string') {
    throw new Failure(2, `CLI 출력의 result가 문자열이 아니다: ${JSON.stringify(out.result)}`);
  }
  const usage = out.modelUsage;
  const models =
    typeof usage === 'object' && usage !== null && !Array.isArray(usage) ? Object.keys(usage) : [];
  if (models.length === 0) throw new Failure(2, 'CLI 출력의 modelUsage에 모델 ID가 없다');
  return { result: out.result, models };
}

function parseArgs(argv: string[]): { responseFile?: string } {
  const i = argv.indexOf('--response');
  if (i === -1) return {};
  const file = argv[i + 1];
  if (!file) throw new Failure(1, '--response 뒤에 파일 경로가 필요하다');
  return { responseFile: file };
}

async function main(runDir: string): Promise<void> {
  const write = (name: string, content: string) => fs.writeFileSync(path.join(runDir, name), content);

  const template: Template = readJson('story-template.json');
  const brief: Brief = readJson('brief.json');
  const candidates: PhotoCandidate[] = readJson('candidates.json');

  const prompt = buildFillPrompt(template, brief, candidates);
  write('prompt.txt', prompt);

  const { responseFile } = parseArgs(process.argv.slice(2));
  let response: string;
  if (responseFile) {
    try {
      response = fs.readFileSync(responseFile, 'utf8');
    } catch (e) {
      throw new Failure(1, `응답 파일을 읽지 못했다: ${(e as Error).message}`);
    }
  } else {
    const raw = await runCli(prompt);
    write('cli.json', raw);
    const { result, models } = readCliOutput(raw);
    write('model.txt', models.join('\n'));
    response = result;
  }
  write('response.txt', response);

  const parsed = parseFillResponse(response);
  if (!parsed.ok) throw new Failure(1, `응답을 읽지 못했다: ${parsed.error}`);

  const errors = validateFills(template, parsed.fills, candidates, brief);
  if (errors.length > 0) {
    throw new Failure(1, `검증 오류 ${errors.length}개\n${errors.map((e) => `- ${e}`).join('\n')}`);
  }

  write('filled.json', JSON.stringify(applyFills(template, parsed.fills as FillItem[]), null, 2));
  console.log(runDir);
}

fs.mkdirSync(OUTPUT_ROOT, { recursive: true });
const runDir = path.join(OUTPUT_ROOT, `run-${nextRunNumber(fs.readdirSync(OUTPUT_ROOT))}`);
fs.mkdirSync(runDir);

main(runDir).catch((e: unknown) => {
  if (!(e instanceof Failure)) throw e;
  fs.writeFileSync(path.join(runDir, 'error.txt'), e.message + '\n');
  console.error(e.message);
  process.exitCode = e.exitCode;
});
