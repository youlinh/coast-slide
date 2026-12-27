import {V,renderer} from './render.js'
import {terrain,ground} from './terrain.js'
import {scenery} from './scenery.js'
import {rider} from './rider.js'
import {trafficScene,place} from './vehicles.js'
import {group} from './geometry.js'
import {road,mix,clamp,smooth,random} from './ride.js'
import * as T from 'three'

function slideParticles(scene){
  const rng=random(736), count=90
  const objects=[], pos=new Float32Array(count*6), colors=new Float32Array(count*6)
  for(let i=0;i<count;i++)objects.push({age:0,p:V(),v:V()})
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.BufferAttribute(pos,3))
  geom.setAttribute('color',new T.BufferAttribute(colors,3))
  const lines=new T.LineSegments(geom,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}))
  lines.frustumCulled=false
  scene.add(lines)
  let index=0, left=0
  return (p,dt)=>{
    if(p.slide>.87&&p.mood==='run'){
      left+=dt*99
      while(left>=1){
        const a=road(p.s-.17,p.x+p.dir*1.15)
        const obj=objects[index++%count]
        obj.p.set(a.x,a.y+.022,a.z)
        obj.v.set(rng()*2-1,rng()*1.5,.2+rng()*2)
        obj.age=.05+rng()*.136
        left--
      }
    }
    let j=0
    for(const o of objects){
      if((o.age-=dt)<=0)continue
      o.v.y-=dt*11
      o.p.addScaledVector(o.v,dt)
      o.p.toArray(pos,j)
      o.p.clone().addScaledVector(o.v,.012+rng()*.04).toArray(pos,j+3)
      const strength=clamp(o.age*12)
      colors.set([strength,.62*strength,.09*strength,0,0,0],j)
      j+=6
    }
    geom.attributes.position.needsUpdate=true
    geom.attributes.color.needsUpdate=true
    geom.setDrawRange(0,j/3)
  }
}
export function makeView(canvas){
  const engine=renderer(canvas)
  const {camera,scene,material}=engine
  terrain(engine)
  const updateScenery=scenery(engine)
  const player=rider(scene,material)
  const traffic=trafficScene(engine)
  const sparks=slideParticles(scene)
  const tumble=group(player.root)
  tumble.add(player.person)
  let side=0, frame=0, roll=0
  const cameraPos=V()
  function draw(p,dt,time,endTime,fade){
    const crash=p.mood==='crash', ready=p.mood==='ready'
    const a=crash?endTime:0
    const speed=p.speed
    const s=p.s+(crash?speed*(1-Math.exp(-a*1.41))*.54:0)
    const sideSign=Math.sign(p.x)||-1
    const curb=Math.abs(p.x)>4.6
    const offset=crash?mix(p.x,curb?5.18*sideSign:p.x-sideSign*1.65,1-Math.exp(-a*2)):p.x
    const anchor=road(s,offset)
    const c=road(s)
    if(ready||frame===0||p.time<dt*1.5){
      side=offset*.91
      roll=0
    }
    frame++
    const wobble=ready?.03*Math.sin(time*1.19):0
    place(player.root,anchor)
    const spin=player.pose(p.lean+wobble,p.slide,p.dir,crash?p.time+Math.min(1.7,a):time,smooth(0,.38,a))
    if(crash){
      const b=Math.min(a,2.2), f=(1-Math.exp(-b*2.36))/(1-Math.exp(-2.2*2.36))
      const hop=Math.max(0,3.4*b-4.7*b*b)+Math.max(0,1.65*(b-.73)-4.4*(b-.73)**2)
      const slope=ground(s,offset).y-c.y
      const tilt=Math.atan((ground(s,offset+.3).y-ground(s,offset-.3).y)/.6)
      tumble.rotation.set(-Math.PI*2.5*f,sideSign*f*2.75,sideSign*f*.26,'YXZ')
      tumble.rotateOnWorldAxis(V(0,0,1),tilt)
      player.person.position.y=-.81
      const minHeight=player.clearance(tumble.quaternion)
      const lift=.81*(1-smooth(.08,.84,b))+hop
      tumble.position.set(0,slope+Math.max(lift,minHeight),0)
      const slip=(1-Math.exp(-b*2.9))
      const spinTime=smooth(0,1.32,b)
      const boardX=(curb?-1:1)*sideSign*slip*1.84
      const boardY=ground(s-slip,offset+boardX).y-c.y
      const tiltBoard=Math.abs(Math.sin(spinTime*Math.PI*2))*.52
      player.deck.position.set(boardX,boardY+tiltBoard+hop*.39,slip)
      player.deck.rotation.set(spinTime*Math.PI*2,spinTime*7.9-spin,spinTime*Math.PI*2,'YXZ')
    }else{
      tumble.position.set(0,0,0)
      tumble.rotation.set(0,0,0)
      player.person.position.y=0
      player.deck.position.set(0,0,0)
      player.deck.rotation.x=0
    }
    updateScenery(s)
    traffic(p,a)
    sparks(p,dt)
    const z=clamp((speed-14)/19)
    const portrait=clamp((1.45-camera.aspect)*.86)
    const approach=ready?1:1-smooth(0,1.9,p.time)
    const dist=2.88+z*.275-p.slide*.1+portrait*1.34+smooth(0,1.23,a)*1.03
    const shake=ready?0:Math.sin(time*34.1)*.0049+Math.cos(time*63)*.003
    side=mix(side,offset*.91,1-Math.exp(-6*dt))
    const xShift=side-p.slide*p.dir*.105-.11*p.lean-.125*approach-smooth(0,1,a)*sideSign*.81
    const pos=road(s-dist,xShift)
    const height=1.175+.223*z+.287*portrait+shake+smooth(0,1.4,a)*1.62
    cameraPos.set(pos.x,pos.y+height,pos.z)
    camera.position.copy(cameraPos)
    camera.fov=47+8.5*z+portrait*8.6-p.slide*1.98
    camera.updateProjectionMatrix()
    const delta=(offset-side)*.16+smooth(0,1,a)*sideSign*.13
    const heading=c.h+delta+c.k*(4.3+2*portrait)+.046*p.dir*p.slide*portrait-.059*approach*(1-portrait)
    const down=Math.atan(c.g)+.048+.014*z-.008*p.slide+portrait*.031+smooth(0,1.2,a)*.39
    roll=mix(roll,-.067*p.lean+.018*p.dir*p.slide,1-Math.exp(-dt*4))
    camera.rotation.set(-down,-heading,roll,'YXZ')
    const deckPos=player.deck.getWorldPosition(V())
    engine.draw(deckPos,c.h,c.h-player.deck.rotation.y,time,ready?0:.047*z*(1-clamp(a*1.8)),fade)
  }
  return {draw,reduce:engine.reduce}
}
