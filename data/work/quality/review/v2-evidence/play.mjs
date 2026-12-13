import {chromium} from '/opt/node22/lib/node_modules/playwright/index.mjs';
import {createInterface} from 'node:readline';
import {appendFileSync} from 'node:fs';
const browser=await chromium.launch().catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}))
const url='http://localhost:8018/products/word-guild/index.html'
const mobile={viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}
const page=await browser.newPage(mobile)
const cdp=await page.context().newCDPSession(page)
const log=(...a)=>{console.log(...a);appendFileSync('actions.log',JSON.stringify([Date.now(),...a])+'\n')}
page.on('pageerror',e=>log('pageerror',e.message))
page.on('console',m=>{if(['error','warning'].includes(m.type()))log(m.type(),m.text())})
const body=async()=>log(await page.locator('body').innerText())
const wait=t=>page.waitForTimeout(t)
const tap=async(x,y)=>{log('tap',x,y);await page.touchscreen.tap(x,y)}
const drag=async(points,ms=130)=>{log('drag',points,ms);for(const [i,[x,y]] of points.entries()){await cdp.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':'touchMove',touchPoints:[{x,y}]});await wait(ms)} await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
const shot=async(name,t=0)=>{await wait(t);await page.screenshot({path:name+'.png',timeout:5000});log('shot',name,Math.round(await page.evaluate(()=>performance.now())))}
const go=async(path='')=>{log('go',path);await page.goto(url+path,{waitUntil:'domcontentloaded'})}
const read=createInterface({input:process.stdin})
log(browser.version(),mobile)
for await (const line of read){if(line==='stop')break;try{log('command',line);await eval('(async()=>{'+line+'})()')}catch(e){log('runner',e.message)}console.log('DONE')}
await browser.close()
