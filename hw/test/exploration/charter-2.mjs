import { session, submit, rows, waitFinal, emit, testApi, fixtureText } from './common.mjs';
const { browser, page } = await session();
try {
  const reset = async (step) => emit(`${step}-reset`,{},await testApi(page,'reset',{}));
  const dispatcher = async (paused,step) => emit(`${step}-dispatcher`,{paused},await testApi(page,'dispatcher',{paused}));
  await reset('G4'); await dispatcher(true,'G4');
  await submit(page,Array.from({length:10},(_,i)=>`normal ${i+1}`));
  await submit(page,Array.from({length:5},(_,i)=>`urgent a${i+1}`),true);
  await submit(page,Array.from({length:5},(_,i)=>`urgent b${i+1}`),true);
  await dispatcher(false,'G4'); const ordered=await waitFinal(page); emit('G4-urgent-fairness',{},ordered);
  await reset('G4-only'); await dispatcher(true,'G4-only'); await submit(page,Array.from({length:5},(_,i)=>`only urgent ${i+1}`),true); await dispatcher(false,'G4-only'); emit('G4-only-urgent',{},await waitFinal(page));
  await reset('G5'); emit('G5-retry-cases',{lines:['order fail2 check','order poison check','where is it']},{submit:await submit(page,[(await fixtureText('fail2.txt')).trim(),(await fixtureText('poison.txt')).trim(),'where is it']),rows:await waitFinal(page)});
  await reset('G6'); await dispatcher(true,'G6');
  for(let i=0;i<6;i++) emit(`G6-fill-${i+1}`,{n:30},await submit(page,Array.from({length:30},(_,j)=>`queue ${i*30+j+1}`)));
  emit('G6-fill-199',{n:19},await submit(page,Array.from({length:19},(_,i)=>`queue ${180+i+1}`)));
  emit('G6-at-200',{n:1},await submit(page,['queue 200']));
  emit('G6-over-201',{n:1},await submit(page,['queue 201']));
  emit('G6-urgent-exempt',{n:1},await submit(page,['urgent exempt'],true));
  emit('G6-retry-after-120-180',{n:[9,17]}, {nine:await submit(page,Array.from({length:9},(_,i)=>`over 9 ${i}`)), seventeen:await submit(page,Array.from({length:17},(_,i)=>`over 17 ${i}`))});
} finally { await browser.close(); }
