// MY27 worldwide configurator names. Colors are sRGB visual matches under
// the garage lights, not measured paint samples. See references/finishes.
export type ModelId = 'v4' | 'v4s'
const dark = '#101116'
const ducati = 'Ducati', lamborghini = 'Lamborghini', liveries = 'Liveries'
const paints = [
  {id:'red',    name:'Ducati Red',         color:'#d30309', family:ducati, ink:dark},
  {id:'yellow', name:'Ducati Yellow',      color:'#ffbe09', family:ducati, ink:dark},
  {id:'black',  name:'Thrilling Black',    color:'#151519', family:ducati, ink:'#505155'},
  {id:'gp19',   name:'Racing Red GP19',    color:'#f4110d', family:ducati, ink:dark},
  {id:'aviator',name:'Aviator Grey',       color:'#545860', family:ducati, ink:dark},
  {id:'arctic', name:'Arctic White Silk',  color:'#e5e5e8', family:ducati, ink:dark},
  {id:'xanto',  name:'Arancio Xanto',      color:'#fd4209', family:lamborghini, ink:dark},
  {id:'belenus',name:'Giallo Belenus',     color:'#ffe00d', family:lamborghini, ink:dark},
  {id:'scandal',name:'Verde Scandal',      color:'#c4eb0a', family:lamborghini, ink:dark},
  {id:'pasifae',name:'Viola Pasifae',      color:'#9d22df', family:lamborghini, ink:dark},
  {id:'uranus', name:'Blu Uranus',         color:'#019ec3', family:lamborghini, ink:dark},
  {id:'performance',name:'Performance Livery', color:'#bfc1ca', family:liveries, ink:dark,
    swatch:'linear-gradient(135deg,#eeeef2 42%,#d81014 42% 54%,#7e8189 54% 66%,#111319 66%)'},
  {id:'corse',name:'Ducati Corse Livery', color:'#d30309', family:liveries, ink:'#ededf0',
    swatch:'linear-gradient(25deg,#111319 26%,#fafafa 26% 51%,#d30309 51% 60%,#fafafa 60% 65%,#d30309 65%)'},
] as const
export type FinishId = typeof paints[number]['id']
export const finishes = paints.map(p=>({
  ...p, swatch:'swatch' in p ? p.swatch : p.color,
  matte:p.id==='aviator'||p.id==='arctic',
  pearl:p.family===lamborghini,
}))
export type Finish = typeof finishes[number]
export function finishById(id:FinishId){
  return finishes.find(f=>f.id===id) ?? finishes[0]
}
