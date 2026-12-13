import {readFileSync} from 'node:fs'
import {groupWords,pickSession,isDue,isRestored} from '../../../../../products/word-guild/guild/srs.mjs'
import {buildMap,accessibleWords,gateWords,gateArrivalWords} from '../../../../../products/word-guild/guild/stages.mjs'
import {emptyProgress} from '../../../../../products/word-guild/guild/store.mjs'
import {Quest} from '../../../../../products/word-guild/guild/quest.mjs'
import {mulberry32} from '../../../../../products/word-guild/guild/rng.mjs'
import {rollDaily} from '../../../../../products/word-guild/guild/daily.mjs'
const words=JSON.parse(readFileSync('../../../../../products/word-guild/data/words.json','utf8'))
// 1回は地図から出る操作。開門時は直後の到着盤面も同時に進める。夜やボスは含めない。
for(const [perDay,fresh,assist] of [[1,4,0],[2,4,0],[3,4,0],[1,8,0],[1,4,3],[1,4,12]]){
 const rand=mulberry32(431),gates=[],history=[]
 let p=emptyProgress(),fog=0,totalBoards=0,nRetrace=0
 p.settings.fresh=fresh
 for(let i=1;i<=600;i++){
  const day=1+Math.floor((i-1)/perDay),today=20800+day-1
  const map=buildMap(words,p,today)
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
  if([1,3,7,14,30,60,90,180,300,365,400,450,500,600].includes(i)||gate===6){
   history.push({trip:i,day,dueBefore:map.dueCount,restored,seen:Object.keys(p.words).length,newInMain:newIds.length,restoredThisTrip:restored-before,
    dueAfter:Object.values(p.words).filter(s=>isDue(s,today)).length,oldestLateDays:Math.max(0,...Object.values(p.words).map(w=>today-w.due))})
  }
  if(gate===6)break
 }
 console.log(JSON.stringify({perDay,fresh,assist,quests:p.quests,totalBoards,nRetrace,fog,gates,history}))
}
