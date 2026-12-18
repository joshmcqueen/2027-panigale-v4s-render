// Sweep an entire revolution using pointer input, and save a visual check.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=new URL('/?review',process.argv[2]||'http://127.0.0.1:5173/')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try {
  const errors=[]
  const page=await browser.newPage({viewport:{width:960,height:600}})
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.goto(url.href)
  await page.waitForFunction(()=>window.garage?.ready)
  await page.evaluate(()=>{
    const sheet=document.createElement('canvas')
    sheet.width=1600;sheet.height=750
    window.sheet=sheet.getContext('2d')
    window.garage.set({race:true,carbon:true,stance:'rear'})
    window.garage.view('profile')
  })
  const shots=[]
  for(let i=0;i<12;i++) {
    // OrbitControls uses 2 pi radians per viewport height times rotation speed .6.
    await page.mouse.move(480,300)
    await page.mouse.down()
    await page.mouse.move(480+600/(12*.6),300,{steps:3})
    await page.mouse.up()
    await page.waitForFunction(()=>window.garage.stats().samples===8)
    shots.push(await page.evaluate(i=>{
      const ctx=window.sheet,x=i%4*400,y=Math.floor(i/4)*250
      ctx.drawImage(document.querySelector('#app canvas'),x,y,400,250)
      const pixels=ctx.getImageData(x+125,y+50,150,150).data
      let red=0
      for(let k=0;k<pixels.length;k+=4)if(pixels[k]>85&&pixels[k]>2*Math.max(pixels[k+1],pixels[k+2]))red++
      return {red,eye:window.garage.stats().position}
    },i))
  }
  await mkdir('artifacts/review',{recursive:true})
  const image=await page.evaluate(()=>window.sheet.canvas.toDataURL().split(',')[1])
  await writeFile('artifacts/review/orbit.png',Buffer.from(image,'base64'))
  assert.deepEqual(errors,[])
  assert(shots.every(s=>s.red>100),'Motorcycle may be occluded')
  assert(Math.abs(shots.at(-1).eye[0]-.01)<.1,'Orbit did not return to its starting point')
  console.log('Full orbit passed, 12 views')
} finally {
  await browser.close()
}
