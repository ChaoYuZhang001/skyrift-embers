import * as T from 'three'
import {createVisitor} from './sky-visitor.js'

const {sin,cos,min,max,PI}=Math
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const street=new T.CatmullRomCurve3([
  [1,14,-23],[2,10,-7],[2.1,7.6,4],[.49,6.2,12.4],[-.38,6.03,21],
  [-1.05,7.6,29],[-4,12,37],[-15,21,50],[-34,37,76],[-112,68,142]
].map(a=>new T.Vector3(...a)))
const west=new T.CatmullRomCurve3([
  [-44,8,0],[-61,6,1.7],[-73,4.1,-.72],[-84,4.47,-.43],
  [-96,5.03,1.4],[-106,6.53,.02],[-114,10,-3.6],[-119,15,-11],[-122,21,-23],
  [-134,37,-44],[-156,47,-72]
].map(a=>new T.Vector3(...a)))
const rest=new T.Vector3()

function locate(t,bridge,v){
  const path=bridge?west:street
  const k=bridge?(1.26+t*1.12)/10:(3+.65*t)/9
  return path.getPoint(min(1,max(0,k)),v)
}

// Follow the wingtips until the climb reveals the shrine.
export function crossing(t,narrow,pos,look){
  const rise=ease(t,1.1,4.65),entry=ease(t,0,2.7)
  const settle=ease(t,2.84,5.5)
  locate(t,true,look)
  pos.set(look.x+11.6+13.7*narrow,look.y+5.42-3.75*entry+1.09*rise,
    4.83*(1-entry)-1.8*entry)
  pos.lerp(rest.set(-92.9-1.25*ease(t,4.8,8),5.3+.47*rise,1.4+2.7*ease(t,4,9)),settle)
  look.x-=3.6
  look.y-=.69+1.14*rise
  look.z*=.73
  look.lerp(rest.set(-110.5,2.57,0),settle)
  return 47+4*entry-8*settle
}

export function createPassage(scene,play,visitor){
  const group=new T.Group()
  group.name='First crossing'
  const {root,update}=createVisitor(visitor)
  root.children[0].castShadow=true
  group.add(root)
  scene.add(group)
  const count=240,shards=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.91,depthWrite:false}),count)
  shards.frustumCulled=false
  group.add(shards)
  const obj=new T.Object3D(),color=new T.Color()
  for(let i=0;i<count;i++){
    shards.setColorAt(i,color.setHex(i%3?0x71fff9:0xffc350).multiplyScalar(i%5?1.56:3.7))
  }
  const at=new T.Vector3(),heading=new T.Vector3()
  let lastStreet=-74,sceneCue=null
  return function passage(time,cut,p,active){
    const bridge=cut?.prologue&&cut.index===1
    const t=bridge?time-cut.focus:time%74
    const road=!cut&&active&&t<9.18&&p.z>-35&&p.z<72&&Math.abs(p.x)<56
    group.visible=!!(road||bridge&&t<7.72)
    if(!group.visible)return
    if(bridge){
      if(sceneCue!==cut){sceneCue=cut;play('visitor')}
    }else if(t>1.04&&t<1.72&&time-lastStreet>12&&Math.hypot(p.x,p.z-22)<15){
      play('visitor')
      lastStreet=time
    }
    const clock=t+(bridge?2.74:.34)
    locate(t,bridge,root.position)
    locate(t+.026,bridge,heading).sub(root.position).normalize()
    const bank=bridge?.38*sin(t*1.96-.7)-.46*ease(t,3.5,5):.21*cos(t*1.3)+.26*ease(t,2,5)
    root.rotation.set(Math.asin(heading.y),Math.atan2(-heading.x,-heading.z),bank,'YXZ')
    update(clock)
    // Reconstruct the wake from the earlier flight path, including both fin beats.
    for(let i=0;i<count;i++){
      const side=i%2?1:-1
      const u=(i*.618034+t*.48)%1
      const age=u*1.62
      locate(t-age,bridge,at)
      const w=side*(2.48+1.87*(.5+.5*sin(i*2.731))+.86*u)
      const y=.93*sin((clock-age)*1.89-3.53)+w*sin(bank)
      const sway=u*1.5*sin(i*23.52+t*.97)
      obj.position.copy(at)
      obj.position.x+=heading.z*w-heading.x*.4
      obj.position.z-=heading.x*w+heading.z*.4
      obj.position.y+=y+sway-3.23*u*u
      const size=(.014+.023*(.5+.5*sin(i*13.6)))*sin(PI*u)**.63*(1+.47*sin(i*1.7+t*6.3))
      obj.rotation.set(i+t*.83,i*2.61,t*1.3)
      obj.scale.set(size,size*(1.41+i%4),size)
      obj.updateMatrix()
      shards.setMatrixAt(i,obj.matrix)
    }
    shards.instanceMatrix.needsUpdate=true
  }
}
