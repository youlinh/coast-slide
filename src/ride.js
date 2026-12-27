export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,v){
  const t=clamp((v-a)/(b-a))
  return t*t*(3-2*t)
}
export function random(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296}
}
export const FINISH=1340, HALF=4.6, MPH=2.23694
// Centreline arc lengths in metres. Ease the curvature at the entrance and exit.
export const turns=[
  [-17,50, .014], [106,174,-.016], [199,237,.006],
  [282,348,-.024], [398,491,.026], [554,623,-.017],
  [673,722,-.022], [753,815,.024], [866,915,-.021],
  [969,1054,.024], [1114,1163,-.019], [1204,1259,-.014], [1285,1330,.009]
]
export function curvature(s){
  for(const [a,b,k] of turns){
    if(s<a)break
    if(s<b)return k*smooth(a,a+11,s)*smooth(b,b-11,s)
  }
  return 0
}
const nodes=[]
const start=-64
let x=0,y=218,z=0,h=-.33
for(let i=start;i<=FINISH+120;i++){
  const k=curvature(i+.5)
  const g=.145+.039*Math.sin(i*.024-.52)+.026*Math.sin(i*.052-1.82)+.016*Math.cos(i*.087)
  nodes.push({x,y,z,h,g,k})
  h+=k*.5
  x+=Math.sin(h)
  z-=Math.cos(h)
  y-=g
  h+=k*.5
}
export function road(s,offset=0){
  const u=clamp(s-start,0,nodes.length-1.001), j=Math.floor(u), t=u-j
  const a=nodes[j], b=nodes[j+1]
  const h=mix(a.h,b.h,t)
  return {x:mix(a.x,b.x,t)+Math.cos(h)*offset,y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)+Math.sin(h)*offset,
    h, g:mix(a.g,b.g,t), k:mix(a.k,b.k,t)}
}
export const traffic=[51,343,579,813,1084,1364,1615,1860,2124,2445]
export function carAt(index,t){
  const s=traffic[index]-t*(index%2?13:12)
  return {s,x:-2.31+.18*Math.sin(.047*s)}
}
export function rivalAt(t){
  const s=19+t*20.2+3*Math.sin(t*.76)
  const k=curvature(s+5)
  return {s,x:clamp(.53+.93*Math.cos(t*1.13)+k*63,-.47,3.05),k}
}
export function bendAhead(s,range=58){
  for(const [a,b,k] of turns){
    if(a>s+range)break
    if(b>s+5 && Math.abs(k)>.015)return {start:a,end:b,dir:Math.sign(k),k}
  }
  return null
}
// Signal the turn with reaction time to spare. Use a lower release threshold
// to avoid alternating hints as soon as braking begins.
export function cue(p){
  const turn=bendAhead(p.s,61)
  if(p.skid){
    if(p.time>.82 && (p.speed<15 || (turn && p.speed<Math.sqrt(8/Math.abs(turn.k)))))return 'release'
    return ''
  }
  if(!turn||turn.end-p.s<11)return ''
  if(p.speed*p.speed*Math.abs(turn.k)>12.1 && turn.start-p.s<p.speed*1.63)
    return turn.dir<0?'left':'right'
  return ''
}
export function createRide(){
  return {
    s:0,x:1.02,speed:21.9,vx:0,time:0,peak:21.9,mood:'ready',steer:0,lean:.55,
    slide:1,dir:1,streak:0,slideDist:0,bestSlide:0,score:0,passed:false,clearCars:0,
    event:'',notice:'',noticeTime:0,reason:'',out:0,skid:false
  }
}
function points(p,value,text){
  p.score+=value
  p.event=text
  p.notice=text+'  +'+value
  p.noticeTime=1.65
}
function cashSlide(p){
  if(p.streak>1){
    const ft=Math.round(p.streak*3.28084)
    points(p,ft+(p.streak>6?50:0),ft+' ft')
    p.bestSlide=Math.max(p.bestSlide,p.streak)
  }
  p.streak=0
}
function crash(p,reason){
  cashSlide(p)
  p.reason=reason
  p.mood='crash'
}
// Fixed-step, road-relative dynamics. Steering changes the line even when the
// tyres have enough grip to follow the road. Hard turns demand a speed cut.
export function tick(p,input,dt){
  if(p.mood!=='run')return
  p.event=''
  p.time+=dt
  p.noticeTime-=dt
  const {g,k}=road(p.s)
  const turn=bendAhead(p.s,61)
  const command=clamp(input.axis,-1,1)
  const sliding=input.brake || p.time<.62
  p.steer=mix(p.steer,command,1-Math.exp(-9*dt))
  if(sliding && !p.skid && p.slide<.5){
    p.dir=Math.abs(command)>.2?Math.sign(command):turn?.dir||Math.sign(k)||Math.sign(p.lean)||1
  }
  p.skid=sliding
  p.slide=mix(p.slide,sliding?1:0,1-Math.exp(-dt*(sliding?11:7.6)))
  const grip=10.5+6.2*p.slide
  const bank=k*p.speed*p.speed
  const lack=Math.sign(bank)*Math.max(0,Math.abs(bank)-grip)
  const steerSpeed=clamp(p.speed*.26,4.4,7.6)
  const target=p.steer*steerSpeed-lack*1.06-p.x*(.55-.45*Math.abs(p.steer))
  p.vx=mix(p.vx,target,1-Math.exp(-dt*(6.2-p.slide*1.7)))
  p.lean=mix(p.lean,clamp(bank*.044+p.steer*.69,-1,1),1-Math.exp(-dt*6.7))
  const accel=1.95+g*19.7-.00435*p.speed*p.speed-.49*Math.abs(p.steer)
  p.speed=clamp(p.speed+dt*(accel-p.slide*(6.1+.125*p.speed)),9.5,35.5)
  p.peak=Math.max(p.peak,p.speed)
  p.x+=p.vx*dt
  const advance=p.speed*dt*Math.sqrt(1-clamp(p.vx*p.vx/(p.speed*p.speed),0,.8))
  p.s+=advance
  if(sliding&&p.speed>15){
    p.streak+=advance
    p.slideDist+=advance
  }else if(p.streak)cashSlide(p)
  const rival=rivalAt(p.time)
  if(!p.passed && p.s>rival.s+1.1){
    p.passed=true
    points(p,300,'超车')
  }
  if(Math.abs(p.x)>HALF+.3){
    p.out+=dt
    if(p.out>.075 || Math.abs(p.x)>HALF+1.18){
      crash(p,lack!==0?'入弯太快，提前按住空格横滑':'冲出路肩，松开方向键可回正')
      return
    }
  }else p.out=0
  for(let n=p.clearCars;n<traffic.length;n++){
    const car=carAt(n,p.time)
    const d=car.s-p.s, gap=Math.abs(car.x-p.x)
    if(d>4)break
    if(d < -2.55){
      if(gap<2.04)points(p,120,'擦身而过')
      p.clearCars=n+1
    }else if(d<2.52 && gap<1.11+.2*p.slide){
      crash(p,'撞上来车，靠右避让')
      return
    }
  }
  if(p.s>=FINISH){
    p.s=FINISH
    cashSlide(p)
    p.mood='finish'
  }
}
