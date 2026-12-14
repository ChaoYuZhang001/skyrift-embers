import * as T from 'three'

const {sin,cos,abs,min,max}=Math
const v=()=>new T.Vector3()
const clamp=x=>max(0,min(1,x||0))
const sides=[-1,1]
const featherTips=[
  [.34,-.41,.39],[.51,-.49,.43],[.69,-.53,.48],[.91,-.54,.51],
  [1.14,-.5,.56],[1.37,-.44,.57],[1.56,-.37,.57],[1.77,-.26,.55],
  [1.94,-.13,.55],[2.08,.025,.53],[2.17,.215,.49],[2.26,.413,.42],
  [2.23,.628,.35],[2.24,.902,.27]
]

function translucent(add=false){
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    blending:add?T.AdditiveBlending:T.NormalBlending,vertexColors:true,toneMapped:false})
  m.forceSinglePass=true
  return m
}

function buffer(parent,name,capacity,indices,additive=false){
  const g=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',positions)
  g.setAttribute('color',colors)
  g.setIndex(indices)
  g.setDrawRange(0,0)
  const mesh=new T.Mesh(g,translucent(additive))
  mesh.name=name
  mesh.frustumCulled=false
  mesh.visible=false
  parent.add(mesh)
  return {mesh,positions,colors,finish(n){
    mesh.visible=n>0
    g.setDrawRange(0,n)
    if(n>0)positions.needsUpdate=colors.needsUpdate=true
  }}
}

// Reproduce the visual rig's pelvis, shoulder and feather transforms without
// loading another character or depending on the player's scene graph.
function flightFrame(){
  const e=new T.Euler(),a=new T.Quaternion(),q=new T.Quaternion()
  const origin=v(),right=v(),heart=v(),hinge=v(),wings=[v(),v()]
  const wingQ=[new T.Quaternion(),new T.Quaternion()]
  function set(t,pose){
    const bank=clamp(abs(pose.bank))*Math.sign(pose.bank||0)
    const tilt=.36+.239*.85+.026*sin(t*1.76)
    const phase=t*2.65+.36*sin(t*1.46)
    const flap=sin(phase)*.046+sin(t*5.3)*.014
    origin.set(pose.x,pose.y,pose.z)
    q.setFromEuler(e.set(pose.pitch||0,pose.yaw||0,0,'YXZ'))
    right.set(1,0,0).applyQuaternion(q)
    heart.set(0,.926+.043*sin(t*2.65-.6),0).multiplyScalar(1.035).applyQuaternion(q).add(origin)
    q.multiply(a.setFromEuler(e.set(-tilt,0,-.36*bank,'ZXY')))
    q.multiply(a.setFromEuler(e.set(-.015-.018*sin(t*2.14+.22*sin(t*.83)),.025*sin(t*1.86),0,'XYZ')))
    hinge.set(0,.422,.149).multiplyScalar(1.035).applyQuaternion(q).add(heart)
    q.multiply(a.setFromEuler(e.set(tilt+.045*sin(phase+.9),0,0)))
    for(let j=0;j<2;j++){
      const side=sides[j]
      wings[j].set(.167*side,0,0).multiplyScalar(1.035).applyQuaternion(q).add(hinge)
      wingQ[j].copy(q).multiply(a.setFromEuler(e.set(.025*side*bank,-side*.072,side*flap-.048*bank,'ZXY')))
    }
  }
  function tip(t,j,out){
    const phase=t*2.65+.36*sin(t*1.46)
    const [x,y,z]=featherTips[13]
    return out.set(sides[j]*x,y+x*x*.023*sin(phase-x*.95-z*.62),
      z+.028*x*sin(phase*.77-x*.6)).multiplyScalar(1.035).applyQuaternion(wingQ[j]).add(wings[j])
  }
  return {origin,heart,hinge,right,wings,wingQ,set,tip}
}

function echoModel(group){
  const xyz=[],rgba=[],index=[]
  function point(x,y,z,r,g,b,opacity){
    xyz.push(x,y,z)
    rgba.push(r,g,b,opacity)
    return xyz.length/3-1
  }
  function leaf(x,y,z,tx,ty,tz,w){
    const dx=tx-x,dy=ty-y,k=w/Math.hypot(dx,dy)
    const u=x+.52*dx,h=y+.52*dy,d=.46*z+.54*tz
    const i=point(x,y,z,.22,.91,.99,.46)
    point(u-dy*k,h+dx*k,d,.2,.83,1,.15)
    point(u,h,d+.039,.85,1,1,.94)
    point(u+dy*k,h-dx*k,d,.39,.91,1,.24)
    point(tx,ty,tz,.91,1,1,.91)
    index.push(i,i+1,i+2,i,i+2,i+3,i+1,i+2,i+4,i+2,i+3,i+4)
  }
  for(let i=0;i<featherTips.length;i++){
    const f=i/(featherTips.length-1)
    const [x,y,z]=featherTips[i]
    leaf(.069+1.132*f,.014+.57*sin(f*1.47),.083,x,y,z,.104+.047*sin(f*Math.PI))
  }
  leaf(0,.008,.103,.92,.563,.214,.127)
  leaf(.48,.389,.223,1.76,.738,.298,.081)
  leaf(1.1,.52,.234,2.24,.902,.27,.053)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(index)
  const mat=translucent()
  const wings=sides.map(side=>{
    const wing=new T.Mesh(g,mat)
    wing.name='Pace wing'
    wing.scale.set(1.035*side,1.035,1.035)
    group.add(wing)
    return wing
  })
  xyz.length=rgba.length=index.length=0
  for(const side of sides){
    leaf(side*.09,.482,-.147,side*.276,-.33,.832,.132)
    leaf(side*.078,.326,-.13,side*.129,-.439,.616,.085)
    leaf(side*.136,.293,-.068,side*.594,.051,.22,.072)
  }
  const rings=[[-.21,.034,.26],[.042,.159,.053],[.366,.246,-.175],
    [.461,.096,-.222],[.585,.131,-.288],[.704,.09,-.309],[.751,.002,-.308]]
  rings.forEach(([y,r,z],row)=>{
    for(let j=0;j<9;j++){
      const th=j*Math.PI*2/9
      const a=point(r*cos(th),y,z+.7*r*sin(th),.64,.97,1,.76)
      if(row){
        const b=j===8?a-8:a+1
        index.push(a-9,b-9,b,a-9,b,a)
      }
    }
  })
  const bodyGeometry=new T.BufferGeometry()
  bodyGeometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  bodyGeometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  bodyGeometry.setIndex(index)
  const body=new T.Mesh(bodyGeometry,mat)
  body.name='Pace rider'
  group.add(body)
  const e=new T.Euler()
  return (frame,pose,visibility)=>{
    mat.opacity=visibility*.67
    body.position.copy(frame.heart)
    body.rotation.set(pose.pitch||0,pose.yaw||0,0,'YXZ')
    body.rotateZ(-.36*(pose.bank||0))
    for(let j=0;j<2;j++){
      wings[j].position.copy(frame.wings[j])
      wings[j].quaternion.copy(frame.wingQ[j])
    }
  }
}

const spans=[-1,-.26,0,.26,1],alpha=[0,.35,.93,.35,0]
function wake(group,lite,echo){
  const frame=flightFrame(),last=v(),scratch=v(),previous=v()
  const rows=lite?21:38,cols=spans.length
  const rings=Array.from({length:rows},()=>({tips:[v(),v()],axis:v(),t:0,speed:0,power:0}))
  const indices=[]
  for(let r=0;r<rows-1;r++)for(let j=0;j<2;j++)for(let k=0;k<cols-1;k++){
    const a=(r*2+j)*cols+k,b=a+2*cols
    indices.push(a,b,b+1,a,b+1,a+1)
  }
  const strip=buffer(group,echo?'Pace wake':'Wing contrails',rows*cols*2,indices)
  const actor=echo?echoModel(group):null
  let head=0,count=0,speed=0
  function step(t,dt,pose,viewer){
    group.visible=!!pose
    if(!pose){
      count=0
      return
    }
    frame.set(t,pose)
    const distance=last.distanceTo(frame.origin)
    const snap=!count||t<rings[head].t||t-rings[head].t>.23||distance>max(5,dt*82)
    if(snap){
      speed=count=head=0
    }else if(dt>0){
      speed+=(min(distance/dt,75)-speed)*(1-Math.exp(-dt*12))
    }
    last.copy(frame.origin)
    const visibility=echo?clamp((frame.origin.distanceTo(viewer.origin)-.64)/4.9):1
    if(actor)actor(frame,pose,visibility)
    group.visible=visibility>.012
    // Keep time spacing stable above 60 Hz and discard stale samples on a
    // restart, respawn, or playback seek. The most recent sample follows the tip.
    if(count===0||t-rings[head].t>=(lite?.022:.012)){
      head=(head+1)%rows
      count=min(count+1,rows)
      rings[head].t=t
    }
    const sample=rings[head]
    sample.power=clamp(pose.boost)
    sample.speed=clamp((speed-1.28)/17)
    sample.axis.copy(frame.right)
    for(let j=0;j<2;j++)frame.tip(t,j,sample.tips[j])
    if(!group.visible)return
    let length=0
    for(let r=0;r<count;r++){
      const p=rings[(head-r+rows)%rows]
      const age=t-p.t
      const life=(echo?.27:.38)+p.power*.133
      const fade=clamp(1-age/life)
      if(!fade)break
      for(let j=0;j<2;j++){
        const anchor=p.tips[j],side=sides[j]
        // Keep the central flight corridor legible as old arcs cross behind
        // a banking player. A faint distant ghost remains easy to follow.
        scratch.subVectors(anchor,viewer.hinge)
        const lateral=abs(scratch.dot(viewer.right))
        const clear=clamp((lateral-.66)/1.12)
        const strength=visibility*fade*fade*p.speed*(echo?.46:1)
          *max(clear,echo?.24:0)*(.66+p.power*.31)
        const radius=(.036+.061*p.speed+.067*p.power)*(echo?.66:1)*(1+.53*(1-fade))
        previous.copy(anchor).addScaledVector(p.axis,side*(1-fade)*.211)
        previous.y+=(1-fade)*(.052*sin(p.t*11+j)-.033)
        for(let k=0;k<cols;k++){
          const i=(2*r+j)*cols+k
          scratch.copy(previous).addScaledVector(p.axis,radius*spans[k])
          strip.positions.setXYZ(i,scratch.x,scratch.y,scratch.z)
          const center=k===2
          strip.colors.setXYZW(i,center?.87:.09+p.power*.46,center?1:.77,
            echo?1:1-.51*p.power,alpha[k]*strength)
        }
      }
      length++
    }
    strip.finish(max(0,length-1)*12*(cols-1))
  }
  return {frame,step,tip:j=>rings[head].tips[j],reset(){count=0}}
}

function sparks(group,lite){
  const count=lite?36:76,indices=[]
  const particles=Array.from({length:count},(_,i)=>{
    const k=i*4
    indices.push(k,k+1,k+2,k,k+2,k+3)
    return {origin:v(),dir:v(),side:v(),life:0,t:-1}
  })
  const dust=buffer(group,'Boost sparks',count*4,indices,true)
  const center=v(),dir=v(),width=v()
  let cursor=0,emission=0,seed=87429
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function reset(){
    for(const p of particles)p.life=0
    emission=cursor=0
    dust.finish(0)
  }
  function step(t,dt,pose,lead){
    emission+=min(dt,.05)*clamp(pose.boost)*(lite?34:71)
    while(emission>=1){
      emission--
      for(let j=0;j<2;j++){
        const p=particles[cursor]
        cursor=(cursor+1)%count
        p.origin.copy(lead.tip(j))
        p.side.copy(lead.frame.right)
        p.dir.set(sin(pose.yaw||0),-.16-(pose.pitch||0),cos(pose.yaw||0))
        p.dir.addScaledVector(p.side,sides[j]*random()*.89)
        p.dir.y+=random()-.5
        p.dir.normalize().multiplyScalar(.92+random()*2)
        p.t=t
        p.life=.21+.18*random()
      }
    }
    let n=0
    for(const p of particles){
      const age=t-p.t
      if(!p.life||age<0||age>=p.life)continue
      center.copy(p.origin).addScaledVector(p.dir,age)
      const clear=abs(dir.subVectors(center,lead.frame.hinge).dot(lead.frame.right))
      if(clear<1.09)continue
      const a=1-age/p.life
      width.copy(p.side).multiplyScalar(.027*a)
      dir.copy(p.dir).multiplyScalar(.084*a)
      const i=n*4
      dust.positions.setXYZ(i,center.x-dir.x,center.y-dir.y,center.z-dir.z)
      dust.positions.setXYZ(i+1,center.x+width.x,center.y+width.y,center.z+width.z)
      dust.positions.setXYZ(i+2,center.x+dir.x,center.y+dir.y,center.z+dir.z)
      dust.positions.setXYZ(i+3,center.x-width.x,center.y-width.y,center.z-width.z)
      for(let j=0;j<4;j++) dust.colors.setXYZW(i+j,1.7,1.2,.38,j%2?a:.1*a)
      n++
    }
    dust.finish(n*6)
  }
  return {step,reset}
}

export function createTrails(scene,lite=false){
  const group=new T.Group()
  group.name='Regatta traces'
  let leader,ghostWake,motes,lastTime=-1,disposed=false
  function update(t,dt,pose,ghost=null){
    if(disposed)return
    group.visible=!!pose
    if(!pose){lastTime=-1;return}
    if(!leader){
      scene.add(group)
      leader=wake(group,lite,false)
    }
    if(lastTime<0||t<lastTime||t-lastTime>.23){
      leader.reset()
      ghostWake?.reset()
      motes?.reset()
    }
    dt=max(0,dt||0)
    leader.step(t,dt,pose,leader.frame)
    if(ghost&&!ghostWake){
      const echo=new T.Group()
      echo.name='Best lap'
      group.add(echo)
      ghostWake=wake(echo,lite,true)
    }
    ghostWake?.step(t,dt,ghost,leader.frame)
    if(pose.boost>0&&!motes)motes=sparks(group,lite)
    motes?.step(t,dt,pose,leader)
    lastTime=t
  }
  function dispose(){
    if(disposed)return
    disposed=true
    group.removeFromParent()
    const assets=new Set()
    group.traverse(o=>{
      if(o.isMesh){assets.add(o.geometry);assets.add(o.material)}
    })
    for(const a of assets)a.dispose()
    group.clear()
    leader=ghostWake=motes=null
  }
  return {update,dispose}
}
