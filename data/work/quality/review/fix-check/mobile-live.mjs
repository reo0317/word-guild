import {chromium} from '/opt/node22/lib/node_modules/playwright/index.mjs'
import {readFileSync} from 'node:fs'
export const browser=await chromium.launch().catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}))
export const game='../../../../../products/word-guild/'
export const data=name=>JSON.parse(readFileSync(game+'data/'+name+'.json','utf8'))
export const words=data('words'), byId=new Map([...words,...data('rare')].map(w=>[w.id,w.w]))
export const url='https://reo0317.github.io/word-guild/products/word-guild/index.html'
export const log=(event,detail)=>console.log(JSON.stringify({event,detail}))
export const wait=ms=>new Promise(r=>setTimeout(r,ms))
export async function session({width=390,height=844,sound=true,speech=true,seed=null,progress=null,suffix='',watch=false,reducedMotion='no-preference'}={}){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion})
  const page=await context.newPage()
  const cdp=await page.context().newCDPSession(page)
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>log('pageerror',e.message))
  page.on('console',m=>{if(m.type()==='error')log('console error',m.text())})
  await page.addInitScript(({sound,speech,seed,progress,watch})=>{
    if(!sound)localStorage.setItem('kiriharePost.sound','off')
    if(!localStorage.getItem('wordGuild.progress.v1')&&(progress||!speech))localStorage.setItem('wordGuild.progress.v1',JSON.stringify({v:1,words:{},settings:{fresh:4,speech},...progress}))
    if(seed!==null){let state=seed>>>0;Math.random=()=>{state=(state+0x6d2b79f5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
    if(!watch)return
    const t=()=>+performance.now().toFixed(1)
    const rec=(...a)=>window.audit.push([t(),...a]);window.audit=[]
    document.addEventListener('click',e=>rec('click captured',e.target.closest('button')?.id),true)
    document.addEventListener('click',e=>rec('after bubbling',document.querySelector('.kp-page small')?.innerText))
    document.addEventListener('pointerup',e=>rec('pointerup',e.target.id),true)
    for(const C of [OscillatorNode, AudioBufferSourceNode]){
      const start=C.prototype.start
      C.prototype.start=function(...args){rec('audio start',C.name,this.type??this.buffer?.duration,this.loopEnd??null,this.context.state,args[0]-this.context.currentTime);return start.apply(this,args)}
    }
    if(window.speechSynthesis){const sp=speechSynthesis.speak;speechSynthesis.speak=function(u){rec('speak',u.text);u.addEventListener('start',()=>rec('speech started',u.text));u.addEventListener('error',e=>rec('speech error',u.text,e.error));return sp.call(this,u)}}
    let last=''
    document.addEventListener('DOMContentLoaded',()=>{new MutationObserver(()=>{
      const signature=[document.querySelector('#view')?.className,document.querySelector('#kp-next small')?.innerText,document.querySelector('#gq-board')?.className,document.querySelector('#gq-text')?.innerText,document.querySelector('#gq-tally')?.innerText].join('/')
      if(signature!==last){last=signature;rec('DOM',signature)}
    }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']})})
  },{sound,speech,seed,progress,watch})
  await page.goto(url+suffix,{waitUntil:'domcontentloaded'})
  const shot=async(name,delay=0)=>{await wait(delay);await page.screenshot({path:name+'.png'});log('shot',[name,Math.round(await page.evaluate(()=>performance.now()))])}
  const ready=async()=>page.waitForSelector('#gq-board:not(.entering):not(.crumbling)')
  const tap=async selector=>page.locator(selector).first().tap()
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wordGuild.progress.v1')))
  const board=()=>page.evaluate(()=>({no:document.querySelector('#gq-label')?.innerText,ids:[...document.querySelectorAll('.gq-clue:not(.solved)')].map(e=>e.dataset.id),cells:[...document.querySelectorAll('.gq-cell')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2),e.innerText]})}))
  const drag=async(cells,route,ms=50,mid=null)=>{for(const [i,k] of route.entries()){const [x,y]=cells[k];await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]});await wait(ms);if(mid&&i===route.length-1)await shot(mid)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  const answer=async(id,ms=50,mid=null)=>{const {cells,ids,no}=await board();const word=byId.get(id).replace(/[^a-zA-Z]/g,'').toUpperCase()
    function dfs(route){const k=route.at(-1);if(route.length===word.length)return route
      for(let i=0;i<42;i++){if(cells[i][2]!==word[route.length]||route.includes(i))continue
        if(k!==undefined&&Math.abs(i%7-k%7)+Math.abs(Math.floor(i/7)-Math.floor(k/7))!==1)continue
        const result=dfs([...route,i]);if(result)return result
      }}
    const path=dfs([]);log('trace',{no,ids,word,path})
    if(!path)throw Error('No path '+word)
    await drag(cells,path,ms,mid)
  }
  const playBoard=async(ms=42)=>{await ready();const {ids}=await board();for(const id of ids){await answer(id,ms);await wait(110)}}
  const start=async()=>{await tap('#kp-start');await tap('#kp-skip');await ready()}
  return {page,shot,ready,tap,state,board,drag,answer,playBoard,start,close:()=>context.close()}
}
