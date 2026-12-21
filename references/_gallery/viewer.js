'use strict';
const $ = s => document.querySelector(s);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const link = (url,text,cls='') => '<a class="'+cls+'" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(text)+' '+icon('out')+'</a>';
const sourceName = x => x.source.split(/ · | - /)[0];
const find = file => library.find(x => x.file===file);
const sizes = x => x.page ? 'PDF · p. '+x.page : x.width+' × '+x.height;
// The public gallery serves previews. Full-size images are already in the public
// project at the catalog revision, and the original PDF links support page numbers.
const hosted = location.protocol !== 'file:';
const archive = 'https://raw.githubusercontent.com/joshmcqueen/2027-panigale-v4s-render/fe39e63a84af7f1e3555e09509f83fc70aa435f8/references/';
const preview = x => hosted || x.page ? x.thumb : x.file;
const full = x => {
 if(x.page)return (hosted ? x.media : x.file)+'#page='+x.page;
 return hosted ? archive+x.file : x.file;
};
$('#garage').hidden=!hosted;
if(!hosted)$('.art img').src='photography/studio/front-right.jpg';
const fold = v => String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const strip = x => [x.trim==='Shared' ? 'Shared part' : x.trim==='Unconfirmed' ? 'Trim uncertain': x.trim,x.setup==='Unconfirmed'?'':x.setup,x.exhaust==='Unknown'?'':x.exhaust+' exhaust'].filter(Boolean).join(' · ');
const searchable = library.map(x => fold([x.id,x.title,x.group,x.kind,x.components,x.file,x.angle,x.note,x.source,x.exhaust,x.setup,x.trim,x.trim==='V4 S'?'v4s':'',x.exhaust==='Titanium'?'akrapovic undertail':'',x.time,x.render_role,x.wheel_reference]));
const counts = kind => library.filter(x => x.kind===kind).length;
$('#totals').textContent=counts('Photo')+' photos  ·  '+counts('Still')+' video stills  ·  '+counts('Diagram')+' technical references';
let group='',filtered=[],slides=[],position=0;
const groups = {'':'All references','Studio':'Studio','Launch':'Launch','Video':'Video stills','Parts context':'Parts context','Base comparison':'Base V4'};
$('#groups').innerHTML=Object.entries(groups).map(([v,k])=>'<button data-group="'+v+'">'+k+'</button>').join('');
function options(key, first, vals, labels={}) {
 const s=$('#'+key);
 s.add(new Option(first,''));
 vals.forEach(v=>s.add(new Option(labels[v] || v,v)));
 s.addEventListener('change',render);
}
options('component','All components',[...new Set(library.flatMap(x=>x.components))].sort((a,b)=>a.localeCompare(b)));
options('angle','All angles',['Front','Front three-quarter','Left side','Right side','Rear three-quarter','Rear','Top','Underside','On board','Detail']);
options('exhaust','All exhausts',['Stock','Titanium','Unknown'],{Stock:'Stock · low',Titanium:'Titanium · high',Unknown:'Unclear / hidden'});
options('type','All media',['Photo','Still','Diagram'],{Still:'Video stills',Photo:'Photography',Diagram:'Technical'});
const fields=['component','angle','exhaust','type'].map(id=>$('#'+id));
function card(x){
 const bound=x.page || x.height>x.width || x.width/x.height>1.7 || x.file.startsWith('technical/') || x.file.endsWith('.png') || x.file.includes('brembo');
 const badge=x.time?'▶ '+x.time:x.page?'PDF':x.group==='Parts context'?'PARTS CONTEXT':x.group==='Base comparison'?'BASE V4':x.wheel_reference==='optional_carbon_fiber'?'OPTIONAL WHEELS':x.exhaust==='Titanium'?'TITANIUM EXHAUST':x.exhaust==='Stock'?'STOCK EXHAUST':'';
 const src=x.group==='Studio'?'Studio':x.kind==='Still'?sourceName(x).replace('1000PScom','1000PS'):x.kind==='Diagram'?'Technical':sourceName(x);
 return '<button class="card" data-open="'+x.id+'"><span class="pic'+(bound?' fit':'')+'"><img loading="lazy" decoding="async" src="'+x.thumb+'" alt="">'+(badge?'<span class="chip">'+badge+'</span>':'')+'</span><strong>'+esc(x.title)+'</strong><span class="meta"><span>'+esc(x.angle)+'</span><span>'+esc(src)+'</span></span></button>';
}
function render(){
 const [component,angle,exhaust,type]=fields.map(f=>f.value);
 const terms=fold($('#query').value).split(' ').filter(Boolean);
 filtered=library.filter((x,i)=>(!group || x.group===group) && (!component || x.components.includes(component)) &&
  (!angle || angle===x.angle) && (!exhaust || exhaust===x.exhaust) && (!type || type===x.kind) &&
  terms.every(t=>searchable[i].includes(t)));
 for(const el of document.querySelectorAll('[data-group]')){
  const sel=el.dataset.group===group;
  el.classList.toggle('current',sel);el.setAttribute('aria-pressed',sel);
 }
 fields.forEach(f=>f.classList.toggle('active',!!f.value));
 $('#clear').hidden=!(group || terms.length || fields.some(f=>f.value));
 $('#count').textContent=filtered.length+' / '+library.length+' references';
 $('#grid').innerHTML=filtered.length ? filtered.map(card).join('') : '<div class="empty"><h3>No matching references</h3><p>Try a wider angle or clear the current selection.</p><button class="inline" data-reset>Reset filters</button></div>';
}
function reset(){
 fields.forEach(f=>f.value='');$('#query').value='';group='';render();
}
$('#query').addEventListener('input',render);
$('#clear').onclick=reset;
const modal=$('#modal');
function show(detail,caption,arrows=false){
 $('#detail').innerHTML=detail; $('#counter').textContent=caption;
 $('#prev').hidden=$('#next').hidden=!arrows;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function view(n){
 position=(n+slides.length)%slides.length;
 const x=slides[position],image=preview(x);
 const sources=link(x.url,x.time?'Play at '+x.time:'Source page') + (!x.time && !(hosted && x.page) && x.media && x.url!==x.media?link(x.media,'Original source file'):'');
 const alt=x.also.map((url,i)=>link(url,'Related source '+(i+1))).join('');
 show('<div class="stage '+(x.page?'paper':'')+'"><a href="'+esc(full(x))+'" target="_blank" rel="noopener" title="Open original"><img src="'+image+'" alt="'+esc(x.title)+'"></a></div>'+
 '<div class="detailtext"><h3>'+esc(x.title)+'</h3><small>'+esc([strip(x),x.angle,sizes(x),x.source].join('  ·  '))+'</small><p>'+esc(x.note)+'</p><small>'+esc(x.components.join(' / '))+'</small><div class="actions">'+link(full(x),x.page?'Open PDF':'Full resolution')+sources+alt+'</div></div>',x.id+'   /   '+(position+1)+' of '+slides.length,slides.length>1);
}
function openItem(id){
 const current=location.hash;
 slides=current==='#film'?library.filter(x=>x.time):current==='#specs'?library.filter(x=>x.group==='Studio'||x.wheel_reference==='optional_carbon_fiber'):filtered;
 let at=slides.findIndex(x=>x.id===id);
 if(at===-1){slides=library;at=slides.findIndex(x=>x.id===id);}
 if(at!==-1)view(at);
}
const pairs=[
 ['Profile','photography/press/standard-v4-s-from-the-right.jpg','photography/press/performance-v4-s-from-the-right.jpg','Check how the lower fairing fills the space under the engine when the silencer moves up to the tail.'],
 ['Outlets','exhaust/stock/stock-silencer-outlet.jpg','exhaust/titanium/twin-titanium-outlets.jpg','Compare the low opening and brushed metal finish with the twin outlets, mesh and rims under the seat.'],
 ['Routing','video-stills/mcn/02m05s.jpg','video-stills/1000ps/03m55s.jpg','Use the footpeg and engine case to locate the stock silencer. Trace the titanium collector around the rear shock.'],
 ['Rear view','photography/press/standard-v4-s-from-behind.jpg','photography/press/performance-v4-s-from-behind.jpg','The camera is on a different side in each shot. Look at the space beneath the tail and above the rear tire.']
];
function compare(i){
 const pair=pairs[i],xs=pair.slice(1,3).map(find);
 const tabs=pairs.map((p,n)=>'<button data-pair="'+n+'" aria-pressed="'+(i===n)+'" class="'+(i===n?'on':'')+'">'+p[0]+'</button>').join('');
 const html=xs.map((x,n)=>'<div><h3>'+(n?'Titanium · under the tail':'Stock · at the belly pan')+'</h3><a target="_blank" rel="noopener" href="'+esc(full(x))+'"><img src="'+preview(x)+'" alt="'+esc(x.title)+'"></a><small>'+link(x.url,x.source+(x.time?' · '+x.time:''))+' · '+sizes(x)+'</small></div>').join('');
 show('<div class="rack">'+tabs+'</div><div class="double">'+html+'</div><div class="detailtext"><h3>'+pair[0]+'</h3><p>'+pair[3]+'</p><small>Portimão launch bikes. Compare exhaust details separately from the wheels, brakes and road equipment.</small></div>','EXHAUST COMPARISON');
}
function movies(){
 $('#movies').innerHTML=videos.map(v=>{
 const frame=find(v.chapters.find(c=>c.file).file);
 const shots=v.chapters.map(c=>'<div class="shot"><a class="time" href="'+esc(c.url)+'" target="_blank" rel="noopener">'+c.time+' ↗</a><a href="'+esc(c.url)+'" target="_blank" rel="noopener">'+esc(c.title)+'</a>'+(c.file?'<button data-open="'+find(c.file).id+'">View still ⤢</button>':'<small>Preview</small>')+'</div>').join('');
 return '<article class="movie"><div class="moviehead"><button data-open="'+frame.id+'"><img loading="lazy" src="'+frame.thumb+'" alt="'+esc(frame.title)+'"></button><div><div class="byline">'+esc(v.creator)+' · '+v.duration+' · '+v.stills+' stills</div><h3>'+link(v.url,v.title)+'</h3><p>'+esc(v.note)+'</p></div></div><div class="shots">'+shots+'</div></article>';
 }).join('');
}
function navigate(){
 const section=['#specs','#film'].includes(location.hash)?location.hash:'#library';
 document.querySelectorAll('main>section').forEach(el=>el.hidden='#'+el.id!==section);
 document.querySelectorAll('nav a').forEach(el=>{el.classList.toggle('active',el.hash===section);if(el.hash===section)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});
 if(section==='#film' && !$('#movies').children.length)movies();
 if(modal.open)modal.close();
 window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if('reset' in d)reset();
 if('group' in d){group=d.group;render();}
 if(d.open)openItem(d.open);
 if('compare' in d)compare(0);
 if('pair' in d)compare(Number(d.pair));
});
$('#prev').onclick=()=>view(position-1);
$('#next').onclick=()=>view(position+1);
$('#exit').onclick=()=>modal.close();
modal.addEventListener('click',e=>{
 if(e.target!==modal)return;
 const {left,right,top,bottom}=modal.getBoundingClientRect();
 if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)modal.close();
});
document.addEventListener('keydown',e=>{
 if(!modal.open||$('#next').hidden)return;
 if(e.key==='ArrowRight')view(position+1);
 if(e.key==='ArrowLeft')view(position-1);
});
document.querySelectorAll('nav a, .brand, footer a').forEach(el=>el.addEventListener('click',e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 if(location.hash!==el.hash)history.pushState(null,'',el.hash);
 navigate();
}));
window.addEventListener('hashchange',navigate);
render();navigate();
window.addEventListener('load',()=>{if(location.hash)requestAnimationFrame(()=>window.scrollTo(0,0))});
