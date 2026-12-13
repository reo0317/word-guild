// node howto-record.mjs [--preview]  （リポジトリ直下で python3 -m http.server 8018）
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const preview=process.argv.includes('--preview')
const dir=path.join(import.meta.dirname,'work',preview?'preview':'hi')
fs.mkdirSync(dir,{recursive:true})
const url='http://localhost:8018/products/word-guild/index.html'
const words=await (await fetch(new URL('data/words.json',url))).json()
const dict=Object.fromEntries(words.map(w=>[w.id,w]))
const b=await chromium.launch().catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}))
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:preview?1:2.5,
  isMobile:true,hasTouch:true,serviceWorkers:'block',locale:'ja-JP'})
const p=await ctx.newPage()
p.setDefaultTimeout(8000)
await p.clock.install({time:new Date('2026-06-10T10:00:00Z')})
await p.clock.pauseAt(new Date('2026-06-10T10:01:00Z'))
await p.addInitScript(()=>{
  localStorage.setItem('kiriharePost.sound','off')
  let i=18
  Math.random=()=> (i=i*16807%2147483647)/2147483647
  // 記録用の円はゲームの入力と同じ pointer イベントから描く。
  addEventListener('DOMContentLoaded',()=>{
    const dot=document.createElement('div')
    dot.style.cssText='display:none;position:fixed;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);width:35px;height:35px;border-radius:50%;border:3px solid white;box-shadow:0 0 0 2.5px #e53f23,0 2px 7px 3px #28130070,inset 0 0 0 1.5px #922513aa'
    document.body.append(dot)
    const move=e=>{
      dot.style.left=e.clientX+'px';dot.style.top=e.clientY+'px'
      window.lastInput={x:e.clientX,y:e.clientY,target:document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell],button')?.outerHTML.slice(0,95)}
    }
    addEventListener('pointerdown',e=>{move(e);dot.style.display='block'},true)
    addEventListener('pointermove',e=>{if(e.buttons)move(e)},true)
    for(const type of ['pointerup','pointercancel'])addEventListener(type,()=>{
      dot.style.display='none';window.lastInput=null
    },true)
  })
  // 撮影負荷でアニメーションの長さが変わらないように、CSS と JS の時計を合わせる。
  const birth=new WeakMap()
  window.syncAnimations=()=>{
    const t=performance.now()
    for(const a of document.getAnimations()){
      if(!birth.has(a)){a.pause();birth.set(a,t)}
      const elapsed=t-birth.get(a),end=a.effect.getComputedTiming().endTime
      if(elapsed>=end){if(a.playState!=='finished')a.finish()}
      else a.currentTime=elapsed
    }
  }
})
let n=0
const cues={},frames=[]
const run=ms=>p.clock.runFor(ms)
async function shoot(name){
  const state=await p.evaluate(()=>{
    window.syncAnimations()
    return {dot:window.lastInput??null, text:document.querySelector('#gq-text')?.textContent}
  })
  const file=(preview?name:n)+'.jpg'
  const shot=await p.screenshot({type:'jpeg',quality:96})
  fs.writeFileSync(path.join(dir,file),shot)
  frames.push({n,...state})
}
async function cue(k){
  console.log(n,n/25,k)
  cues[k]=n
  if(preview)await shoot(k)
}
async function hold(count,stride=2){
  for(let i=0;i<count;){
    const step=preview?count:Math.min(stride,count-i)
    if(!preview)await shoot()
    await run(step*40)
    n+=step;i+=step
  }
}
const at=s=>p.locator(s).first()
const center=async s=>{const r=await at(s).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}}
async function tap(s,k){
  const {x,y}=await center(s)
  await p.mouse.move(x,y);await p.mouse.down();await cue(k)
  await hold(10);await p.mouse.up()
}
const ids=()=>p.locator('.gq-clue:not(.solved)').evaluateAll(es=>es.map(e=>e.dataset.id))
async function grid(){
  return p.locator('.gq-cell').evaluateAll(es=>es.map(e=>{
    const r=e.getBoundingClientRect()
    return {i:+e.dataset.cell,l:e.querySelector('.letter').textContent,x:r.x+r.width/2,y:r.y+r.height/2}
  }))
}
function route(g,id){
  const word=dict[id].w.toUpperCase().replace(/[^A-Z]/g,'')
  function find(a){
    if(a.length===word.length)return a
    const j=a.at(-1)
    for(const {i,l} of g)if(l===word[a.length]&&!a.includes(i)&&(!a.length||Math.abs(i%7-j%7)+Math.abs(Math.floor(i/7)-Math.floor(j/7))===1)){
      const v=find([...a,i]);if(v)return v
    }
  }
  const r=find([])
  assert(r,word);console.log(word,r)
  return r.map(i=>g[i])
}
async function start(q){
  await p.mouse.move(q.x,q.y);await p.mouse.down()
}
async function slide(a,q,count){
  for(let j=1;j<=count;j++){
    const f=(1-Math.cos(Math.PI*j/count))/2
    await p.mouse.move(a.x+(q.x-a.x)*f,a.y+(q.y-a.y)*f)
    await hold(1)
  }
}
async function spell(pts,k,speed){
  await start(pts[0]);await cue(k);await hold(11)
  for(let i=1;i<pts.length;i++)await slide(pts[i-1],pts[i],speed)
  await cue(k+'End');await hold(12);await p.mouse.up();await cue(k+'Up')
}
async function ready(selector){
  await p.waitForSelector(selector,{state:'attached'})
  await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))
}
try{
  await p.goto(url);await ready('#kp-start');await run(800)
  console.log(await at('.kp-key img').getAttribute('src'))
  await cue('title');await hold(75,75);await tap('#kp-start','start')
  await ready('#kp-skip');await cue('story');await hold(70,70);await tap('#kp-skip','skip')
  await ready('.gq-cell');await run(1050);await cue('board')
  const [id,,help]=await ids(),g=await grid()
  assert.equal(dict[id].w,'year');assert.equal(dict[help].w,'use')
  const [y,e,a,r]=route(g,id)
  assert.equal(g[13].l,'D')
  await hold(110)
  await start(y);await cue('trace');await hold(21)
  await slide(y,e,24);await slide(e,a,24);await cue('yea');await hold(9)
  await cue('detour');await slide(a,g[13],19);await cue('wrong');await hold(20)
  await slide(g[13],a,24);await cue('back');await hold(22)
  await cue('turn');await slide(a,r,22);await cue('year');await hold(29)
  await p.mouse.up();await cue('stamp');await hold(75)
  await cue('help');await hold(17);await tap('#gq-hint','hint');await hold(21)
  const clue='.gq-clue[data-id="'+help+'"]'
  await tap(clue,'pick');await cue('light');await hold(65)
  await tap('#gq-teach','teach');await hold(22);await tap(clue,'again')
  await cue('path');await hold(56)
  await spell(route(g,help),'use',18);await hold(86);await cue('rest')
  // 残りの配達。手助けを使った語の再出題までを編集で省く。
  for(let j=0;j<15;j++){
    const [cur]=await ids()
    if(cur===help)break
    assert(cur)
    const pts=route(await grid(),cur)
    await start(pts[0])
    for(const pt of pts.slice(1))await p.mouse.move(pt.x,pt.y)
    await p.mouse.up();await run(2200)
  }
  assert.deepEqual(await ids(),[help])
  await cue('retry');await hold(85);await spell(route(await grid(),help),'retryUse',15)
  await hold(19);await ready('#gq-paper');await cue('letter');await hold(105);await cue('read')
  const target='#gq-paper .w[data-id="'+id+'"]'
  console.log('year',await center(target),await at(target).getAttribute('class'))
  await hold(84,42);await tap('#gq-guild','mapTap');await ready('#gq-album')
  await cue('map');await hold(120);await tap('#gq-album','albumTap')
  const stamp='.stamp[data-id="'+id+'"]'
  await ready(stamp);await hold(10);await cue('album')
  console.log('stamp',await center(stamp));await hold(68,34)
  await tap(stamp,'zoomTap');await ready('.gq-zoom');await hold(10)
  await cue('zoom');await hold(105,35)
  await p.goto(url+'?dev=1#boss');await ready('.gq-cell')
  await cue('boss');await hold(80);await cue('fight')
  const bg=await grid(),[say]=await ids()
  for(let i=0;!await p.locator('.gq-cell.blank').count();i++){
    assert(i<120);await hold(1)
  }
  const blank=await at('.gq-cell.blank').getAttribute('data-cell')
  console.log('white',blank,bg[blank]);await cue('blank');await hold(66)
  await spell(route(bg,say),'say',19)
  assert.equal(await p.locator('.gq-cell.blank').count(),0)
  await hold(93);await cue('end')
  fs.writeFileSync(path.join(dir,'times.json'),JSON.stringify({cues,frames,blank,g,bg},null,1))
}finally{await b.close()}
