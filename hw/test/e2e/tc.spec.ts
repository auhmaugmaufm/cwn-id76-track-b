import { test, expect, type Page, type Browser, type BrowserContext, type Video } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3430';
const KEY = process.env.TEST_KEY || 'hw-test-key';
const PASS = 'Hw-test-pass';
const PLAN = path.resolve(__dirname, '..', 'TEST-PLAN.md');
const REAL = path.resolve(__dirname, '..', 'fixtures', 'real');
const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
type Row = Record<string, string>;
const contexts: BrowserContext[] = [];
const videos: Video[] = [];
const fixture = (name: string) => fs.readFileSync(path.join(REAL, name), 'utf8').trimEnd();
const lines = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p} ${i + 1}`);
const api = async (url: string, body?: unknown, key = true) => fetch(`${BASE}${url}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { 'X-Test-Key': KEY } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
async function reset(base = BASE) { const r = await fetch(`${base}/api/test/reset`, { method: 'POST', headers: { 'X-Test-Key': KEY } }); expect(r.status).toBe(200); }
async function pause(paused: boolean) { const r = await api('/api/test/dispatcher', { paused }); expect(r.status).toBe(200); }
async function login(browser: Browser, user = 'staff1', password = PASS, base = BASE) {
  const context = await browser.newContext({ baseURL: base, viewport: { width: 960, height: 720 }, recordVideo: { dir: test.info().outputDir, size: { width: 960, height: 720 } } });
  contexts.push(context);
  const p = await context.newPage(); if (p.video()) videos.push(p.video()!);
  await p.goto('/login'); await p.getByTestId('login-username').fill(user); await p.getByTestId('login-password').fill(password); await p.getByTestId('login-submit').click();
  if (password === PASS) await p.waitForURL(u => !u.pathname.startsWith('/login'));
  return p;
}
test.afterEach(async ({}, info) => {
  for (const context of contexts.splice(0)) await context.close().catch(() => {});
  for (const video of videos.splice(0)) {
    try { const file = await video.path(); if (fs.existsSync(file)) await info.attach('video', { path: file, contentType: 'video/webm' }); } catch { /* page may have been closed before recording started */ }
  }
});
async function submit(p: Page, text: string[], urgent = false) {
  await p.goto('/submit'); await p.getByTestId('submit-text').fill(text.join('\n')); if (urgent) await p.getByTestId('submit-urgent').check();
  const response = p.waitForResponse(r => r.url().includes('/api/submit') && r.request().method() === 'POST');
  await p.getByTestId('submit-send').click(); const res = await response;
  return { status: res.status(), retry: res.headers()['retry-after'] ?? '', error: (await p.getByTestId('submit-error').textContent() ?? '').trim() };
}
async function rows(p: Page): Promise<Row[]> { await p.goto('/results'); return p.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-testid="result-row"]')].map(e => ({ ...e.dataset, id: (e.querySelector('a')?.getAttribute('href') || '').split('/').pop() || '' }) as Row)); }
async function waitRows(p: Page, n: number, timeout = 120_000): Promise<Row[]> {
  let out: Row[] = []; await expect.poll(async () => { out = await rows(p); return out.filter(r => FINAL.includes(r.status || '')).length; }, { timeout, intervals: [100, 250, 500, 1000] }).toBeGreaterThanOrEqual(n); return out;
}
async function sendFinal(p: Page, text: string[], statuses: string[], urgent = false) { const r = await submit(p, text, urgent); expect(r.status, r.error).toBe(201); const got = await waitRows(p, text.length); for (let i = 0; i < statuses.length; i++) expect(got.find(x => x.item === String(i + 1))?.status).toBe(statuses[i]); return got; }
async function override(p: Page, row: ReturnType<Page['locator']>, status: string, reason: string) { await row.getByTestId('override-open').click(); await p.getByTestId('override-status').selectOption(status); await p.getByTestId('override-reason').fill(reason); await p.getByTestId('override-submit').click(); }
const plan = fs.readFileSync(PLAN, 'utf8').split('## 3. รายการ Test Case')[1].split('## 4. Traceability')[0];
const cases = [...plan.matchAll(/^\| (TC-[A-Z0-9-]+) \| ([^|]+) \|/gm)].map(m => [m[1], m[2].trim()] as const);

for (const [id, title] of cases) test(`${id} ${title}`, async ({ browser, request }) => {
  await reset();
  const p = await login(browser);
  const single: Record<string, [string, string]> = {
    'TC-R1-1': [fixture('refund-warn.txt'), 'WARN'], 'TC-R1-2': [fixture('refund-alert.txt'), 'ALERT'], 'TC-R1-3': ['[[REFUND:76:120]] refund please', 'ALERT'],
    'TC-R1-4': ['[[CANCEL:75:120]] cancel fee please', 'ALERT'], 'TC-R1-5': ['[[PAYMENT:75:120]] payment failed', 'ALERT'], 'TC-R1-6': ['[[REFUND:60:120]] refund please', 'WARN'],
    'TC-R2-1': ['[[ORDER:59:120]] where is it', 'WARN'], 'TC-R2-2': ['[[ORDER:60:120]] where is it', 'OK'], 'TC-R2-3': ['[[ORDER:61:120]] where is it', 'OK'],
    'TC-R3-1': ['[[ORDER:90:19]] where is it', 'WARN'], 'TC-R3-2': ['[[ORDER:90:20]] where is it', 'OK'], 'TC-R3-3': ['[[ORDER:90:21]] where is it', 'OK'],
    'TC-R4-1': ['help', 'INVALID'], 'TC-R4-2': ['helps', 'OK'], 'TC-R4-3': ['help!!', 'OK'], 'TC-R4-4': ['[[BILLING:90:120]] refund please', 'INVALID'], 'TC-R4-5': ['   helps   ', 'OK'],
    'TC-PRI-1': ['[[PAYMENT:90:10]] card declined', 'ALERT'], 'TC-PRI-2': ['[[REFUND:90:120]] hi', 'INVALID'],
  };
  if (single[id]) { const [text, status] = single[id]; await sendFinal(p, [text], [status]); }
  else switch (id) {
    case 'TC-SSE-1': {
      await pause(true); const r = await submit(p, ['[[ORDER:90:120]] where is it']); expect(r.status).toBe(201); await p.goto('/results'); const row = p.getByTestId('result-row').first(); const item = await row.getAttribute('data-item'); await row.locator('a').first().click(); await p.waitForURL(/\/items\//); const draft = p.getByTestId('reply-draft');
      const lengths: number[] = []; const sampler = p.evaluate(async () => { const vals: number[] = []; for (let i=0;i<80;i++){ vals.push((document.querySelector<HTMLElement>('[data-testid="reply-draft"]')?.textContent||'').length); await new Promise(r=>setTimeout(r,50)); } return vals; });
      await pause(false); const vals = await sampler; for (let i=1;i<vals.length;i++) if (vals[i] > vals[i-1]) lengths.push(vals[i]); expect(lengths.length).toBeGreaterThanOrEqual(3);
      await expect(draft).toHaveAttribute('data-ttft-ms', /^[1-9]\d*$/, { timeout: 30000 }); await expect(p.locator('body')).toContainText(/ORDER|order/); await expect(p.locator('body')).toContainText(/cancel_order/); await expect(p.locator('body')).toContainText(/90/); await expect.poll(async () => (await rows(p)).find(x => x.item === item)?.status, { timeout: 30000 }).toBe('OK'); break;
    }
    case 'TC-G1-1': { const r=await submit(p,[]); expect(r.error).not.toBe(''); expect(await rows(p)).toHaveLength(0); break; }
    case 'TC-G1-2': case 'TC-G1-4': { const n=id.endsWith('2')?30:29; const r=await submit(p,lines('order status',n)); expect(r.status).toBe(201); const got=await waitRows(p,n); expect(got).toHaveLength(n); expect(got.map(x=>Number(x.item)).sort((a,b)=>a-b)).toEqual(Array.from({length:n},(_,i)=>i+1)); expect(got.every(x=>x.unit==='U1')).toBeTruthy(); break; }
    case 'TC-G1-3': { const r=await submit(p,lines('order status',31)); expect(r.error).not.toBe(''); expect(await rows(p)).toHaveLength(0); break; }
    case 'TC-G2-1': { expect((await submit(p,['a'.repeat(500)])).status).toBe(201); expect((await waitRows(p,1))[0].item).toBe('1'); break; }
    case 'TC-G2-2': { const r=await submit(p,['a'.repeat(501),'valid first','valid third']); expect(r.error).not.toBe(''); expect(await rows(p)).toHaveLength(0); break; }
    case 'TC-G2-3': { expect((await submit(p,['first','','third'])).error).not.toBe(''); expect(await rows(p)).toHaveLength(0); break; }
    case 'TC-G2-4': { await sendFinal(p,[`[[ORDER:90:120]] ${'a'.repeat(500)}`],['OK']); break; }
    case 'TC-G2-5': { await submit(p,['ก'.repeat(500)]); await waitRows(p,1); expect((await submit(p,['ก'.repeat(501)])).error).not.toBe(''); expect(await rows(p)).toHaveLength(1); break; }
    case 'TC-G2-6': await sendFinal(p,['a'],['INVALID']); break;
    case 'TC-G3-1': case 'TC-G3-2': { const n=id.endsWith('1')?4:5; const got=await sendFinal(p,lines('urgent',n),Array(n).fill('OK'),true); expect(got.map(x=>x.item).sort()).toEqual(Array.from({length:n},(_,i)=>String(i+1))); expect(got.every(x=>x.urgent==='true')).toBeTruthy(); break; }
    case 'TC-G3-3': { expect((await submit(p,lines('urgent',6),true)).error).not.toBe(''); expect(await rows(p)).toHaveLength(0); break; }
    case 'TC-OUT-1': { await pause(true); expect((await submit(p,['[[ORDER:59:120]] where is it','where is it too'])).status).toBe(201); let got=await rows(p); expect(got).toHaveLength(2); expect(got.every(x=>x.status==='QUEUED'&&x.unit==='U1')).toBeTruthy(); expect(got.map(x=>x.item).sort()).toEqual(['1','2']); await pause(false); got=await waitRows(p,2); expect(got.find(x=>x.item==='1')?.status).toBe('WARN'); expect(got.find(x=>x.item==='2')?.status).toBe('OK'); break; }
    case 'TC-G4-1': { await pause(true); await submit(p,lines('normal',10)); await submit(p,lines('urgent a',5),true); await submit(p,lines('urgent b',5),true); await pause(false); const got=(await waitRows(p,20)).sort((a,b)=>Number(a.seq)-Number(b.seq)); const baseId=Math.min(...got.map(x=>Number(x.id))); const seq = new Map(got.map(x=>[Number(x.id)-baseId,Number(x.seq)])); const expected: Record<number,number>={10:1,11:2,12:3,13:4,0:5,14:6,15:7,16:8,17:9,1:10,18:11,19:12}; for(let i=2;i<=9;i++) expected[i]=i+11; for(const [k,v] of Object.entries(expected)) expect(seq.get(Number(k))).toBe(v); expect(got.filter(x=>x.urgent==='true').every(x=>Number(x.seq)<Number(got.find(y=>Number(y.id)-baseId===2)?.seq))).toBeTruthy(); break; }
    case 'TC-G4-2': { await pause(true); await submit(p,lines('urgent c',5),true); await pause(false); const got=(await waitRows(p,5)).sort((a,b)=>Number(a.seq)-Number(b.seq)); expect(got.map(x=>Number(x.seq))).toEqual([1,2,3,4,5]); break; }
    case 'TC-G5-1': { await submit(p,[fixture('fail2.txt'),fixture('poison.txt'),fixture('plain-order.txt')]); const got=await waitRows(p,3,60000); expect(got.find(x=>x.item==='1')).toMatchObject({status:'OK',attempts:'3'}); expect(got.find(x=>x.item==='2')).toMatchObject({status:'ERROR',attempts:'3'}); expect(got.find(x=>x.item==='3')).toMatchObject({status:'OK',attempts:'1'}); break; }
    case 'TC-G5-2': { const script = String.raw`import importlib.util,json
from pathlib import Path
from unittest.mock import patch
modpath=Path('app/ai/eval/run_eval.py').resolve()
spec=importlib.util.spec_from_file_location('run_eval',modpath); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
class Response:
 status_code=200
 headers={'X-Request-Id':'stub','X-Upstream':'stub'}
 def __init__(self,text): self.text=text
 def json(self): return {'choices':[{'message':{'content':self.text}}], 'usage':{'completion_tokens':2}}
cases=['not json','{}',json.dumps({'intent':'cancel_order','reply':'x'}),json.dumps({'category':'ORDER','reply':'x'})]
for text in cases:
 with patch.object(m.requests,'post',return_value=Response(text)):
  out=m.predict({'id':'1'},'text','baseline','tag','key','http://stub')
  assert out['status']==200 and out['raw']['text']==text and out['answer'] is None and out['error']=='bad_json',out
print('4 malformed completed responses -> answer=null, bad_json')`; execFileSync('python3',['-c',script],{cwd:path.resolve(__dirname,'../..'),stdio:'pipe'}); break; }
    case 'TC-G6-1': case 'TC-G6-2': case 'TC-G6-3': case 'TC-G6-4': case 'TC-G6-5': { await pause(true); for(let i=0;i<6;i++) expect((await submit(p,lines(`order block${i}`,30))).status).toBe(201); expect((await submit(p,lines('order tail',19))).status).toBe(201);
      if(id==='TC-G6-2'){ expect((await submit(p,['order edge200'])).status).toBe(201); const r=await submit(p,['order over201']); expect(r.status).toBe(429); expect(r.retry).toBe('60'); expect(r.error).not.toBe(''); }
      if(id==='TC-G6-3'){ expect((await submit(p,lines('order edge200',1))).status).toBe(201); expect((await submit(p,['urgent exception'],true)).status).toBe(201); }
      if(id==='TC-G6-4'||id==='TC-G6-5'){ expect((await submit(p,['order edge200'])).status).toBe(201); for(const [n,retry] of [[9,'120'],[17,'180']] as const) { const r=await submit(p,lines(`order overflow${n}`,n)); expect(r.status).toBe(429); expect(r.retry).toBe(retry); } }
      break; }
    case 'TC-G7-1': await sendFinal(p,['[[PAYMENT:90:10]] card declined','[[REFUND:90:120]] hi','[[BILLING:90:120]] refund please'],['ALERT','INVALID','INVALID']); break;
    case 'TC-G8-1': case 'TC-G8-2': case 'TC-G8-3': case 'TC-G8-4': { await sendFinal(p,['[[ORDER:59:120]] where is it'],['WARN']); const rev=await login(browser,'reviewer1'); const row=rev.locator('[data-testid="result-row"][data-item="1"]'); const reason=id==='TC-G8-1'?'abcdefghi':'abcdefghij'; await override(rev,row,'OK',reason); if(id==='TC-G8-1') await expect(rev.getByTestId('override-error')).not.toBeEmpty(); else { await expect.poll(async()=>{const r=await rows(rev);return r[0]?.status}).toBe('OK'); const current=rev.locator('[data-testid="result-row"][data-item="1"]'); await expect(current).toHaveAttribute('data-original-status','WARN'); if(id==='TC-G8-3'||id==='TC-G8-4'){ await override(rev,current,'ALERT','abcdefghijk'); await expect.poll(async()=>(await rows(rev))[0]?.status).toBe('ALERT'); await expect(rev.locator('[data-testid="result-row"][data-item="1"]')).toHaveAttribute('data-original-status','WARN'); } if(id==='TC-G8-4'){ const c=execFileSync('docker',['compose','exec','-T','db','psql','-U','supporttriage','-d','supporttriage','-Atc','select count(*) from overrides'],{cwd:path.resolve(__dirname,'../../app'),encoding:'utf8'}).trim(); expect(Number(c)).toBe(2); } } break; }
    case 'TC-G9-1': case 'TC-G9-2': case 'TC-G9-3': case 'TC-G9-4': case 'TC-G11-1': { const staff=id==='TC-G9-1'||id==='TC-G9-2'||id==='TC-G11-1'?await login(browser,'staff2'):p; let texts:string[]; if(id==='TC-G9-3') texts=['help']; else if(id==='TC-G9-4') texts=['[[ORDER:90:120]] where is it 1','[[ORDER:90:120]] where is it 2','[[ORDER:59:120]] where is it 3']; else texts=[...lines('[[ORDER:60:120]] where is it',6),...lines('[[ORDER:59:120]] where is it',4)]; await submit(staff,texts); await waitRows(staff,texts.length); if(id==='TC-G9-3') await pause(true); const rev=await login(browser,'reviewer1'); if(id==='TC-G9-2'){ await rev.goto('/results'); const ok=rev.locator('[data-testid="result-row"][data-unit="U2"][data-status="OK"]').first(); await override(rev,ok,'WARN','แก้ผลเพื่อทดสอบรายงาน'); await expect(rev.locator('[data-testid="result-row"][data-unit="U2"][data-status="OK"]')).toHaveCount(5); }
      await rev.goto('/report'); const unit=id==='TC-G9-1'||id==='TC-G9-2'||id==='TC-G11-1'?'U2':'U1'; const rr=rev.locator(`[data-testid="report-row"][data-unit="${unit}"]`); if(id==='TC-G9-1'||id==='TC-G11-1'){await expect(rr).toHaveAttribute('data-total','10');await expect(rr).toHaveAttribute('data-n-ok','6');await expect(rr).toHaveAttribute('data-n-warn','4');await expect(rr).toHaveAttribute('data-ok-rate','60.0');await expect(rr).toHaveAttribute('data-alert','none');} if(id==='TC-G9-2'){await expect(rr).toHaveAttribute('data-n-ok','5');await expect(rr).toHaveAttribute('data-n-warn','5');await expect(rr).toHaveAttribute('data-ok-rate','50.0');await expect(rr).toHaveAttribute('data-alert','red');} if(id==='TC-G9-3'){await expect(rr).toHaveAttribute('data-ok-rate','NA');await expect(rr).toHaveAttribute('data-alert','none');await expect(rr).toHaveAttribute('data-total','1');} if(id==='TC-G9-4'){await expect(rr).toHaveAttribute('data-total','3');await expect(rr).toHaveAttribute('data-n-ok','2');await expect(rr).toHaveAttribute('data-n-warn','1');await expect(rr).toHaveAttribute('data-ok-rate','66.7');} if(id==='TC-G11-1'){const [dl]=await Promise.all([rev.waitForEvent('download'),rev.getByTestId('report-export-csv').click()]);const csv=fs.readFileSync((await dl.path())!,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/);expect(csv[0]).toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate');const h=csv[0].split(',');const data=csv.map(x=>x.split(',')).find(x=>x[h.indexOf('unit')]==='U2')!; for(const [key,attr] of [['total','data-total'],['ok','data-n-ok'],['warn','data-n-warn'],['alert','data-n-alert'],['invalid','data-n-invalid'],['error','data-n-error'],['ok_rate','data-ok-rate']]) expect(data[h.indexOf(key)]).toBe(await rr.getAttribute(attr));} break; }
    case 'TC-G10-1': { execFileSync('npm',['test','--','--run','tests/report.test.ts'],{cwd:path.resolve(__dirname,'../../app/web'),stdio:'pipe'}); break; }
    case 'TC-G12-1': { await submit(p,['where is it']); await waitRows(p,1); const other=await login(browser,'staff2'); expect(await rows(other)).toHaveLength(0); break; }
    case 'TC-G12-2': { const adm=await login(browser,'admin1'); await adm.goto('/submit'); expect(await adm.evaluate(async()=>{const f=new FormData();f.append('lines','where is it');return (await fetch('/api/submit',{method:'POST',body:f})).status})).toBe(403); expect(await adm.evaluate(async()=> (await fetch('/api/items/1/override',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({status:'WARN',reason:'admin cannot edit'})})).status)).toBe(403); break; }
    case 'TC-G12-3': { const res=await p.goto('/telemetry'); expect(res?.status()===403||new URL(p.url()).pathname.startsWith('/login')).toBeTruthy(); break; }
    case 'TC-G12-4': { await submit(p,['where is it']);const s2=await login(browser,'staff2');await submit(s2,['where is it']);await waitRows(s2,1);const rev=await login(browser,'reviewer1');const got=await rows(rev);expect(got.map(x=>x.unit).sort()).toEqual(['U1','U2']);break; }
    case 'TC-G12-5': { const anon=await request.get(`${BASE}/results`,{maxRedirects:0});expect([302,303,307,308,401,403]).toContain(anon.status());const post=await request.post(`${BASE}/api/submit`,{data:{lines:['where is it'],urgent:false}});expect([401,403]).toContain(post.status());break; }
    case 'TC-G12-6': { await submit(p,['where is it']);const got=await waitRows(p,1);await p.goto('/results');await expect(p.getByTestId('override-open')).toHaveCount(0);const over=await p.request.post(`${BASE}/api/items/${got[0].id}/override`,{data:{status:'WARN',reason:'staff forbidden'}});expect([401,403]).toContain(over.status());const res=await p.goto('/report');expect(res?.status()===403||new URL(p.url()).pathname.startsWith('/login')).toBeTruthy();break; }
    case 'TC-LB-1': { await submit(p,Array(30).fill(fixture('plain-order.txt')));await waitRows(p,30);const adm=await login(browser,'admin1');await adm.goto('/telemetry');const us=await adm.getByTestId('upstream-row').evaluateAll(es=>es.map(e=>(e as HTMLElement).dataset));expect(us.filter(x=>Number(x.count)>0)).toHaveLength(2);break; }
    case 'TC-LB-2': { test.skip(process.env.SKIP_DOCKER==='1','SKIP_DOCKER=1');const app=path.resolve(__dirname,'../../app');execFileSync('docker',['compose','stop','mock-ai-1'],{cwd:app});try{await p.waitForTimeout(10000);await submit(p,Array(20).fill(fixture('plain-order.txt')));const got=await waitRows(p,20,120000);expect(got.filter(x=>x.status==='ERROR')).toHaveLength(0);}finally{execFileSync('docker',['compose','start','mock-ai-1'],{cwd:app});await p.waitForTimeout(35000);}break; }
    case 'TC-FR01-1': {const ck=(await p.context().cookies()).find(x=>x.name==='supporttriage_session'||x.name.includes('session'));expect(ck?.httpOnly).toBeTruthy();break;}
    case 'TC-FR01-2': {const q=await login(browser,'staff1','wrong-password');await expect(q.getByTestId('login-error')).not.toBeEmpty();expect((await q.context().cookies()).some(x=>x.name.includes('session'))).toBeFalsy();break;}
    case 'TC-FR09-1': {await submit(p,Array(30).fill(fixture('plain-order.txt')));await waitRows(p,30);const adm=await login(browser,'admin1');await adm.goto('/telemetry');await expect(adm.getByTestId('telemetry-pending')).toBeVisible();await expect(adm.getByTestId('upstream-row')).toHaveCount(2);await expect(adm.locator('body')).not.toContainText('where is it');break;}
    case 'TC-FR11-1': {const health=await request.get(`${BASE}/api/health`);expect(health.status()).toBe(200);expect(await health.json()).toEqual({status:'ok'});for(const route of ['/login','/submit','/results','/report','/telemetry']){await p.goto(route);await expect(p.getByTestId('build-stamp')).toBeVisible();const txt=await p.getByTestId('build-stamp').textContent();expect(txt).toMatch(/\S+/);}break;}
    case 'TC-FR06-1': {for(let b=0;b<10;b++){expect((await submit(p,lines(`order batch${b}`,30))).status).toBe(201);await expect.poll(async()=>(await rows(p)).filter(x=>FINAL.includes(x.status||'')).length,{timeout:60000}).toBe((b+1)*30);}const got=await rows(p);expect(got).toHaveLength(300);for(const k of ['item','unit','urgent','status','originalStatus','seq','attempts','upstream','requestId'])expect(got[0]).toHaveProperty(k);expect(Number(got[0].id)).toBeGreaterThan(Number(got[1].id));break;}
    case 'TC-NFR-4': {const start=Date.now();await submit(p,Array(30).fill(fixture('plain-order.txt')));await waitRows(p,30,60000);expect(Date.now()-start).toBeLessThan(60000);break;}
    case 'TC-BUG-1': {const base=process.env.BUG_BASE_URL;if(!base)test.skip(true,'BUG_BASE_URL not configured for BUG_MODE=1 instance');else{await reset(base);const q=await login(browser,'staff1',PASS,base);const sample=[['[[REFUND:74:120]] refund please','WARN'],['[[REFUND:75:120]] refund please','ALERT'],['[[ORDER:59:120]] where is it','WARN'],['help','INVALID'] ] as const;let wrong=0;for(const [text,want] of sample){await submit(q,[text]);const got=await waitRows(q,1);if(got[0]?.status!==want)wrong++;}expect(wrong).toBeGreaterThanOrEqual(3);}break;}
    case 'TC-ML-1': {const crypto=require('crypto');const seed=parseInt(crypto.createHash('sha256').update('g4jy8geud7qr').digest('hex').slice(0,8),16);expect(seed).toBe(1313586036);const res=path.resolve(__dirname,'../../results/train');const cfg=JSON.parse(fs.readFileSync(path.join(res,'train-config.json'),'utf8'));expect(cfg.seed).toBe(1313586036);const split=JSON.parse(fs.readFileSync(path.join(res,'split.json'),'utf8'));expect(split.train).toHaveLength(8000);expect(split.val).toHaveLength(800);const ids=(a:any[])=>a.map(x=>typeof x==='object'?x.id:x);expect(ids(split.train).every((n:number)=>n%10!==9)&&ids(split.val).every((n:number)=>n%10===8)).toBeTruthy();break;}
    case 'TC-ML-2': {const sv=path.resolve(__dirname,'../../results/serving');const sum=JSON.parse(fs.readFileSync(path.join(sv,'summary.json'),'utf8'));for(const c of ['c1','c2','c3'])expect(typeof sum.capacity[c]).toBe('number');expect(sum.capacity.c2).toBeGreaterThanOrEqual(sum.capacity.c1);expect(sum.capacity.c3).toBeGreaterThanOrEqual(sum.capacity.c2);const tl=JSON.parse(fs.readFileSync(path.join(sv,'failover_timeline.json'),'utf8'));expect(tl.stop_utc).toBeTruthy();expect(tl.stopped_upstreams).toContain('127.0.0.1:8002');break;}
    default: throw new Error(`No implementation for ${id}`);
  }
  await p.context().close();
});
