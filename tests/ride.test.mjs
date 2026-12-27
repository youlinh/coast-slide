import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRide,tick,road,FINISH,cue,MPH,turns} from '../src/ride.js'

const dt=1/120
const neutral={axis:0,brake:false}
const running=()=>({...createRide(),mood:'run'})
function until(ride,seconds,input=()=>neutral){
  for(let i=0; i<Math.round(seconds/dt) && ride.mood==='run';i++)tick(ride,input(ride),dt)
  return ride
}

test('The road descends without discontinuities through all bends',()=>{
  for(let s=0;s<FINISH;s++){
    const p=road(s),q=road(s+1),w=road(s,4.6)
    assert.ok(p.y>q.y&&q.y>0)
    assert.ok(Math.abs(p.h-q.h)<.03)
    assert.ok(Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-1)<1e-6)
    assert.ok(Math.abs(Math.hypot(w.x-p.x,w.z-p.z)-4.6)<1e-6)
  }
})
test('A fresh run recreates the opening slide, settles its score and accelerates',()=>{
  const p=running()
  assert.equal(Math.round(p.speed*MPH),49)
  until(p,.52)
  assert.ok(p.streak>6&&p.slide>.9)
  assert.equal(p.score,0)
  until(p,.5)
  assert.equal(p.score,Math.round(p.bestSlide*3.28084)+50)
  const first=p.score,speed=p.speed
  until(p,1.4)
  assert.equal(p.score,first)
  assert.ok(p.speed>speed&&p.slide<.01)
})
test('Direction changes move the rider, not just the camera',()=>{
  const a=until(running(),.48,()=>({axis:1,brake:false}))
  const b=until(running(),.48,()=>({axis:-1,brake:false}))
  assert.ok(a.x-b.x>1&&a.lean>b.lean)
  until(a,2,()=>({axis:1,brake:false}))
  assert.equal(a.mood,'crash')
  assert.match(a.reason,/路肩/)
})
test('A collision in the oncoming lane ends the run and freezes the timer',()=>{
  const p=until(running(),3,p=>({axis:p.time>.73?-1:0,brake:false}))
  assert.equal(p.mood,'crash')
  assert.match(p.reason,/来车/)
  const before=structuredClone(p)
  tick(p,neutral,dt)
  assert.deepEqual(p,before)
})
test('A close pass counts once while a direct collision never awards a pass',()=>{
  const p=until(running(),1.9,p=>({axis:p.time>.4?-1:0,brake:false}))
  assert.equal(p.clearCars,1)
  assert.equal(p.score,210)
  assert.match(p.notice,/擦身/)
})
test('Coasting passes the rival before carrying too much speed into the hairpin',()=>{
  const p=until(running(),18)
  assert.ok(p.passed)
  assert.equal(p.mood,'crash')
  assert.match(p.reason,/入弯/)
  assert.ok(p.s>=turns[3][0] && p.s<turns[3][1])
})
test('Riding the brake continuously stops earning slide points at low speed',()=>{
  const p=until(running(),4,()=>({axis:0,brake:true}))
  const score=p.score
  assert.ok(score>0&&p.speed<15)
  until(p,4,()=>({axis:0,brake:true}))
  assert.equal(p.score,score)
  assert.equal(p.streak,0)
})
test('Following the visible cues with a reaction delay finishes the full route',()=>{
  for(const delay of [.1,.28,.5]){
    let brake=false, wait=0
    const signs=new Set()
    const p=until(running(),95,r=>{
      const text=cue(r)
      if(text){
        signs.add(text)
        wait+=dt
        if(wait>=delay){
          brake=text!=='release'
          wait=0
        }
      }else wait=0
      return {axis:0,brake}
    })
    assert.deepEqual(signs,new Set(['left','release','right']))
    assert.equal(p.mood,'finish')
    assert.equal(p.s,FINISH)
    assert.ok(p.score>500&&p.time>40&&p.time<90)
    const before=structuredClone(p)
    tick(p,neutral,dt)
    assert.deepEqual(p,before)
  }
})
test('Pause and restart preserve and then reset only the correct run',()=>{
  const p=until(running(),3.7)
  p.mood='pause'
  const before=structuredClone(p)
  tick(p,{axis:1,brake:true},dt)
  assert.deepEqual(p,before)
  const next=running()
  assert.equal(next.score,0)
  assert.equal(next.time,0)
  assert.equal(next.s,0)
  assert.equal(next.clearCars,0)
})
