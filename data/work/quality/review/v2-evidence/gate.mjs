import {session,browser,words,log,wait} from './mobile.mjs'
const today=Math.floor(Date.now()/86400000)
const progress={v:1,words:Object.fromEntries(words.slice(0,150).map(w=>[w.id,[3,today+3,1,true]])),quests:13,lastDay:today,streak:{last:today,best:1,count:1},gates:[],settings:{speech:false,fresh:4}}
const {page,shot,tap,ready,board,playBoard,close,state}=await session({seed:654,progress})
await tap('#kp-start');await shot('92-map-gate',1200);await tap('#gq-go')
for(let i=0;i<4;i++){await ready();if(!i)await shot('93-gate-battle',250);await playBoard()}
await shot('94-card',2700)
for(const [i,ms] of [1500,1200,1300,1200,1300,1600].entries()){
  await page.touchscreen.tap(196,427);await wait(ms)
  log('gate step',[i,await page.locator('#view').getAttribute('class'),await page.locator('.gq-cinema-host').count()])
  if(await page.locator('#view.gq-ch2').count())break
  await shot('95-gate-'+i)
}
if(await page.locator('#view.gq-ch2').count()){await ready();await shot('96-arrival');await playBoard();await shot('97-arrival-result',3000)}
const p=await state()
log('gate saved',{gates:p.gates,quests:p.quests,count:Object.keys(p.words).length,words:Object.keys(p.words).slice(-3)})
await close()
await browser.close()
