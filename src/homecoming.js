import * as T from 'three'
import {createResonance} from './resonance.js'

const {sin,cos,PI}=Math
const ease=T.MathUtils.smoothstep

// One continuous sheet, hinged near the thumbs. The reverse carries the
// embossed seal. Its writing faces the reader, so the insert looks over her arm.
function foldLetter(parent,writing){
  const sheet=new T.Group()
  parent.add(sheet)
  const nx=32,ny=26
  const geo=new T.PlaneGeometry(1,1,nx,ny)
  const front=new T.Mesh(geo,writing.clone())
  front.material.side=T.BackSide
  front.material.emissive.setHex(0x96815d)
  const uv=geo.getAttribute('uv')
  for(let j=0;j<uv.count;j++)uv.setX(j,1-uv.getX(j))
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=512
  const c=canvas.getContext('2d')
  c.fillStyle='#edce99';c.fillRect(0,0,768,512)
  for(let i=0;i<12000;i++){
    c.fillStyle=i%2?'#88643419':'#fff3cc38'
    c.fillRect(384+384*sin(i*73.51),256+256*cos(i*14.35),1+3*sin(i),1.6)
  }
  c.strokeStyle='#a76932'
  for(const b of [13,19]){
    c.lineWidth=b===13?4:1.5
    c.strokeRect(b,b,768-2*b,512-2*b)
  }
  for(const x of [66,702])for(const y of [68,444]){
    c.save();c.translate(x,y);c.rotate(PI*.25)
    c.lineWidth=2;c.strokeRect(-18,-18,36,36)
    c.fillStyle='#996135';c.fillRect(-8,-8,16,16)
    c.restore()
  }
  for(let k=0;k<7;k++){
    c.strokeStyle=k%2?'#9166388c':'#508283a0'
    c.beginPath()
    for(let u=0;u<520;u++)c.lineTo(u+124,365+k*9+14*sin(.023*u+k*.41))
    c.stroke()
  }
  const back=new T.CanvasTexture(canvas)
  back.colorSpace=T.SRGBColorSpace
  back.anisotropy=4
  const outside=new T.Mesh(geo,new T.MeshStandardMaterial({map:back,roughness:.9,emissive:0x3a2612}))
  const seal=new T.Group()
  const wax=new T.Mesh(new T.CylinderGeometry(.026,.028,.006,36),new T.MeshStandardMaterial({color:0x95242c,roughness:.34}))
  wax.rotation.x=PI*.5
  seal.add(wax)
  const filigree=new T.MeshStandardMaterial({color:0xffc66b,emissive:0x8b542b})
  const edge=new T.Mesh(new T.TorusGeometry(.021,.0012,6,32),filigree)
  edge.position.z=.003
  const stamp=new T.Mesh(new T.OctahedronGeometry(.015),filigree)
  stamp.scale.set(.52,1,.21);stamp.position.z=.004
  seal.add(edge,stamp)
  sheet.add(front,outside,seal)
  const points=geo.attributes.position
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,.13,0),.4)
  return (d,last)=>{
    const unfold=last?1:ease(d,.16,1.42)
    sheet.position.set(0,(last?.91:1.02)+.002*sin(d*2.37),last?.29:.344)
    sheet.rotation.set(.343+.017*cos(d*1.2),.018*cos(d*2.1),.012*sin(d*1.2))
    for(let j=0;j<=ny;j++){
      const height=.26*(1-j/ny),fold=Math.max(0,height-.13)
      for(let i=0;i<=nx;i++){
        const x=(i/nx-.5)*.4
        const angle=(1-unfold)*(2.96-.12*x)+.044+.11*x
        const bend=.58*x*x-.006+.0018*cos(x*34+d*2)+.004*sin(d*2.4+x*17)*height/.26
        points.setXYZ(j*(nx+1)+i,x,height-fold+fold*cos(angle),fold*sin(angle)-bend)
      }
    }
    const lift=.006-.0018*cos(d*2)-.004*sin(d*2.4)*.066/.26
    seal.position.set(0,.066,lift+.0048)
    geo.computeVertexNormals()
    points.needsUpdate=true
  }
}

export function createHomecoming(parent,writing){
  const stage=new T.Group(),letter=new T.Group(),tower=new T.Group()
  stage.name='Homecoming'
  stage.add(tower,letter)
  parent.add(stage)
  const page=foldLetter(letter,writing)
  let ring,previous=-1,time=-1
  function hide(){
    stage.visible=false
    previous=time=-1
  }
  function frame(cut,d,narrow,pos,look,play){
    const {x,z,index}=cut
    stage.visible=true
    tower.visible=index===1
    letter.visible=!tower.visible
    if(index!==previous){previous=index;time=-1}
    function cue(at,name){if(d>=at&&time<at)play(name)}
    if(index===0)cue(.24,'paper')
    if(index===1){cue(.52,'belfry');cue(2.82,'answer')}
    if(index===2)cue(2.64,'promise')
    time=d
    if(tower.visible){
      ring??=createResonance(tower)
      return ring(d,narrow,pos,look,play)
    }
    letter.position.set(x,0,z)
    const last=index===2
    page(d,last)
    if(!last&&d<1.52){
      const s=ease(d,0,1.82)
      pos.set(x+.43-.18*s,1.43-.05*s,z+1.68-.18*s+.36*narrow)
      look.set(x-.033,1.236+.039*s,z+.25)
      return 34+7*narrow
    }
    if(!last&&d<3.16){
      const s=ease(d,1.4,3.52)
      pos.set(x-.227+.055*s+.068*narrow,1.572+.126*narrow,z+.037+.123*narrow)
      look.set(x-.009,1.111+.032*narrow,z+.393)
      return 46+37*narrow
    }
    const s=ease(d,last?.12:3.16,last?4.94:6.8)
    const angle=last?-.37+.32*s:.56-.25*s
    const radius=(last?.773+.358*s:1.02-.19*s)+.307*narrow
    pos.set(x+sin(angle)*radius,1.507+(last?.052*s:.102*(1-s)),z+cos(angle)*radius)
    look.set(x+(last?.049:-.054)*(1-.84*narrow),last?1.49-.045*s:1.446+.046*s,z+.062)
    return (last?34:32)+13*narrow
  }
  return {hide,frame}
}
