import {session,wait,log,browser} from './mobile.mjs'
log('version',browser.version())
for(let trial=1;trial<=5;trial++){
 const {page,shot,tap,ready,close}=await session({watch:true})
 await tap('#kp-start')
 const label=await page.locator('.kp-page small').innerText()
 log('opening',{trial,label})
 if(trial===1){
   await shot('30-first-tap',300)
   await tap('#kp-skip');await ready();await shot('31-timed')
   log('voices',await page.evaluate(()=>speechSynthesis.getVoices().length))
   log('opening-events',await page.evaluate(()=>window.audit))
 }
 await close()
}
for(const [timing,ms] of [['defeated',0],['entering',610],['battle',1630]]){
 const {page,shot,start,playBoard,state,close}=await session({sound:false,speech:false,seed:700})
 await start()
 await playBoard()
 await wait(ms)
 await shot('32-reload-'+timing)
 log('before reload',await page.evaluate(()=>[document.querySelector('#gq-board')?.className,document.querySelector('#gq-tally')?.innerText,document.querySelector('#gq-label')?.innerText]))
 await page.reload()
 log('reload',{timing,label:await page.locator('#kp-start').innerText(),progress:await state()})
 await shot('33-reloaded-'+timing)
 await close()
}
await browser.close()
