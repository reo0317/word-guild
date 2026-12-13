import {session,log,browser} from './mobile.mjs'
import {readFileSync} from 'node:fs'
const {page}=await session()
log('offline-sfx',await page.evaluate(async()=>{
 const {createMusic}=await import('./guild/music.mjs')
 const result={}
 for(const name of ['stamp','attack','crumble','lamp','wrong','stamp+crumble+lamp']){
   let ctx
   class Offline {
     constructor(){ctx=new OfflineAudioContext(1,44100,44100);Object.defineProperty(ctx,'resume',{value:()=>Promise.resolve()});return ctx}
   }
   const music=createMusic({AudioContextClass:Offline,document:new EventTarget(),window:new EventTarget()})
   music.resume()
   for(const n of name.split('+'))music.sfx(n)
   const audio=await ctx.startRendering()
   const data=audio.getChannelData(0)
   const end=data.findLastIndex(v=>v!==0)+1
   const db=v=>+(20*Math.log10(v)).toFixed(2)
   result[name]={duration_ms:+(1000*end/audio.sampleRate).toFixed(2),peak_dBFS:db(data.reduce((s,v)=>Math.max(s,Math.abs(v)),0)),rms_dBFS:db(Math.sqrt(data.reduce((s,v)=>s+v*v,0)/end))}
 }
 return result
}))
const events=JSON.parse(readFileSync('assistance.log','utf8').trim().split('\n').at(-1)).detail
const delta=(a,b)=>+(a[0]-b[0]).toFixed(2)
const lags=[]
for(let [i,row] of events.entries()){
 if(row[1]==='pointerup'&&row[2]==='gq-board'){
   const tail=events.slice(i+1)
   const dom=tail.find(r=>r[1]==='DOM')
   const onset=tail.find(r=>r[1]==='audio start')
   const firstUtterance=tail.find(r=>r[1]==='speak')
   const sources=tail.slice(0,tail.indexOf(dom)).filter(e=>e[1]==='audio start')
   const wrong=!dom[2].includes(" correct")
   log('pointerup',{at_ms:row[0],DOM:dom[2],start_ms:delta(onset,row),DOM_ms:delta(dom,row),speech_ms:wrong?null:delta(firstUtterance,row),sources:sources.map(r=>r[3])})
   if(!wrong)lags.push({audio:delta(onset,row),display:delta(dom,row),speech:delta(firstUtterance,row)})
 }
}
for(let k of ['audio','display','speech']){
 const x=lags.map(l=>l[k]).sort((a,b)=>a-b)
 log(k,{n:x.length,min:x[0],median:x[(x.length-1)/2],max:x.at(-1)})
}
log('attack',events.filter(r=>r[3]==='triangle'||r[1]==='DOM'&&r[2].includes('こうげき')))
log('BGM',events.filter(e=>e[1]==='audio start'&&e[4]>1))
await browser.close()
