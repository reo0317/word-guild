import {session,browser,words,log,wait} from './mobile.mjs'
for (const [width,height,reducedMotion] of [[375,667,'no-preference'],[320,568,'reduce']]){
 const {page,shot,start,board,answer,tap,state,close}=await session({width,height,reducedMotion,seed:736,speech:false})
 await start();await shot('73-short-'+width,150)
 log('geometry',await page.evaluate(()=>Object.fromEntries(['#gq-board','.gq-cell','.gq-clue','#gq-teach','.gq-coach','.gq-mon-body'].map(s=>{const e=document.querySelector(s);return [s,e.getBoundingClientRect().toJSON()]}))))
 await answer((await board()).ids[0]);await shot('74-first-'+width,200)
 await tap('#gq-quit');await shot('75-quit-'+width,1800)
 log('partial',{width,progress:await state()})
 await close()
}
const today=Math.floor(Date.now()/86400000)
const progress={v:1,words:Object.fromEntries(words.slice(0,150).map(w=>[w.id,[3,today+3,1,true]])),quests:13,lastDay:today,streak:{last:today,best:1,count:1},gates:[],settings:{speech:false,fresh:4}}
const {page,shot,tap,ready,board,playBoard,close,state}=await session({seed:654,progress})
await tap('#kp-start');await shot('76-map-gate',1200);await tap('#gq-go')
for(let i=0;i<4;i++){await ready();if(!i)await shot('77-gate-battle',250);await playBoard()}
await shot('78-card',2700)
for(const [i,ms] of [1500,1200,1300,1200,1300,1600].entries()){
  await page.touchscreen.tap(196,427);await wait(ms)
  log('gate step',[i,await page.locator('#view').getAttribute('class'),await page.locator('.gq-cinema-host').count()])
  if(await page.locator('#view.gq-ch2').count())break
  await shot('79-gate-'+i)
}
if(await page.locator('#view.gq-ch2').count()){await ready();await shot('80-arrival');await playBoard();await shot('81-arrival-result',3000)}
const p=await state()
log('gate saved',{gates:p.gates,quests:p.quests,count:Object.keys(p.words).length,words:Object.keys(p.words).slice(-3)})
await close()
await browser.close()
