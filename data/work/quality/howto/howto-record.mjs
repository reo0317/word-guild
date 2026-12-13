// node howto-record.mjs [作業ディレクトリ]  (localhost:8018)
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
const dir=path.resolve(process.argv[2]||'/tmp/guild-howto')
fs.mkdirSync(dir,{recursive:true})
const url='http://localhost:8018/products/word-guild/index.html'
const words=await (await fetch(new URL('data/words.json',url))).json()
const dict=Object.fromEntries(words.map(w=>[w.id,w]))
const b=await chromium.launch().catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}))
const size={width:430,height:740}
const ctx=await b.newContext({viewport:size,deviceScaleFactor:2,recordVideo:{dir,size},serviceWorkers:'block'})
const p=await ctx.newPage(), video=p.video(), start=Date.now(), cues={}
p.setDefaultTimeout(16000)
const wait=t=>p.waitForTimeout(t)
function cue(k,data={}) {
  cues[k]={t:(Date.now()-start)/1000,...data}
  console.log(k,cues[k]);fs.writeFileSync(dir+'/times.json',JSON.stringify(cues,null,2))
}
await p.addInitScript(()=>{
 let i=18
 Math.random=()=> (i=i*16807%2147483647)/2147483647
 addEventListener('DOMContentLoaded',()=>{
 const dot=document.createElement('div')
 dot.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;background:#ff702633;border:3px solid white;box-shadow:0 0 0 3px #ef5821,0 3px 9px #28130099;opacity:0;transition:opacity .13s'
 document.body.append(dot)
 const move=e=>{dot.style.left=e.clientX+'px';dot.style.top=e.clientY+'px'}
 addEventListener('pointerdown',e=>{move(e);dot.style.opacity=1},true)
 addEventListener('pointermove',move,true)
 addEventListener('pointerup',()=>dot.style.opacity=0,true)
 })
})
async function seed(n){
 await p.evaluate(ids=>localStorage.setItem('wordGuild.progress.v1',JSON.stringify({v:1,words:Object.fromEntries(ids.map(id=>[id,[3,30000,2,true]])),rares:{},quests:ids.length,lastDay:20000,gates:[]})),words.slice(0,n).map(w=>w.id))
 await p.reload()
}
const tap=s=>p.locator(s).first().click({delay:370})
const ids=()=>p.locator('.gq-clue:not(.solved)').evaluateAll(es=>es.map(e=>e.dataset.id))
async function solve(id,speed){
 const grid=await p.locator('.gq-cell').evaluateAll(es=>es.map(e=>{
 const r=e.getBoundingClientRect()
 return {i:+e.dataset.cell,l:e.textContent.trim(),x:r.x+r.width/2,y:r.y+r.height/2}
 }))
 const word=dict[id].w.toUpperCase().replace(/[^A-Z]/g,'')
 function find(a){
 if(a.length===word.length)return a
 const j=a.at(-1)
 for(const {i,l} of grid)if(l===word[a.length]&&!a.includes(i)&&(!a.length||Math.abs(i%7-j%7)+Math.abs(Math.floor(i/7)-Math.floor(j/7))===1)){
 const v=find([...a,i]);if(v)return v
 }}
 const route=find([])
 if(!route)throw Error(word)
 console.log(word,route)
 const pts=route.map(i=>grid[i])
 await p.mouse.move(pts[0].x,pts[0].y);await p.mouse.down();await wait(speed*.7)
 for(const [i,q] of pts.entries())if(i){
 const a=pts[i-1],n=Math.ceil(speed/50)
 for(let j=1;j<=n;j++){
 await p.mouse.move(a.x+(q.x-a.x)*j/n,a.y+(q.y-a.y)*j/n)
 await wait(speed/n*.7)
 }}
 await wait(speed*.55);await p.mouse.up()
}
try{
 await p.goto(url);await seed(1);await wait(1600);cue('title');await wait(4400)
 await tap('#kp-start');await tap('#gq-go')
 await p.waitForSelector('.gq-cell');await wait(1100)
 const [a,h]=await ids()
 cue('board',dict[a]);await wait(6200);cue('trace');await solve(a,850);cue('stamp');await wait(4200)
 cue('hint',dict[h]);await wait(600);await tap('#gq-hint');await wait(700);await tap('.gq-clue[data-id="'+h+'"]');await wait(3500)
 cue('teach');await tap('#gq-teach');await wait(700);await tap('.gq-clue[data-id="'+h+'"]');await wait(2400)
 await solve(h,510);await wait(1400);cue('skip')
 for(let n=0;n<60&&!await p.locator('#gq-paper').count();n++){
 const [id]=await ids()
 if(id)await solve(id,115)
 await wait(850)
 }
 await p.waitForSelector('#gq-paper');cue('letter');await wait(9200)
 await seed(45);await tap('#kp-start');await p.waitForSelector('#gq-album');await wait(1500)
 cue('map');await wait(5300);await tap('#gq-album');await wait(1100);cue('album')
 await wait(4000)
 const stamp=p.locator('.stamp[data-id]').first()
 if(await stamp.count())await stamp.click({delay:350,timeout:2000}).catch(()=>{})
 await wait(4300);cue('cut')
 await p.goto(url+'?dev=1#boss');await p.waitForSelector('.gq-cell');cue('boss')
 const bossIds=await ids()
 await p.waitForSelector('.gq-cell.blank');cue('blank')
 await wait(4700);cue('fight')
 for(const id of bossIds){await solve(id,370);await wait(900)}
 await wait(1800);cue('end')
}finally{
 await ctx.close();await video.saveAs(dir+'/game.webm');await b.close()
}
