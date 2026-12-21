import type { Finish } from './finishes'

type Context=CanvasRenderingContext2D
type Draw=()=>void

// Vector capitals reconstructed from V4S-011, -037 and -054. Keep the
// letterforms in their own coordinates so a decal can span several panels.
function pen(c:Context){
  return (x:number,d:string)=>{
    c.save()
    c.translate(x,0)
    c.fill(new Path2D(d),'evenodd')
    c.restore()
  }
}

export function panigale(c:Context){
  const draw=pen(c)
  draw(0, 'M0 0H60Q66 0 66 5V19Q66 26 60 26H14V36H0ZM14 9V17H51Q53 17 53 15V11Q53 9 51 9Z')
  draw(65, 'M0 36L29 0H52L81 36H64L59 29H22L17 36ZM29 21H52L41 7Z')
  draw(151, 'M0 0H19L55 25V0H69V36H50L14 11V36H0Z')
  draw(228, 'M0 0H14V36H0Z')
  draw(250, 'M6 0H67V9H15V27H53V22H36V14H67V36H6Q0 36 0 30V6Q0 0 6 0Z')
  draw(320, 'M0 36L29 0H52L81 36H64L59 29H22L17 36ZM29 21H52L41 7Z')
  draw(405, 'M0 0H14V26H61V36H0Z')
  draw(473, 'M0 0H63V9H14V14H62V22H14V27H63V36H0Z')
}

function ducati(c:Context){
  const draw=pen(c)
  draw(0, 'M0 0H51C89 0 106 16 106 50C106 84 86 100 52 100H0ZM43 27V73H48C60 73 64 64 64 50C64 36 60 27 48 27Z')
  draw(114, 'M0 0H41V64Q41 75 51 75Q61 75 61 64V0H102V62Q102 103 51 103Q0 103 0 62Z')
  draw(224, 'M105 40H62C61 28 59 24 52 24C44 24 42 33 42 50S44 76 52 76C60 76 61 70 62 60H105Q102 103 52 103Q0 103 0 50Q0 -3 52 -3Q103 -3 105 40Z')
  draw(328, 'M0 100L34 0H89L121 100H77L74 84H46L43 100ZM51 61H69L60 22Z')
  draw(438, 'M0 0H96V30H69V100H27V30H0Z')
  draw(542, 'M0 0H41V100H0Z')
}

const v='M0 0H54L118 67L185 0H240L139 100H97Z'
const four='M0 55L92 0H167V55H190V78H167V100H121V78H0ZM63 55H121V21Z'
const sMark='M0 76H119Q127 76 127 68V62H22Q0 62 0 45V22Q0 0 24 0H175V24H53Q46 24 46 32V38H153Q175 38 175 56V77Q175 100 152 100H0Z'

// Millimetres on the side elevation. Mirror only the letter placement on
// the far side so both sets read left to right with the same forward rake.
function stamp(c:Context,side:number,x:number,y:number,angle:number,draw:Draw){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(side,-1)
  draw()
  c.restore()
}

export function badge(c:Context,side:number,x:number,y:number,width:number,height:number,angle:number,ink:string,trim?:string){
  stamp(c,side,x,y,angle,()=>{
    const span=trim?596:408
    c.scale(width/span,height/100)
    c.transform(1,0,-.48,1,24-span/2,-50)
    const draw=pen(c)
    c.fillStyle=ink
    draw(0,v)
    draw(218,four)
    if(trim){
      c.fillStyle=trim
      draw(421,sMark)
    }
  })
}

function factory(c:Context,side:number,finish:Finish,base:boolean,lower:boolean){
  if(lower){
    c.fillStyle=base?finish.color:finish.id==='black'?'#303135':'#131417'
    c.fillRect(400,0,1100,900)
    if(base)badge(c,side,837,235,89,20,-.224,finish.ink)
    else badge(c,side,862,231,138,19,-.224,'#ed151d',finish.id==='black'?'#101114':'#8d8e91')
    return
  }
  c.fillStyle=finish.color
  c.fillRect(400,0,1100,900)
  stamp(c,side,1168,576,.514,()=>{
    c.fillStyle=finish.ink
    c.scale(225/1024,225/1024)
    c.translate(-512,-128)
    c.save()
    c.transform(1.54,0,-.271,1.35,86,21)
    ducati(c)
    c.restore()
    c.transform(1.39,0,-.26,1.23,side>0?224:58,179)
    panigale(c)
  })
}

const black='#111319', red='#d30309', white='#ededf0'
function stripe(c:Context,color:string,points:number[][]){
  c.fillStyle=color
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  c.fill()
}

// Racing graphics follow one continuous projection across the shoulder,
// cooling gill, chin and radiator cheek. The alternator on the left sits
// further forward than the clutch, leaving less room for the type above it.
function corse(c:Context,side:number){
  c.fillStyle=black
  c.fillRect(400,0,1100,900)
  stripe(c,red,[[520,660],[1210,490],[1030,319],[1007,319],[520,477]])
  stripe(c,white,[[520,900],[1450,900],[1450,286],[520,594]])
  stripe(c,red,[[520,900],[1450,900],[1450,481],[520,785]])
  stripe(c,white,[[785,736],[986,671],[1004,657],[1230,583],[1254,582],[1335,551],
    [1335,528],[1232,573],[981,655],[785,716]])
  badge(c,side,side>0?940:963,398,side>0?158:119,46,-.32,white)
  stamp(c,side,side>0?947:928,256,-.324,()=>{
    c.fillStyle=white
    c.scale(side>0 ? .32 : .35,.325)
    c.transform(1,0,-.19,1,-478,-50)
    ducati(c)
    c.translate(590,0)
    c.font='132px Arial, sans-serif'
    c.scale(389/c.measureText('CORSE').width,1.02)
    c.fillText('CORSE',0,96)
  })
}

function performance(c:Context,side:number,silver:string){
  c.fillStyle=silver
  c.fillRect(400,0,1100,900)
  stripe(c,'#858795',[[804,787],[985,735],[1046,744],[990,719],[950,705],[805,744]])
  stripe(c,'#fc2014',[[534,606],[863,496],[961,299],[887,306],[775,374],[520,395]])
  stripe(c,'#62636e',[[520,531],[937,395],[1068,94],[525,92]])
  stripe(c,black,[[520,479],[938,339],[1049,95],[520,95]])
  stripe(c,'#f71911',[[837,372],[940,338],[951,314],[848,348]])
  // The two letters straddle the diagonal opening. Separate outlines let
  // the V sit above the slot on the right and below it on the left.
  c.strokeStyle=black
  c.lineWidth=5.6
  c.lineJoin='round'
  if(side>0){
    c.stroke(new Path2D('M989 718 L1032 705 1043 650 1105 681 1147 668 1048 616 1011 628 Z'))
    c.stroke(new Path2D('M1102 563 L1112 582 1193 620 1252 601 1228 558 1244 552 1235 535 1218 540 1212 529 1173 542 1179 553 Z M1154 568 L1190 558 1208 591 Z'))
  }else{
    c.stroke(new Path2D('M1246 578 L1208 591 1181 548 1153 599 1121 587 1162 518 1196 507 Z'))
    c.stroke(new Path2D('M1133 647 L1070 702 1013 720 1012 673 995 679 994 659 1011 653 1010 636 1047 624 1048 641 1132 618 Z M1094 646 L1048 679 1048 660 Z'))
  }
  stamp(c,side,side>0?986:1018,423,-.32,()=>{
    c.fillStyle=black
    c.scale(side>0 ? .57 : .45,side>0 ? .58 : .47)
    c.transform(1,0,-.18,1,-282,-50)
    ducati(c)
  })
}

// Scales on the two sides of the seam are identical, including at the
// folded returns. A smaller dedicated chin sheet keeps the stock two-tone
// break on the actual panel edge, independent of the viewing angle.
export function fairingArtwork(c:Context,side:number,finish:Finish,base:boolean,lower:boolean){
  c.translate(0,c.canvas.height)
  c.scale(2,-2)
  c.translate(lower?-440:-704,-96)
  if(finish.id==='corse')corse(c,side)
  else if(finish.id==='performance')performance(c,side,finish.color)
  else factory(c,side,finish,base,lower)
}
