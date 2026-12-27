import {V} from './render.js'
import {group,block,oval,link,tube,Batch} from './geometry.js'
import {traffic,carAt,road,rivalAt,clamp} from './ride.js'
import {rider} from './rider.js'

export function place(obj,p){
  obj.position.set(p.x,p.y,p.z)
  obj.rotation.set(-Math.atan(p.g),-p.h,0,'YXZ')
}
function wagon(scene,mat,color){
  const root=group(scene)
  const trim=mat('PLAIN',0x26252a,null,.21,28), paint=mat('PLAIN',color,null,.91,38)
  const window=mat('PLAIN',0x293441,null,1.28,90)
  const chrome=mat('PLAIN',0xa59f98,null,.87),light=mat('PLAIN',0xfff3c0,null,1.27)
  block(root,trim,0,.414,0,1.78,.38,4.32)
  block(root,paint,0,.751,0,1.853,.565,4.34)
  block(root,paint,0,1.041,.008,1.78,.064,4.23)
  block(root,trim,0,.577,2.19,1.872,.164,.221)
  block(root,chrome,0,.56,2.306,1.82,.052,.035)
  block(root,trim,0,.834,2.187,.869,.21,.081)
  for(let i=0;i<4;i++)block(root,chrome,0,.747+i*.052,2.237,.875,.015,.012)
  block(root,light,0,.544,2.34,.33,.14,.02)
  const b=new Batch()
  const bottom=(s,d)=>V(.88*d,1.061,s>0?1.19:-2.04)
  const top=(s,d)=>V(.762*d,1.64,s>0?.57:-1.9)
  for(const d of [-1,1]){
    b.quad(bottom(1,d),bottom(-1,d),top(-1,d),top(1,d))
    b.quad(bottom(d,-1),bottom(d,1),top(d,1),top(d,-1))
    for(const s of [-1,1]){
      link(root,paint,bottom(s,d),top(s,d),.062)
      const z=s*1.404
      tube(root,trim,.855*d,.37,z,.374,.244,.374).rotation.z=Math.PI/2
      tube(root,chrome,.982*d,.37,z,.218,.02,.218).rotation.z=Math.PI/2
      tube(root,trim,.998*d,.37,z,.085,.025,.085).rotation.z=Math.PI/2
    }
    for(const z of [-1.18,-.06])link(root,trim,V(.892*d,1,z),V(.77*d,1.644,z),.052)
    block(root,light,d*.658,.822,2.185,.348,.191,.063)
    block(root,mat('PLAIN',0xe25b13),d*.878,.832,2.185,.084,.19,.064)
    oval(root,trim,d*1.01,1.214,.833,.154,.085,.108)
    block(root,trim,d*.936,.604,0,.026,.05,4.18)
    link(root,trim,V(.58*d,1.739,-1.72),V(.58*d,1.739,.44),.03)
    block(root,mat('PLAIN',0xb62813),d*.773,.796,-2.189,.214,.315,.022)
  }
  b.done(root,window)
  block(root,paint,0,1.675,-.663,1.648,.091,2.69)
  oval(root,mat('PLAIN',0xdca246),.06,1.827,-.54,.39,.05,1.999)
  for(const z of [-1.2,.4])block(root,trim,.06,1.874,z,.84,.015,.062)
  return root
}
export function trafficScene({scene,material}){
  const rival=rider(scene,material,true)
  const cars=[0x883d26,0xe4ded2,0x3f6365].map(c=>wagon(scene,material,c))
  let passSide=0
  return (p,after)=>{
    const t=p.time+after
    for(const c of cars)c.visible=false
    for(let i=Math.max(0,p.clearCars-1);i<traffic.length;i++){
      const v=carAt(i,t)
      if(v.s<p.s-14)continue
      if(v.s>p.s+210||v.s>1349)break
      const car=cars[i%3]
      car.visible=true
      place(car,road(v.s,v.x))
    }
    const v=rivalAt(t)
    rival.root.visible=v.s<p.s+156&&v.s>p.s-3&&v.s<1345
    if(!rival.root.visible)return
    const gap=Math.abs(p.s-v.s)
    if(gap>9||p.time<.1)passSide=0
    else if(!passSide)passSide=p.x>1.53?-1:1
    v.x+=clamp(1.85-gap*.205,0,1.34)*passSide
    place(rival.root,road(v.s,clamp(v.x,-.47,3.94)))
    rival.pose(v.k*35,clamp(Math.abs(v.k)*77-.44),Math.sign(v.k)||1,t+.8)
  }
}
