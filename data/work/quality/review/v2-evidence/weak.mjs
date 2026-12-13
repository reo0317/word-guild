import {session,log,browser,wait} from './mobile.mjs'
const help=await session({seed:486,sound:false,speech:false})
await help.start()
for(let i=0;i<5;i++){
  await help.ready()
  const {ids}=await help.board()
  for(let j=0;j<ids.length;j++){
    await help.tap('#gq-teach')
    if(ids.length-j>1)await help.tap('.gq-clue:not(.solved)')
    await help.answer(ids[j],55)
    await wait(110)
  }
}
await help.page.waitForSelector('#gq-res')
await help.shot('70-taught',1800)
await help.tap('.gq-detail summary')
await help.page.locator('.gq-results').scrollIntoViewIfNeeded()
await help.shot('71-taught-list',320)
log('progress',await help.state())
await help.tap('#gq-guild')
await help.shot('72-taught-map',800)
await help.close()
await browser.close()
