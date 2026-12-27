import * as T from 'three'
import {V,rgb} from './render.js'

export const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group()
  if(parent)parent.add(g)
  g.position.set(x,y,z)
  return g
}
export function mesh(parent,geometry,mat,cast=true){
  const m=new T.Mesh(geometry,mat)
  if(cast)m.layers.enable(1)
  parent.add(m)
  return m
}
export const up=V(0,1,0)
const sphere=new T.SphereGeometry(1,16,12)
const cylinder=new T.CylinderGeometry(1,1,1,14)
const box=new T.BoxGeometry(1,1,1)
export function shape(parent,geo,mat,x,y,z,w,h,d,cast=true){
  const m=mesh(parent,geo,mat,cast)
  m.scale.set(w,h,d);m.position.set(x,y,z)
  return m
}
export const oval=(g,m,...p)=>shape(g,sphere,m,...p)
export const block=(g,m,...p)=>shape(g,box,m,...p)
export const tube=(g,m,...p)=>shape(g,cylinder,m,...p)
export function between(obj,a,b){
  const delta=b.clone().sub(a)
  obj.position.lerpVectors(a,b,.5)
  obj.scale.y=delta.length()
  obj.quaternion.setFromUnitVectors(up,delta.normalize())
  return obj
}
export function link(g,m,a,b,r){
  return between(tube(g,m,0,0,0,r,1,r),a,b)
}
export function geometry(positions,indices,uv,colors,normals){
  const g=new T.BufferGeometry()
  const attribute=(name,values,size=3)=>g.setAttribute(name,new T.Float32BufferAttribute(values,size))
  attribute('position',positions)
  if(indices)g.setIndex(indices)
  if(colors)attribute('color',colors)
  if(uv)attribute('uv',uv,2)
  if(normals)attribute('normal',normals)
  else g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
// Batch static scenery by material and section, including its UVs and baked tint.
export class Batch{
  p=[]; i=[]; c=[]; uv=[]
  pt(a,col=0xffffff,u=0,v=0){
    const color=typeof col==='number'?rgb(col):col
    this.c.push(color.x,color.y,color.z)
    this.uv.push(u,v)
    this.p.push(a.x,a.y,a.z)
    return this.p.length/3-1
  }
  quad(a,b,c,d,color=0xffffff,top=color){
    const j=this.pt(a,color,0,0)
    this.pt(b,color,1,0);this.pt(c,top,1,1);this.pt(d,top,0,1)
    this.i.push(j,j+1,j+2,j,j+2,j+3)
  }
  // Trapezoid connecting two rows, with the second row in the forward direction.
  row(j,k){
    this.i.push(j,j+1,k,k,j+1,k+1)
  }
  beam(a,b,r,tip,col,sides=6){
    const axis=b.clone().sub(a).normalize()
    const x=V().crossVectors(axis,Math.abs(axis.y)>.98?V(1,0,0):up).normalize(), z=V().crossVectors(x,axis)
    const first=this.p.length/3
    for(let i=0;i<sides;i++){
      const t=i*Math.PI*2/sides
      const off=x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z,Math.sin(t))
      this.pt(a.clone().addScaledVector(off,r),col)
      this.pt(b.clone().addScaledVector(off,tip),col)
      const j=first+i*2,k=first+((i+1)%sides)*2
      this.i.push(j,j+1,k,j+1,k+1,k)
    }
  }
  done(parent,mat,cast=true){
    if(this.p.length)return mesh(parent,geometry(this.p,this.i,this.uv,this.c),mat,cast)
  }
}
export function skin(parent,mat,rows,segments=20){
  // Each ring is [height, radiusX, radiusZ, centreX, centreZ, textureV].
  const b=new Batch()
  rows.forEach(([y,w,d,x=0,z=0,v],j)=>{
    for(let i=0;i<=segments;i++){
      const t=(i/segments-.5)*2*Math.PI
      const k=b.pt(V(x+w*Math.sin(t),y,z+d*Math.cos(t)),0xffffff,i/segments,v??j/(rows.length-1))
      if(j&&i)b.row(k-segments-2,k-1)
    }
  })
  const g=geometry(b.p,b.i,b.uv)
  const n=g.getAttribute('normal')
  for(let j=0;j<rows.length;j++){
    const k=j*(segments+1)
    const avg=V().fromBufferAttribute(n,k).add(V().fromBufferAttribute(n,k+segments)).normalize()
    n.setXYZ(k,avg.x,avg.y,avg.z);n.setXYZ(k+segments,avg.x,avg.y,avg.z)
  }
  return mesh(parent,g,mat)
}
