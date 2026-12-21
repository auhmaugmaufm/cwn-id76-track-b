import { session, submit, rows, waitFinal, emit, testApi } from './common.mjs';
import { baseURL, fixtureText } from './common.mjs';
const { browser, page } = await session('staff1');
try {
  const relogin=async u=>{await page.context().clearCookies();await page.goto(`${baseURL}/login`,{waitUntil:'domcontentloaded'});await page.getByTestId('login-username').fill(u);await page.getByTestId('login-password').fill(process.env.WEB_PASSWORD);await page.getByTestId('login-submit').click();await page.waitForURL(x=>!x.pathname.startsWith('/login'),{timeout:15000});};
  const reset=async step=>emit(`${step}-reset`,{},await testApi(page,'reset',{}));
  await reset('G8');
  await submit(page,[(await fixtureText('plain-order.txt')).trim()]); await waitFinal(page);
  await relogin('reviewer1');
  await page.goto(`${baseURL}/results`,{waitUntil:'domcontentloaded'});
  const row=page.getByTestId('result-row').first(); await row.getByTestId('override-open').click().catch(async()=>page.getByTestId('override-open').first().click());
  for(const [step,reason] of [['G8-9','abcdefghi'],['G8-10','abcdefghij'],['G8-11','abcdefghijk']]){
    if(!(await page.getByTestId('override-reason').isVisible().catch(()=>false))) await page.getByTestId('override-open').first().click();
    await page.getByTestId('override-reason').fill(reason); await page.getByTestId('override-submit').click();
    emit(step,{reasonLength:[...reason].length},{error:await page.getByTestId('override-error').innerText().catch(()=>''),rows:await rows(page)});
  }
  for(const username of ['staff1','staff2','reviewer1','admin1']){
    await relogin(username);
    for(const route of ['/results','/report','/telemetry']){const response=await page.goto(`${baseURL}${route}`,{waitUntil:'domcontentloaded'});emit(`G12-${username}-${route}`,{username,route},{url:page.url(),httpStatus:response?.status()??null,rows:route==='/results'?await rows(page):undefined,pending:await page.getByTestId('telemetry-pending').innerText().catch(()=>null),upstreams:await page.getByTestId('upstream-row').evaluateAll(es=>es.map(e=>({upstream:e.getAttribute('data-upstream'),state:e.getAttribute('data-state'),count:e.getAttribute('data-count')}))).catch(()=>[])});}
  }
  await relogin('reviewer1');
  await page.goto(`${baseURL}/report`,{waitUntil:'domcontentloaded'});
  const report=await page.getByTestId('report-row').evaluateAll(es=>es.map(e=>({unit:e.getAttribute('data-unit'),rate:e.getAttribute('data-ok-rate'),alert:e.getAttribute('data-alert'),total:e.getAttribute('data-total')}))).catch(()=>[]);
  const health=await page.request.get(`${baseURL}/api/health`);emit('FR11-health',{path:'/api/health'},{status:health.status(),body:await health.text()});
  emit('G9-G11-report',{},{url:page.url(),report,buildStamp:await page.getByTestId('build-stamp').innerText().catch(()=>null)});
  const downloadPromise=page.waitForEvent('download').catch(()=>null);await page.getByTestId('report-export-csv').click().catch(()=>{});const download=await downloadPromise;
  emit('G11-csv',{},{suggestedFilename:download?.suggestedFilename()??null});
  await page.goto(`${baseURL}/telemetry`,{waitUntil:'domcontentloaded'}).catch(()=>{});emit('FR09-telemetry',{},{pending:await page.getByTestId('telemetry-pending').innerText().catch(()=>null),upstreams:await page.getByTestId('upstream-row').evaluateAll(es=>es.map(e=>({upstream:e.getAttribute('data-upstream'),state:e.getAttribute('data-state'),count:e.getAttribute('data-count')}))).catch(()=>[]),bodyText:(await page.locator('body').innerText().catch(()=>'' )).slice(0,1000)});
} finally { await browser.close(); }
