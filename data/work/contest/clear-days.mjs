// 使い方：node clear-days.mjs <1日の配達の回数> <ヒントなしで解ける割合> <乱数の種> <hint か teach>　例：node clear-days.mjs 3 0.85 11 hint
// クリアまでの日数の試算。letters は1・6・26・56通目が届いた日、gates は6つの門が開いた日。1日 perDay 回、各語をヒントなしで解ける割合 rate。その日最初の、霧が出ている配達は復習だけになる。
const G=new URL('../../../products/word-guild/guild/',import.meta.url).href;
const {groupWords,pickSession,isRestored}=await import(G+'srs.mjs'),{buildMap,accessibleWords,gateWords,gateArrivalWords}=await import(G+'stages.mjs');
const {emptyProgress}=await import(G+'store.mjs'),{Quest}=await import(G+'quest.mjs'),{mulberry32}=await import(G+'rng.mjs'),{readFileSync}=await import('node:fs');
const HELP=process.argv[5]??'teach',words=JSON.parse(readFileSync(new URL('../data/words.json',G),'utf8')),[perDay,rate,seed]=process.argv.slice(2,5).map(Number),rand=mulberry32(seed);
let p=emptyProgress(),boards=0; const shelves={},done={},gates=[]; for(const w of words)(shelves[w.shelf]??=[]).push(w.id);
for(let i=1;i<=1500;i++){
  const day=1+Math.floor((i-1)/perDay),today=20800+day-1,map=buildMap(words,p,today),gate=map.wards.find(w=>w.gate==='open')?.ch??null;
  const fog=Boolean(map.fog)&&!gate&&(p.fogDay??0)!==today;
  const run=(groups,mode,g,f)=>{ const q=new Quest(groups,{today,progress:p,rand,gate:g,mode,fog:f}); boards+=groups.length;
    while(q.phase!=='finished'){ if(q.phase!=='battle'){q.next();continue} const slot=q.unsolved[0]; if(!q.isRevenge&&rand()>=rate)q[HELP](slot.word.id); q.answer(slot.text) }
    boards+=q.revengeGroups?.length??0; p=q.progress };
  run(gate?groupWords(gateWords(words,p,gate),rand):pickSession(accessibleWords(words,map),p,today,12,rand,fog),'normal',gate,fog);
  if(gate){ const a=gateArrivalWords(words,p,gate); if(a.length)run([a],'arrival',null,false) }
  for(const k in shelves) if(!done[k]&&shelves[k].every(id=>p.words[id]&&isRestored(p.words[id]))) done[k]=day; if(gate) gates.push(day);
  if(gate===6){ const l=Object.values(done).sort((a,b)=>a-b); console.log(JSON.stringify({perDay,rate,seed,letters:[1,6,26,56].map(n=>l[n-1]),gates,trips:i,day,boards,restored:Object.values(p.words).filter(isRestored).length})); process.exit() }
}
console.log(JSON.stringify({perDay,rate,seed,trips:'1500回で未到達',restored:Object.values(p.words).filter(isRestored).length}));
