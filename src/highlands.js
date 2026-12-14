import * as T from 'three'

const { sin, cos, PI, hypot } = Math
const tau = 2 * PI
const gold = 0xffbc53, enamel = 0xffedb3, white = 0xffffff
const biomes = [
  { turf:0x579575, rim:0x376364, rock:0x53476b, deep:0x2a2c52, slab:0x233557,
    leaf:0x287455, bloom:0xffb4cf, accent:0x44ffe5, trim:0xefdabc, points:8 },
  { turf:0xb8deee, rim:0x79aacc, rock:0x476693, deep:0x253d66, slab:0x243968,
    leaf:0x287084, bloom:0xe1faff, accent:0x60dfff, trim:0xe6fbff, points:6 },
  { turf:0x97494b, rim:0x682f46, rock:0x442939, deep:0x281f36, slab:0x392338,
    leaf:0xad2628, bloom:0xf87e26, accent:0xff7131, trim:0xf3a34f, points:10 }
]

function random(seed) {
  return () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296
}

// Build whole layers at once so each island takes two draws at long range.
function batch() {
  const pos=[], rgb=[], idx=[], tint=new T.Color()
  function face(points,colour,base=1,top=base) {
    const start=pos.length/3
    tint.setHex(colour)
    for(let i=0;i<points.length;i++) {
      const k=i<2 ? base : top
      pos.push(...points[i])
      rgb.push(tint.r*k,tint.g*k,tint.b*k)
    }
    idx.push(start,start+1,start+2)
    if(points.length===4)idx.push(start,start+2,start+3)
  }
  function disc(x,y,z,r,colour,n=48) {
    for(let i=0;i<n;i++)
      face([[x,y,z],polar(r,i*tau/n,y,x,z),polar(r,(i+1)*tau/n,y,x,z)],colour)
  }
  function ring(r,width,y,colour,n=64,from=0,to=tau) {
    for(let i=0;i<n;i++) {
      const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n
      face([polar(r,a,y),polar(r+width,a,y),polar(r+width,b,y),polar(r,b,y)],colour)
    }
  }
  function shaft(x,y,z,r,w,h,colour,n=6,dx=0,dz=0,base=.72,top=1.2) {
    const point=(i,up)=>polar(up?w:r,i*tau/n,y+up*h,x+up*dx,z+up*dz)
    for(let i=0;i<n;i++) {
      const a=point(i,0),b=point(i+1,0),c=point(i+1,1),d=point(i,1)
      face(w?[a,b,c,d]:[a,b,c],colour,base,top)
      if(w)face([[x+dx,y+h,z+dz],d,c],colour,top)
    }
  }
  function add(parent,mat,name,shadow=false) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(idx)
    if(!mat.isMeshBasicMaterial)g.computeVertexNormals()
    g.computeBoundingSphere()
    const object=new T.Mesh(g,mat)
    object.name=name
    object.castShadow=shadow
    object.receiveShadow=!mat.isMeshBasicMaterial
    parent.add(object)
    return object
  }
  return {face,disc,ring,shaft,add}
}

function polar(r,a,y=0,x=0,z=0) {
  return [x+r*sin(a),y,z+r*cos(a)]
}

function foundation(b,r,c,rand) {
  const n=80
  // Keep the entire landing disc coplanar, all relief projects downwards.
  let rim=Array.from({length:n},(_,i)=>polar(r+.04,i*tau/n))
  for(let k=0;k<7;k++) {
    const radius=k?r*(.23+.11*k):0
    const out=r*(.34+.11*k)
    for(let j=0;j<n;j++) {
      const a=j*tau/n, d=(j+1)*tau/n
      const points=[polar(radius,a),polar(out,a),polar(out,d)]
      if(k)points.push(polar(radius,d))
      b.face(points,c.turf,.81+rand()*.22, .88+rand()*.23)
    }
  }
  b.ring(r,.04,0,c.turf,n)
  for(const [dist,y,wander,col,lo,hi] of [
    [1.024,-.073,.046,c.rim,1.12,.66],
    [.97,-.16,.06,c.rock,.63,1.09],
    [.81,-.31,.12,c.rock,1.09,.62],
    [.63,-.51,.19,c.deep,.82,1.15],
    [.41,-.69,.14,c.rock,.82,.42],
    [.14,-.94,.14,c.deep,.82,.51],
    [0,-1.12,0,c.deep,.6,.44]
  ]) {
    const next=rim.map((_,i)=>polar(r*(dist+rand()*wander),i*tau/n,r*(y-rand()*wander)))
    for(let i=0;i<n;i++) {
      const j=(i+1)%n
      b.face([rim[j],rim[i],next[i]],col,lo,hi)
      if(dist)b.face([rim[j],next[i],next[j]],col,lo,hi)
    }
    rim=next
  }
  for(let j=0;j<26;j++) {
    const [x,,z]=polar(r*(.74+rand()*.18),j*tau/26)
    const q=.92+rand()*1.8
    b.shaft(x,-2.2,z,q,0,r*(-.25-rand()*.64),j%4?c.rock:c.rim,5,-x*.12,-z*.12,1,.36)
  }
  b.ring(r-.86,.58,.009,c.slab,96)
  b.ring(r-.74,.16,.014,c.trim,96)
  b.ring(r-.39,.06,.014,gold,96)
}

function observatory(b,r,c) {
  const centre=r*.37
  for(let i=0;i<3;i++) {
    const radius=centre*(1-i*.14)
    const plane=i===0?0:i===1?.78:-.91
    const depth=-r-1.69
    const at=(a,d,s=0)=>[d*sin(a),centre+d*cos(a)*cos(plane)-s*sin(plane),depth+d*cos(a)*sin(plane)+s*cos(plane)]
    for(let k=0;k<64;k++) {
      const a=k*tau/64,d=(k+1)*tau/64
      const width=i?.38:.79
      b.face([at(a,radius),at(d,radius),at(d,radius+width),at(a,radius+width)],i?gold:c.trim)
      b.face([at(a,radius,.02),at(d,radius,.02),at(d,radius+.14,.02),at(a,radius+.14,.02)],c.slab)
      if(!i&&k%4===0) {
        b.face([at(a-.049,radius+.79),at(a+.049,radius+.79),at(a,radius+(k%16?1.64:3.24))],gold)
        b.face([at(a-.046,radius),at(a+.046,radius),at(a,radius-1.08)],gold)
      }
    }
  }
  for(let s=0;s<8;s++) {
    const a=PI*2*s/8,h=s%2?1.7:4.6
    const point=(angle,d,z)=>[sin(angle)*d,centre+cos(angle)*d,-r-1.69+z]
    b.face([point(a-.43,.78,0),point(a,h,0),point(a,.7,.87)],gold)
    b.face([point(a,.7,.87),point(a,h,0),point(a+.43,.78,0)],enamel)
  }
  b.shaft(0,centre-1.35,-r-1.69,.1,1.2,1.35,c.accent)
  b.shaft(0,centre,-r-1.69,1.2,0,1.35,c.accent)
  for(const s of [-1,1])for(let j=0;j<5;j++) {
    const a=PI+s*(.47+j*.48)
    const [x,,z]=polar(r+1.53,a)
    const h=[13,8.7,6,9.4,5.1][j]
    b.shaft(x,-2,z,1.4,1.09,2.9,c.slab,8)
    b.shaft(x,.9,z,1.14,.99,.42,gold,8)
    b.shaft(x,1.32,z,.9,.59,h-1.32,c.trim,8)
    b.shaft(x,h,z,1.1,1.3,.69,c.trim,8)
    b.shaft(x,h+.69,z,1.35,1.15,.31,gold,8)
    b.shaft(x,h+1,z,.98,0,2.9,c.accent,5)
    if(j<3) {
      const point=(t,d,y)=>polar(r+d,a+s*.48*t,y)
      for(let i=0;i<9;i++) {
        const t=i/9,u=(i+1)/9
        const crown=v=>5+3.9*Math.sqrt(Math.max(0,4*v*(1-v)))
        b.face([point(t,1,crown(t)),point(u,1,crown(u)),
          point(u,1,crown(u)+.82),point(t,1,crown(t)+.82)],c.trim,.74,1.16)
        b.face([point(t,1,crown(t)+.8),point(u,1,crown(u)+.8),
          point(u,1,crown(u)+1),point(t,1,crown(t)+1)],gold)
      }
    }
  }
}

function iceSpines(b,r,c,rand) {
  for(let j=0;j<30;j++) {
    const a=PI+(j-14.5)*.157
    const H=5+rand()*4+17*Math.pow(Math.max(0,cos(2.6*(a-PI)+.2)),3)
    const [x,,z]=polar(r+4.65,a)
    const w=1.5+H*.045
    const dx=sin(a)*3+sin(j)*3, dz=cos(a)*4
    b.shaft(x,-4,z,w*1.72,w*.67,H*.74+4,j%3?c.rock:0x419fbf,5,dx*.72,dz*.72,.38,1.43)
    b.shaft(x+dx*.72,H*.74,z+dz*.72,w*.67,0,H*.26,c.trim,5,dx*.28,dz*.28,.59,1.25)
    const p=polar(r+1.83,a+.05)
    b.shaft(p[0],-1,p[2],w*.51,0,H*.68,c.accent,4,dx*.55,dz*.55,.41,1.49)
    if(j%2===0)b.shaft(x,-1.2,z,1.04,0,-(4+rand()*14),c.trim,4)
  }
}

function fireCrown(b,r,c,rand) {
  for(let i=0;i<32;i++) {
    const a=PI+(i-15.5)*.15
    const [x,,z]=polar(r+3.1,a)
    const h=2.9+rand()*3+Math.max(0,cos(4*(a-PI)))*7.8
    b.shaft(x,-8,z,2.85,1.93,h+8,c.rock,6,0,0,.33,.98)
    b.shaft(x,h,z,1.94,2,.33,c.accent,6,0,0,1.34,2.3)
    b.shaft(x,h+.33,z,2,1.54,.36,c.deep,6)
    if(i%3===1) {
      const dx=sin(a)*1.92,dz=cos(a)*1.92
      b.shaft(x,h+.69,z,1.14,0,5+rand()*3,0xf04023,5,dx,dz,.67,1.89)
      b.shaft(x,h+.69,z,.69,0,3+rand()*3,0xffd65e,5,dx-1,dz-.54,1.2,2.37)
    }
  }
  // A split bronze sun is silhouetted against the ember-stained cliffs.
  for(const s of [-1,1])for(let i=0;i<22;i++) {
    const a=s*(.14+i*.126),d=a+s*.126
    const point=(u,radius)=>[sin(u)*radius,12+cos(u)*radius,-r-.15]
    b.face([point(a,7.5),point(d,7.5),point(d,8.4),point(a,8.4)],gold)
    b.face([point(a,8.4),point(d,8.4),point(d,8.82),point(a,8.82)],c.deep)
    if(i%2===0)b.face([point(a,8.82),point(d,8.82),point(a,10.45+cos(i)*.81)],c.accent,1,2)
  }
}

function foliage(b,r,c,rand,index,airborne) {
  for(let j=0;j<21;j++) {
    const a=tau*(j+rand()*.41)/21
    if(cos(a)>.81 || Math.abs(a-PI)<.23)continue
    const [x,,z]=polar(r+1,a)
    const h=4+rand()*5
    b.shaft(x,-.7,z,.37,.21,h*.78,c.deep,5)
    if(index===1) {
      for(let k=0;k<4;k++) {
        const y=h*(.14+k*.19),w=h*(.25-.029*k)
        b.shaft(x,y,z,w,0,h*.39,c.leaf,7)
        b.shaft(x,y+h*.071,z,w*.92,0,h*.35,c.trim,7)
      }
    } else {
      for(let k=0;k<6;k++) {
        const angle=k*2.4+j
        const dx=sin(angle)*h*.24,dz=cos(angle)*h*.24
        const y=(.47+.055*k)*h
        const spread=h*(.18+.11*rand())
        b.shaft(x,h*.27,z,.174,.068,y-.27*h,c.deep,4,dx,dz)
        b.shaft(x+dx,y-.65,z,.18,spread,.89,k%3?c.bloom:c.leaf,6)
        b.shaft(x+dx,y+.24,z,spread,.74,spread*.72,c.bloom,6)
      }
    }
  }
  if(airborne)return
  for(let i=0;i<1300;i++) {
    const a=rand()*tau,d=8.26+rand()*(r-9.22)
    const [x,,z]=polar(d,a)
    if(Math.abs(sin(a*c.points/2))<.155)continue
    const h=.088+rand()*.3
    const q=index===1?.078:.056
    for(let j=0;j<3;j++) {
      const u=j*tau/3+a
      b.face([[x-q,0,z],[x+q,0,z+.04],[x+.21*sin(u),h,z+.21*cos(u)]],
        i%6===0?c.bloom:c.leaf,.38,1.26)
    }
    if(i%5===1) {
      const colour=index===1 ? c.trim : i%2 ? c.bloom : enamel
      b.shaft(x,h*.35,z,.12,0,h*1.24,colour,4,.09,0)
    }
  }
}

function dial(b,r,c) {
  b.disc(0,.01,0,8.1,c.slab,96)
  for(const [radius,width,col] of [
    [7.85,.22,c.trim],[7.59,.057,gold],[6.65,.14,c.trim],
    [6.48,.044,gold],[5.67,.082,gold],[4.05,.055,c.trim],
    [3.71,.101,c.trim],[2.42,.16,gold],[2.14,.05,gold],[1.6,.46,c.rock],[.62,.11,c.trim]
  ])b.ring(radius,width,.017,col,96)
  for(let i=0;i<96;i++) {
    const a=i*tau/96
    b.ring(6.97,i%4?.21:.48,.023,i%4?c.trim:gold,1,a-.006,a+.006)
  }
  for(let i=0;i<c.points;i++) {
    const a=i*tau/c.points
    b.face([polar(.93,a-.27,.021),polar(5.91,a,.021),polar(.7,a,.021)],gold)
    b.face([polar(.7,a,.021),polar(5.91,a,.021),polar(.93,a+.27,.021)],c.trim)
    const u=a+PI/c.points
    b.face([polar(2.35,u-.15,.022),polar(4.86,u,.022),polar(2.35,u+.15,.022)],c.rim)
    const [x,,z]=polar(5.66,u)
    b.disc(x,.028,z,.31,c.trim,8)
    b.disc(x,.032,z,.19,c.rock,8)
    for(let j=0;j<7;j++) {
      const d=8.46+(j+.5)*(r-9.7)/7
      const w=(r-9.7)/17
      const t=.42/d
      b.face([polar(d-w,a-t,.008),polar(d+w,a-t,.008),
        polar(d+w,a+t,.008),polar(d-w,a+t,.008)],j===0?gold:c.trim,.68,.84)
    }
  }
}

function sparkTexture() {
  const size=32,rgba=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const x=Math.abs(i-15.5)/16,y=Math.abs(j-15.5)/16
    const light=Math.max(0,1-hypot(x,y))
    const ray=Math.max(0,1-Math.min(x,y)*9)
    const offset=(j*size+i)*4
    rgba[offset]=rgba[offset+1]=rgba[offset+2]=255
    rgba[offset+3]=Math.min(255,255*light*(ray+light*light))
  }
  const texture=new T.DataTexture(rgba,size,size)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

function mechanism(root,c,spark) {
  const rotor=batch(),centre=batch()
  for(let k=0;k<c.points;k++) {
    const a=k*tau/c.points, d=(k+1)*tau/c.points
    rotor.ring(3.1,.094,.042,white,9,a+.12,d-.12)
    rotor.ring(6.13,.091,.042,white,10,a+.044,d-.044)
    rotor.face([polar(3.19,a-.059,.042),polar(3.5,a,.042),
      polar(3.19,a+.059,.042),polar(2.8,a,.042)],white)
    const [x,,z]=polar(1.36,a)
    centre.shaft(x,-.34,z,.01,.17,.34,enamel,4)
    centre.shaft(x,0,z,.17,0,.34,white,4)
  }
  rotor.disc(0,.041,0,.5,white)
  centre.ring(1.32,.07,0,gold,48)
  for(let j=0;j<8;j++) {
    const a=j*tau/8,d=(j+1)*tau/8
    const A=polar(.75,a),B=polar(.75,d)
    centre.face([A,B,[0,1.45,0]],j%2?white:c.trim,1,.46)
    centre.face([B,A,[0,-1.45,0]],j%2?white:c.accent,.59,1.9)
    centre.face([A,B,polar(.75,d,.095),polar(.75,a,.095)],gold)
  }
  const light=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  const runes=rotor.add(root,light,'Star chart')
  const heart=centre.add(root,light,'Suspended compass')
  const wave=new T.Mesh(new T.RingGeometry(.93,1,64),new T.MeshBasicMaterial({
    color:c.accent,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
  }))
  wave.rotation.x=-PI*.5
  wave.position.y=.048
  root.add(wave)
  const particles=new T.BufferGeometry(),p=new Float32Array(90*3)
  particles.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage))
  const stars=new T.Points(particles,new T.PointsMaterial({
    color:c.accent,map:spark,transparent:true,size:.275,depthWrite:false,blending:T.AdditiveBlending
  }))
  stars.frustumCulled=false
  root.add(stars)
  const dim=new T.Color(0xe5ac6d), bright=new T.Color(c.accent)
  return (t,on,start)=>{
    const age=t-start
    const flash=on?Math.max(0,1-age/1.28):0
    light.color.copy(on?bright:dim).multiplyScalar((on?1.45:1)+flash*2+.13*cos(t*3))
    heart.position.y=4.49+.16*sin(t*2.2)+(on?1.15:0)-flash
    heart.rotation.set(.18*cos(t),t*.7+flash*4,.18*sin(t))
    runes.rotation.y=t*.18+flash*1.5
    wave.visible=flash>0
    wave.material.opacity=flash
    wave.scale.setScalar(1+13*(1-flash))
    for(let i=0;i<90;i++) {
      const angle=i*2.39996+t*.23
      const h=(i*.387+t*(on?.25:.13))%1
      const d=(i%3?4.4:1.56)*(1-h*.74)+.36*sin(i)
      p[i*3]=sin(angle)*d
      p[i*3+1]=.07+h*(on?8:4)
      p[i*3+2]=cos(angle)*d
    }
    particles.attributes.position.needsUpdate=true
  }
}

export function highlands(scene,islands,airborne=false) {
  const stone=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const spark=sparkTexture()
  const landmark=[observatory,iceSpines,fireCrown]
  const update=islands.map(({x,y,z,r,name},i)=>{
    const island=new T.Group(),detail=new T.Group()
    island.position.set(x,y,z)
    island.name=name
    island.add(detail)
    scene.add(island)
    const c=biomes[i]
    const b=batch(),rand=random(973+i*11)
    foundation(b,r,c,rand)
    landmark[i](b,r,c,rand)
    const cliff=b.add(island,stone,'Sky rock')
    const beacon=new T.Mesh(new T.CylinderGeometry(.11,.58,29,8,1,true),
      new T.MeshBasicMaterial({color:c.accent,transparent:true,opacity:.78,depthWrite:false,fog:false}))
    beacon.position.y=18.9
    island.add(beacon)
    let animate,previous,activation=-Infinity
    return (time,mask,player)=>{
      const on=!!(mask&(1<<i))
      if(previous===false && on)activation=time
      previous=on
      const distance=hypot(x-player.x,y-player.y,z-player.z)
      island.visible=distance<340
      if(!island.visible)return
      beacon.visible=!airborne&&distance>14
      beacon.material.color.setHex(on?enamel:c.accent)
      beacon.material.opacity=(on?.43:.79)*T.MathUtils.smoothstep(distance,14,43)
      beacon.scale.y=1+.039*sin(time*2)
      cliff.castShadow=distance<74
      detail.visible=distance<185
      if(!detail.visible)return
      if(!animate) {
        const close=batch()
        foliage(close,r,c,rand,i,airborne)
        dial(close,r,c)
        close.add(detail,stone,'Landing court',true)
        animate=mechanism(detail,c,spark)
      }
      animate(time,on,activation)
    }
  })
  return (time,mask,player)=>{
    const p=player.position??player
    for(const tick of update)tick(time,mask,p)
  }
}
