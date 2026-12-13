import {session,log,browser,words,wait} from './mobile.mjs'
const day=Math.floor(Date.now()/86400000)
try {
 const s=await session({seed:80,sound:false,speech:false})
 await s.start()
 for(let i=0;i<4;i++)await s.playBoard()
 await s.shot('105-final-reload',25)
 log('reload-before',await s.page.evaluate(()=>[document.querySelector('#gq-label').innerText,document.querySelector('#gq-board').className,document.querySelector('#gq-tally').innerText]))
 await s.page.reload()
 await s.shot('106-reset',650)
 log('reload-after',await s.state())
 await s.close()
 const progress={v:1,words:Object.fromEntries(words.slice(0,24).map(w=>[w.id,[3,day+3,1,true]])),quests:2,lastDay:day,gates:[],settings:{fresh:4,speech:false}}
 const c=await session({seed:200,progress,watch:true})
 await c.tap('#kp-start');await c.tap('#gq-go')
 for(let i=0;i<4;i++)await c.playBoard()
 await c.page.waitForSelector('#gq-res')
 await c.page.evaluate(()=>{
   window.cue={}
   function sample(){
     const q=s=>document.querySelector(s)
     for(const [label,sel] of [['present','.cin-seal'],['hit','.cin-seal'],['lit','.cin-glow'],['close','.cin-scene']]){
       if(!cue[label]&&q(sel)&&(label==='present'||+q(sel).style.opacity>0))cue[label]=+performance.now().toFixed(1)
     }
     if(!cue.close)requestAnimationFrame(sample)
   }
   sample()
 })
 for(const [k,shot] of [['present','107-letter'],['hit','108-wax'],['lit','109-light'],['close','110-lit']]){
   await c.page.waitForFunction(k=>window.cue[k],k,{timeout:11000})
   await c.shot(shot,k==='present'?780:k==='close'?650:60)
 }
 log('cinema',await c.page.evaluate(()=>({cue,events:audit.filter(e=>e[0]>cue.present-4500&&['audio start','pointerup','DOM'].includes(e[1]))})))
 await c.close()
}finally{await browser.close()}
