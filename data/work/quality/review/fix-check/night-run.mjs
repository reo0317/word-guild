import {session,log,browser,words,wait} from './mobile.mjs'
const today=Math.floor(Date.now()/86400000)
const progress={v:1,words:Object.fromEntries(words.slice(0,25).map(w=>[w.id,[3,today+3,1,true]])),quests:3,lastDay:today,streak:{last:today,best:1,count:1},gates:[],settings:{speech:false,fresh:4}}
for(const trial of ['clean','single']){
 const {page,shot,tap,ready,board,playBoard,close,state}=await session({seed:654,progress})
 await tap('#kp-start');await page.waitForSelector('.gq-house.complete');await wait(900)
 await tap('.gq-house.complete');if(trial==='clean')await shot('66-pop',460)
 await tap('#gq-return');await ready()
 if(trial==='single'){await tap('[data-cell="0"]');await shot('67-single',140)}
 for(let i=0;i<4;i++)await playBoard(50)
 await ready()
 await shot('68-night-'+trial,220)
 await playBoard(85)
 await page.waitForSelector('#gq-res')
 await shot('69-night-result-'+trial,1450)
 const saved=await state()
 log('end',{trial,seals:saved.seals,rares:saved.rares,quests:saved.quests,letters:Object.keys(saved.words).length})
 await close()
}
await browser.close()
