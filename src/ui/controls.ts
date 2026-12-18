import {hasPlateHolder,type Configuration} from '../bike/model'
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
  down:'<path d="m6 9 6 6 6-6"/>',
  orbit:'<path d="M19 8c6 3 2 9-7 9S-1 11 5 8m5 6 3 3-3 3"/><circle cx="12" cy="7.5" r="3"/>',
  scroll:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  wheel:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="7.4"/><circle cx="12" cy="12" r="1.6"/><path d="m12 10.4 2-5.2m-.5 6.2 5.6-1.1m-6.3 3.2 2.4 5m-4.3-5.1L7 17m3.5-5.6-5.1-3"/>',
  pipe:'<path d="m3 17 3-1 2-4 12-7 2 1-2 5-11 6-3 1-2 1Zm5-5 2 4m6-8.5 2.3 4.4M8 9l8-4"/>',
  plate:'<rect x="2" y="7" width="20" height="13" rx="2"/><path d="M8 7V4h8v3M5 10h1m12 0h1M6 15h3m2 0h2m2 0h3"/>',
  pin:'<path d="M19 10a7 7 0 1 0-14 0c0 4 7 11 7 11s7-7 7-11Z"/><circle cx="12" cy="10" r="2.3"/>',
}
const svg=(key:keyof typeof icons)=>`<svg aria-hidden="true" viewBox="0 0 24 24">${icons[key]}</svg>`
const presets={hero:'Front three-quarter',leftRear:'Rear three-quarter',profile:'Right profile',leftSide:'Left profile',nose:'Headlights',rim:'Rear wheel',exhaust:'Tail',cockpit:'Cockpit'}
const label=(id:string,title:string,img:keyof typeof icons)=>`<button class="round" id="${id}" title="${title}" aria-label="${title}">${svg(img)}</button>`
type Equipment=Exclude<keyof Configuration,'stance'>
const equipment=(key:Equipment,title:string,part:string,icon:'wheel'|'pipe'|'plate')=>`
  <button class="switch" data-toggle="${key}" role="switch" aria-label="${key==='plate'?'License plate holder':part+' '+title}">
    ${svg(icon)}<span><small>${title}</small><strong>${part}</strong></span><i></i>
  </button>`
export function mountUI(config:Configuration, set:(delta:Partial<Configuration>)=>void, view:(name:string,animate:boolean)=>void){
  const ui=document.createElement('section')
  ui.id='controls'
  ui.innerHTML=`<header>
    <div class="identity">
      <img alt="Ducati" src="/shield.svg" width="51" height="55"/>
      <div><h1>Panigale V4 <em>S</em></h1>
        <p>2027 <b></b> Ducati Red ${release}</p>
      </div>
    </div>
    <nav aria-label="Garage">
      <span id="location">${svg('pin')} Portimão <span>/</span> Box 27</span>
      <button class="pill" id="about" aria-haspopup="dialog" aria-controls="about-dialog" title="About this project" aria-label="About this project">${svg('info')}<span>About</span></button>
      <button class="pill" id="cameras" aria-expanded="false" aria-controls="views" title="Camera views" aria-label="Camera views">${svg('camera')}<span>Views</span>${svg('down')}</button>
      ${label('reset','Reset camera (R)','reset')}${label('full','Full screen (F)','full')}${label('hide','Hide controls (H)','hide')}
      <div id="views" hidden>
      ${Object.entries(presets).map(([id,title],i)=>`<button data-view="${id}">${title}<kbd>${i+1}</kbd></button>`).join('')}
      </div>
    </nav>
  </header>
  <footer>
    <div id="hint">${svg('orbit')} Drag to orbit <span></span>${svg('scroll')} Scroll to zoom</div>
    <div id="dock">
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
      ${equipment('plate','Tail','Plate holder','plate')}
    </div>
  </footer>
  ${label('restore','Show controls (H)','show')}
  <dialog id="about-dialog" aria-labelledby="about-title" closedby="any">
    <img src="${headlights}" width="1280" height="440" alt="" fetchpriority="low">
    ${label('close-about','Close about screen','close')}
    <div class="about-copy">
      <div class="about-heading"><h2 id="about-title">Building the Panigale</h2>${release}</div>
      <p>I built this demo with <b>OpenAI’s Astra 6.3</b>. We used photos from Ducati’s website to work out the proportions of the 2027 Panigale V4&nbsp;S.</p>
      <p>Astra pulled 33 stills from four videos, including footage from the press launch at Portimão. One frame showed us how the titanium exhaust splits in two under the seat.</p>
      <p>We built the bike and garage from scratch in <b>Three.js</b>, right down to the tire tread and the reflections on the floor.</p>
      <p>If you like this project, <a href="https://github.com/joshmcqueen/2027-panigale-v4s-render" target="_blank" rel="noopener noreferrer">visit my GitHub.${svg('external')}</a></p>
      <p class="signature">-Josh McQueen</p>
    </div>
  </dialog>`
  document.body.appendChild(ui)
  const el=(id:string)=>ui.querySelector<HTMLButtonElement>('#'+id)!
  const toggleViews=(open:boolean)=>{
    el('views').hidden=!open
    el('cameras').setAttribute('aria-expanded',String(open))
  }
  const clean=(on:boolean)=>{
    toggleViews(false)
    ui.classList.toggle('clean',on)
    el('restore').toggleAttribute('hidden',!on)
    for(const e of ui.querySelectorAll<HTMLElement>('header,footer'))e.inert=on
  }
  clean(false)
  el('hide').onclick=()=>clean(true)
  el('restore').onclick=()=>clean(false)
  const pose=(id:string)=>{toggleViews(false);view(id,true)}
  el('reset').onclick=()=>pose('hero')
  el('cameras').onclick=()=>toggleViews(Boolean(el('views').hidden))
  const about=ui.querySelector<HTMLDialogElement>('#about-dialog')!
  el('about').onclick=()=>{
    toggleViews(false)
    about.showModal()
  }
  el('close-about').onclick=()=>about.close()
  document.addEventListener('pointerdown',e=>{
    if(!(e.target as Element).closest('#views,#cameras'))toggleViews(false)
  })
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
        b.querySelector('small')!.textContent=config.race?'Stock only':'Tail'
        b.title=config.race?'The undertail exhaust replaces the plate holder':'License plate holder'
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
      case 'escape': clean(false);break
      case 'r': pose('hero');break
      case 'f': if(!full.hidden)full.click();break
      default: if(/^[1-8]$/.test(e.key))pose(Object.keys(presets)[Number(e.key)-1])
    }
  })
}
