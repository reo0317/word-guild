import {session,log,browser,wait,words} from './mobile.mjs'
const today=Math.floor(Date.now()/86400000)
const progress={v:1,words:Object.fromEntries(words.slice(0,words.findIndex(w=>w.id==='t0842')).map(w=>[w.id,[3,today+3,1,true]])),quests:320,lastDay:today,gates:[1,2,3,4],settings:{fresh:4,speech:false}}
const starts=s=>s.page.evaluate(()=>audit.filter(r=>r[1]==='audio start'&&r[4]>1))
try{
 const s=await session({progress,watch:true,seed:131})
 await s.tap('#kp-start');await s.tap('#gq-go');await s.ready()
 const n=Number((await s.board()).no.split('/')[1])
 for(let i=1;i<n;i++)await s.playBoard()
 await s.ready();await s.shot('116-big',180)
 const b=await s.board()
 log('length',[b.no,b.ids,await s.page.locator('.gq-dots i').count(),await s.page.locator('.gq-dots').first().getAttribute('aria-label')])
 await s.page.evaluate(()=>{
  document.addEventListener('pointerup',e=>{
    if(e.target.id!=='gq-board')return
    const start=performance.now()
    window.frames=[]
    function sample(){
      const seal=document.querySelector('.seal-wax')
      const elapsed=+(performance.now()-start).toFixed(1)
      if(!seal){frames.push({elapsed,removed:true});return}
      frames.push({elapsed,opacity:getComputedStyle(seal).opacity,delay:getComputedStyle(seal).animationDelay,container:getComputedStyle(document.querySelector('.gq-seals')).opacity})
      if(elapsed<1200)requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  },true)
 })
 await s.answer(b.ids[0],75,'117-big-trace')
 await s.shot('118-big-fade',300)
 await s.page.waitForSelector('#gq-res')
 await wait(350)
 log('frames',await s.page.evaluate(()=>frames))
 log('big-BGM',await starts(s))
 await s.close()
 const v=await session({suffix:'?dev=1#boss',seed:920,speech:true,watch:true})
 for(let i=0;i<7;i++){
   if(i)await v.page.waitForFunction(i=>document.querySelectorAll('.gq-boss-seals .pressed').length===i&&!document.querySelector('.crumbling'),i)
   await v.playBoard(66)
 }
 await v.page.waitForSelector('.kami-frame')
 for(let k=0;k<8;k++){
   await wait(530);log('card',[k+1,(await v.page.locator('dialog').innerText()).split('\n').at(-1)])
   if(k===3||k===7)await v.shot('119-card-'+(k+1))
   await v.tap('.kami-frame')
 }
 await v.page.waitForSelector('.gq-ending-next')
 await v.shot('120-credits',1100)
 await v.tap('.gq-ending-next');await wait(600);await v.tap('.gq-ending-next')
 await v.page.waitForSelector('#gq-go')
 await v.shot('121-back',1100)
 log('boss-BGM',await starts(v));log('dev-storage',await v.state())
 await v.close()
}finally{await browser.close()}
