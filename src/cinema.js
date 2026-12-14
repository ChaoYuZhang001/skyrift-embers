import * as T from 'three'
import {crossing} from './passage.js'
import {createMemory} from './memory.js'

const {sin,cos,atan2,hypot,exp,PI,min,max}=Math
const tau=2*PI, gold=0xffca57, pearl=0xfff0ae, ink=0x234465
const ease=t=>1-exp(-max(0,t))
const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
const tint=(color,opacity=1)=>new T.MeshBasicMaterial({
  color,opacity,side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity===1,toneMapped:false
})
const metal=(color,metalness=.24)=>new T.MeshStandardMaterial({
  color,metalness,roughness:.47,side:T.DoubleSide
})
function part(group,shape,material,x=0,y=0,z=0){
  const m=new T.Mesh(shape,material)
  m.position.set(x,y,z)
  group.add(m)
  return m
}

function stationery(){
  const canvas=document.createElement('canvas')
  canvas.width=896;canvas.height=600
  const c=canvas.getContext('2d',{willReadFrequently:true})
  const wash=c.createRadialGradient(418,280,14,448,300,530)
  wash.addColorStop(0,'#fff8db')
  wash.addColorStop(.78,'#f7e4b6')
  wash.addColorStop(1,'#d9a867')
  c.fillStyle=wash;c.fillRect(0,0,896,600)
  for(let i=0;i<6800;i++){
    c.fillStyle=i%2?'#96674418':'#fffbe12c'
    c.fillRect((31.7*i)%896,300+299*sin(i*73.46),2+3*cos(i),1.4)
  }
  c.strokeStyle='#ae764e'
  c.lineWidth=3;c.strokeRect(23,24,850,552)
  c.lineWidth=1;c.strokeRect(32,33,832,534)
  for(let i=0;i<3;i++){
    c.strokeStyle='#39758450';c.lineWidth=3
    c.beginPath()
    for(let x=52;x<655;x++)c.lineTo(x,484+20*i+6*sin(x*.074+i))
    c.stroke()
  }
  c.font='55px KaiTi, STKaiti, "Kaiti SC", "Noto Serif CJK SC", serif'
  c.fillStyle='#382537'
  for(const [line,x,y] of [['弥拉，',71,126],['今天的风很好。',177,238],['去看看海吧。',176,344],['父亲',665,473]]){
    let j=0
    for(const symbol of line){
      c.save()
      c.translate(x+61*j,y+3.8*sin(7.9*j+y))
      c.rotate(.041*sin(y+j*1.78));c.fillText(symbol,0,0)
      c.restore();j++
    }
  }
  c.strokeStyle='#a0332b';c.lineWidth=5;c.strokeRect(764,491,48,48)
  c.fillStyle='#ac3b2e';c.font='34px KaiTi, serif';c.fillText('钟',771,527)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return new T.MeshStandardMaterial({map:tex,roughness:.9,side:T.DoubleSide,emissiveMap:tex,emissive:0x433424})
}

function keepsakes(root){
  const envelope=new T.Group(), flap=new T.Group(), page=new T.Group(), bell=new T.Group()
  root.add(envelope,bell)
  const brass=metal(0xe7953d), parchment=metal(0xffeac2,0), goldLeaf=tint(gold)
  const paper=new T.PlaneGeometry(1,.58)
  part(envelope,paper,brass).scale.set(1.04,1.08,1)
  part(envelope,paper,parchment,0,0,.006)
  const crease=new T.PlaneGeometry(.56,.009)
  for(const side of [-1,1]){
    part(envelope,crease,brass,side*.255,-.137,.013).rotation.z=-side*.505
  }
  flap.position.set(0,.29,.04)
  envelope.add(flap,page)
  const fold=new T.BufferGeometry()
  fold.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,0,-.37,0,.5,0,0],3))
  fold.computeVertexNormals()
  part(flap,fold,brass)
  part(flap,fold,metal(0xffd798,0),0,0,.008).scale.set(.96,.95,1)
  part(flap,new T.CircleGeometry(.091,20),metal(0xc32f33),0,-.307,.018)
  part(flap,new T.OctahedronGeometry(.042),goldLeaf,0,-.308,.029).scale.y=1.4
  part(page,paper,stationery()).scale.set(.87,1,1)
  const body=new T.LatheGeometry([
    [.71,-.66],[.74,-.59],[.62,-.52],[.54,-.41],[.46,-.07],
    [.44,.22],[.41,.35],[.32,.49],[.16,.56],[0,.56]
  ].map(a=>new T.Vector2(...a)),48)
  part(bell,body,metal(0xf6ad43))
  const rope=new T.TorusGeometry(1,.036,6,48)
  for(const [y,r] of [[-.59,.743],[-.43,.568],[-.35,.535],[.19,.456],[.3,.438],[.48,.337]]){
    const band=part(bell,rope,goldLeaf,0,y,0)
    band.rotation.x=PI/2
    band.scale.setScalar(r)
  }
  part(bell,new T.TorusGeometry(.151,.044,6,20),brass,0,.65,0)
  const clapper=part(bell,new T.SphereGeometry(.155,16,12),brass,0,-.72,0)
  const ornament=new T.OctahedronGeometry(1),writing=metal(ink)
  for(let j=0;j<16;j++){
    const a=j*PI/8
    const m=part(bell,ornament,j%2?goldLeaf:writing,.489*sin(a),-.081,.489*cos(a))
    m.rotation.y=a
    m.scale.set(.081,j%2?.097:.219,.043)
  }
  return {envelope,flap,page,bell,clapper}
}

// All paths use scene time. Advancing a line or skipping requires no queued timers.
export function createCinema(scene){
  const root=new T.Group()
  root.name='Story effects'
  root.visible=false
  scene.add(root)
  const {envelope,flap,page,bell,clapper}=keepsakes(root)
  const glints=new T.InstancedMesh(new T.OctahedronGeometry(1),tint(pearl,.9),136)
  glints.frustumCulled=false
  root.add(glints)
  const dummy=new T.Object3D()
  const rings=Array.from({length:3},()=>part(root,new T.RingGeometry(.985,1,96),tint(gold,.55)))
  const streams=Array.from({length:3},()=>{
    const shape=new T.PlaneGeometry(1,1,1,64)
    const ribbon=part(root,shape,tint(gold,.57))
    ribbon.frustumCulled=false
    return ribbon
  })
  function sparks(x,y,z,span,height,color,t,count=66){
    glints.count=count
    glints.material.color.setHex(color)
    for(let i=0;i<count;i++){
      const h=(t*(.12+.037*(i%4))+i*.618034)%1
      const a=i*2.39996+t*(.34+.18*(i%3))+h
      const radius=span*(.46+.037*(i%17))*(1+.16*sin(a*2))
      const size=(span+height)*(.0017+.00063*(i%4))*sin(h*PI)*(.8+.35*sin(i+t*5))
      dummy.position.set(x+radius*sin(a),y+height*h,z+radius*cos(a))
      dummy.rotation.set(.21*sin(a),a,.23*cos(a))
      dummy.scale.set(size,size*(1.37+i%3),size)
      dummy.updateMatrix()
      glints.setMatrixAt(i,dummy.matrix)
    }
    glints.instanceMatrix.needsUpdate=true
  }
  function echo(x,y,z,span,color,t,vertical=false){
    for(let i=0;i<rings.length;i++){
      const ring=rings[i], h=(t*.32+i/3)%1
      ring.visible=true
      ring.material.color.setHex(color)
      ring.material.opacity=.69*sin(PI*h)**2
      ring.position.set(x,y+i*.014,z)
      ring.scale.setScalar(span*(.06+.96*h))
      ring.rotation.x=vertical?0:-PI/2
    }
  }
  function spiral(x,y,z,rise,radius,color,t,direction=1){
    for(let i=0;i<3;i++){
      const ribbon=streams[i], v=ribbon.geometry.attributes.position
      ribbon.visible=true
      ribbon.material.color.setHex(i===2?pearl:color)
      for(let j=0;j<=64;j++){
        const u=j/64, a=(tau*(i/3+u*.875)+t*1.55)*direction
        const d=radius*(.72+.33*sin(u*PI))
        const py=y+u*rise+radius*.079*sin(a*3+t*2)
        const w=radius*.021*sin(u*PI)**1.9
        const px=x+d*sin(a),pz=z+d*cos(a)
        v.setXYZ(j*2,px,py+w,pz)
        v.setXYZ(j*2+1,px,py-w,pz)
      }
      v.needsUpdate=true
    }
  }

  let active=null, actor=null, saved=null, shore, echoShell, memory=null, cue=0
  const paused=[]
  function end(){
    if(actor&&active?.finale){
      actor.visible=false
      actor.children[0].scale.setScalar(2.26)
    }
    if(actor && saved){
      for(const [o,p,a] of saved){o.position.copy(p);o.rotation.copy(a)}
    }
    for(const obj of paused)obj.visible=true
    paused.length=0
    actor=active=saved=memory=null
    cue=0
    root.visible=false
  }
  function start(cut,player){
    end()
    active=cut
    root.visible=true
    for(const obj of scene.children){
      if(obj===root || obj===player || !obj.visible)continue
      // Hold the combat particles off stage while simulation is suspended.
      if(obj.isMesh && obj.material?.transparent && !obj.material.depthWrite &&
          (obj.geometry.type==='RingGeometry' || (obj.isInstancedMesh && obj.geometry.type==='OctahedronGeometry'))){
        paused.push(obj)
        obj.visible=false
      }
      if(obj.isGroup && hypot(obj.position.x-cut.x,obj.position.z-cut.z)<.01){
        const body=obj.children[0]
        if(cut.title.includes('失声者') && body?.isGroup && body.children.length===4){
          actor=obj
          saved=[obj,body,...body.children].map(o=>[o,o.position.clone(),o.rotation.clone()])
        }
      }
    }
  }

  function frame(cut,elapsed,player,camera,pos,look,play){
    if(active!==cut)start(cut,player)
    const {x,z,title,index,lines}=cut, p=(cut.listener||player).position
    const t=max(0,elapsed-cut.start), d=max(0,elapsed-cut.focus)
    const u=ease(d*.52), drift=sin(d*.31)*.031
    const f=atan2(p.x-x,p.z-z), gap=hypot(p.x-x,p.z-z)
    const narrow=max(0,min(1,(1.07-camera.aspect)*1.66))
    const portrait=1+narrow*.3, dawn=0xffdd73, tide=0x74ffff
    let lens=44
    memory=null
    glints.visible=true
    if(echoShell)echoShell.visible=false
    if(cut.shore){
      shore??=createMemory()
      if(!index||d<2.18){
        memory=shore.scene
        const lens=shore.frame(index,t,d,camera,pos,look)
        if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix()}
        if(!index&&d>=1.61&&cue===0){play('shell');cue=1}
        if(index&&d>=.29&&cue<2){play('roll');cue=2}
        return
      }
      if(cue<3){play('seal');cue=3}
    }
    envelope.visible=bell.visible=false
    for(const m of streams)m.visible=false
    for(const m of rings)m.visible=false
    function orbit(cx,cy,cz,a,r,y,offset=0){
      pos.set(cx+sin(a)*r,y,cz+cos(a)*r)
      look.set(cx+cos(a)*offset,cy,cz-sin(a)*offset)
    }
    function letter(cx,cy,cz,a,size,opening){
      envelope.visible=true
      envelope.position.set(cx,cy+.018*size*sin(3*t),cz)
      envelope.rotation.set(-.15,a,.056*sin(t),'YXZ')
      envelope.scale.setScalar(size)
      flap.rotation.x=PI*opening
      const pulled=smooth((opening-.45)/.55)
      page.position.set(0,.578*pulled,.025+.025*pulled)
      flap.position.z=.04-.034*smooth((opening-.74)/.26)
    }
    const closure=title==='天穹余烬'
    const courier=title.includes('邮差')
    if(cut.merchant){
      const angle=PI/2+(index?-.33+.21*u:.4-.27*u)
      orbit(x,index?1.49:1.405,z,angle,(index?1.22-.1*u:1.62-.35*u)*portrait,1.582+.038*u,(index?-.064:.096)*(1-narrow))
      lens=index?33:38
    }else if(closure && index){
      const rise=ease(d*.33)
      pos.set(-9+19*rise,11+19*rise,25+18*rise)
      look.set(0,16.4+2*rise,-37)
      lens=54-7*u
      bell.visible=true
      bell.position.set(0,24+1.7*u+.22*sin(t*1.5),-23)
      bell.rotation.set(.08,t*.31,.34*sin(d*3))
      bell.scale.setScalar(4.65)
      clapper.position.x=-.31*sin(d*3+.24)
      echo(0,25,-26,28,pearl,d,true)
      sparks(0,4,-22,21,35,dawn,d,136)
      spiral(0,2,-23,26,10,dawn,d)
    }else if(courier && index && lines.length>1){
      pos.set(-7+6*u,10+5*u,6-3*u)
      look.set(-6+4*u,1,19+6*u)
      spiral(-9,.27,20,3.61,1.87,dawn,d)
      sparks(-9,.08,20,2.2,4,dawn,d)
      echo(-9,.1,20,5,dawn,d)
    }else if(cut.prologue&&index){
      lens=crossing(d,narrow,pos,look)
      const light=smooth((d-2.77)/1.7)
      sparks(-109,.2,0,5.33,10*light,dawn,d,Math.floor(light*118))
      if(light>0)spiral(-109,.2,0,9.7*light,3.52*light,dawn,d)
      if(d>3.65&&cue===0){cue=1;play('note0')}
    }else if(closure || courier || title.includes('弥拉')){
      const side=courier?-1:1
      const angle=f+side*((closure?.75:.55)-.28*u+drift+.12*max(0,1.65-gap))
      const close=closure?0:smooth((d-1.6)/2.3)
      const focus=closure?1.332:1.419+.039*u+.032*close+(courier?.029:0)
      const distance=closure?1.73-.21*u:1.65-.36*u-.306*close
      orbit(x,focus,z,angle,distance*portrait,1.56+.043*u,side*(.123-.058*close)*(1-narrow))
      lens=closure?40:37-4*close
      if(closure){
        letter(x+.342*sin(f),1.046,z+.342*cos(f),f,.435,smooth(d*.74))
      }
      if(closure)glints.visible=false
      else sparks(x,.1,z,1.27,2.4,dawn,t,32)
    }else if(cut.finale){
      const release=smooth((d-1.48)/1.35), rise=smooth((d-.4)/2.5)
      const view=f+.62-.82*smooth(d/3.3)
      const centerY=2.8+.82*rise
      orbit(x,centerY,z,view,portrait*(6.65-.85*u+3.24*rise),2.23+.51*u)
      lens=40+3*rise
      if(actor){
        const body=actor.children[0]
        actor.rotation.y=f
        body.position.y=centerY+.07*sin(t*3)+2.73*release*release
        body.rotation.x=.17-.41*rise
        body.rotation.z=.057*sin(t*4)
        body.children[3].rotation.z=1.37*d+rise*1.81
        body.scale.setScalar(2.26*(1-.999*release))
      }
      if(player.visible){paused.push(player);player.visible=false}
      sparks(x,.81,z,3.12,7.2,pearl,d,136)
      spiral(x,.15,z,7.8,2.2+release*1.68,dawn,d)
      echo(x,centerY,z,2.65+5*rise,tide,d,true)
      if(d>1.34&&cue===0){cue=1;play('seal')}
    }else if(title.includes('失声者')){
      const angle=gap>.5?f:PI
      const rise=smooth(d*1.24)
      if(actor){
        const body=actor.children[0]
        actor.rotation.y=angle
        body.position.y=2.76+.16*sin(t*2)-(index?0:1.73*(1-rise))
        body.rotation.x=.052*sin(t*1.93)
        body.children[1].rotation.y=.5*sin(t*3)
        body.children[2].rotation.y=-.5*sin(t*3)
        body.children[3].rotation.z=t*.78
      }
      if(!index){
        orbit(x,1.26+.92*rise,z,angle+.49-.18*u,portrait*(11-2*u),.59+1.5*u)
        pos.x+=.08*cos(d*41)*exp(-d*3)
        lens=47-4*u
        spiral(x,.09,z,5.8,3.27,0xff626d,t,-1)
      }else{
        orbit(x,2.7,z,angle-.32+.12*u,(6.4-.72*u)*portrait,2.23+.35*u)
        lens=41
      }
      echo(x,.14,z,7,0xff606c,t)
      sparks(x,.1,z,2.9,6.5,0xffa046,t,96)
    }else if(cut.shore){
      const since=d-2.18, rise=ease(since*.72)
      if(!echoShell){
        echoShell=shore.shell.clone()
        root.add(echoShell)
      }
      const fall=1-smooth(since/1.19)
      const altitude=2.17+9.6*fall
      echoShell.visible=fall>0
      echoShell.position.set(-1.5*fall,altitude,100-3.2*fall)
      echoShell.rotation.z=2.35-since*4
      echoShell.scale.setScalar(2+10*fall)
      pos.set(-6+7*rise,10.8-6.9*rise,75+8.3*rise)
      look.set(0,5.91+.29*rise,102)
      lens=45-3*rise
      spiral(0,.2,100,12,3.73,0xffa373,since)
      sparks(0,.2,100,6,12,0xffdd84,since)
      if(!fall){
        if(cue<4){play('note0');cue=4}
        echo(0,2.21,100,7,pearl,since-1.19)
      }
    }else if(title==='风息台' || title==='镜汐庭'){
      const west=x<0, sign=west?1:-1, c=west?dawn:tide
      if(!index){
        const a=sign*(PI/2+.47-.71*u+drift)
        orbit(x,1.57,z,a,(7.74-1.85*u)*portrait,west?1.36+1.4*u:4.48-2.38*u)
        lens=43
        echo(x,.1,z,6.8,c,t)
        spiral(x,.21,z,west?5.38:3.36,2.16,c,d,sign)
        sparks(x,.2,z,2.28,5.7,c,t)
      }else{
        const cx=west?109:0,cz=west?0:100
        pos.set(west?74+13*u:-10+9*u,18-7*u,west?8-13*u:74+6*u)
        look.set(cx,2.86,cz)
        lens=42-6*u
        spiral(cx,.2,cz,12,3.73,west?tide:0xff8b65,d)
        sparks(cx,.2,cz,6,12,west?tide:0xff8b65,d)
      }
    }else if(cut.alt){
      const h=cut.alt, a=f+.83-u*1.66+drift
      const r=(index?19+10*u:13.1-u*1.4)*portrait
      pos.set(x+sin(a)*r,h+(index?7+u*12:3.3+u*2.8),z+cos(a)*r)
      look.set(x,h+3.35,z)
      lens=index?46:49
      echo(x,h+.12,z,6,dawn,t)
      spiral(x,h+.12,z,3.8,4.5,tide,d)
      sparks(x,h+.1,z,4,10,dawn,t,96)
    }else if(title==='沉钟殿'){
      const a=PI+(index?-.21+.33*u:.65-.44*u)
      const cz=z-2.7
      orbit(x,index?2.142:1.79,cz,a,(index?2.5-.36*u:6.4-2*u)*portrait,index?2.17:2.77-.9*u)
      letter(x,1.41+.23*u,cz,PI,1.13,index?1:smooth(d*.54))
      echo(x,.105,cz,4,dawn,t)
      if(index)glints.visible=false
      else sparks(x,.09,cz,1.17,3.31,pearl,t,56)
      lens=index?32+7*narrow:44
    }else{
      // The shard is consumed before its line appears. Hold on its last light.
      const a=f+.96-.36*u+drift
      orbit(x,1.17,z,a,(4.75-1.41*u)*portrait,1.46+.77*u)
      sparks(x,.16,z,.65,2.47,tide,t)
      spiral(x,.32,z,1.86,.5,tide,d)
      echo(x,.1,z,2.84,tide,t)
    }
    // Only withhold a foreground silhouette if it masks the line of sight.
    const dx=look.x-pos.x, dz=look.z-pos.z
    const along=((p.x-pos.x)*dx+(p.z-pos.z)*dz)/(dx*dx+dz*dz)
    const near=along>-.19 && along<1.03 && pos.y+(look.y-pos.y)*along<2.1 &&
      hypot(pos.x+along*dx-p.x,pos.z+along*dz-p.z)<.57
    if((near||cut.listener) && player.visible){
      paused.push(player)
      player.visible=false
    }
    lens+=narrow*9
    if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix()}
  }
  return {frame,end,get memory(){return memory}}
}
