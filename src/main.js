import {createRide,road,tick,rivalAt,carAt,traffic,FINISH,cue,MPH} from './ride.js'
import {makeView} from './view.js'
import {makeSound} from './sound.js'

const $=id=>document.getElementById(id)
const canvas=$('world'), radar=$('course').getContext('2d'), sound=makeSound()
const keys=new Set(),touches=new Map()
const isTouch=()=>matchMedia('(pointer:coarse),(max-width:720px)').matches
let ride=createRide(),view,acc=0,ending=0,sceneTime=0,flash=0,last=0
let slow=0,previous='',fastest=0,high=0
try{
  fastest=Number(localStorage.getItem('coast-slide.time'))||0
  high=Number(localStorage.getItem('coast-slide.score'))||0
}catch{}
function input(){
  const values=Array.from(touches.values())
  const left=keys.has('ArrowLeft')||keys.has('KeyA')||values.includes('left')
  const right=keys.has('ArrowRight')||keys.has('KeyD')||values.includes('right')
  const brake=keys.has('Space')||keys.has('ArrowDown')||keys.has('KeyS')||values.includes('brake')
  return {axis:Number(right)-Number(left),brake}
}
function clear(){
  touches.clear()
  keys.clear()
  document.querySelectorAll('#pads button').forEach(b=>b.classList.remove('on'))
}
function start(){
  sound.start()
  if(ride.mood==='run')return
  if(ride.mood!=='pause'){
    ride=createRide()
    ending=0;sceneTime=0;flash=.4
  }
  ride.mood='run'
  clear()
  acc=0
  last=performance.now()
  updateHUD()
}
function pause(){
  if(ride.mood==='run'){
    ride.mood='pause'
    clear()
    updateHUD()
    sound.update(ride,0,ending)
  }else if(ride.mood==='pause')start()
}
function mute(){
  const on=sound.toggle()
  $('waves').setAttribute('d',on?'M16 8q4 4 0 8 M19 5q7 7 0 14':'M16 8l6 8 M22 8l-6 8')
  $('sound').setAttribute('aria-label',on?'关闭声音':'开启声音')
}
$('play').onclick=start
$('pause').onclick=pause
$('sound').onclick=mute
window.addEventListener('keydown',e=>{
  const key=e.code
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(!['ArrowLeft','ArrowRight','ArrowDown','KeyA','KeyD','KeyS','KeyM','KeyP','Space','KeyR','Escape','Enter'].includes(key))return
  e.preventDefault()
  if(e.repeat||!view)return
  if(key==='KeyM')return mute()
  if(key==='Escape'||key==='KeyP')return pause()
  if(key==='KeyR'){ride.mood='reset';start();return}
  if(ride.mood!=='run'&&(key==='Space'||key==='Enter')){
    start()
    if(key==='Space')keys.add(key)
    return
  }
  keys.add(key)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function lostFocus(){
  clear()
  if(ride.mood==='run')pause()
}
window.addEventListener('blur',lostFocus)
document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus()})
window.addEventListener('contextmenu',e=>e.preventDefault())
for(const button of document.querySelectorAll('[data-action]')){
  button.addEventListener('pointerdown',e=>{
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,button.dataset.action)
    button.classList.add('on')
  })
  const release=e=>{
    touches.delete(e.pointerId)
    if(!Array.from(touches.values()).includes(button.dataset.action))button.classList.remove('on')
  }
  for(const name of ['pointercancel','pointerup','lostpointercapture'])button.addEventListener(name,release)
}
function map(){
  const c=radar
  c.clearRect(0,0,400,430)
  const p=road(ride.s),sin=Math.sin(p.h),cos=Math.cos(p.h)
  const project=(s,x=0)=>{
    const a=road(s,x), dx=a.x-p.x,dz=a.z-p.z
    return [dx*cos+dz*sin,-dx*sin+dz*cos]
  }
  const points=[]
  for(let i=-20;i<146;i+=2){
    if(ride.s+i>FINISH)break
    const q=project(ride.s+i),k=Math.abs(road(ride.s+i).k)
    points.push({q,color:k>.019?'#fb5338':k>.013?'#ffad32':'#fff5de'})
  }
  const lx=Math.min(...points.map(p=>p.q[0])),rx=Math.max(...points.map(p=>p.q[0]))
  const ty=Math.min(...points.map(p=>p.q[1])),by=Math.max(...points.map(p=>p.q[1]))
  const scale=Math.min(2.73,348/(rx-lx),363/(by-ty))
  c.save()
  c.translate(365-rx*scale,209-(ty+by)*.5*scale)
  c.scale(scale,scale)
  c.lineJoin='round';c.lineCap='round'
  c.beginPath();points.forEach(a=>c.lineTo(...a.q))
  c.strokeStyle='#261e1abb';c.lineWidth=6.2;c.stroke()
  for(let j=1;j<points.length;j++){
    c.beginPath();c.moveTo(...points[j-1].q);c.lineTo(...points[j].q)
    c.strokeStyle=points[j].color;c.lineWidth=3.9;c.stroke()
  }
  function dot(point,color){
    if(point.s<ride.s-20||point.s>ride.s+144||point.s>FINISH)return
    c.beginPath();c.arc(...project(point.s,point.x),5.4,0,2*Math.PI)
    c.fillStyle=color;c.fill()
  }
  dot(rivalAt(ride.time),'#53dcac')
  for(let j=ride.clearCars;j<traffic.length;j++)dot(carAt(j,ride.time),'#ff4538')
  c.beginPath();c.moveTo(0,-12);c.lineTo(8,8);c.lineTo(0,4);c.lineTo(-8,8)
  c.closePath();c.fillStyle='white';c.fill()
  c.restore()
}
function updateHUD(){
  const mode=ride.mood
  if(mode!==previous){
    previous=mode
    document.body.dataset.mode=mode
    $('pause').style.visibility=['run','pause'].includes(mode)?'visible':'hidden'
    $('pause').setAttribute('aria-label',mode==='pause'?'继续':'暂停')
    $('pause').setAttribute('title',mode==='pause'?'继续 (Esc)':'暂停 (Esc)')
    $('pause').querySelector('path').setAttribute('d',mode==='pause'?'M7 5v14l11-7Z':'M8 5v14M16 5v14')
    let title='海岸速降', label='开始滑行', info=''
    if(mode==='finish'){
      title='抵达海湾'
      label='再滑一次'
      const record=!fastest||ride.time<fastest
      if(record)fastest=ride.time
      high=Math.max(high,ride.score)
      try{
        localStorage.setItem('coast-slide.time',fastest)
        localStorage.setItem('coast-slide.score',high)
      }catch{}
      info=ride.time.toFixed(1)+' 秒  ·  '+ride.score+' 分  ·  极速 '+Math.round(ride.peak*MPH)+' mph\n'+
        (record?'刷新纪录':'最快 '+fastest.toFixed(1)+' 秒')+'  ·  最高 '+high+' 分'
    }else if(mode==='crash'){
      title='摔车了'
      label='再来一次'
      info=ride.reason.replace('空格横滑',isTouch()?'横滑键':'空格横滑')+'  ·  '+Math.floor(ride.s)+' m'
    }else if(mode==='pause'){
      title='已暂停'
      label='继续滑行'
      info='距终点 '+Math.ceil(FINISH-ride.s)+' m'
    }
    $('info').textContent=info
    $('title').textContent=title
    $('play').querySelector('span').textContent=label
    $('guide').textContent=(mode==='ready'||mode==='pause')?(isTouch()?'点按左右键转向　长按横滑过弯':'← →  控制方向　 按住空格横滑过弯'):
      isTouch()?'':'空格重开'
  }
  $('timer').textContent=ride.time.toFixed(1)
  $('speed').firstElementChild.textContent=Math.round(ride.speed*MPH*(mode==='crash'?Math.exp(-ending*.98):1))
  $('score').textContent=ride.score
  $('event').textContent=ride.streak>1?Math.round(ride.streak*3.28084)+' ft':ride.noticeTime>0?ride.notice:''
  const instruction=cue(ride)
  let hint=''
  if(mode==='run'){
    if(instruction==='right'||instruction==='left'){
      hint=(isTouch()?'按住横滑':'按住空格')+'<small>减速通过'+(instruction==='right'?'右':'左')+'弯</small>'
    }else if(instruction==='release'){
      hint='松开加速'
    }else if(ride.s>FINISH-80){
      hint=Math.ceil(FINISH-ride.s)+' m<small>即将到达终点</small>'
    }
  }
  if($('hint').innerHTML!==hint)$('hint').innerHTML=hint
  map()
}
let needsFrame=true
window.addEventListener('resize',()=>{needsFrame=true})
function animate(now){
  const raw=(now-last)/1000
  const dt=Math.min(.08,Math.max(0,raw))
  last=now
  const settled=ride.mood==='finish'&&ending>1.8||ride.mood==='crash'&&ending>5.5
  if((ride.mood==='pause'||settled)&&!needsFrame){
    requestAnimationFrame(animate)
    return
  }
  needsFrame=false
  if(ride.mood!=='pause'){
    sceneTime+=dt
    if(ride.mood==='run'){
      acc+=dt
      const controls=input()
      while(acc>=1/120){
        tick(ride,controls,1/120)
        acc-=1/120
      }
    }
    if(ride.mood==='crash'||ride.mood==='finish')ending+=dt
    flash=Math.max(0,flash-dt*2.9)
    if(raw>.031 && raw<.21 && sceneTime>1)slow++
    else slow=Math.max(0,slow-1)
    if(slow>66){view.reduce();slow=0}
  }
  view.draw(ride,ride.mood==='pause'?0:dt,sceneTime,ending,flash)
  const car=ride.clearCars<traffic.length?carAt(ride.clearCars,ride.time):{s:Infinity}
  sound.update(ride,car.s-ride.s,ending)
  updateHUD()
  requestAnimationFrame(animate)
}
try{
  view=makeView(canvas)
  last=performance.now()
  requestAnimationFrame(animate)
}catch(e){
  $('loading').textContent='无法启动 3D 场景，请使用启用硬件加速的新版浏览器。'
  console.error(e)
}
