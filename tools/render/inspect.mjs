import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const base=process.env.VIEWER||'http://127.0.0.1:5173/'
 const width=+(process.env.W||1440),height=+(process.env.H||900)
 const page=await browser.newPage({viewport:{width,height}})
 page.on('pageerror',e=>console.log('ERROR',e.message,e.stack?.slice(0,800)))
 page.on('console',msg=>{if(['warning','error'].includes(msg.type())) console.log(msg.text().slice(0,1200))})
 await mkdir('artifacts/inspect',{recursive:true})
 for(const arg of process.argv.slice(2)){
   const [name,stance,parts]=arg.split(':')
   const isUI=name==='ui'
   if(page.url()==='about:blank'||isUI||!page.url().includes('?review')){
      await page.goto(new URL(isUI?'':'?review&quality=full',base).href)
   }
   if(!isUI){
     await page.waitForFunction(()=>window.garage?.ready,null,{timeout:12000})
     await page.evaluate(({name,stance,parts})=>{
       const race=!!parts?.includes('T')
       window.garage.view(name)
       // Keep the factory comparison consistent with the road-equipped WebGPU still.
       window.garage.set({stance:stance||'free',carbon:!!parts?.includes('C'),race,plate:!race})
     },{name,stance,parts})
     await page.waitForFunction(()=>window.garage?.stats().samples>=32,null,{timeout:20000})
     console.log(name,await page.evaluate(()=>window.garage.stats()))
   }else{await page.locator('#dock').waitFor();await page.locator('#start').waitFor({state:'detached'});await page.waitForTimeout(1000)}
   await page.screenshot({path:'artifacts/inspect/'+arg.replaceAll(':','-')+'.png'})
 }
}finally{await browser.close()}
