import * as T from 'three'
import {bakeVisitor,deform} from './visitor-buffers.js'

function attach(root,data,material,name){
  const geometry=new T.BufferGeometry()
  const unlit=!!material.isMeshBasicMaterial
  const position=new T.BufferAttribute(data.position,3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(data.normal,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('normal',normal)
  geometry.setAttribute('color',new T.BufferAttribute(data.color,3))
  geometry.setIndex(new T.BufferAttribute(data.index,1))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,2.2),7.85)
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  root.add(mesh)
  return t=>{
    deform(data,t,unlit)
    position.needsUpdate=true
    if(!unlit)normal.needsUpdate=true
  }
}

// The transferred pose is already at t=0. Each visitor owns its animated arrays.
export function createVisitor(prebaked){
  const {hide,glow}=prebaked??bakeVisitor()
  const root=new T.Group()
  root.name='Celestial visitor'
  const velvet=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x071927})
  const luminous=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const animate=attach(root,hide,velvet,'Pearl mantle')
  const gleam=attach(root,glow,luminous,'Luminous filigree')
  luminous.color.setScalar(1.33)
  function update(time){
    animate(time)
    gleam(time)
    luminous.color.setScalar(1.33+.18*Math.sin(time*2.41))
  }
  return {root,update}
}
