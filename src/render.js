import * as T from 'three'
import {clamp,random,mix} from './ride.js'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rgb=c=>V((c>>16&255)/255,(c>>8&255)/255,(c&255)/255)
export const sun=V(-.51,.215,-.86).normalize()
export function paint(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  draw(c.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping
  tex.anisotropy=4
  return tex
}
// Tileable fine grain, fBm, ridges and smooth value noise packed into RGBA.
function noiseMap(){
  const n=512, rand=random(7183), data=new Uint8Array(n*n*4)
  const cells=Float32Array.from({length:n*n},rand)
  function sample(x,y,f){
    x*=f; y*=f
    const a=x|0,b=y|0,c=(a+1)%f,d=(b+1)%f
    x-=a; y-=b; x*=x*(3-2*x); y*=y*(3-2*y)
    return mix(mix(cells[a+b*n],cells[c+b*n],x),mix(cells[a+d*n],cells[c+d*n],x),y)
  }
  for(let i=0;i<n*n;i++){
    const x=(i%n)/n,y=(i/n|0)/n
    let sum=0, ridge=0, amp=.49
    for(let f=8;f<=512;f*=2){
      const k=sample(x,y,f)
      sum+=k*amp
      ridge+=Math.abs(2*k-1)*amp
      amp*=.522
    }
    data[i*4]=cells[i]*255
    data[i*4+1]=Math.min(255,sum*255)
    data[i*4+2]=Math.min(255,ridge*255)
    data[i*4+3]=sample(x,y,32)*255
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}
const skyVS=`
varying vec3 ray;
void main(){
  ray=transpose(mat3(viewMatrix))*vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.);
  gl_Position=vec4(position.xy,1.,1.);
}`
const skyFS=`
uniform sampler2D noiseMap;
uniform vec3 sun;
uniform float time;
uniform mat4 projectionMatrix;
varying vec3 ray;
void main(){
  vec3 r=normalize(ray);
  float dl=max(0.,dot(r,sun)), elevation=max(0.,r.y);
  float glow=pow(dl,10.0);
  gl_FragDepth=1.;
  vec3 col=mix(vec3(.812,.788,.76),vec3(.095,.392,.679),1.-exp(-elevation*5.3));
  col+=vec3(.22,.15,.077)*glow;
  if(r.y>0.){
    vec2 p=r.xz/(.10+r.y)*.146+vec2(0.36,.72);
    vec4 c=texture2D(noiseMap,p);
    float n=.65*c.g+.22*texture2D(noiseMap,p*2.55).g+.13*texture2D(noiseMap,p*6.9).g+.042*(texture2D(noiseMap,p*9.5).a-.5);
    float dens=smoothstep(.417,.614,n)*smoothstep(.007,.166,elevation);
    float d=texture2D(noiseMap,p+sun.xz*.018).g;
    vec3 cloud=mix(vec3(.396,.48,.60),vec3(1.,.96,.87),clamp(.74-1.42*(d-.42)+glow*.40,0.,1.));
    col=mix(col,cloud,dens*.91);
    col+=vec3(1.,.86,.68)*(.33*pow(dl,55.)+.75*pow(dl,395.)+1.4*smoothstep(.99947,.99976,dl));
  }else{
    float dist=cameraPosition.y/max(.0001,-r.y);
    float depth=dist/length(ray);
    gl_FragDepth=min(1.,.5-.5*projectionMatrix[2][2]+.5*projectionMatrix[3][2]/depth);
    vec2 p=cameraPosition.xz+r.xz*dist;
    float t=time*.012;
    vec2 coast=vec2(dot(p,vec2(.807,-.59)),dot(p,vec2(.59,.807)));
    vec4 sw=texture2D(noiseMap,coast*vec2(.0031,.009)+t);
    vec4 chops=texture2D(noiseMap,coast*vec2(.006,.031)-vec2(t,t*.56));
    float wave=(chops.g-.5)*.41+(sw.g-.5)*.44+(chops.r-.5)*.23;
    float spec=dot(reflect(r,normalize(vec3(.04*(sw.a-.5),1.,wave*.37))),sun);
    float line=dot(normalize(r.xz),normalize(sun.xz));
    float spark=pow(max(spec,0.),1250.);
    vec3 sea=mix(vec3(.058,.28,.353),vec3(.434,.558,.691),exp(r.y*3.7));
    sea+=wave*vec3(.51,.56,.59)+.047*(sw.a-.5);
    float ripple=texture2D(noiseMap,(p+vec2(t*33.,0.))*vec2(.009,.066)).a;
    vec2 glintUV=p*vec2(.012,.064)+sw.ga*.041;
    float flecks=texture2D(noiseMap,glintUV+vec2(0.,t*.73)).g;
    sea+=.047*(ripple-.5)+.095*(flecks-.5);
    sea+=vec3(.64,.64,.62)*smoothstep(.62,.82,flecks*.69+sw.a*.16+chops.a*.2);
    sea+=vec3(.44,.466,.46)*smoothstep(.78,.99,sw.a*.41+ripple*.39+chops.a*.39);
    sea+=vec3(.38,.49,.50)*smoothstep(.12,.23,wave+.042*(sw.a-.5));
    sea+=vec3(1.,.85,.64)*(spark*2.3+pow(max(line,0.),90.)*.127+pow(max(0.,spec),105.)*.32);
    col=mix(col,sea,smoothstep(0.,.021,-r.y));
  }
  gl_FragColor=vec4(col,0.);
}`
const vertex=`
varying vec3 wp,wn,tint;
varying vec2 st;
uniform mat4 lightVP;
varying vec3 sc;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  wp=w.xyz;
  wn=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);
  tint=color;
  st=uv;
  sc=(lightVP*w).xyz*.5+.5;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const fragment=`
uniform sampler2D noiseMap,shadeMap,decal;
uniform vec3 pigment,sun;
uniform float gloss,shine;
uniform vec3 board;
uniform vec2 boardAxis;
varying vec3 wp,wn,tint,sc;
varying vec2 st;
float shadow(float nd){
  float m=max(abs(sc.x-.5),abs(sc.y-.5));
  if(m>=.5||sc.z>=1.||sc.z<=0.)return 1.;
  vec2 texel=1./vec2(textureSize(shadeMap,0));
  float bias=(.016+.055*(1.-max(nd,0.)))/175.;
  vec2 p=sc.xy/texel-.5, f=fract(p), q=(floor(p)+.5)*texel;
  vec4 v=vec4(texture2D(shadeMap,q).r,texture2D(shadeMap,q+vec2(texel.x,0.)).r,
    texture2D(shadeMap,q+vec2(0.,texel.y)).r,texture2D(shadeMap,q+texel).r);
  v=step(vec4(sc.z-bias),v);
  return mix(mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y),1.,smoothstep(.43,.5,m));
}
void main(){
  vec3 base=pigment*tint;
  vec3 n=normalize(wn);
  vec3 eye=cameraPosition-wp;
  float dist=length(eye);
  eye/=dist;
  float nl=dot(n,sun),ao=1.,spec=0.,trans=0.;
  float ag=max(dot(sun,-eye),0.);
  #ifdef MAP
    vec4 art=texture2D(decal,st);
    if(art.a<.39)discard;
    base*=art.rgb;
  #endif
  #ifdef ROAD
    vec2 p=st;
    vec4 m=texture2D(noiseMap,p*vec2(.34,.29));
    vec4 b=texture2D(noiseMap,p*.063);
    vec4 wear=texture2D(noiseMap,p*vec2(.54,.036));
    float stripe=abs(p.x)+.012*(m.g-.5);
    float grit=(m.r-.5)*.177+(b.r-.5)*.081+(m.g-.5)*.095;
    float lanes=abs(fract((p.x-.83)/2.28)-.5);
    float dust=smoothstep(3.76,5.1,stripe+.39*(b.a-.5)+.39*(m.g-.55));
    float marks=texture2D(decal,vec2(p.x/10.+.5,p.y/30.)).r;
    base=vec3(.346,.322,.3)+.09*(wear.g-.5)+.13*(b.g-.5)-.046*smoothstep(.26,.5,lanes);
    base=mix(base,vec3(.56,.445,.34),dust);
    float aa=clamp(fwidth(p.x)*.68,.004,.6);
    float mid=1.-smoothstep(.055-aa,.067+aa,abs(stripe-.134));
    float edge=1.-smoothstep(.066-aa,.074+aa,abs(stripe-4.51));
    float coverage=clamp(.70+(b.g-.5)*1.12+(m.a-.5)*.31+grit,0.,1.);
    base=mix(base,vec3(.855,.605,.133),mid*coverage);
    base=mix(base,vec3(.95,.91,.84),edge*coverage);
    base=(base+grit)*(.38+.62*marks);
    vec2 dif=wp.xz-board.xz;
    vec2 local=vec2(dot(dif,boardAxis.yx*vec2(1.,-1.)),dot(dif,boardAxis));
    ao-=.65*exp(-dot(local*vec2(3.6,1.79),local*vec2(3.6,1.79)));
    ao-=.22*exp(-dot(dif,dif)*1.6);
    vec3 nr=normalize(n+vec3(m.r-.5,0.,b.r-.5)*.066);
    float glint=dot(reflect(-eye,nr),sun);
    spec=pow(max(glint,0.),39.)*(.058+.39*pow(ag,7.))*(.65+m.r*.9)*marks;
    spec+=pow(max(glint,0.),220.)*(.44+b.g)*(.41+grit*3.1);
  #endif
  #if defined(ROCK) || defined(LAND)
    vec2 p=wp.xz+vec2(wp.y*.39,-wp.y*.83);
    #ifdef ROCK
      vec3 weights=abs(n);
      if(weights.x>max(weights.y,weights.z))p=wp.zy;
      else if(weights.z>weights.y)p=wp.xy;
      else p=wp.xz;
    #endif
    vec4 a=texture2D(noiseMap,p*.063);
    vec4 b=texture2D(noiseMap,p*.014);
    vec4 c=texture2D(noiseMap,p*.28);
    float ridge=texture2D(noiseMap,p*.002).b;
    #ifdef LAND
      float field=b.g*.62+ridge*.5+a.g*.14;
      float moss=smoothstep(.54,.68,field+.11*(c.a-.5));
      base=mix(base,vec3(.244,.237,.151),moss*.78);
      float scrub=texture2D(noiseMap,p*.026).a*.44+texture2D(noiseMap,p*.059).g*.34+b.b*.42;
      base*=1.-.61*smoothstep(.54,.88,scrub)*smoothstep(19.,82.,dist);
      base*=.78+b.b*.29+.24*a.a+.135*(c.r-.5)+.15*(c.g-.5);
      base=mix(base,vec3(.38,.304,.255)*(.67+.63*a.b),(1.-smoothstep(.26,.76,abs(n.y)))*.84);
      base*=1.-.425*smoothstep(.46,.77,a.b);
      n=normalize(n+vec3(c.g-.5,a.g-.5,b.r-.5)*.47);
    #else
      float cracks=1.-smoothstep(.035,.25,a.b*.65+b.b*.35);
      base*=(.54+.4*b.a+.38*c.g+.21*(c.r-.5)+.29*a.g)*(1.-.53*cracks);
      base*=1.-.42*smoothstep(.46,.72,c.b);
      base+=.20*(a.g-.5)+.13*(c.a-.5)+.071*(c.r-.5);
      base*=.78+.36*smoothstep(.16,.64,texture2D(noiseMap,p*vec2(.054,.26)).g);
      n=normalize(n+vec3(c.a-.5,a.g-.5,b.a-.5)*.62);
    #endif
    nl=dot(n,sun);
  #endif
  #ifdef GRASS
    trans=.51+.55*ag*ag;
    nl=.46;
  #endif
  #ifdef LEAF
    trans=.29+.46*ag*ag;
    nl=nl*.5+.34;
  #endif
  #ifdef FABRIC
    vec4 gr=texture2D(noiseMap,st*2.);
    base*=.941+gr.r*.099+.045*gr.g;
  #endif
  #ifdef GLOSS
    float fres=pow(1.-abs(dot(n,eye)),3.);
    vec3 refl=reflect(-eye,n);
    spec=shine*(pow(max(dot(sun,refl),0.),gloss)+.20*fres);
    base+=shine*smoothstep(.03,.46,refl.y)*vec3(.124,.159,.19);
  #endif
  float sh=shadow(nl);
  float df=max(0.,nl*.89+.11);
  vec3 light=mix(vec3(.305,.269,.27),vec3(.666,.70,.806),n.y*.5+.5);
  light+=vec3(1.13,.899,.59)*sh*(df+trans*.43);
  vec3 col=base*ao*light;
  #ifdef ROCK
    if(wp.y<3.5)col*=.57+.43*smoothstep(0.,3.5,wp.y);
  #endif
  col+=vec3(1.,.827,.56)*sh*spec;
  #if defined(FABRIC) || defined(GLOSS)
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.3);
    col+=vec3(1.,.79,.51)*rim*max(.0,nl+.25)*sh*.82;
  #endif
  float mist=1.-exp(-max(dist-6.,0.)*(.00082+.00059*pow(ag,4.)));
  vec3 fog=mix(vec3(.498,.594,.698),vec3(.709,.671,.637),pow(ag,3.1));
  col=mix(col,fog,mist);
  col+=vec3(1.,.77,.48)*((.086*pow(ag,15.)+.136*pow(ag,81.))*(1.-mist*.59))*smoothstep(1.,26.,dist);
  gl_FragColor=vec4(col,1.);
}`
const postVS=`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position,1.);}
`
const postFS=`
varying vec2 st;
uniform sampler2D frame;
uniform vec2 lightPos,res;
uniform float power,blur,clock,fade;
void main(){
  vec2 v=st-.5;
  vec2 r=v*vec2(res.x/res.y,1.);
  float radius=length(v);
  vec2 delta=vec2(v.x,v.y-.087)*smoothstep(.205,.71,radius)*blur;
  vec4 src=texture2D(frame,st);
  vec3 col=src.rgb;
  if(dot(delta,delta)>.0000003){
    for(int j=1;j<=5;j++)col+=texture2D(frame,st-delta*float(j)*.2).rgb;
    col/=6.;
  }
  vec2 L=(lightPos-st);
  float d=length(L*vec2(res.x/res.y,1.));
  float halo=0.;
  if(power>.001 && d<1.45){
    for(int j=1;j<=10;j++){
      vec2 pos=st+L*(.09*float(j));
      vec4 tap=texture2D(frame,clamp(pos,.001,.999));
      halo+=smoothstep(.84,.996,tap.g)*.1;
    }
  }
  vec3 warm=vec3(1.,.836,.625);
  col+=warm*power*(halo*.282*exp(-d*2.25)+.058*exp(-d*3.)+.051*exp(-d*21.));
  col+=warm*power*exp(-abs(L.y)*59.)*exp(-d*6.)*.063;
  col=(col-.44)*1.086+.44;
  col=mix(col,vec3(.96,.964,.99),smoothstep(.79,1.7,col)*.49);
  col*=1.056-.39*dot(v,v);
  col+=.018*(fract(52.982*fract(dot(gl_FragCoord.xy+clock,vec2(.06711,.00584))))-.5);
  gl_FragColor=vec4(mix(col,vec3(1.,.923,.79),fade),1.);
}`
export function renderer(canvas){
  const gl=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  const mobile=matchMedia('(pointer:coarse)').matches
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(49,1,.045,6500)
  const sunCam=new T.OrthographicCamera(-39,39,39,-39,.5,175.5)
  sunCam.layers.set(1)
  const shadowSize=mobile?1024:2048
  const shadows=new T.WebGLRenderTarget(shadowSize,shadowSize,{
    depthTexture:new T.DepthTexture(shadowSize,shadowSize,T.UnsignedIntType)
  })
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide})
  const un=v=>({value:v})
  const shared={
    noiseMap:un(noiseMap()),sun:un(sun),shadeMap:un(shadows.depthTexture),
    lightVP:un(new T.Matrix4()),time:un(0),board:un(V()),boardAxis:un(new T.Vector2())
  }
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{noiseMap:shared.noiseMap,sun:shared.sun,time:shared.time},
    vertexShader:skyVS,fragmentShader:skyFS,depthWrite:false
  }))
  sky.renderOrder=999
  sky.frustumCulled=false
  scene.add(sky)
  const cache=new Map()
  function material(kind='PLAIN',color=0xffffff,tex=null,shine=0,gloss=42){
    const key=[kind,color,tex?.id,shine,gloss].join('/')
    if(cache.has(key))return cache.get(key)
    const defs={[kind]:1}
    if(tex&&kind!=='ROAD')defs.MAP=1
    if(tex&&kind==='ROAD')tex.wrapT=T.RepeatWrapping
    if(shine)defs.GLOSS=1
    const uniforms={...shared,decal:un(tex),pigment:un(rgb(color)),gloss:un(gloss),shine:un(shine)}
    const mat=new T.ShaderMaterial({uniforms,defines:defs,side:T.DoubleSide,vertexColors:true,
      vertexShader:vertex,fragmentShader:fragment})
    cache.set(key,mat)
    return mat
  }
  const target=new T.WebGLRenderTarget(1,1,{samples:mobile?0:Math.min(gl.capabilities.maxSamples,4)})
  const post=new T.Scene(), flatCam=new T.Camera()
  const postUniforms={
    frame:un(target.texture),lightPos:un(new T.Vector2()),res:un(new T.Vector2()),
    power:un(1),blur:un(0),clock:un(0),fade:un(0)
  }
  const screen=new T.Mesh(sky.geometry,new T.ShaderMaterial({
    uniforms:postUniforms,vertexShader:postVS,fragmentShader:postFS,depthTest:false,depthWrite:false
  }))
  screen.frustumCulled=false
  post.add(screen)
  let scale=1
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt((mobile?1360000:2480000)/w/h))*scale
    const W=Math.round(w*ratio),H=Math.round(h*ratio)
    camera.aspect=w/h;camera.updateProjectionMatrix()
    gl.setSize(W,H,false)
    target.setSize(W,H)
    postUniforms.res.value.set(W,H)
  }
  resize()
  window.addEventListener('resize',resize)
  const focus=V(), light=V()
  function draw(anchor,h,axis,time,blur,fade){
    shared.time.value=time
    shared.board.value.copy(anchor)
    shared.boardAxis.value.set(Math.sin(axis),-Math.cos(axis))
    focus.copy(anchor).add(V(Math.sin(h)*13,-1.6,-Math.cos(h)*13))
    sunCam.position.copy(focus).addScaledVector(sun,88)
    sunCam.lookAt(focus)
    sunCam.updateMatrixWorld()
    shared.lightVP.value.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)
    scene.overrideMaterial=depth
    gl.setRenderTarget(shadows)
    gl.render(scene,sunCam)
    scene.overrideMaterial=null
    gl.setRenderTarget(target)
    gl.render(scene,camera)
    const dir=camera.getWorldDirection(light)
    postUniforms.power.value=clamp(1.8*(dir.dot(sun)-.41))
    light.copy(camera.position).add(sun).project(camera)
    postUniforms.lightPos.value.set(light.x*.5+.5,light.y*.5+.5)
    postUniforms.blur.value=blur
    postUniforms.clock.value=time*3
    postUniforms.fade.value=fade
    gl.setRenderTarget(null)
    gl.render(post,flatCam)
  }
  function reduce(){
    if(scale<=.7)return
    scale*=.83
    if(target.samples){target.samples=0;target.dispose()}
    resize()
  }
  return {scene,camera,material,draw,reduce}
}
