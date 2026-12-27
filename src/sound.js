import {clamp} from './ride.js'

// Filtered noise for speed-dependent wind, wheels, a passing car and grinding pucks.
export function makeSound(){
  let ctx,master,layers=[],on=true
  function noise(type,hz,q){
    const source=ctx.createBufferSource()
    const clip=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const samples=clip.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    source.buffer=clip
    source.loop=true
    const filter=ctx.createBiquadFilter()
    filter.type=type;filter.frequency.value=hz;filter.Q.value=q
    const gain=ctx.createGain();gain.gain.value=0
    source.connect(filter);filter.connect(gain);gain.connect(master);source.start()
    return {filter,gain:gain.gain}
  }
  function start(){
    if(!on||!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain();master.connect(ctx.destination)
      layers=[noise('lowpass',560,.54),noise('bandpass',246,1.75),noise('bandpass',1700,1.82),
        noise('bandpass',3200,1.53),noise('lowpass',170,.9),noise('bandpass',223,2.1)]
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function update(p,pass,fall){
    if(!ctx)return
    const v=p.speed/34,t=ctx.currentTime
    const play=on&&(p.mood==='run'||(p.mood==='crash'&&fall<1.75))
    master.gain.setTargetAtTime(play?.58:0,t,.054)
    if(!play)return
    const ground=p.mood==='run'?1:0, slide=p.slide*ground
    const v2=v*v*ground
    const flutter=1+.13*Math.sin(p.s*4.89)+.1*Math.cos(p.s*7.7)
    const gain=[.53*v2,.37*v*flutter*ground,.084*slide,.043*slide*flutter,
      ground?0:Math.exp(-fall*3.5)*1.9+.68*Math.exp(-Math.abs(fall-.78)*19),
      clamp(1-Math.abs(pass)/21)**2*.91*ground]
    const freq=[380+565*v,179+v*332,920+v*970+Math.sin(t*29)*127,3270,213,pass<0?170:320]
    for(let i=0;i<layers.length;i++){
      layers[i].gain.setTargetAtTime(gain[i],t,.03)
      layers[i].filter.frequency.setTargetAtTime(freq[i],t,.048)
    }
  }
  function toggle(){
    on=!on
    if(on)start()
    return on
  }
  return {start,update,toggle}
}
