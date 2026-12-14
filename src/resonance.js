import * as T from 'three'

const {sin,cos,PI,exp,min,max}=Math, tau=PI*2
const gilt=0xffc454,amber=0xc47a26,light=0xffea97,bronze=0xba7136
const dark=0x482d2d,patina=0x247679,lapis=0x133756,brass=0xe8a54c
const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]

// A single indexed surface per independently moving casting.
function casting(parent,metal,name){
  const p=[],c=[],f=[],rgb=new T.Color()
  function vertex(v,color,k=1){
    p.push(...v)
    rgb.setHex(color)
    c.push(rgb.r*k,rgb.g*k,rgb.b*k)
    return p.length/3-1
  }
  function strip(n,i,j){
    if(i===0)return
    const a=p.length/3-1,b=j===n-1?a-n+1:a+1
    f.push(a-n,a,b,a-n,b,b-n)
  }
  function lathe(rows,n=112,x=0,z=0){
    rows.forEach(([r,y,color,k],i)=>{
      for(let j=0;j<n;j++){
        const a=tau*j/n
        vertex([x+r*sin(a),y,z+r*cos(a)],color,k)
        strip(n,i,j)
      }
    })
  }
  function stroke(path,r,color,n=7){
    const axis=new T.Vector3(),v=new T.Vector3(),u=new T.Vector3(0,0,1)
    for(let i=0;i<path.length;i++){
      const a=path[max(i-1,0)],b=path[min(i+1,path.length-1)],q=path[i]
      axis.set(a[0]-b[0],a[1]-b[1],a[2]-b[2]).normalize()
      if(Math.abs(axis.dot(u))>.977)u.set(1,0,0)
      v.crossVectors(axis,u).normalize()
      u.crossVectors(v,axis).normalize()
      for(let j=0;j<n;j++){
        const angle=tau*j/n,dx=r*cos(angle),dy=r*sin(angle)
        vertex([q[0]+dx*u.x+dy*v.x,q[1]+dx*u.y+dy*v.y,q[2]+dx*u.z+dy*v.z],color)
        strip(n,i,j)
      }
    }
  }
  function loop(x,y,z,r,w,color,n=96){
    stroke(Array.from({length:n+1},(_,i)=>[x+r*sin(tau*i/n),y+r*cos(tau*i/n),z]),w,color,8)
  }
  function jewel(x,y,z,a,w,h,d,color){
    const b=p.length/3
    for(let j=0;j<4;j++){
      const t=PI*j/2
      vertex([x+cos(a)*w*sin(t)+sin(a)*h*cos(t),y+cos(a)*h*cos(t)-sin(a)*w*sin(t),z],color,.68+.14*j)
    }
    vertex([x,y,z+d],color,1.7)
    vertex([x,y,z-d],color,.67)
    for(let j=0;j<4;j++){
      const s=b+(j+1)%4
      f.push(b+j,b+4,s,b+j,s,b+5)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setIndex(f)
    g.computeVertexNormals()
    const m=new T.Mesh(g,metal)
    m.name=name
    parent.add(m)
    return m
  }
  return {lathe,stroke,loop,jewel,finish}
}

// Hammer marks, verdigris in recesses, and reflected strips of sky and sunlight.
function foundry(heat){
  const n=128,pixels=new Uint8Array(n*n)
  let seed=4971
  for(let i=0;i<pixels.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    pixels[i]=seed>>>24
  }
  const noise=new T.DataTexture(pixels,n,n,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.magFilter=T.LinearFilter
  noise.minFilter=T.LinearMipmapLinearFilter
  noise.generateMipmaps=true
  noise.needsUpdate=true
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.36,metalness:.49})
  m.addEventListener('dispose',()=>noise.dispose())
  m.onBeforeCompile=s=>{
    s.uniforms.impact=heat
    s.uniforms.grit={value:noise}
    s.vertexShader='varying vec3 castingPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncastingPoint=position;')
    s.fragmentShader='varying vec3 castingPoint; uniform sampler2D grit; uniform float impact;\n'+s.fragmentShader
      .replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'vec2 q=(castingPoint.xy+castingPoint.z*vec2(.69,-.37))*.039;',
        'float coarse=texture2D(grit,q).r*.57+texture2D(grit,q*4.7).r*.43;',
        'float fleck=texture2D(grit,q*21.7).r;',
        'float age=smoothstep(.52,.86,coarse+.19*(fleck-.5))*(1.-smoothstep(.44,.93,diffuseColor.r));',
        'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.031,.23,.191),age*.91);',
        'diffuseColor.rgb*=.69+.32*coarse+.43*fleck;'
      ].join('\n'))
      .replace('#include <opaque_fragment>',[
        'vec3 skyRay=reflect(-normalize(vViewPosition),normal);',
        'float skyStrip=pow(max(0.,1.-abs(skyRay.y-.28)*1.8),7.);',
        'float ray=pow(max(0.,dot(skyRay,normalize(vec3(-.58,.36,.72)))),27.);',
        'outgoingLight+=diffuseColor.rgb*(.32+impact*.92+skyStrip*.49+1.64*ray)*(1.-.63*age);',
        'outgoingLight+=vec3(.12,.19,.23)*skyStrip*.58;',
        '#include <opaque_fragment>'
      ].join('\n'))
  }
  return m
}

// Four hand-cut seal characters, drawn directly on the curved waist.
const seals=[
  ['17 88 25 70 28 17 78 17 78 62 81 83 89 89 94 76','39 34 68 76','66 32 57 53 37 77'],
  ['9 32 47 32','14 15 44 15','30 5 30 32','31 33 31 79','30 53 46 53','18 43 15 66 6 87','15 62 32 78 51 85 94 85','53 13 86 13 86 41 57 41 57 66 62 71 84 71 91 58'],
  ['20 19 79 19','9 42 91 42','45 42 32 64 17 80 79 75','62 56 85 87'],
  ['9 10 26 21','6 36 22 47','10 85 25 59','49 4 34 30','43 16 91 16','29 52 96 52','42 31 83 31 78 81 72 92 60 90','42 31 35 74 90 74','54 36 65 47','51 57 62 68']
].map(g=>g.map(s=>s.split(' ').map(Number)))

function bellBody(parent,metal){
  const b=casting(parent,metal,'Wind · sky · ocean')
  b.lathe([
    [.02,2.75,dark],[.65,2.75,bronze],[1.14,2.65,amber],[1.63,2.34,bronze],
    [1.85,2.02,gilt],[1.96,1.7,patina],[2,1.51,amber],[2.04,1.22,bronze],
    [2.08,.92,dark],[2.18,-.56,patina],[2.2,-.75,amber],[2.36,-1.39,bronze],
    [2.57,-1.94,brass],[2.72,-2.18,dark],[2.84,-2.42,patina],
    [3.24,-2.79,gilt],[3.31,-2.92,bronze],[3.27,-3.02,amber],[3.17,-3.09,gilt],
    [2.96,-3.09,light],[2.9,-3,amber],[2.76,-2.78,dark],[2.38,-2.19,bronze,.56],
    [2.1,-1.34,dark],[1.91,-.1,dark],[1.76,1.68,bronze,.36],[1.39,2.07,dark],[.02,2.28,dark]
  ],144)
  for(const [r,y,w] of [[3.28,-2.95,.055],[3.07,-2.64,.042],[2.83,-2.37,.074],[2.69,-2.08,.041],
    [2.26,-.86,.066],[2.22,-.67,.029],[2.1,.994,.076],[2.04,1.24,.034],[2,1.63,.085],
    [1.83,2.08,.044],[1.27,2.6,.058],[.68,2.77,.11]]){
    b.lathe([[r-w,y+w,amber],[r+w*.72,y+w,gilt],[r+w,y,light],[r+w*.61,y-w,amber],[r-w,y-w,dark]])
  }
  for(let j=0;j<16;j++){
    const a=(j-1.5)*tau/16
    const mark=(u,y,d=.055)=>polar(a+u,y,2.142-y*.068+d)
    b.stroke([mark(-.194,-.57),mark(-.194,.74),mark(0,.955),mark(.194,.74),mark(.194,-.57)],.031,brass)
    for(const path of seals[j%4]){
      const points=[]
      for(let k=0;k<path.length;k+=2)points.push(mark((path[k]-50)*.00375,.654-path[k+1]*.0109,.094))
      b.stroke(points,.047,dark,6)
      b.stroke(points.map(([x,y,z])=>[x*1.021,y+.012,z*1.021]),.036,light,7)
    }
    for(const side of [-1,1]){
      b.stroke([[0,-.88,2.32],[.046,-1.18,2.405],[.167,-1.55,2.49],[.18,-1.79,2.60],
        [.13,-1.94,2.65],[.069,-1.91,2.64],[.066,-1.74,2.57],[.114,-1.74,2.57]]
        .map(([u,y,r])=>polar(a+side*u,y,r)),.038,gilt)
      b.stroke([polar(a,1.38,2.07),polar(a+side*.18,1.49,2.06),polar(a,1.60,2.04)],.033,gilt)
    }
    b.stroke([polar(a,-1.22,2.46),polar(a,-1.64,2.59),polar(a,-1.93,2.71)],.081,light)
    b.stroke([polar(a,1.81,1.98),polar(a,2.12,1.88),polar(a,2.41,1.61),polar(a,2.63,1.18)],.081,brass)
    for(let k=0;k<3;k++){
      const u=a+tau*k/48
      b.stroke([polar(u,-2.45,2.91),polar(u+.062,-2.58,3.065),polar(u+.129,-2.45,2.91)],.029,light)
    }
  }
  b.loop(0,3.34,0,.605,.179,brass,48)
  b.loop(0,3.34,.105,.594,.068,light,48)
  b.finish()
}

function armillary(parent,metal){
  const yoke=casting(parent,metal,'Suspension')
  yoke.stroke([[0,3.42,-1.93],[0,3.42,.52]],.213,amber,24)
  yoke.stroke([[0,3.42,-1.93],[0,5.32,-1.93]],.23,gilt,12)
  yoke.jewel(0,3.42,.54,0,.32,.34,.25,light)
  for(const side of [-1,1]){
    yoke.stroke([[0,4.51,-1.93],[side*1.6,4.25,-1.93],[side*3.36,3.05,-1.93],[side*4.65,1.1,-1.93]],.122,amber)
    yoke.stroke([[0,4.82,-1.93],[side*1.68,4.41,-1.93],[side*3.71,3.01,-1.93],[side*4.99,.56,-1.93]],.06,light)
    yoke.jewel(side*4.91,.58,-1.93,0,.37,.71,.34,gilt)
  }
  yoke.jewel(0,5.45,-1.93,0,.41,1.28,.36,gilt)
  yoke.finish()
  const wheel=casting(parent,metal,'Orrery')
  for(const [r,w,c,z] of [[4.51,.07,gilt,0],[4.78,.18,lapis,0],[4.7,.052,light,.15],[4.91,.071,gilt,.13],[5.49,.033,gilt,0]])
    wheel.loop(0,0,z,r,w,c,144)
  for(let j=0;j<64;j++){
    const a=tau*j/64
    wheel.jewel(4.79*sin(a),4.79*cos(a),.207,a,.092,.141,.064,light)
    if(j%2)continue
    wheel.jewel(5.17*sin(a),5.17*cos(a),0,a,.193,j%8?.39:.82,.17,gilt)
    wheel.jewel(5.17*sin(a),5.17*cos(a),.116,a,.105,j%8?.21:.54,.126,patina)
    const edge=t=>[5.47*sin(t),5.47*cos(t),0]
    wheel.stroke([edge(a),[4.93*sin(a+.098),4.93*cos(a+.098),0],edge(a+.196)],.034,brass)
  }
  const rotor=wheel.finish()
  rotor.position.z=-1.93
  return rotor
}

function silks(parent){
  const p=[],c=[],f=[],colors=[0xffe180,0xffba28,0x9f142c,0xe93d35,0x991335,0xffc04c,0xffdf89]
  for(let j=0;j<4;j++)for(let i=0;i<=44;i++)for(let k=0;k<7;k++){
    const a=p.length/3
    p.push(0,0,0)
    c.push(...new T.Color(colors[k]).toArray())
    if(i&&k)f.push(a-8,a-7,a,a-8,a,a-1)
  }
  const g=new T.BufferGeometry()
  const v=new T.Float32BufferAttribute(p,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',v)
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(f)
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  m.frustumCulled=false
  parent.add(m)
  const span=[-1,-.89,-.81,0,.81,.89,1]
  return (t,hit)=>{
    let n=0
    for(let j=0;j<4;j++)for(let i=0;i<=44;i++){
      const s=j%2?1:-1,u=i/44,l=j<2?1:.68
      const a=u*10-t*3+j*1.52,b=sin(a)*.66+.48*cos(a*1.63)
      const x=s*(4.91+u*l*(4+1.41*sin(a*.53)+hit))+.92*u
      const y=.58-u*l*(7.08+.95*cos(a*.69))
      const z=-1.93+u*(1.68*sin(a)+.73*j)
      for(const w of span){
        const width=w*(j<2?.39:.16)*(.48+.54*sin(u*PI))
        v.setXYZ(n++,x+width*cos(b),y+width*.34+Math.abs(w)*.51*u**16,z+width*sin(b)+.081*w*w)
      }
    }
    v.needsUpdate=true
  }
}

export function createResonance(root){
  const stage=new T.Group(),pivot=new T.Group(),bell=new T.Group(),tongue=new T.Group()
  root.add(stage)
  stage.position.set(0,24,-23)
  stage.add(pivot)
  pivot.position.y=3.42
  pivot.add(bell)
  bell.position.y=-3.42
  bell.add(tongue)
  tongue.position.y=2.18
  const heat={value:0},metal=foundry(heat)
  bellBody(bell,metal)
  const hammer=casting(tongue,metal,'Clapper')
  hammer.lathe([[.174,0,amber],[.112,-3.9,bronze],[.22,-4.1,gilt],[.26,-4.61,patina],
    [.421,-4.69,gilt],[.595,-5,bronze],[.61,-5.3,gilt],[.51,-5.61,amber],[.24,-5.83,gilt],
    [.22,-6.08,patina],[.35,-6.22,gilt],[.001,-6.61,light]],32)
  hammer.finish()
  const rotor=armillary(stage,metal),flutter=silks(stage)
  const glow=new T.MeshBasicMaterial({color:0xffdf83,toneMapped:false,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
  const waves=Array.from({length:3},()=>{
    const m=new T.Mesh(new T.RingGeometry(.986,1,144),glow.clone())
    stage.add(m)
    return m
  })
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),glow,268)
  stage.add(sparks)
  sparks.frustumCulled=false
  const dummy=new T.Object3D()
  const color=new T.Color()
  for(let j=0;j<sparks.count;j++)sparks.setColorAt(j,color.setHex(j%4?0xffe597:0x94ffff))
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return function ring(d,narrow,pos,look,play){
    const u=smooth((d-.51)/1.83),end=smooth((d-1.65)/4.65)
    const t=d>=2.82?d-2.82:d-.52
    const pulse=t<0?0:exp(-4.7*t)
    const tremor=pulse*sin(t*81)
    heat.value=1.11*pulse
    const beat=(d-.52)*PI/2.3
    pivot.rotation.z=-.245*cos(beat)*exp(-.38*max(0,d-2.82))+.011*tremor
    pivot.rotation.x=.046*sin(beat*1.57)
    tongue.rotation.z=.431*cos(beat)*exp(-.69*max(0,d-2.82))-.063*pulse*sin(t*10)*(d<2.82?1:-1)
    rotor.rotation.z=.135*d+.24*(smooth((d-.52)/.98)+smooth((d-2.82)/.98))
    flutter(d,pulse)
    for(let i=0;i<waves.length;i++){
      const w=waves[i],age=t-.106*i
      w.visible=age>=0&&age<1.94
      if(!w.visible)continue
      w.rotation.set(-1.09+.161*i,0,.14)
      w.position.y=-2.51+.36*i+age
      w.scale.setScalar(3.04+age*(17.3+2*i))
      w.material.opacity=.87*(1-age/1.94)**2
    }
    sparks.visible=t>=0&&t<3.02
    if(sparks.visible){
      for(let j=0;j<sparks.count;j++){
        const a=j*2.39996+.19*t,r=2.74+(1-exp(-t*.94))*(4+1.36*(j%16))
        const size=(.037+.014*(j%5))*(1-smooth((t-.73)/2.29))*(1+.36*cos(12*t+j))
        dummy.position.set(r*sin(a),-2.56+t*(.91+j%11)-t*t*2.38,r*cos(a))
        dummy.rotation.set(a,4*t+j,a-2.6*t)
        dummy.scale.set(size,size*(2.1+(j%4)),size*.73)
        dummy.updateMatrix()
        sparks.setMatrixAt(j,dummy.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
    const distance=5.73+1.62*narrow+u*(35+5*narrow)+end*26
    const angle=-.194+.119*smooth(d/.87)-.146*u+.501*end
    const sx=sin(angle),sz=cos(angle)
    const lift=24.16-.85*smooth(d/.62)-8.7*sin(PI*u)-3.1*u+11*end
    pos.set(distance*sx-.63*(1-u)+.047*tremor,lift+.039*tremor,-23+distance*sz)
    look.set(-.71*(1-u)+1.76*end,24.16-1.25*smooth(d/1.1)-2.29*u-3.15*end+.026*tremor,-23-8.62*u)
    return 35.6+14.1*u-4.3*end+5.7*narrow+1.87*pulse
  }
}
