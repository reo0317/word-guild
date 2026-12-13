import {readFileSync} from 'node:fs'
import {groupWords,pickSession,isDue,isBig} from '../../../../../products/word-guild/guild/srs.mjs'
import {buildMap,accessibleWords} from '../../../../../products/word-guild/guild/stages.mjs'
import {emptyProgress} from '../../../../../products/word-guild/guild/store.mjs'
import {Quest} from '../../../../../products/word-guild/guild/quest.mjs'
import {spelling} from '../../../../../products/word-guild/guild/board.mjs'
import {mulberry32} from '../../../../../products/word-guild/guild/rng.mjs'
import {deliveryLetter} from '../../../../../products/word-guild/guild/dom.mjs'
import {letterView} from '../../../../../products/word-guild/guild/story.mjs'
const data=k=>JSON.parse(readFileSync('../../../../../products/word-guild/data/'+k+'.json','utf8'))
const words=data('words'), rare=data('rare'), story=data('story')
const log=(event,detail)=>console.log(JSON.stringify({event,detail}))
const length=w=>spelling(w.w).length
const stats=ws=>{
  const len=ws.map(length).sort((a,b)=>a-b)
  return {n:ws.length,mean:+(len.reduce((s,v)=>s+v)/len.length).toFixed(2),median:len[Math.floor(len.length/2)],max:len.at(-1),min:len[0],big:ws.filter(isBig).length}
}
log('all',{normal:stats(words),rare:stats(rare),letters:story.letters.length,first12:stats(words.slice(0,12))})
for(let ch=1;ch<=6;ch++)log('ward',{ch,...stats(words.filter(w=>w.ch===ch))})
log('big',[...words,...rare].filter(isBig).map(w=>[w.id,w.w,length(w)]))
const t=20800
for(let n of [0,3,6,12,19,20,25]){
 const progress=emptyProgress()
 for(let [i,w] of words.slice(0,25).entries()) progress.words[w.id]={box:3,due:i<n?t:t+2,seen:1,restored:true}
 log('fresh',{due:n,newFor4_6_8:[4,6,8].map(fresh=>pickSession(words.slice(0,150),progress,t,12,null,fresh).flat().filter(w=>!progress.words[w.id]).length)})
}
for(let perDay of [1,2,3,100]){
 let p=emptyProgress(),rand=mulberry32(431)
 for(let i=0;i<100;i++){
   const today=t+Math.floor(i/perDay)
   const map=buildMap(words,p,today)
   const groups=pickSession(accessibleWords(words,map),p,today,12,rand,p.settings.fresh)
   const letter=deliveryLetter(story,groups,p)
   const q=new Quest(groups,{today,progress:p,rand})
   while(q.phase!=='finished'){
     if(q.phase!=='battle')q.next()
     else q.answer(q.unsolved[0].text)
   }
   p=q.progress
   const after=buildMap(words,p,today)
   const gate=after.wards[0].gate==='open'
   if((i<8&&[1,100].includes(perDay))||gate)log('perfect',{perDay,delivery:i+1,day:today-t+1,dueBefore:map.dueCount,dueAfter:after.dueCount,distinct:Object.keys(p.words).length,activeLetter:letter.shelf,firstLetter:after.wards[0].lamps[0].got,readLines1:letterView(story,words,p,1,today).lines.filter(l=>l.readable).length,clearedLetters:after.wards[0].lamps.filter(l=>l.done).length,gate,boards:groups.length,wordCountsByLetter:groups.flat().reduce((a,w)=>({...a,[w.shelf]:(a[w.shelf]??0)+1}),{})})
   if(gate)break
 }
}
const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
log('nightInkContrast',(lum([31,42,68])+.05)/(lum([21,31,57])+.05))
