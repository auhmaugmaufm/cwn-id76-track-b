import { session, submit, rows, waitFinal, emit, fixtureText } from './common.mjs';
const { browser, page } = await session();
try {
  const cases = [
    ['G1-empty', [], false], ['G1-29', Array.from({length:29},(_,i)=>`order status ${i+1}`),false],
    ['G1-30',Array.from({length:30},(_,i)=>`order status ${i+1}`),false], ['G1-31',Array.from({length:31},(_,i)=>`order status ${i+1}`),false],
    ['G2-500','a'.repeat(500).split('\n'),false], ['G2-501-atomic',['valid one','a'.repeat(501),'valid three'],false],
    ['G2-blank-middle',['valid one','','valid two'],false], ['G2-prefix-excluded',[`[[ORDER:90:120]] ${'a'.repeat(500)}`],false],
    ['G2-thai-500',[(await fixtureText('thai-500.txt')).trimEnd()],false], ['G2-thai-501',['ก'.repeat(501)],false],
    ['G3-urgent-4',['urgent '.repeat(2)+'one','urgent two','urgent three','urgent four'],true],
    ['G3-urgent-5',Array.from({length:5},(_,i)=>`urgent ${i+1}`),true], ['G3-urgent-6',Array.from({length:6},(_,i)=>`urgent ${i+1}`),true],
  ];
  for (const [step, lines, urgent] of cases) {
    const before = (await rows(page)).length;
    const response = await submit(page, lines, urgent);
    const current = await waitFinal(page, lines.length ? 60000 : 1000);
    emit(step,{count:lines.length,urgent,first:lines[0]?.slice(0,40)}, { ...response, before, rows:current.slice(0, Math.max(40,lines.length)), count:current.length });
  }
} finally { await browser.close(); }
