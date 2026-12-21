import {hasPlateHolder,type Configuration} from '../bike/model'
import {finishById,finishes,type FinishId,type ModelId} from '../bike/finishes'
import {version} from '../../package.json'
import headlights from './panigale-headlights.webp'
import './style.css'

const release=`<span class="version">v${version.replace(/\.0$/,'')}</span>`
const icons={
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8.5V8"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  external:'<path d="M5 19 19 5M6 5h13v13"/>',
  hide:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3.5"/>',
  show:'<path d="m3 3 18 18M8 6c7-4 14 6 14 6l-3 4M16 18C9 22 2 12 2 12l3-4"/>',
  reset:'<path d="M4 10a8.5 8.5 0 1 1 1.4 7M4 4v6h6"/>',
  full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit:'<path d="M9 4v5H4m11-5v5h5m0 6h-5v5M4 15h5v5"/>',
  camera:'<path d="M2 8q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2Z"/><circle cx="12" cy="13" r="4"/>',
  gallery:'<rect x="6" y="3" width="16" height="14" rx="2"/><path d="M2 7v12a2 2 0 0 0 2 2h14M6 14l4-4 3 3 4-5 5 6"/><circle cx="11" cy="7" r="1"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m5 12 4 4 10-10"/>',
  wheel:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="7.4"/><circle cx="12" cy="12" r="1.6"/><path d="m12 10.4 2-5.2m-.5 6.2 5.6-1.1m-6.3 3.2 2.4 5m-4.3-5.1L7 17m3.5-5.6-5.1-3"/>',
  pipe:'<path d="m3 17 3-1 2-4 12-7 2 1-2 5-11 6-3 1-2 1Zm5-5 2 4m6-8.5 2.3 4.4M8 9l8-4"/>',
  plate:'<rect x="2" y="7" width="20" height="13" rx="2"/><path d="M8 7V4h8v3M5 10h1m12 0h1M6 15h3m2 0h2m2 0h3"/>',
  pin:'<path d="M19 10a7 7 0 1 0-14 0c0 4 7 11 7 11s7-7 7-11Z"/><circle cx="12" cy="10" r="2.3"/>',
}
const svg=(key:keyof typeof icons)=>`<svg aria-hidden="true" viewBox="0 0 24 24">${icons[key]}</svg>`
const presets={hero:'Front three-quarter',leftRear:'Rear three-quarter',profile:'Right profile',leftSide:'Left profile',nose:'Headlights',rim:'Rear wheel',exhaust:'Tail',cockpit:'Cockpit'}
const label=(id:string,title:string,img:keyof typeof icons)=>`<button class="round" id="${id}" title="${title}" aria-label="${title}">${svg(img)}</button>`
type Equipment='plate'|'carbon'|'race'
const equipment=(key:Equipment,title:string,part:string,icon:'wheel'|'pipe'|'plate')=>`
  <button class="switch" data-toggle="${key}" role="switch" aria-label="${key==='plate'?'Mirrors and license plate holder':part+' '+title}">
    ${svg(icon)}<span><small>${title}</small><strong>${part}</strong></span><i></i>
  </button>`
const families=[...new Set(finishes.map(f=>f.family))].map(family=>({
  family,items:finishes.filter(f=>f.family===family)
}))
const modelPicker=`
  <div class="models" role="group" aria-label="Panigale model">
    <button data-model="v4">V4</button>
    <button data-model="v4s">V4 S</button>
  </div>`
const palettes=(compact=false)=>families.map(({family,items})=>`
  <div class="${compact?'swatches':'palette'}" role="group" aria-label="${family}">
    <small>${family}</small>
    ${items.map(f=>`
      <button data-finish="${f.id}" aria-label="${f.name}" title="${f.name}">
        <i class="${f.matte?'matte':f.pearl?'pearl':''}" style="background:${f.swatch}"></i>
        ${compact?'':`<span>${f.name}</span>${svg('check')}`}
      </button>`).join('')}
  </div>`).join('')
const finishGuide=`
  <details class="finish-guide">
    <summary>V4 S factory finishes
      <span aria-hidden="true">${finishes.map(f=>`<i style="background:${f.swatch}"></i>`).join('')}</span>
      ${svg('down')}
    </summary>
    ${families.map(({family,items})=>`
      <small>${family}</small>
      <ul>${items.map(f=>`<li><i style="background:${f.swatch}"></i>${f.name}</li>`).join('')}</ul>
    `).join('')}
  </details>`
export function mountUI(config:Configuration, set:(delta:Partial<Configuration>)=>void, view:(name:string,animate:boolean)=>void,
  frame:(top:number,bottom:number)=>void){
  const ui=document.createElement('section')
  ui.id='controls'
  ui.innerHTML=`<header>
    <h1>
      <button id="configure" class="identity" aria-expanded="false" aria-controls="configuration" title="Choose model and finish">
        <img alt="Ducati" src="/shield.svg" width="51" height="55"/>
        <span>
          <span class="model"><span id="model-name"></span>${svg('down')}</span>
          <span class="paint"><span class="year">2027</span><b></b><span id="finish-name"></span>${release}</span>
        </span>
      </button>
    </h1>
    <section id="configuration" aria-label="Model and finish" hidden>
      <div class="selector">
        ${modelPicker}
        ${label('close-configuration','Close model and finish menu','close')}
      </div>
      <div id="finishes">${palettes()}</div>
    </section>
    <nav aria-label="Garage">
      <span id="location">${svg('pin')} Portimão <span>/</span> PADDOCK 2027</span>
      <button class="pill" id="about" aria-haspopup="dialog" aria-controls="about-dialog" title="About this project" aria-label="About this project">${svg('info')}<span>About</span></button>
      <button class="pill" id="cameras" aria-expanded="false" aria-controls="views" title="Camera views" aria-label="Camera views">${svg('camera')}<span>Views</span>${svg('down')}</button>
      ${label('reset','Reset camera (R)','reset')}${label('full','Full screen (F)','full')}${label('hide','Hide controls (H)','hide')}
      <div id="views" hidden>
      ${Object.entries(presets).map(([id,title],i)=>`<button data-view="${id}">${title}<kbd>${i+1}</kbd></button>`).join('')}
      </div>
    </nav>
  </header>
  <footer>
    <button id="dock-toggle" aria-controls="dock" aria-expanded="true">
      <span>Collapse</span>${svg('down')}
    </button>
    <section id="dock" aria-label="Customize your bike">
      <div class="appearance">
        <div class="model-choice"><small>Model</small>${modelPicker}</div>
        <div class="paint-choice">
          <button id="earlier" aria-label="Previous finishes">${svg('down')}</button>
          <div id="paint-strip">${palettes(true)}</div>
          <button id="later" aria-label="More finishes">${svg('down')}</button>
          <button id="explore-s" hidden>Explore ${finishes.length} V4 S finishes ${svg('down')}</button>
        </div>
        <div class="current" aria-live="polite" aria-atomic="true">
          <small><span>Finish</span> <span id="finish-count"></span></small>
          <strong id="dock-finish-name"></strong>
        </div>
      </div>
      <div class="equipment">
        <div id="stance" role="group" aria-label="Stance">
          <small>Stance</small>
          <div>
            <button data-stance="free" aria-pressed="true">Freestanding</button>
            <button data-stance="side" aria-pressed="false">Kickstand</button>
            <button data-stance="rear" aria-pressed="false">Paddock<span> stand</span></button>
          </div>
        </div>
        ${equipment('carbon','Wheels','Carbon fiber','wheel')}
        ${equipment('race','Exhaust','Akrapovič','pipe')}
        ${equipment('plate','Road','Mirrors &amp; plate','plate')}
      </div>
    </section>
  </footer>
  ${label('restore','Show controls (H)','show')}
  <dialog id="about-dialog" aria-labelledby="about-title" closedby="any">
    <img src="${headlights}" width="1280" height="440" alt="" fetchpriority="low">
    ${label('close-about','Close about screen','close')}
    <div class="about-copy">
      <div class="about-heading"><h2 id="about-title">Building the Panigale</h2>${release}</div>
      <p>I built this garage with <b>OpenAI’s Astra 6.3</b> so you can compare the 2027 Panigale V4 and V4&nbsp;S. Choose a model and finish below the bike. Use <b>Collapse</b> for more room and <b>Customize</b> to bring the panel back.</p>
      <p>The <b>V4</b> comes in Ducati Red. On the <b>V4&nbsp;S</b>, try all 11 factory colors, including five from Lamborghini, plus the Performance and Ducati Corse liveries.</p>
      ${finishGuide}
      <p>We modeled the bikes in <b>Three.js</b> using Ducati’s photos and 33 stills Astra pulled from four videos, including the Portimão launch. One frame showed us how the titanium exhaust splits in two under the seat.</p>
      <a class="gallery-link" href="/references/" target="_blank" rel="noopener" title="Open the reference gallery in a new tab">${svg('gallery')}Reference gallery</a>
      <p>If you like this project, <a href="https://github.com/joshmcqueen/2027-panigale-v4s-render" target="_blank" rel="noopener noreferrer">visit my GitHub.${svg('external')}</a></p>
      <p class="signature">-Josh McQueen</p>
    </div>
  </dialog>`
  document.body.appendChild(ui)
  const el=(id:string)=>ui.querySelector<HTMLButtonElement>('#'+id)!
  const models=ui.querySelectorAll<HTMLButtonElement>('[data-model]')
  const paints=ui.querySelectorAll<HTMLButtonElement>('[data-finish]')
  const dock=el('dock'),dockToggle=el('dock-toggle'),strip=el('paint-strip')
  const header=ui.querySelector('header')!,footer=ui.querySelector('footer')!
  function frameBike(){
    const open=!dock.hidden&&!ui.classList.contains('clean')
    const top=header.offsetTop+header.offsetHeight
    const bottom=footer.offsetTop
    header.style.setProperty('--picker-height',Math.max(128,bottom-top)+'px')
    // Short landscape screens have a clear space between the title and the toolbar.
    const compact=innerHeight<=500&&innerWidth>innerHeight
    if(open)frame(compact?header.offsetTop:top,bottom)
    else frame(0,innerHeight)
  }
  const layout=new ResizeObserver(frameBike)
  for(const element of [ui,header,footer])layout.observe(element)

  function updateArrows(){
    el('earlier').disabled=strip.scrollLeft<1
    el('later').disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1
  }
  function revealFinish(){
    if(dock.hidden)return
    strip.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
    updateArrows()
  }
  strip.onscroll=updateArrows
  new ResizeObserver(()=>{
    // Fit a whole number of touch targets between the two paging arrows.
    const width=strip.clientWidth
    if(!width)return
    strip.style.setProperty('--step',width/Math.max(1,Math.floor(width/42))+'px')
    revealFinish()
  }).observe(strip)
  el('earlier').onclick=()=>strip.scrollBy({left:-strip.clientWidth})
  el('later').onclick=()=>strip.scrollBy({left:strip.clientWidth})
  dockToggle.onclick=()=>{
    const from=footer.offsetTop
    dock.hidden=!dock.hidden
    dockToggle.setAttribute('aria-expanded',String(!dock.hidden))
    dockToggle.querySelector('span')!.textContent=dock.hidden?'Customize':'Collapse'
    revealFinish()
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      footer.animate([{translate:`0 ${from-footer.offsetTop}px`},{translate:'0 0'}],{duration:200,easing:'ease-out'})
    }
  }
  const count=(n:number)=>String(n).padStart(2,'0')
  function syncSelection(){
    const current=finishById(config.finish)
    const model=config.model==='v4s'?'V4 S':'V4'
    el('model-name').innerHTML='Panigale V4'+(config.model==='v4s'?' <em>S</em>':'')
    el('finish-name').textContent=current.name
    el('dock-finish-name').textContent=current.name
    el('finish-count').textContent=`${count(finishes.indexOf(current)+1)} / ${count(config.model==='v4s'?finishes.length:1)}`
    el('explore-s').hidden=config.model==='v4s'
    ui.querySelector<HTMLElement>('.paint b')!.style.background=current.swatch
    el('configure').setAttribute('aria-label',`Choose model and finish, Panigale ${model}, ${current.name}`)
    for(const b of models)b.setAttribute('aria-pressed',String(b.dataset.model===config.model))
    for(const b of paints){
      b.hidden=config.model==='v4'&&b.dataset.finish!=='red'
      b.setAttribute('aria-pressed',String(b.dataset.finish===config.finish))
    }
    revealFinish()
  }
  function toggleConfiguration(open:boolean){
    el('configuration').hidden=!open
    el('configure').setAttribute('aria-expanded',String(open))
    if(open)showSelection()
  }
  function showSelection(){
    el('finishes').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  function closeConfiguration(){
    toggleConfiguration(false)
    el('configure').focus({preventScroll:true})
  }
  function selectModel(model:ModelId){
    set({model})
    syncSelection()
    showSelection()
  }
  for(const b of models)b.onclick=()=>selectModel(b.dataset.model as ModelId)
  el('explore-s').onclick=()=>{
    selectModel('v4s')
    dock.querySelector<HTMLButtonElement>('[data-model="v4s"]')!.focus({preventScroll:true})
  }
  for(const b of paints)b.onclick=()=>{
    set({finish:b.dataset.finish as FinishId})
    syncSelection()
  }
  syncSelection()
  el('configure').onclick=()=>toggleConfiguration(Boolean(el('configuration').hidden))
  el('close-configuration').onclick=closeConfiguration
  const toggleViews=(open:boolean)=>{
    el('views').hidden=!open
    el('cameras').setAttribute('aria-expanded',String(open))
  }
  const clean=(on:boolean)=>{
    toggleViews(false)
    toggleConfiguration(false)
    ui.classList.toggle('clean',on)
    el('restore').toggleAttribute('hidden',!on)
    for(const e of ui.querySelectorAll<HTMLElement>('header,footer'))e.inert=on
    frameBike()
  }
  clean(false)
  el('hide').onclick=()=>clean(true)
  el('restore').onclick=()=>clean(false)
  const pose=(id:string)=>{toggleViews(false);toggleConfiguration(false);view(id,true)}
  el('reset').onclick=()=>pose('hero')
  el('cameras').onclick=()=>toggleViews(Boolean(el('views').hidden))
  const about=ui.querySelector<HTMLDialogElement>('#about-dialog')!
  el('about').onclick=()=>{
    toggleViews(false)
    about.showModal()
  }
  about.onclose=()=>{about.querySelector('details')!.open=false}
  el('close-about').onclick=()=>about.close()
  function dismissOutside(e:Event){
    const target=e.target as Element
    if(!target.closest('#views,#cameras'))toggleViews(false)
    if(!target.closest('#configuration,#configure'))toggleConfiguration(false)
  }
  document.addEventListener('pointerdown',dismissOutside)
  document.addEventListener('focusin',dismissOutside)
  for(const b of ui.querySelectorAll<HTMLButtonElement>('[data-view]')){
    b.onclick=()=>{pose(b.dataset.view!);el('cameras').focus({preventScroll:true})}
  }
  const stances=ui.querySelectorAll<HTMLButtonElement>('[data-stance]')
  for(const b of stances)b.onclick=()=>{
    set({stance:b.dataset.stance as Configuration['stance']})
    for(const other of stances)other.setAttribute('aria-pressed',String(b===other))
  }
  const switches=ui.querySelectorAll<HTMLButtonElement>('[data-toggle]')
  function syncEquipment(){
    for(const b of switches){
      const key=b.dataset.toggle as Equipment
      b.setAttribute('aria-checked',String(key==='plate'?hasPlateHolder(config):config[key]))
      if(key==='plate'){
        b.disabled=config.race
        b.querySelector('small')!.textContent=config.race?'Stock only':'Road'
        b.title=config.race?'Switch to the stock exhaust to enable the mirrors and plate holder.':'Mirrors and license plate holder'
        if(config.race)b.setAttribute('aria-description',b.title)
        else b.removeAttribute('aria-description')
      }
    }
  }
  for(const b of switches)b.onclick=()=>{
    const key=b.dataset.toggle as Equipment
    set({[key]:!config[key]})
    syncEquipment()
  }
  syncEquipment()
  const full=el('full')
  if(!document.fullscreenEnabled)full.hidden=true
  full.onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  document.addEventListener('fullscreenchange',()=>{
    full.innerHTML=svg(document.fullscreenElement?'exit':'full')
    full.title=document.fullscreenElement?'Leave full screen (F)':'Full screen (F)'
    full.setAttribute('aria-label',full.title)
  })
  document.addEventListener('keydown',e=>{
    if(about.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
    switch(e.key.toLowerCase()){
      case 'h': clean(!ui.classList.contains('clean'));break
      case 'escape':
        if(!el('configuration').hidden)closeConfiguration()
        else clean(false)
        break
      case 'r': pose('hero');break
      case 'f': if(!full.hidden)full.click();break
      default: if(/^[1-8]$/.test(e.key))pose(Object.keys(presets)[Number(e.key)-1])
    }
  })
}
