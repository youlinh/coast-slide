import {V,paint,rgb} from './render.js'
import {road,turns,FINISH,random,smooth} from './ride.js'
import {group,Batch} from './geometry.js'
import {stone,cliff,ground,noise} from './terrain.js'

function grassMap(){
  const rng=random(811)
  return paint(256,192,(ctx,w,h)=>{
    for(let j=0;j<195;j++){
      const x=rng()*w,y=h+3
      const r=(.13+rng()**1.7*.81)*(1-.4*Math.abs(x/w-.5))
      const tipX=x+(rng()-.38)*49*r, tipY=h-h*r
      const width=.8+rng()*2.3
      const l=.39+rng()*.58
      const gradient=ctx.createLinearGradient(x,h,tipX,tipY)
      gradient.addColorStop(0,'rgb(68,52,35)')
      gradient.addColorStop(1,'rgb('+[255*l,249*l,229*l].join(',')+')')
      ctx.fillStyle=gradient
      ctx.beginPath();ctx.moveTo(x-width*.5,y)
      ctx.quadraticCurveTo(x,tipY+21,tipX,tipY)
      ctx.quadraticCurveTo(x+width*.5,tipY+17,x+width,y)
      ctx.fill()
      if(r>.59 && rng()>.6){
        ctx.fillStyle='#fadc9b';ctx.beginPath()
        ctx.ellipse(tipX,tipY,.87,5+rng()*5,(tipX-x)/86,0,6.284);ctx.fill()
      }
    }
  })
}
function leafMap(){
  const rng=random(814)
  return paint(256,256,ctx=>{
    for(let i=0;i<79;i++){
      const a=rng()*Math.PI*2,d=Math.sqrt(rng())*99
      const x=128+d*Math.sin(a),y=128+d*Math.cos(a)
      for(let j=0;j<39;j++){
        const b=rng()*Math.PI*2,rad=32*Math.sqrt(rng())
        const u=x+Math.sin(b)*rad,v=y+Math.cos(b)*rad
        const lum=(.43+rng()*.47)*(1.16-v*.00144)
        ctx.fillStyle='rgb('+[lum*255,lum*255,lum*224].join(',')+')'
        ctx.beginPath()
        ctx.ellipse(u,v,rng()*5+1.8,rng()*9+2,rng()*6.29,0,6.284)
        ctx.fill()
      }
    }
  })
}
function signMap(type,dir){
  return paint(256,256,ctx=>{
    ctx.translate(128,128)
    ctx.scale(dir,1)
    if(type==='arrow'){
      ctx.fillStyle='#ffba1c'
      ctx.fillRect(-123,-126,246,252)
      ctx.fillStyle='#211f1a'
      ctx.beginPath();ctx.moveTo(-112,-125);ctx.lineTo(-6,-125);ctx.lineTo(110,0)
      ctx.lineTo(-6,125);ctx.lineTo(-112,125);ctx.lineTo(5,0);ctx.fill()
    }else if(type==='turn'){
      ctx.save()
      ctx.rotate(Math.PI*.25)
      ctx.fillStyle='#ffb313';ctx.fillRect(-90,-90,180,180)
      ctx.strokeStyle='#382210';ctx.lineWidth=4
      ctx.strokeRect(-84,-84,168,168)
      ctx.restore()
      ctx.strokeStyle='#211c15';ctx.lineWidth=20
      ctx.beginPath();ctx.moveTo(-24,63);ctx.lineTo(-24,14)
      ctx.quadraticCurveTo(-24,-26,30,-26);ctx.stroke()
      ctx.fillStyle='#211c15';ctx.beginPath()
      ctx.moveTo(15,-58);ctx.lineTo(66,-26);ctx.lineTo(15,6);ctx.fill()
    }else{
      ctx.fillStyle='#fff0ce';ctx.fillRect(-128,-128,256,256)
      ctx.fillStyle='#201f1e'
      for(let x=0;x<6;x++)for(let y=0;y<6;y++)
        if((x+y)%2===0)ctx.fillRect(x*43-128,y*43-128,43,43)
    }
  })
}
function tuft(b,p,width,height,col,a,tip=col,lean=0){
  const dx=Math.cos(a)*width*.5,dz=Math.sin(a)*width*.5
  b.quad(V(p.x-dx,p.y,p.z-dz),V(p.x+dx,p.y,p.z+dz),
    V(p.x+dx+lean,p.y+height,p.z+dz),V(p.x-dx+lean,p.y+height,p.z-dz),col,tip)
}
function bush(b,rng,base,r,shade=0x676124){
  const width=r*(.66+rng()*.43)
  for(let i=0;i<5;i++){
    const pos=base.clone().add(V((rng()-.5)*r*.94,(rng()-.6)*r*.33,(rng()-.5)*r*.82))
    const col=rgb(shade).multiplyScalar(.73+rng()*.5)
    tuft(b,pos,width*1.65,r*(.77+rng()*.57),col.clone().multiplyScalar(.46),i*1.98,
      col.clone().multiplyScalar(1.42),r*(rng()-.47)*.6)
  }
}
function oak(bark,leaf,rng,base,size){
  const pivot=base.clone().add(V((rng()-.47)*.32,.31,(rng()-.5)*.27).multiplyScalar(size))
  const wood=0x493728
  bark.beam(base,pivot,.052*size,.035*size,wood,8)
  for(let k=0;k<6;k++){
    const t=rng()+k*1.1
    const q=pivot.clone().add(V(Math.cos(t)*.24,.15+rng()*.26,Math.sin(t)*.24).multiplyScalar(size))
    bark.beam(pivot,q,.035*size,.017*size,wood)
    for(let j=0;j<3;j++){
      const ang=t+rng()*2.8-1.4
      const v=q.clone().add(V(Math.cos(ang)*.20,.12+rng()*.21,Math.sin(ang)*.20).multiplyScalar(size))
      bark.beam(q,v,.018*size,.005*size,wood,5)
      const r=(.122+rng()*.202)*size
      bush(leaf,rng,v.clone().add(V(0,-.45*r,0)),r,rng()>.4?0x5f602d:0x484e24)
      if(j===1)stone(bark,rng,v,r*.57,r*.39,r*.6,0x32391a)
    }
  }
}
function pole(b,s,end){
  const loc=(q,u,y)=>{
    const p=road(q,6.38+u)
    return V(p.x,p.y+y,p.z)
  }
  const pos=(u,y)=>loc(s,u,y)
  const wood=0x765339
  b.beam(pos(0,-1.5),pos(0,8.07),.151,.089,wood,9)
  b.beam(pos(-1.5,7.5),pos(1.5,7.5),.09,.09,wood)
  for(const side of [-1,1])b.beam(pos(0,6.8),pos(side*.9,7.5),.028,.028,0x3b3735)
  for(const dx of [-1.33,-.61,.61,1.33]){
    const start=pos(dx,7.74),finish=loc(end,dx,7.74)
    b.beam(pos(dx,7.51),start,.068,.064,0x454947)
    let prev=start
    for(let i=1;i<=12;i++){
      const t=i/12
      const p=start.clone().lerp(finish,t)
      p.y-=4*t*(1-t)*.54
      b.beam(prev,p,.014,.014,0x302923,3)
      prev=p
    }
  }
}
function sign(b,signs,s,dx,dir,chevron){
  const a=ground(s,dx)
  const r=road(s-5),h=r.h-.13*Math.sign(dx)
  const p=V(a.x,r.y+.94,a.z),size=chevron?.91:1.45
  b.beam(a.clone().add(V(0,-1.26,0)),p.clone().add(V(0,.14,0)),.043,.034,0x8c8273)
  tuft(signs[(chevron?'arrow':'turn')+dir],p,size*(chevron?.75:1),size,0xffffff,h)
}
export function scenery({scene,material}){
  const mat={grass:material('GRASS',0xffffff,grassMap()),leaf:material('LEAF',0xffffff,leafMap()),
    rock:material('ROCK'),wood:material('WOOD')}
  for(const kind of ['arrow','turn','flag'])for(const dir of [-1,1]){
    mat[kind+dir]=material('SIGN',0xffffff,signMap(kind,dir))
  }
  const chunks=[],rng=random(172), length=48
  for(let a=-length;a<FINISH+80;a+=length){
    const g=group(scene), grass=new Batch(), leaves=new Batch(), stones=new Batch(), wood=new Batch(), pebbles=new Batch()
    const end=a+length
    for(let j=0;j<55;j++){
      const s=a+rng()*length
      const wall=cliff(s)
      const side=rng()<.73?1:-1
      const d=5.83+rng()**1.3*15
      const v=ground(s,side*d)
      let size=Math.min((d-5)*.66,.35+rng()**2*1.76)
      if(side===1&&wall>.1){
        size=Math.min((d-5.45)*.72,size+wall*3)
        v.y-=.28
      }
      const height=size*(.68+rng()*.65+(side===1?wall*.62:0))
      stone(stones,rng,v,size,height,size*1.23,rng()>.5?0xb09777:0x87705a,size>1.2)
    }
    for(let j=0;j<250;j++){
      const s=a+rng()*length
      const p=ground(s,(4.96+rng()**1.8*2.4)*(rng()>.5?1:-1))
      const r=.009+rng()**3*.145
      stone(pebbles,rng,p,r,r*(.42+rng()*.31),r*1.6,0x9a826a)
    }
    for(let j=0;j<2280;j++){
      const s=a+rng()*length, side=rng()>.5?1:-1
      const d=5+rng()**1.8*10.6
      const col=noise(s*.17,d*.6)
      const p=ground(s,d*side)
      const size=(.32+rng()**2*.69)*(.72+col*.76)*smooth(4.97,6.08,d)
      p.y-=.057
      const color=rgb(col>.33?0xecc37c:0xc89d5c).multiplyScalar(.87+rng()*.35)
      tuft(grass,p,size*2.1+.27,size+.05,color,rng()*3.14,color.clone().multiplyScalar(1.3),-.08)
    }
    for(let j=0;j<83;j++){
      const s=a+rng()*length,side=rng()>.35?1:-1
      const p=ground(s,(6.41+rng()*20)*side)
      bush(leaves,rng,p,.28+rng()**1.54*1.89)
    }
    for(let j=0;j<9;j++){
      const s=a+rng()*length, side=rng()>.45?1:-1
      if(s<127 || (side<0&&s<174) || (side<0&&cliff(s)>.13) || (s>307&&s<426) || rng()>.7)continue
      const p=ground(s,side*(7.8+rng()*13))
      p.y-=.62
      oak(wood,leaves,rng,p,4+rng()*6.2)
    }
    for(let s=14;s<FINISH+69;s+=36)if(s>=a&&s<end)pole(wood,s,s+36)
    const boards={}
    for(const type of ['arrow','turn','flag'])for(const dir of [-1,1])boards[type+dir]=new Batch()
    for(const [x,y,k] of turns){
      const dir=Math.sign(k)
      if(x-30>=a&&x-30<end)sign(wood,boards,x-30,5.77,dir,false)
      if(Math.abs(k)<.013)continue
      for(let s=x+15;s<y;s+=15){
        if(s>=a&&s<end)sign(wood,boards,s,(-5.65)*dir,dir,true)
      }
    }
    if(FINISH>=a&&FINISH<end){
      const p=road(FINISH)
      for(const dir of [-1,1]){
        const v=ground(FINISH,dir*4.98)
        wood.beam(v,v.clone().add(V(0,5.4,0)),.074,.061,0xbb4b22)
        tuft(boards.flag1,v.clone().add(V(0,2.4,0)),1.04,2.88,0xffffff,p.h)
      }
      for(let j=-2;j<=2;j++){
        const v=ground(FINISH,2*j)
        tuft(boards.flag1,v.clone().add(V(0,4.35,0)),2.01,1,0xffffff,p.h)
      }
    }
    for(const name in boards)boards[name].done(g,mat[name],false)
    wood.done(g,mat.wood);stones.done(g,mat.rock)
    pebbles.done(g,mat.rock,false);grass.done(g,mat.grass,false)
    leaves.done(g,mat.leaf,false)
    chunks.push({g,a})
  }
  return s=>{
    for(const chunk of chunks)chunk.g.visible=chunk.a>s-89&&chunk.a<s+270
  }
}
