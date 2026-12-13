import {session,log,browser,words,url,wait} from './mobile.mjs'
const day=Math.floor(Date.now()/86400000)
const sample=n=>({v:1,words:Object.fromEntries(words.slice(0,n).map(w=>[w.id,[3,day+3,1,true]])),quests:Math.ceil(n/12),lastDay:day,gates:n>=153?[1]:[],settings:{fresh:4,speech:false}})
const summary=async session=>{
 const p=await session.state()
 return {quests:p.quests,count:Object.keys(p.words).length,gates:p.gates,speech:p.settings.speech,keys:await session.page.evaluate(()=>Object.keys(localStorage))}
}
async function tabs(){
 const s=await session({progress:sample(153)})
 const second=await s.page.context().newPage()
 await second.goto(url)
 await second.locator('#kp-start').waitFor()
 log('initial',await summary(s))
 await s.page.bringToFront()
 await s.tap('#kp-start');await s.tap('#gq-go')
 await s.ready()
 const n=Number((await s.board()).no.split('/')[1])
 for(let i=0;i<n;i++)await s.playBoard()
 await s.page.waitForSelector('#gq-res')
 await s.tap('#gq-guild');await s.shot('98-latest',1100)
 log('latest',await summary(s))
 await second.bringToFront()
 await second.locator('#kp-speech').tap();await wait(240)
 log('stale-tab-toggle',await summary(s))
 await s.page.bringToFront();await s.page.reload()
 await s.tap('#kp-start');await s.shot('99-reverted',1100)
 log('reload',await summary(s));await s.close()
}
async function reduce(){
 const s=await session({reducedMotion:'reduce',sound:false,speech:false,seed:736})
 await s.start();await s.shot('100-reduced',320)
 const mon=()=>s.page.evaluate(()=>[...document.querySelectorAll('.gq-mon')].map(m=>[m.className,getComputedStyle(m.querySelector('.gq-mon-gone')).opacity,m.querySelector('.gq-mon-gone').textContent]))
 log('before',await mon())
 await s.answer((await s.board()).ids[0]);await s.shot('101-reduced',850)
 log('after',await mon())
 await s.page.emulateMedia({reducedMotion:'no-preference'});await s.shot('102-normal',851)
 log('normal',await mon());await s.close()
}
async function night(){
 const s=await session({progress:sample(25),seed:654,watch:true})
 await s.tap('#kp-start');await s.page.waitForSelector('.gq-house.complete');await wait(900)
 await s.tap('.gq-house.complete');await s.tap('#gq-return')
 for(let i=0;i<4;i++)await s.playBoard()
 await s.ready();await s.shot('103-night',450)
 const style=()=>s.page.evaluate(()=>['#view','#gq-hint span','#gq-teach span','#gq-text'].map(sel=>{
  const el=document.querySelector(sel),css=getComputedStyle(el)
  return [sel,el.innerText.slice(0,16),css.color,css.backgroundColor,css.fontSize]
 }))
 log('night',await style())
 const {ids,cells}=await s.board()
 await s.drag(cells,[9,16,17],110,'104-typing')
 await s.answer(ids[0],85);await s.page.waitForSelector('#gq-res')
 log('audio-scenes',await s.page.evaluate(()=>window.audit.filter(e=>e[1]==='audio start'&&e[4]>1)))
 await s.close()
}
try {await tabs();await reduce();await night()}finally{await browser.close()}
