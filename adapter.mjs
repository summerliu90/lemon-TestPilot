import { routesBySkill } from './harness-routes.mjs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

function loadHarnessEnv() {
  const file = new URL('./.env.harness', import.meta.url);
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadHarnessEnv();

const PORT = Number(process.env.ADAPTER_PORT || 4310);
const PROFILE = process.env.HARNESS_PROVIDER === 'third-party' ? 'headless-third-party' : 'headless';
const NPM = process.env.HARNESS_NPM || 'npm';
const PACKAGE = '@deepseek-ai/dsh@0.2.2-rc.5';

const send = (res, status, data) => {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
};
const body = req => new Promise((resolve, reject) => {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(e); } });
  req.on('error', reject);
});
const prompt = (skill, input) => [
  '/' + skill, '', '请使用上述正式插件处理以下任务，仅返回合法 JSON 对象，不要 Markdown 围栏。',
  JSON.stringify(input)
].join('\n');

function runHarness(skill, input) {
  return new Promise(resolve => {
    const child = spawn(NPM, ['exec','--yes','--package=' + PACKAGE,'--','dsh','--profile',PROFILE,'--json','-'],
      {cwd: process.cwd(), env: process.env, stdio:['pipe','pipe','pipe']});
    let out = '', err = '';
    const timer = setTimeout(() => { child.kill(); resolve({ok:false,error:'HARNESS_TIMEOUT'}); }, 300000);
    child.stdout.on('data', c => out += c);
    child.stderr.on('data', c => err += c);
    child.on('error', e => { clearTimeout(timer); resolve({ok:false,error:e.message}); });
    child.on('close', code => {
      clearTimeout(timer);
      const events = out.split(/\r?\n/).filter(Boolean).map(x => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
      const final = [...events].reverse().find(x => x.type === 'final');
      if (code !== 0 || !final) return resolve({ok:false,error:'HARNESS_FAILED',stderr:err});
      try { resolve({ok:true,result:JSON.parse(final.text),session_id:final.sessionId || events.find(x => x.type === 'session')?.sessionId}); }
      catch { resolve({ok:false,error:'HARNESS_FINAL_NOT_JSON',stderr:err}); }
    });
    child.stdin.end(prompt(skill, input));
  });
}

http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health')
    return send(res, 200, {ok:true, skills:[...routesBySkill.keys()], executor:'harness-headless', harness_provider:process.env.HARNESS_PROVIDER, harness_profile:PROFILE});
  if (req.method === 'POST' && req.url === '/invoke-skill') {
    try {
      const input = await body(req);
      const skill = input.skill || 'lemon-bug-analyser';
      if (!routesBySkill.has(skill)) return send(res, 400, {error:'未支持的插件'});
      const x = await runHarness(skill, input.input || input);
      if (!x.ok) return send(res, 502, {status:'failed', source:'testpilot-harness', error:x.error});
      return send(res, 200, {status:'completed', source:'testpilot-harness', skill, result:x.result, harness_session_id:x.session_id, harness_provider:process.env.HARNESS_PROVIDER, harness_profile:PROFILE});
    } catch (e) { return send(res, 400, {status:'invalid_request', error:e.message}); }
  }
  send(res, 404, {error:'NOT_FOUND'});
}).listen(PORT, '127.0.0.1', () => console.log('Adapter running at http://127.0.0.1:' + PORT + ' (executor: harness-headless)'));
