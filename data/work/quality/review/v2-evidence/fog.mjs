import {readFileSync} from 'node:fs'
import {groupWords,pickSession,isDue,isRestored} from '../../../../../products/word-guild/guild/srs.mjs'
import {buildMap,accessibleWords,gateWords,gateArrivalWords} from '../../../../../products/word-guild/guild/stages.mjs'
import {serializeProgress,emptyProgress} from '../../../../../products/word-guild/guild/store.mjs'
import {Quest} from '../../../../../products/word-guild/guild/quest.mjs'
import {mulberry32} from '../../../../../products/word-guild/guild/rng.mjs'
import {rollDaily} from '../../../../../products/word-guild/guild/daily.mjs'
const words=JSON.parse(readFileSync('../../../../../products/word-guild/data/words.json','utf8'))
// 1回は地図から出る操作。開門時は直後の到着盤面も同時に進める。夜やボスは含めない。
export const snapshots=new Map()
for(const [perDay,fresh,assist] of [[1,4,0]]){
 const rand=mulberry32(431),gates=[],history=[]
 let p=emptyProgress(),fog=0,totalBoards=0,nRetrace=0
 p.settings.fresh=fresh
 for(let i=1;i<=600;i++){
  const day=1+Math.floor((i-1)/perDay),today=Math.floor(Date.now()/86400000)
  if(i>1 && (i-1)%perDay===0) {
    // 代わりに各日付を1日ずつ戻してブラウザー用にする
    p.lastDay--;p.streak.last--;p.daily.day--;p.dailyDays=p.dailyDays.map(d=>d-1)
    for(const s of Object.values(p.words))s.due--
  }
  const map=buildMap(words,p,today)
  if(perDay===1 && fresh===4 && assist===0 && [90,91,365].includes(i))snapshots.set(i,serializeProgress(p))
  const gate=map.wards.find(w=>w.gate==='open')?.ch??null
  if(map.fog)fog++
  const groups=gate?groupWords(gateWords(words,p,gate),rand):pickSession(accessibleWords(words,map),p,today,12,rand,p.settings.fresh)
  const ids=groups.flat().map(w=>w.id)
  const newIds=ids.filter(id=>!p.words[id])
  const before=Object.values(p.words).filter(isRestored).length
  const run=(g,mode,gate)=>{
   p=rollDaily(p,words,today)
   const q=new Quest(g,{today,progress:p,rand,gate,mode})
   totalBoards+=g.length
   while(q.phase!=='finished'){
    if(q.phase!=='battle'){q.next();continue}
    const slot=q.unsolved[0]
    if(!q.isRevenge&&q.results.size<assist)q.teach(slot.word.id)
    if(q.isRevenge)nRetrace++
    q.answer(slot.text)
   }
   totalBoards+=q.revengeGroups.length
   p=q.progress
  }
  run(groups,'normal',gate)
  if(gate){
   gates.push({gate,day,trip:i,due:map.dueCount})
   const arrival=gateArrivalWords(words,p,gate)
   if(arrival.length)run([arrival],'arrival',null)
  }
  const restored=Object.values(p.words).filter(isRestored).length
  if([1,3,7,14,30,60,90,91,180,300,365,400,450,500,600].includes(i)||gate===6){
   history.push({trip:i,day,dueBefore:map.dueCount,restored,seen:Object.keys(p.words).length,newInMain:newIds.length,restoredThisTrip:restored-before,
    dueAfter:Object.values(p.words).filter(s=>isDue(s,today)).length,oldestLateDays:Math.max(0,...Object.values(p.words).map(w=>today-w.due))})
  }
  if(gate===6)break
 }
 console.log(JSON.stringify({perDay,fresh,assist,quests:p.quests,totalBoards,nRetrace,fog,gates,history}))
}

import {session,log,browser,wait} from './mobile.mjs'
try{
 for(const [i,progress] of snapshots){
  progress.settings.speech=false
  const s=await session({progress,seed:431})
  await s.tap('#kp-start')
  await s.page.waitForSelector('#gq-go');await wait(900)
  if(await s.page.locator('dialog[open]').count()){
    if(i===90)await s.shot('111-fog')
    await s.tap('dialog[open] button')
  }
  const shot=async name=>{
    await s.shot(name,850)
    log(name,await s.page.evaluate(()=>[document.querySelector('.gq-fog-count')?.innerText,document.querySelector('.gq-stampcount')?.innerText,document.querySelector('#gq-go')?.innerText]))
  }
  await shot(i===90?'112-before':i===91?'114-next':'115-year')
  if(i===90){
    await s.tap('#gq-go');await s.ready()
    const n=Number((await s.board()).no.split('/')[1])
    for(let j=0;j<n;j++)await s.playBoard()
    await s.page.waitForSelector('#gq-res')
    await s.tap('#gq-guild');await shot('113-after')
  }
  await s.close()
 }
}finally{await browser.close()}
