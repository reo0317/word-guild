import {session,log,browser,wait,words,byId} from './mobile.mjs'
const today=Math.floor(Date.now()/86400000)
const completed=(n,gates=[])=>({v:1,words:Object.fromEntries(words.slice(0,n).map(w=>[w.id,[3,today+3,1,true]])),quests:Math.ceil(n/12),lastDay:today,gates,settings:{speech:false,fresh:4}})
if(process.argv[2]==='boss'){
 const {page,shot,ready,board,answer,playBoard,close,state}=await session({seed:920,suffix:'?dev=1#boss'})
 await page.waitForSelector('.gq-boss')
 await shot('53-boss',350)
 await ready()
 await shot('54-boss-ready',50)
 await page.waitForSelector('.blank')
 await shot('55-blank',300)
 let b=await board()
 log('blank',b)
 for(const id of b.ids){await answer(id,80);await wait(200)}
 for(let i=1;i<=6;i++){
   await page.waitForFunction(i=>document.querySelectorAll('.gq-boss-seals .pressed').length===i&&!document.querySelector('.crumbling'),i)
   if(i===5)await shot('56-boss-six',450)
   if(i===6)await shot('57-last-line',600)
   await ready()
   if(i===6){
     const {ids}=await board()
     log('last',{word:byId.get(ids[0]),dots:await page.locator('.gq-dots i').count(),aria:await page.locator('.gq-dots').first().getAttribute('aria-label')})
     await shot('58-last',150)
     await answer(ids[0],85,'59-long-trace')
   }else await playBoard(63)
 }
 await page.waitForSelector('.gq-ending')
 await shot('60-end',1050);log('ending',[await page.locator('body').innerText(),await state()])
 await close()
}
if(process.argv[2]==='letter'){
 const {page,shot,tap,ready,board,answer,playBoard,close,state}=await session({seed:200,progress:completed(24)})
 await tap('#kp-start');await shot('61-map24',950)
 await tap('#gq-go');await ready();await shot('62-third',250)
 for(let i=0;i<4;i++)await playBoard(51)
 await page.waitForSelector('#gq-res')
 await shot('63-filled',1100)
 for(const [i,ms] of [1600,1200,1200,1200,1500,1800].entries()){
   await shot('64-cinema-'+i,ms)
   log('visible',[i,(await page.locator('body').innerText()).slice(-200)])
 }
 log('dialog',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width).slice(-8).map(b=>[b.id,b.className,b.innerText,b.getAttribute('aria-label')])));log('saved',await state())
 await close()
}
if(process.argv[2]==='night'){
 const {page,shot,tap,ready,board,playBoard,close,state}=await session({seed:654,progress:completed(25)})
 await tap('#kp-start');await shot('65-map25',950)
 log('buttons',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width&&b.getBoundingClientRect().top>0&&b.getBoundingClientRect().top<844).map(b=>[b.id,b.className,b.innerText,b.getAttribute('aria-label')])))
 await close()
}
await browser.close()
