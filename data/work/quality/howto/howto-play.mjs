// 担当フォルダで node howto-play.mjs。完成 MP4 をスマホ幅で無音・等速再生する。
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

const root = import.meta.dirname
mkdirSync(join(root, 'work'), { recursive: true })
const b = await chromium.launch().catch(() => chromium.launch({ executablePath:'/opt/pw-browsers/chromium' }))
try {
  const p = await b.newPage({ viewport:{ width:390, height:844 }, isMobile:true, hasTouch:true })
  for (const [file,tag,times] of [['操作動画','full',[15,29,48.7,54,58,69,87]],['簡易版','short',[9,16,25]]]) {
    await p.goto(pathToFileURL(join(root,'v2-'+file+'.mp4')).href, { waitUntil:'domcontentloaded' })
    const v = p.locator('video')
    const start = tag === 'full' && process.argv.includes('--resume') ? 53 : 0
    await v.evaluate(async (el,from) => {
      el.pause()
      el.controls = false
      el.muted = true
      el.playsInline = true
      el.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:black'
      el.currentTime = from
      await el.play()
    },start)
    console.log(tag,await v.evaluate(el=>[innerWidth,innerHeight,el.videoWidth,el.videoHeight,el.duration,el.muted,el.playbackRate]))
    for (const t of times.filter(t=>t>=start)) {
      await p.waitForFunction(t=>document.querySelector('video').currentTime>=t,t)
      await p.screenshot({ path:join(root,'work',tag+'-'+t+'.png') })
    }
    await p.waitForFunction(()=>document.querySelector('video').ended)
    const state=await v.evaluate(el=>[el.currentTime,el.ended,el.error?.message??null])
    console.log(tag,state)
    assert(state[1] && !state[2])
  }
} finally { await b.close() }
