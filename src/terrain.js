import * as T from 'three'
import {FINISH,road,random,mix,smooth,clamp} from './ride.js'
import {V,rgb,paint} from './render.js'
import {Batch} from './geometry.js'

const seeds=random(298), field=Float32Array.from({length:65536},seeds)
export function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y)
  const at=(i,j)=>field[(i&255)+((j&255)<<8)]
  x=smooth(0,1,x-a); y=smooth(0,1,y-b)
  return mix(mix(at(a,b),at(a+1,b),x),mix(at(a,b+1),at(a+1,b+1),x),y)
}
function hills(x,z){
  let amp=.53,n=0
  for(let i=0;i<7;i++){
    n+=amp*noise(x,z)
    const a=x*1.83+z*.93
    z=z*1.83-x*.93
    x=a
    amp*=.51
  }
  return n
}
function cracks(){
  return paint(1024,3072,(ctx,w,h)=>{
    const rand=random(722)
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h)
    function split(x,y,len,angle,width){
      ctx.beginPath()
      ctx.moveTo(x,y)
      for(let i=0;i<len;i++){
        const d=angle+(rand()-.5)*1.68
        x+=Math.sin(d)*(5+rand()*14)
        y+=Math.cos(d)*(5+rand()*14)
        ctx.lineTo(x,y)
      }
      ctx.lineWidth=width
      ctx.strokeStyle='rgba(50,40,30,0.65)'
      ctx.stroke()
      ctx.lineWidth=width*.26;ctx.strokeStyle='#201d1c';ctx.stroke()
      return [x,y]
    }
    for(let j=0;j<18;j++){
      let x=rand()*w, y=rand()*h
      let angle=j%4===0?1.56:rand()-.5
      for(let i=0;i<2+rand()*5;i++){
        ;[x,y]=split(x,y,4+rand()*13,angle,1+rand()*4)
        if(rand()>.5)split(x,y,5+rand()*8,angle+1.9,1.4)
        angle+=rand()-.5
      }
    }
    for(let i=0;i<25;i++){
      ctx.beginPath()
      let x=rand()*w,y=rand()*h
      ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x+rand()*100-50,y+120,x+rand()*160-80,y+240+rand()*180)
      ctx.strokeStyle='rgba(60,48,45,.15)'
      ctx.lineWidth=rand()*9
      ctx.stroke()
    }
  })
}
export function cliff(s){
  return Math.max(1-smooth(48,100,s),smooth(347,411,s)*(1-smooth(485,552,s)),
    smooth(722,764,s)*(1-smooth(828,857,s)),smooth(938,996,s)*(1-smooth(1047,1124,s)))
}
export function ground(s,u){
  const d=Math.abs(u), p=road(s,clamp(u,-30,30))
  if(d<=4.96)return V(p.x,p.y,p.z)
  const a=d-4.96
  const rough=noise(s*.17,u*.27)-.46
  const rough2=noise(s*.042,u*.031)-.42
  let shift=0
  if(u>0){
    shift=cliff(s)*(.63+rough2*.88)*smooth(1,8,a)+.07+rough2*.57
  }else{
    shift=-.118-.51*smooth(0,20,a)+rough2*.49
  }
  p.y+=a*shift+rough*Math.min(.7,a*.15)+rough2*Math.min(1,a*.39)-.045
  if(d>30){
    const more=(d-30)*Math.sign(u)
    p.x+=more*.93
    p.z-=more*.36
    if(u>=0){
      const range=hills(p.x/163,p.z/130)
      const foot=25*shift
      const rise=(.075+.42*range)*more+104*(range-.48)
      const high=rise+Math.max(more-125,0)*.13
      p.y=road(s).y+mix(foot,high,smooth(0,156,more))
      p.y+=10*(hills(p.x/34,p.z/39)-.5)
    }else{
      const crags=32*(hills(p.x/57,p.z/82)-.49)
      p.y=road(s).y-15+more*(1.23+.55*noise(s*.016,u*.018))+crags
    }
  }
  return V(p.x,p.y,p.z)
}
const ico=new T.IcosahedronGeometry(1,1).attributes.position
const small=new T.IcosahedronGeometry(1,0).attributes.position
export function stone(batch,rng,anchor,w,h,d,shade,detail=false){
  const points=detail?ico:small, angle=rng()*6.28
  const base=rgb(shade).multiplyScalar(.77+.33*rng())
  const skew=rng()*.64-.32, seed=rng()*17
  for(let j=0;j<points.count;j++){
    const a=points.getX(j), b=points.getY(j), c=points.getZ(j)
    const v=.69+noise(a*4+b*2+seed,c*4+seed)*.56
    const pos=V((Math.sign(a)*Math.abs(a)**.78+skew*b)*w,b*h,Math.sign(c)*Math.pow(Math.abs(c),.78)*d)
      .applyAxisAngle(V(0,1,0),angle).multiplyScalar(v).add(anchor)
    const k=batch.pt(pos,base.clone().multiplyScalar(.83+b*.32))
    if(j%3===2)batch.i.push(k-2,k-1,k)
  }
}
export function terrain({scene,material}){
  const pavement=new Batch(), slopes=new Batch(), inland=new Batch()
  const inlandColumns=119
  const offsets=[-201,-170,-145,-124,-108,-94,-82,-73,-65,-49,-36,-30,-26,-22,-19,-17,-15,-13,-11,-9.5,-8,-7,-6.3,-5.8,-5.35,-5,-4.925,
    4.925,5,5.35,5.8,6.3,7,8,9.5,11,13,15,17,19,22,26,30,36,49,65]
  for(let s=-55;s<=FINISH+110;s++){
    const left=ground(s,-4.96), right=ground(s,4.96)
    const j=pavement.pt(left,0xffffff,-4.96,s)
    pavement.pt(right,0xffffff,4.96,s)
    if(j)pavement.row(j-2,j)
    for(let i=0;i<offsets.length;i++){
      const u=offsets[i]
      const p=ground(s,u)
      const k=noise(s*.055,u*.35)
      const col=rgb(0xc39553).lerp(rgb(0x604632),smooth(12,4.96,Math.abs(u))*(.44+.4*k))
      const idx=slopes.pt(p,col.multiplyScalar(.83+.26*k))
      if(s>-55&&i&&u!==4.925)slopes.row(idx-offsets.length-1,idx-1)
    }
    if(s%4===0){
      for(let i=0;i<inlandColumns;i++){
        const u=i*7+54
        const p=ground(s,u)
        p.y-=(1-smooth(54,80,u))*12
        const j=inland.pt(p,rgb(0xc0955f).multiplyScalar(.8+.42*noise(s*.022,u*.02)))
        if(i&&j>=inlandColumns)inland.row(j-inlandColumns-1,j-1)
      }
    }
  }
  pavement.done(scene,material('ROAD',0xffffff,cracks()),false)
  slopes.done(scene,material('LAND'),false)
  inland.done(scene,material('LAND'),false)

  // Layers of coastal ridges taper into the sea, leaving a clear western horizon.
  for(let m=0;m<3;m++){
    const far=new Batch()
    for(let i=0;i<=86;i++){
      for(let j=0;j<=212;j++){
        const t=i/86
        const x=-1040-m*470+j*15
        const z=-1179-725*m-i*10+100*Math.sin(x*.008)-42
        const f=hills(x*.0027+6*m,z*.0036)
        const cape=smooth(-835-390*m,-190-380*m,x+388*(f-.5))
        const y=-32+Math.pow(Math.sin(t*Math.PI),.64)*cape*(42+98*m+(230+120*m)*f)
          +Math.sin(t*Math.PI)*139*(hills(x*.014,z*.014)-.52)
        const k=far.pt(V(x,y,z),rgb(0x8c735e).multiplyScalar(.85+.3*noise(x*.018,z*.018)))
        if(i&&j)far.row(k-214,k-1)
      }
    }
    far.done(scene,material('LAND'),false)
  }
  const rocks=new Batch(), rng=random(629)
  for(let m=0;m<17;m++){
    const x=-363-rng()*795,z=-rng()*1750
    const size=3+rng()**2*45
    for(let i=0;i<6;i++){
      const d=size*(1-i*.15)
      stone(rocks,rng,V(x+size*rng()*2.5,0,z+size*rng()*2),d,d*(.56+rng()),d*1.3,0x847564,true)
    }
  }
  rocks.done(scene,material('ROCK'),false)
}
