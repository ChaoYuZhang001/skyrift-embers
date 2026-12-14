import * as T from 'three'

const {sin, cos, atan2, min, max, PI, exp, hypot, sqrt} = Math
const sides = [-1,1], TAU = PI*2
const v = (x,y,z)=>new T.Vector3(x,y,z)
const gold = 0xf8bc61, bronze = 0x9b522c, gilt = 0xffecab
const pearl = 0xfff2d8, linen = 0xe9d7b2, ink = 0x14213c, leather = 0x6d3527
const jade = 0x46efcb, flesh = 0xf3b390, damask = 0x1b8393
const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.73,side:T.DoubleSide})
const hues = new Map()
const point = new T.Vector3()
function node(parent, x=0,y=0,z=0) {
  const g = new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

// Work in millimetres. Each moving part is a single surface batch.
class Tailor {
  points = []
  colors = []
  index = []
  vertex(x,y,z,c,light) {
    if(!hues.has(c))hues.set(c,new T.Color(c))
    const rgb=hues.get(c)
    this.points.push(x,y,z)
    this.colors.push(rgb.r*light,rgb.g*light,rgb.b*light)
  }
  join(n) {
    const base=this.points.length/3-2*n
    for(let k=0;k<n;k++){
      const a=base+k,b=base+(k+1)%n
      this.index.push(a,b,b+n,a,b+n,a+n)
    }
  }
  cut(c,sections,n=16,flute=0) {
    sections.forEach(([y,rx,rz,x=0,z=0,light=1,slant=0,dip=0],k)=>{
      for(let j=0;j<n;j++){
        const a=TAU*j/n
        const pleat=flute*(.66*cos(10*a)+.34*cos(5*a+k*.25))
        this.vertex(x+rx*sin(a)*(1+pleat),y+slant*sin(a)+dip*cos(a),z+rz*cos(a)*(1+pleat),c,light*(1+pleat*1.6))
      }
      if(k)this.join(n)
    })
  }
  oval(c,x,y,z,w,h,d,n=9) {
    const r=[]
    for(let j=0;j<=6;j++){
      const a=PI*j/6, k=max(.002,sin(a))
      r.push([y-cos(a)*h,w*k,d*k,x,z,.95-.2*cos(a)])
    }
    this.cut(c,r,n)
  }
  trim(c,path,n=6) {
    const pts=path.map(q=>v(...q))
    const axes=[v(1,0,0),v(0,0,1),v(0,1,0)]
    const normal=new T.Vector3()
    for(let i=0;i<pts.length;i++){
      const axis=pts[min(i+1,pts.length-1)].clone().sub(pts[max(0,i-1)]).normalize()
      if(i===0)normal.copy(axes.find(a=>Math.abs(axis.dot(a))<.9))
      const side=axis.clone().cross(normal).normalize()
      normal.crossVectors(side,axis)
      const [,,,r,d=r,light=1]=path[i]
      for(let j=0;j<n;j++){
        const a=j*TAU/n
        point.copy(pts[i]).addScaledVector(normal,r*cos(a)).addScaledVector(side,d*sin(a))
        this.vertex(point.x,point.y,point.z,c,light*(.94+.16*sin(a)))
      }
      if(i)this.join(n)
    }
  }
  cord(c,path,w=2.3) { this.trim(c,path.map(q=>[...q,w]),5) }
  drop(x,y,z,r,c=jade) {
    this.cut(gold,[[y-1.51*r,0,0,x,z],[y,r,.56*r,x,z,1.31],[y+1.51*r,0,0,x,z]],6)
    this.cut(c,[[y-1.14*r,0,0,x,z],[y,.73*r,.92*r,x,z,1.7],[y+1.14*r,0,0,x,z]],5)
  }
  mesh(parent,shadows=true) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const obj=new T.Mesh(g,cloth)
    obj.castShadow=obj.receiveShadow=shadows
    parent.add(obj)
    return obj
  }
}

function expression(head,courier) {
  const pos=[],uv=[],tri=[]
  const profile=[[-106,6,9,61],[-101,25,27,42],[-91,41,46,26],[-72,61,65,13],[-46,73,80,4],[-20,80,89,1],[0,82,92,-1],[24,84,94,-3],[48,82,96,-7],[81,74,89,-8],[108,51,69,-14],[125,17,35,-14],[129,0,0,-14]]
  for(let j=0;j<=54;j++){
    const y=-106+235*j/54
    const k=profile.findIndex((r,i)=>i>0&&r[0]>=y)
    const A=profile[k-1],B=profile[k],u=(y-A[0])/(B[0]-A[0])
    const lerp=i=>A[i]+(B[i]-A[i])*u
    for(let i=0;i<=56;i++){
      const a=(i/56-.5)*PI*1.27, x=sin(a)*lerp(1)
      const nose=exp(-(x*x/117))*exp(-((y+18)**2)/902)*14+exp(-x*x/107-((y+35)**2)/57)*10
      const lip=4*exp(-x*x/291-((y+63)**2)/130)
      const cheek=5*exp(-((Math.abs(x)-41)**2)/420-((y+26)**2)/380)
      const eye=4*exp(-((Math.abs(x)-34)**2)/333-(y*y)/146)
      const z=lerp(3)+lerp(2)*Math.sign(cos(a))*Math.abs(cos(a))**.77+max(0,cos(a))*(nose+lip+cheek-eye)
      pos.push(x,y,z)
      uv.push((x+105)/210,(y+110)/245)
      if(j&&i){
        const t=j*57+i
        tri.push(t-58,t-57,t,t-58,t,t-1)
      }
    }
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  surface.setIndex(tri)
  surface.computeVertexNormals()
  const skin=new T.MeshStandardMaterial({color:flesh,roughness:.86})
  const mesh=new T.Mesh(surface,skin)
  head.add(mesh)
  if(typeof document==='undefined')return ()=>{}
  const canvas=document.createElement('canvas')
  canvas.width=336
  canvas.height=392
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  skin.map=map
  skin.color.setHex(0xfffafa)
  skin.emissive.setHex(0xffffff)
  skin.emissiveIntensity=.3
  skin.emissiveMap=map
  ctx.setTransform(1.6,0,0,1.6,168,216)
  const path=(d,color,w)=>{
    const p=new Path2D(d)
    if(w){ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke(p)}
    else{ctx.fillStyle=color;ctx.fill(p)}
  }
  const oval=(x,y,rx,ry,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill()
  }
  const tint=(x,y,rx,ry,color)=>{
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,'#dd6c5900')
    oval(0,0,1,1,g);ctx.restore()
  }
  let last=''
  return (blink=0,voice=0,mood=0,gaze=0)=>{
    const key=[blink,voice,mood,gaze].map(x=>Math.round(x*7)).join(',')
    if(last===key)return
    last=key
    ctx.fillStyle=courier?'#edac80':'#ffccaa'
    ctx.fillRect(-110,-140,220,254)
    tint(0,38,15,9,'#e47c68ac')
    tint(0,-45,91,50,'#b04a434c')
    path('M-6 39 Q-3 37 0 40 Q3 37 6 39','#ae5949',1.32)
    path('M-2 24 L0 34','#ffe5bd',2)
    for(const side of sides){
      ctx.save();ctx.scale(side,1)
      tint(49,22,29,20,'#f0736e99')
      tint(36,-3,28,17,'#b35c4c9c')
      if(courier){
        for(let j=0;j<8;j++)oval(28+4.1*j,14+5*cos(j*31.7),.86,.86,'#ab6449')
      }
      ctx.save();ctx.translate(0,-mood*3.5)
      path(courier?'M13 -22 Q36 -32 59 -23 Q39 -25 16 -17 Z':'M13 -23 Q37 -34 60 -22 Q41 -27 17 -18 Z','#492033')
      ctx.restore()
      ctx.save();ctx.translate(0,4);ctx.scale(1,max(.04,1-blink));ctx.translate(0,-4)
      const contour='M13 2 Q28 -16 55 -6 Q39 14 13 2 Z'
      path(contour,'#fff5e6')
      ctx.save();ctx.clip(new Path2D(contour))
      const x=33+side*gaze*4
      oval(x,-1,10,12,'#21152a')
      oval(x,0,8.3,10,courier?'#ae5925':'#177d73')
      oval(x,5,6,4,courier?'#ffbc4c':'#67efd0')
      oval(x,-2,5,8,'#131728')
      oval(x-3*side,-4,2.75,2.6,'#fffdeb')
      oval(x+4*side,3,1.24,1.18,'#f4ffff')
      ctx.restore()
      path('M11 3 Q26 -18 55 -9 L61 -13 Q56 -5 49 -2 Q32 -13 11 3Z','#2b1525')
      path('M13 2 Q30 12 47 1','#7d383d',1.07)
      ctx.restore()
      if(blink>.5)path('M14 3 Q37 10 55 0','#351727',2.65)
      ctx.restore()
    }
    const tip=60-mood*2
    path('M-21 '+tip+' Q-7 55 0 58 Q7 55 21 '+tip+' Q0 '+(72+voice*6)+' -21 '+tip,courier?'#b46150':'#c44956')
    path('M-21 '+tip+' Q0 62 21 '+tip+' Q0 '+(64+voice*18)+' -21 '+tip,'#602634')
    if(voice>.51)path('M-13 61 Q0 62 13 61 Q0 66 -13 61','#fcdfc4')
    path('M-7 '+(64+voice*5)+' Q0 '+(66+voice*5)+' 6 '+(64+voice*5),'#ffba98',1.66)
    map.needsUpdate=true
  }
}

function guise(head,courier) {
  const a=new Tailor(), base=courier?0x512535:0x231d39, light=courier?0x9c4631:0x533756
  a.oval(base,0,24,-47,98,117,88,18)
  a.oval(base,0,99,-2,88,55,92,18)
  for(const s of sides) {
    a.oval(flesh,s*80,-16,0,15,24,13)
    a.oval(0xdb806a,s*89,-17,4,6,14,8)
    a.oval(gilt,s*91,-33,11,7,7,7)
    a.cord(gold,[[s*91,-33,11],[s*93,-46,11],[s*93,-68,13]],1.9)
    a.drop(s*93,-62,14,courier?6:11,courier?0xe64e26:jade)
    if(!courier) {
      for(let j=0;j<3;j++)a.oval(gilt,s*93,-72-6*j,14,2.7,4,2.7)
      a.drop(s*93,-98,14,5)
    }
    for(let j=0;j<6;j++){
      const k=j/5
      const start=s===1?-14:0
      const lock=[
        [start,134-9*k,36-k*46,12,13],
        [s*(26+k*21),112-18*k,73-30*k,23,15],
        [s*(54+21*k),75-15*k,72-35*k,18,13],
        [s*(73+20*k),36-11*k,53-50*k,12,11],
        [s*(72+20*k),-12,43-52*k,9,7],
        [s*(82+14*k),courier?-24:-73-13*k,52-64*k,.3,.7]
      ]
      a.trim(j%3?base:light,lock,8)
      if(j===0||j===3)a.cord(light,lock.map(([x,y,z],i)=>[x,y,z+[11,15,13,10,7,.2][i]]),1.6)
    }
    for(let j=0;j<11;j++){
      const k=j/10
      a.trim(j%3?base:light,[
        [s*(102-23*k),36,-33-21*k,17,18],
        [s*(91-k*32),-21,-58-k*33,20,17],
        [s*(92-k*41),courier?-45:-99,-70-k*55,18,15],
        [s*(91-56*k),courier?-76-24*k:-170-85*k,-88-65*k,12,9],
        [s*(68-40*k),courier?-69-46*k:-290-92*k,-89-75*k,.25,.1]
      ])
    }
  }
  if(courier) {
    a.cut(0x923721,[[55,117,136,0,15,1,14],[68,121,148,0,14,1,14],[73,103,104,0,0,1,14],[119,110,111,2,-7,1.15,20],[157,82,97,18,-12,1.24,20],[168,0,0,18,-12]],26,.035)
    a.cut(ink,[[64,109,119,0,0,1,14],[88,114,116,0,0,1,14]],24)
    a.cut(gold,[[82,116,119,0,0,1,14],[87,115,119,0,0,1,14]],24)
    a.drop(-48,70,109,17,0xff6e2b)
    for(let k=0;k<7;k++){
      a.trim(k%2?pearl:linen,[[-58,70,94,3],[-90-3*k,124+6*k,84,10],[-146+4*k,148+8*k,81,1]],6)
    }
    a.cord(gold,[[-52,72,107],[-95,127,96],[-132,172,90]],2.7)
  } else {
    a.oval(base,8,121,-72,72,74,69,16)
    for(let j=0;j<7;j++){
      const a0=j*PI/7
      a.trim(j%3?light:base,Array.from({length:10},(_,k)=>{
        const a1=k*PI/9
        return [8+69*cos(a0)*sin(a1),121+74*cos(a1),-72+69*sin(a0)*sin(a1),13,7]
      }))
    }
    for(const j of [-1,1]){
      const arc=[]
      for(let k=0;k<13;k++){
        const b=k*PI/21
        arc.push([j*110*sin(b),45+39*sin(b),104*cos(b)])
      }
      a.cord(gold,arc,3.9)
      a.cord(gilt,arc.map(([x,y,z])=>[x,y-6,z]),1.5)
      for(let k=0;k<6;k++){
        const [x,y,z]=arc[k*2+1]
        a.oval(gilt,x,y-7,z,3.2,4,3.5)
      }
      a.trim(gold,[[74*j,64,84,2],[112*j,99,17,10],[127*j,135,4,1]],5)
      a.trim(gilt,[[89*j,62,61,3],[126*j,87,26,8],[149*j,106,23,1]],5)
      a.drop(j*93,60,54,12)
    }
    a.drop(0,40,108,17)
    a.drop(0,64,105,9)
    a.oval(gilt,0,13,103,3.3,5,3)
  }
  a.mesh(head)
}

function robes(lower,upper,courier) {
  const skirt=new Tailor(), jacket=new Tailor()
  const main=courier?0xc44026:0x09667b, dark=courier?0x84271b:0x0e3b58
  for(const s of sides){
    const x=86*s
    skirt.cut(ink,[[26,61,127,x,45],[68,60,91,x,16],[130,49,54,x],[369,71,69,x],[419,61,58,x],[668,83,97,x],[813,70,85,x],[905,46,69,x*.74]])
    skirt.cut(leather,[[15,63,129,x,42],[33,65,131,x,42],[63,65,113,x,36],[107,54,72,x],[263,65,70,x],[380,72,71,x]])
    skirt.cut(gold,[[347,74,74,x],[361,74,74,x]])
    skirt.cut(gold,[[94,62,81,x,6],[106,61,79,x,6]])
  }
  const hem=courier?687:89
  skirt.cut(dark,[[hem,courier?228:332,courier?187:291],[hem+65,courier?201:307,courier?162:263],[820,171,138],[977,111,98]],40,.042)
  const rw=courier?217:318, rd=courier?178:277
  skirt.cut(main,[[hem+29,rw,rd,0,0,1,0,-26],[763,212,179],[882,177,156],[996,124,112]],40,.061)
  for(const s of sides){
    const seam=[[s*rw*.72,hem+40,rd*.77],[s*127,758,146],[s*70,933,132],[s*57,995,114]]
    skirt.cord(gold,seam,5)
    skirt.cord(gilt,seam.map(([x,y,z])=>[x+s*12,y,z-7]),1.8)
    skirt.trim(pearl,[[s*24,hem+30,rd+17,4,5],[s*52,hem+112,rd+8,43,8],[s*42,789,195,39,8],[s*29,939,139,28,7],[s*12,983,135,9,4]],8)
  }
  skirt.mesh(lower)
  jacket.cut(main,[[-68,158,129],[0,127,110],[98,132,116],[166,161,132,0,12],[245,178,134,0,15],[322,178,108],[352,155,97],[393,59,58]],24,.023)
  jacket.cut(flesh,[[312,90,75,0,0,.67],[396,51,51],[477,51,50],[515,65,64]])
  jacket.cut(ink,[[-32,139,124],[45,134,123]])
  for(let y of [-32,33])jacket.cut(gold,[[y,142,126],[y+8,142,126]])
  jacket.drop(0,8,135,28)
  for(const s of sides){
    jacket.cord(gold,[[s*66,37,117],[s*81,112,103],[s*89,201,135],[s*119,263,100],[s*174,338,49]],4)
    jacket.cord(gilt,[[s*58,37,117],[s*73,112,106],[s*81,201,139],[s*111,263,106],[s*168,338,53]],1.8)
    jacket.cord(gilt,[[s*166,308,99],[s*98,238,141],[s*64,218,159],[0,202,164]],2.4)
    for(let k=0;k<4;k++){
      jacket.oval(bronze,s*30,73+35*k,126+k*8,7,7,5)
      jacket.oval(gilt,s*30,75+35*k,130+k*8,5,5,4)
    }
  }
  jacket.cut(linen,[[270,202,145,0,6,1,0,-33],[326,238,143],[364,169,97],[380,89,72],[412,79,72]],28,.037)
  jacket.cut(pearl,[[327,241,147,0,0,1,0,-30],[366,187,122],[384,94,84],[395,82,79]],30,.031)
  jacket.cut(gold,[[305,231,150,0,4,1,0,-35],[316,238,149,0,4,1,0,-35]],30,.018)
  jacket.cut(dark,[[379,91,85],[407,86,79],[419,71,67]],20,.031)
  jacket.cut(gold,[[408,88,86],[414,83,83]],20)
  jacket.drop(0,277,166,36,courier?0xde3425:jade)
  jacket.drop(0,216,170,11)
  if(courier){
    jacket.trim(leather,[[-155,353,114,19,9],[-61,266,166,21,11],[64,120,143,20,9],[160,-4,99,18,6]])
    jacket.cut(leather,[[-146,87,88,179,0],[-93,102,88,179,0],[43,103,91,179,0]])
    jacket.drop(193,-19,93,21)
  }
  jacket.mesh(upper)
}

function sleeve(torso,s,courier) {
  const upper=node(torso,s*188,310,0), fore=node(upper,0,-274,0)
  const hand=node(fore,0,-243,0), fingers=node(hand,0,-72,0)
  const shoulder=new Tailor(), cuff=new Tailor(), palm=new Tailor(), tips=new Tailor()
  const main=courier?0xb33518:damask
  shoulder.cut(main,[[-247,45,50],[-185,56,60],[-107,68,72],[-38,74,80],[21,62,63],[47,25,28]],20,.046)
  shoulder.cut(ink,[[-88,74,79],[-48,77,82],[27,68,71],[51,0,0]],20)
  for(const [y,r] of [[-89,74],[-47,78],[0,76]])shoulder.cut(gold,[[y,r,r+6],[y+7,r,r+6]],18)
  shoulder.drop(s*32,-53,75,17)
  shoulder.cut(linen,[[-276,57,60],[-243,59,62],[-218,54,57]],18,.057)
  shoulder.oval(linen,0,-272,0,55,48,58,14)
  shoulder.mesh(upper)
  cuff.cut(pearl,[[-237,39,41],[-139,54,55],[-78,64,61],[6,57,54],[31,20,20]],20,.06)
  cuff.cut(main,[[-246,42,42],[-196,49,49],[-165,55,55]],16)
  for(const [y,r] of [[-245,44],[-222,48],[-172,56]])cuff.cut(gold,[[y,r,r],[y+7,r,r]],16)
  cuff.drop(0,-199,52,11)
  cuff.mesh(fore)
  palm.cut(flesh,[[-83,34,15],[-61,39,19],[-34,35,23],[11,28,19],[35,24,19]],12)
  palm.trim(flesh,[[-s*21,-18,1,11],[-s*38,-49,11,13],[-s*49,-57,6,10],[-s*55,-76,3,6]],8)
  for(let j=0;j<4;j++){
    const x=s*(j-1.5)*18, len=[70,78,72,57][j]
    tips.trim(flesh,[[x,-1,0,10],[x*1.09,-len*.41,3,9],[x*1.14,-len*.71,7,8],[x*1.11,-len*.95,14,6],[x*1.11,-len,16,1]],7)
  }
  palm.mesh(hand,false)
  tips.mesh(fingers,false)
  return {s,upper,fore,hand,fingers}
}

// Solve each elbow toward the desired wrist position while preserving limb length.
const down=v(0,-1,0), wrist=new T.Vector3(), elbow=new T.Vector3(), axis=new T.Vector3()
const foreRotation=new T.Quaternion()
function gesture(arm,x,y,z,curl,roll) {
  const {upper,fore,hand,fingers,s}=arm
  wrist.set(x,y,z).sub(upper.position)
  const span=max(50,min(514,wrist.length()))
  axis.copy(wrist).normalize()
  wrist.copy(axis).multiplyScalar(span)
  const length=(274**2-243**2+span**2)/(2*span)
  elbow.set(s*.73,-1,-.37)
  elbow.addScaledVector(axis,-elbow.dot(axis)).normalize().multiplyScalar(sqrt(max(0,274**2-length**2)))
  elbow.addScaledVector(axis,length)
  upper.quaternion.setFromUnitVectors(down,axis.copy(elbow).normalize())
  fore.quaternion.copy(upper.quaternion).invert().multiply(foreRotation.setFromUnitVectors(down,wrist.sub(elbow).normalize()))
  hand.rotation.set(-.17,roll*s,-s*.15)
  fingers.rotation.x=-curl
}

export function createTraveler(courier) {
  const root=new T.Group(), body=node(root), torso=node(body,0,970), head=node(torso,0,567,18)
  root.name=courier?'Courier':'Mira'
  body.scale.setScalar(courier?.001019:.001)
  robes(body,torso,courier)
  guise(head,courier)
  const paint=expression(head,courier)
  paint()
  const arms=sides.map(s=>sleeve(torso,s,courier))
  let strength=0, lastPaint=-1, lastMotion=-1
  function animate(cut,t,dt,player) {
    const a=root.position,p=player.position
    const talking=Boolean(cut && cut.x===a.x && cut.z===a.z)
    const age=talking?max(0,t-cut.focus):0
    const reading=talking && cut.title==='天穹余烬'
    const speaking=talking && !reading && age<max(1.5,(cut.lines?.[cut.index]?.length||18)*.146)
    strength+=((talking?1:0)-strength)*(1-exp(-min(dt,.1)*10))
    const gap=hypot(p.x-a.x,p.z-a.z)
    if(!talking && gap>22 && lastMotion>=0 && t-lastMotion<.12)return
    const facing=atan2(p.x-a.x,p.z-a.z)
    const angle=facing-root.rotation.y
    if(talking || lastMotion<0)root.rotation.y=facing
    else if(gap<9)root.rotation.y+=atan2(sin(angle),cos(angle))*(1-exp(-dt*5.1))
    lastMotion=t
    const beat=t+(courier?2.6:0), breath=sin(beat*2.37)
    const gaze=(talking?.16:.52)*sin(t*1.3)+.08*cos(beat*4.1)
    const blink=max(0,1-Math.abs((beat+1)%3.87-2)*13)
    const voice=speaking?max(0,.42+.36*sin(age*15.6)+.26*cos(age*23.9)):0
    const handBeat=strength*(.5+.5*sin(2.43*age-.88))
    if(gap<16 && t-lastPaint>(talking?.035:.115)){
      paint(blink,voice,reading?.7:handBeat,gaze)
      lastPaint=t
    }
    torso.position.y=970+breath*3.2
    torso.rotation.set(.022+breath*.009+strength*.017,.035*sin(.82*beat),.027*sin(beat*.65))
    head.rotation.set(reading?.47+.05*sin(age*1.3):.068*handBeat-.068+.034*cos(beat*1.77),gaze*.28+strength*(courier?-.115:.17),-.031+.044*cos(beat*.92))
    for(const arm of arms) {
      const s=arm.s, accent=s===(courier?-1:1)
      if(reading){
        gesture(arm,212*s,11+breath*4,267,.36,.6)
      }else if(accent){
        gesture(arm,s*(132+96*handBeat),-45+handBeat*226+breath*3,226+113*handBeat,.44-.36*handBeat,.65+handBeat*.63)
      }else {
        gesture(arm,s*(130+16*sin(beat)),-37+breath*6+strength*72,207+31*strength,.41,.72)
      }
    }
  }
  return {root,animate}
}
