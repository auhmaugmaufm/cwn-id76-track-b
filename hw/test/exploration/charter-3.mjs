import { session, submit, rows, waitFinal, emit } from './common.mjs';
const { browser, page } = await session();
try {
  const cases=[
    ['TC-R1-1','[[REFUND:74:120]] refund please'],['TC-R1-2','[[REFUND:75:120]] refund please'],['TC-R1-3','[[REFUND:76:120]] refund please'],['TC-R1-4','[[CANCEL:75:120]] cancel fee please'],['TC-R1-5','[[PAYMENT:75:120]] payment failed'],['TC-R1-6','[[REFUND:60:120]] refund please'],
    ['TC-R2-1','[[ORDER:59:120]] where is it'],['TC-R2-2','[[ORDER:60:120]] where is it'],['TC-R2-3','[[ORDER:61:120]] where is it'],
    ['TC-R3-1','[[ORDER:90:19]] where is it'],['TC-R3-2','[[ORDER:90:20]] where is it'],['TC-R3-3','[[ORDER:90:21]] where is it'],
    ['TC-R4-1','help'],['TC-R4-2','helps'],['TC-R4-3','help!!'],['TC-R4-4','[[BILLING:90:120]] refund please'],['TC-R4-5','   helps   '],
    ['TC-PRI-1','[[PAYMENT:90:10]] card declined'],['TC-PRI-2','[[REFUND:90:120]] hi'],
  ];
  for(const [step,text] of cases){const res=await submit(page,[text]);const found=await waitFinal(page);emit(step,{text},{...res,rows:found.slice(0,1)});}
  const text='[[ORDER:90:120]] where is it'; await submit(page,[text]);
  const list=await waitFinal(page); const id=await page.getByTestId('result-row').first().evaluate(e=>e.getAttribute('data-id')||e.querySelector('a')?.getAttribute('href')?.split('/').pop());
  const path=id?`/items/${id}`:await page.getByTestId('result-row').first().locator('a').getAttribute('href');
  await page.goto(new URL(path, page.url()).href,{waitUntil:'domcontentloaded'});
  let prev='',increases=0, samples=[]; const deadline=Date.now()+20000;
  while(Date.now()<deadline){const val=await page.getByTestId('reply-draft').evaluate(e=>({text:e.textContent,ttft:e.getAttribute('data-ttft-ms')})).catch(()=>null);if(val){if(val.text.length>prev.length)increases++;prev=val.text;samples.push(val);}if(increases>=3)break;await page.waitForTimeout(50);}
  emit('TC-SSE-1',{text},{increases,samples:samples.slice(0,8),final:await rows(page)});
} finally { await browser.close(); }
