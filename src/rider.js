import * as T from 'three'
import {V,paint} from './render.js'
import {group,mesh,block,tube,oval,between,link,up,skin,geometry} from './geometry.js'
import {clamp,mix,random} from './ride.js'

function jersey(red){
  return paint(1024,640,(ctx,w,h)=>{
    ctx.fillStyle=red?'#bc3224':'#ece4d9';ctx.fillRect(0,0,w,h)
    const rng=random(24)
    for(let i=0;i<4800;i++){
      ctx.fillStyle=rng()<.5?'#60432b11':'#ffffff18'
      ctx.fillRect(w*rng(),h*rng(),2,1)
    }
    ctx.save()
    ctx.translate(512,230)
    for(const [r,color] of [[126,'#9f3027'],[103,'#da4720'],[81,'#ef7d22'],[57,'#ffb52f'],[33,'#ffe591']]){
      ctx.fillStyle=color
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()
    }
    ctx.fillStyle=red?'#f5dbc2':'#26323e'
    ctx.beginPath()
    ctx.moveTo(-142,41);ctx.lineTo(-84,52);ctx.lineTo(-48,39);ctx.lineTo(-6,45)
    ctx.quadraticCurveTo(74,-29,125,28)
    ctx.quadraticCurveTo(67,7,75,44);ctx.lineTo(142,54);ctx.lineTo(110,97)
    ctx.lineTo(63,86);ctx.lineTo(6,104);ctx.lineTo(-41,92);ctx.lineTo(-84,98);ctx.fill()
    ctx.fillStyle=red?'#872721':'#eae5db'
    ctx.beginPath();ctx.moveTo(-119,74);ctx.bezierCurveTo(15,93,-23,31,60,28)
    ctx.bezierCurveTo(15,36,-1,88,-119,74);ctx.fill()
    ctx.fillStyle=red?'#f4debc':'#b74425'
    ctx.font='italic 1000 46px Arial';ctx.textAlign='center'
    ctx.fillText('COASTLINE',0,157,267)
    ctx.restore()
    const shadow=ctx.createLinearGradient(0,0,0,h)
    shadow.addColorStop(0,'#ffffff00');shadow.addColorStop(.69,'#41332f00');shadow.addColorStop(1,'#2b1f1964')
    ctx.fillStyle=shadow;ctx.fillRect(0,0,w,h)
  })
}
function board(parent,mat,red){
  const deck=group(parent), black=mat('ROUGH',0x222127), wood=mat('ROUGH',0xba8a59)
  const silver=mat('PLAIN',0xa59886,null,.57,48), tire=mat('PLAIN',red?0x12a880:0xf1351c,null,.44,23)
  const p=[],uv=[],idx=[], edge=[],side=[]
  for(let j=0;j<=50;j++){
    const u=j/25-1
    const z=u*.555, y=.119+Math.pow(u,6)*.045
    const hw=.134*Math.sqrt(1-u**10)*(1-.09*Math.exp(-((Math.abs(u)-.694)**2)*50))
    for(let i=0;i<=6;i++){
      const x=(i-3)/3
      p.push(x*hw,y+.012*x*x,z)
      uv.push(i/6,j/50)
      const k=j*7+i
      if(i&&j)idx.push(k-8,k-1,k,k-8,k,k-7)
    }
    for(const d of [-1,1]){
      edge.push(d*hw,y+.012,z,d*hw,y-.007,z)
      const k=edge.length/3-2
      if(j)side.push(k-4,k,k-3,k-3,k,k+1)
    }
  }
  const top=mesh(deck,geometry(p,idx,uv),black)
  const bottom=mesh(deck,top.geometry,red?wood:mat('ROUGH',0x852616))
  bottom.position.y=-.017
  mesh(deck,geometry(edge,side),wood)
  for(const d of [-1,1]){
    const z=.37*d
    block(deck,black,0,.095,z,.105,.03,.086)
    link(deck,silver,V(0,.055,z),V(0,.091,z-.021*d),.031)
    link(deck,silver,V(-.14,.047,z),V(.14,.047,z),.014)
    for(const s of [-1,1]){
      const x=s*.124
      tube(deck,tire,x,.047,z,.044,.061,.044).rotation.z=Math.PI/2
      tube(deck,black,x*1.22,.047,z,.025,.013,.025).rotation.z=Math.PI/2
      tube(deck,silver,x*1.295,.047,z,.011,.008,.011).rotation.z=Math.PI/2
      for(const i of [-1,1])oval(deck,silver,s*.036,.123,z+i*.028,.005,.003,.005)
    }
  }
  return deck
}
function shoe(g,mat,leather,ivory){
  const boot=group(g)
  skin(boot,ivory,[[.002,.05,.134,0,-.029],[.012,.059,.148,0,-.029],[.033,.06,.146,0,-.029]],24)
  skin(boot,leather,[[.028,.06,.145,0,-.029],[.051,.061,.145,0,-.029],
    [.074,.056,.136,0,-.026],[.103,.053,.103,0,.002],[.122,.052,.074,0,.023],
    [.158,.056,.065,0,.028],[.167,.032,.05,0,.03]],24)
  for(let i=0;i<4;i++){
    const t=i/4
    link(boot,mat('ROUGH',0xb9b1a0),V(-.036,.08+.042*t,-.125+.056*t),V(.036,.08+.042*t,-.125+.056*t),.0032)
  }
  for(const d of [-1,1]){
    link(boot,ivory,V(.053*d,.056,-.049),V(.055*d,.099,.018),.006)
    link(boot,ivory,V(.055*d,.099,.018),V(.047*d,.091,.067),.005)
  }
  return boot
}
function helmet(g,mat,red){
  const head=group(g)
  const shell=mat('PLAIN',red?0xede9e1:0x282939,null,.84,54)
  const dark=mat('PLAIN',0x16151a), ivory=mat('PLAIN',red?0x292a33:0xe4d7c5,null,.5)
  const band=mat('PLAIN',0xcf3824,null,.34)
  const glass=mat('PLAIN',0x1e2530,null,1.05,92)
  oval(head,dark,0,-.026,0,.129,.14,.141)
  skin(head,shell,[[-.056,.135,.151],[-.026,.142,.162],[.055,.137,.157],
    [.095,.116,.139],[.131,.078,.098],[.148,.037,.051],[.152,.001,.001]],36)
  skin(head,band,[[-.094,.123,.133],[-.054,.138,.154],[-.04,.139,.155]],32)
  for(const d of [-1,1]){
    const ring=oval(head,ivory,d*.046,.036,0,.022,.12,.162)
    ring.rotation.x=.08
    tube(head,dark,.137*d,-.024,-.01,.036,.013,.036).rotation.z=Math.PI/2
    tube(head,ivory,.145*d,-.024,-.01,.018,.008,.018).rotation.z=Math.PI/2
    oval(head,dark,.081*d,.121,.038,.012,.009,.02)
  }
  oval(head,glass,0,-.009,-.087,.144,.086,.094)
  oval(head,band,0,-.121,-.072,.124,.047,.096)
  block(head,ivory,0,.021,.162,.042,.019,.003)
  return head
}
function glove(g,mat,black,cream,d){
  const palm=group(g)
  oval(palm,black,0,0,-.027,.052,.031,.073)
  tube(palm,cream,0,-.032,-.038,.043,.024,.043)
  tube(palm,black,0,-.047,-.038,.039,.009,.039)
  oval(palm,black,-.047*d,.003,-.03,.017,.023,.046).rotation.y=.66*d
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024
    oval(palm,black,x,0,-.105,.012,.016,.046-Math.abs(x)*.22)
    oval(palm,cream,x,.018,-.086,.011,.009,.024)
  }
  block(palm,mat('PLAIN',0xbc3920),0,.029,-.044,.049,.006,.036)
  return palm
}
// Two-link inverse kinematics. Endpoints remain pinned to the deck or tarmac.
function joint(a,b,pole,upper,lower){
  const delta=V().subVectors(b,a)
  const d=Math.max(.001,delta.length())
  delta.divideScalar(d)
  const side=pole.clone().addScaledVector(delta,-pole.dot(delta)).normalize()
  const along=clamp((d*d+upper*upper-lower*lower)/(2*d),-upper,upper)
  const across=Math.sqrt(Math.max(0,upper*upper-along*along))
  return a.clone().addScaledVector(delta,along).addScaledVector(side,across)
}
export function rider(scene,mat,red=false){
  const root=group(scene), person=group(root), deck=board(root,mat,red)
  const jerseyMat=mat('FABRIC',0xffffff,jersey(red))
  const shirt=mat('FABRIC',red?0xbb3125:0xe5e0d5), skinTone=mat('FABRIC',0xb67450,null,.18,16)
  const denim=mat('FABRIC',red?0x553e2e:0x394258), faded=mat('FABRIC',red?0x604735:0x40495c)
  const black=mat('PLAIN',0x232024,null,.15),ivory=mat('PLAIN',0xe7ddcd)
  const torso=group(person)
  const cloth=skin(torso,jerseyMat,[
    [-.065,.191,.145,0,.017,0],[-.019,.205,.175,0,.007,.04],[.022,.2,.163,0,.005,.067],
    [.037,.192,.16,0,.004,.079],[.067,.19,.156,0,.005,.12],[.106,.17,.142,0,.008,.178],
    [.146,.169,.129,0,.008,.26],[.171,.176,.144,0,.012,.31],[.197,.17,.134,0,.01,.34],
    [.272,.181,.133,0,.013,.455],[.34,.205,.14,0,.012,.58],[.409,.233,.138,0,.003,.72],
    [.47,.242,.122,0,-.006,.82],[.503,.226,.105,0,-.01,.88],[.537,.128,.092,0,-.02,.973],
    [.547,.084,.084,0,-.023,1]],36)
  const pos=cloth.geometry.attributes.position
  for(let j=0;j<pos.count;j++){
    const t=(j%37)/36*Math.PI*2
    const v=pos.getY(j)
    pos.setY(j,v+(.013*Math.sin(t*3+v*9)+.016*Math.cos(t-v*5))*(1-clamp(v/.29)))
  }
  cloth.geometry.computeVertexNormals()
  const seat=oval(person,denim,0,0,0,.178,.13,.131)
  const neck=tube(person,skinTone,0,0,0,.076,1,.076)
  const head=helmet(person,mat,red)
  const limbs=[]
  function jeans(rows){
    return skin(person,denim,rows.map(([v,w,z])=>[v-.5,w,z]),16)
  }
  for(const d of [-1,1]){
    const thigh=jeans([[0,.11,.116],[.14,.116,.13],[.42,.102,.115],[.66,.093,.095],[.76,.097,.103],[.86,.084,.099],[1,.082,.083]])
    const shin=jeans([[0,.084,.082],[.14,.083,.084],[.25,.078,.089],[.45,.08,.087],[.66,.066,.071],
      [.71,.076,.073],[.77,.063,.067],[.91,.073,.071],[.97,.071,.071],[1,.063,.062]])
    const sleeve=skin(person,shirt,[[-.5,.072,.076],[-.41,.081,.083],[-.11,.096,.085],[.19,.091,.089],
      [.35,.099,.096],[.47,.095,.091],[.5,.095,.092]],20)
    const arm=skin(person,skinTone,[[-.5,.066,.066],[-.2,.068,.068],[.25,.053,.055],[.5,.048,.051]],16)
    const forearm=skin(person,skinTone,[[-.5,.049,.052],[-.31,.056,.055],[-.05,.051,.051],[.36,.034,.035],[.5,.035,.035]],16)
    const shoulder=oval(person,shirt,0,0,0,.083,.079,.091)
    const elbow=oval(person,skinTone,0,0,0,.05,.049,.051)
    const knee=oval(person,faded,0,0,0,.086,.09,.084)
    const cuff=tube(person,black,0,0,0,.046,1,.046)
    const shoeMesh=shoe(person,mat,black,ivory)
    const hand=glove(person,mat,black,ivory,d)
    limbs.push({d,thigh,shin,knee,shoeMesh,shoulder,sleeve,arm,forearm,elbow,cuff,hand})
  }
  function pose(lean,slide,dir,t,wreck=0){
    const carve=lean*(1-slide), twitch=Math.sin(t*8.1)*.006
    // Maintain the same leading foot while changing from a heel-side to a toe-side slide.
    const boardAngle=carve*.24+slide*(dir===1?1.31:1.70)
    deck.rotation.y=-boardAngle
    deck.rotation.z=-carve*.055
    const hips=V(.239*carve+.164*slide*dir,.695-.231*slide-.064*Math.abs(carve)+twitch,.073-.055*slide)
    hips.lerp(V(0,.81,0),wreck)
    seat.position.copy(hips)
    torso.position.copy(hips)
    torso.rotation.set(mix(-1.054+.17*Math.abs(carve),-.49,slide)*(1-wreck),
      (-.105*mix(1,dir,slide)+.2*carve)*(1-wreck),(-.55*carve-.64*slide*dir)*(1-wreck),'ZXY')
    const world=p=>p.applyQuaternion(torso.quaternion).add(hips)
    const collar=world(V(0,.50,-.012))
    const skull=world(V(0,.656,-.016)).add(V(0,.072-.04*(1-slide),-.04))
    head.position.copy(skull)
    head.rotation.set(-.149+.066*Math.sin(t*2.1),-.21*carve-.17*slide*dir,-.38*carve-.28*slide*dir)
    between(neck,collar,skull)
    for(const l of limbs){
      const {d}=l
      const inside=d===dir
      const foot=V(0,.133,d===1?-.286:.298).applyAxisAngle(up,-boardAngle)
      foot.lerp(V(d*(.34+.1*Math.sin(t*9)),.08,-d*.29),wreck)
      const ankle=foot.clone().add(V(0,.089,0))
      const hip=hips.clone().add(V(.09*d,0,mix(-d,inside?-1:1,slide)*.035))
      const knee=joint(hip,ankle,V(.225*d-.22*(1-slide)+d*slide*.42,.11+slide*.76,-1.18),.44,.426)
      l.knee.position.copy(knee)
      between(l.thigh,hip,knee)
      between(l.shin,knee,ankle)
      l.shoeMesh.position.copy(foot)
      l.shoeMesh.rotation.set(0,mix(d===1?.78:1.41,dir*(inside?-.53:.10),slide)-carve*.24,-carve*.052)
      const start=world(V(.202*d,.455,0))
      l.shoulder.position.copy(start)
      const wrist=hips.clone().add(V(d*.104,.093+d*.016,.192))
      const planted=V(dir*1.145,.058,-.079+.044*Math.sin(t*3.7))
      const open=V(.196*d,.695+twitch*2,.086)
      wrist.lerp(inside?planted:open,slide)
      wrist.lerp(V(.75*d,1.19+d*.37*Math.sin(t*7),.24*d*Math.cos(t*9)),wreck)
      const pole=V(d,.39-.48*slide,.285)
      const elbow=joint(start,wrist,pole,.321,.336)
      l.elbow.position.copy(elbow)
      between(l.arm,start,elbow)
      between(l.sleeve,start.clone().lerp(elbow,-.06),start.clone().lerp(elbow,.67))
      between(l.forearm,elbow,wrist)
      between(l.cuff,elbow.clone().lerp(wrist,.86),wrist)
      l.hand.position.copy(wrist)
      l.hand.rotation.set(mix(-.22,inside?0:-.92,slide),mix(d*1.44,inside?-d*1.14:-d*.46,slide),d*(1-slide)*1.21,'YXZ')
    }
    return boardAngle
  }
  function clearance(rotation){
    let y=0
    const include=(part,r)=>{
      const centre=part.position.clone()
      centre.y-=.81
      y=Math.max(y,r-centre.applyQuaternion(rotation).y)
    }
    include(head,.158)
    include(seat,.167)
    for(const arm of limbs){
      include(arm.shoeMesh,.068)
      include(arm.knee,.084)
      include(arm.shoulder,.095)
      include(arm.elbow,.055)
      include(arm.hand,.067)
    }
    return y
  }
  return {root,person,deck,pose,clearance}
}
