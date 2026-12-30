import { spawn } from 'node:child_process';
import { createHash, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

import { TASKS } from './prompt.mjs';

const MAX_BODY = 64 * 1024;
const MAX_RUNNING = 2;

export function askClaude(input, task = 'chat', { spec = TASKS[task], bin = process.env.CLAUDE_BIN || 'claude', model = process.env.CLAUDE_MODEL || 'claude-haiku-5-5', timeoutMs = 50000 } = {}) {
  const { schema, system } = spec;
  const args = [
    '-p', '--model', model, '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--system-prompt', system,
    '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd: os.tmpdir(), timeout: timeoutMs, killSignal: 'SIGKILL' });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.stdin.on('error', () => {});
    child.on('error', reject);
    child.on('close', (code) => {
      try {
        const { is_error, result, structured_output } = JSON.parse(out);
        if (is_error || !structured_output) throw new Error(String(result).slice(0, 300));
        resolve(structured_output);
      } catch (e) {
        reject(new Error(`Claude 종료 코드 ${code}: ${e.message} ${err.slice(0, 300)}`));
      }
    });
    child.stdin.end(JSON.stringify(input));
  });
}

const digest = (text) => createHash('sha256').update(text).digest();

export function createRelay({ key, ask = askClaude }) {
  if (!key || key.length < 24) throw new Error('RELAY_KEY는 24자 이상이어야 한다');
  const expected = digest(`Bearer ${key}`);
  let running = 0;
  return http.createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true });
    if (!timingSafeEqual(digest(req.headers.authorization ?? ''), expected)) return send(401, { error: 'key' });
    const task = (req.url ?? '').slice(1);
    if (req.method !== 'POST' || !Object.hasOwn(TASKS, task)) return send(404, { error: 'path' });
    if (running >= MAX_RUNNING) return send(429, { error: 'busy' });
    running += 1;
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > MAX_BODY) return send(413, { error: 'size' });
        chunks.push(chunk);
      }
      let input;
      try {
        input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return send(400, { error: 'json' });
      }
      if (TASKS[task].needs.some((name) => input?.[name] === undefined)) return send(400, { error: 'request' });
      send(200, await ask(input, task));
    } catch (e) {
      // 자막과 요청은 기록에 남기지 않는다
      console.error(new Date().toISOString(), task, e.message);
      if (!res.headersSent) send(502, { error: 'claude' });
    } finally {
      running -= 1;
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT) || 8787;
  createRelay({ key: process.env.RELAY_KEY }).listen(port, () => console.log(`relay ${port}`));
}
