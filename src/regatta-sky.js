import * as T from 'three'

const {sin,cos,PI,max,min,hypot}=Math, tau=2*PI
const cream=0xffefd5, amber=0xf5ae42, navy=0x162749, teal=0x1396a8
const red=0xd33c3e, rope=0xb67a43
const vertex=(x,y,z)=>new T.Vector3(x,y,z)

// The distance to a gate alone does not protect the turns between gates.
function clearance(gates,x,z){
  let nearest=Infinity
  for(let j=0;j<gates.length;j++){
    const a=gates[j],b=gates[(j+1)%gates.length]
    const dx=b.x-a.x,dz=b.z-a.z
    const u=max(0,min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
    nearest=min(nearest,hypot(x-a.x-u*dx,z-a.z-u*dz))
  }
  return nearest
}

class Batch {
  points=[]
  colors=[]
  indices=[]
  color=new T.Color()
  point(x,y,z,color,light=1,opacity=1){
    this.points.push(x,y,z)
    this.color.set(color)
    this.colors.push(this.color.r*light,this.color.g*light,this.color.b*light,opacity)
  }
  strip(width,wrap=true){
    const base=this.points.length/3-2*width
    for(let i=0;i<width-(wrap?0:1);i++){
      const a=base+i,b=base+(i+1)%width
      this.indices.push(a,b,b+width,a,b+width,a+width)
    }
  }
  lathe(x,y,z,rows,segments=12,angle=0){
    for(let j=0;j<rows.length;j++){
      const [dy,rx,rz,c,offset=0]=rows[j]
      for(let k=0;k<segments;k++){
        const a=tau*k/segments+angle
        this.point(x+sin(a)*rx,y+dy,z+cos(a)*rz+offset,c,.9+.1*cos(a))
      }
      if(j)this.strip(segments)
    }
  }
  rod(from,to,r,color){
    const p=vertex(...from),q=vertex(...to),axis=q.clone().sub(p).normalize()
    const u=axis.clone().cross(Math.abs(axis.y)>.9?vertex(0,0,1):vertex(0,1,0)).normalize()
    const v=u.clone().cross(axis)
    for(const origin of [p,q])for(let j=0;j<5;j++){
      const c=cos(j*tau/5)*r,s=sin(j*tau/5)*r
      this.point(origin.x+c*u.x+s*v.x,origin.y+c*u.y+s*v.y,origin.z+c*u.z+s*v.z,color)
    }
    this.strip(5)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,4))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

function airship(accent){
  const hull=new Batch()
  hull.lathe(0,0,0,[
    [-1.09,.03,.15,navy],[-.75,.77,2.75,navy],[-.39,1.11,3.63,rope],
    [-.32,1.14,3.69,amber],[-.09,1.24,3.94,navy],[.04,1.26,4,accent],
    [.16,1.3,4.03,amber],[.2,1.25,3.96,cream],[.21,.001,.001,rope]
  ],24)
  const sides=[-1,1]
  for(const s of sides){
    for(let k=-3;k<=3;k++){
      const x=s*1.24*Math.sqrt(1-(k/4)**2)
      hull.rod([x,.2,k],[x,.71,k],.038,amber)
      if(k<3)hull.rod([x,.71,k],[s*1.24*Math.sqrt(1-((k+1)/4)**2),.71,k+1],.043,navy)
      hull.lathe(x,-.184,k,[[0,.112,.15,amber],[.14,.097,.12,cream]],7)
    }
    hull.rod([s*1.09,.19,-1.33],[s*2.38,2.23,-1.24],.088,rope)
    hull.rod([s*2.38,2.23,-1.24],[s*.74,.21,2.19],.051,amber)
    hull.rod([s*1.25,.22,.2],[0,6.72,0],.033,rope)
    hull.rod([s*1.16,.3,-1.8],[0,4.96,-2.28],.031,rope)
    hull.rod([s*2.38,2.23,-1.24],[0,6.5,0],.026,rope)
    hull.lathe(s*2.38,2.23,-1.24,[
      [-1.21,.01,.02,amber],[-.72,.45,.51,navy],[-.59,.56,.61,amber],
      [-.49,.6,.63,accent],[.01,.74,.78,cream],[.54,.56,.58,cream],
      [.61,.51,.55,accent],[.83,.37,.41,accent],[.98,.01,.01,amber]
    ],12)
  }
  // Curved, double-sided sails face the racing line. A diamond is woven into each one.
  for(const [z,y,scale] of [[0,1.23,1],[-2.49,1.12,.67]]){
    const mast=y+5.93*scale
    hull.rod([0,0,z],[0,mast,z],.081,rope)
    hull.rod([0,mast-.51,z],[0,mast+.36,z],.061,amber)
    hull.rod([0,mast-.33,z],[0,mast-.26,z-1.23*scale],.099,accent)
    hull.rod([0,y+4.92*scale,z-1.56*scale],[0,y+4.92*scale,z+1.56*scale],.052,amber)
    const nx=16,ny=22
    function sail(u,v,c){
      const x=.14+.74*sin(v*PI)*cos(u*.93)
      hull.point(x*scale,y+scale*(v*4.87+.44*u*u*(1-v)),z+u*scale*(1.49+.23*sin(v*PI)),c,.81+.17*cos(4*u)+.08*v)
    }
    for(let j=0;j<ny;j++)for(let k=0;k<nx;k++){
      const u=2*(k+.5)/nx-1, v=(j+.5)/ny
      const gem=Math.abs(u)+Math.abs(v-.51)*1.88
      let c=gem<.155?cream:gem<.307?amber:gem<.54?accent:cream
      if(k===0||k===nx-1||j===0||j===ny-1)c=amber
      else if(j===2||j===ny-3||Math.abs(u)>.8)c=accent
      const i=hull.points.length/3
      for(const [du,dv] of [[0,0],[1,0],[1,1],[0,1]])sail(2*(k+du)/nx-1,(j+dv)/ny,c)
      hull.indices.push(i,i+1,i+2,i,i+2,i+3)
    }
  }
  hull.rod([0,.21,3],[0,1.07,5.1],.12,amber)
  hull.rod([0,.93,4.84],[0,6.4,0],.034,rope)
  hull.lathe(0,1.08,5.1,[[-.21,.04,.05,accent],[0,.21,.21,amber],[.67,.001,.001,amber]],7)
  return hull.finish()
}

function crag(batch,x,y,z,size,rand){
  for(let j=0;j<8;j++){
    const a=tau*j/7
    const r=size*(j?.15+rand()*.24:.67)
    const drop=(j?1+rand()*1.35:2.75)*size
    const d=j?.59*size:0
    batch.lathe(x+cos(a)*d,y-(j?rand()*.37*size:0),z+sin(a)*d,[
      [-drop,.03,.06,0x5e7192],[-drop*.38,r*.79,r*.72,0x59657b],
      [-drop*.14,r,r*.89,0x9f8277],[-drop*.05,r,r*.94,0xc9a380],
      [-drop*.028,r*.96,r*.94,0x65a486],[0,.01,.01,0x8cbe76]
    ],6,a)
  }
  const h=size*.93
  batch.lathe(x,y,z,[
    [-.21*size,.31*size,.31*size,navy],[h*.12,.29*size,.29*size,cream],
    [h*.15,.255*size,.255*size,amber],[h*.8,.19*size,.19*size,cream],
    [h*.88,.26*size,.26*size,amber],[h*.91,.29*size,.29*size,navy],
    [h,.19*size,.19*size,teal],[h*1.45,.016,.016,amber]
  ],10)
  batch.rod([x,y+h,z],[x,y+h*1.93,z],.096,amber)
  for(let i=0;i<8;i++){
    const u=i/7
    batch.point(x-u*h*.94,y+h*(1.89-.16*u),z+.37*sin(4*u),i<2?amber:red)
    batch.point(x-u*h*.94,y+h*(1.54+.14*u),z+.37*sin(4*u),red)
    if(i)batch.strip(2,false)
  }
}

function billow(batch,x,y,z,r,h,d,phase,lite){
  const n=lite?9:14, rings=lite?6:9
  const shade=new T.Color(0x91b7dc),edge=new T.Color(0xffefce),temp=new T.Color()
  for(let j=0;j<=rings;j++){
    const v=PI*j/rings,sy=-cos(v),span=sin(v)
    for(let k=0;k<n;k++){
      const a=k*tau/n
      const sx=span*sin(a),sz=span*cos(a)
      const relief=1+.048*sin(4*a+phase+3*v)*span+.033*cos(7*v+3*a)*span
      const light=max(0,min(1,.54+.58*sy+.24*sx-.097*sz+.068*cos(a*3+v*4)))
      temp.copy(shade).lerp(edge,light)
      const silver=max(0,sy*.82+sx*.4+.08)
      batch.point(x+sx*r*relief,y+sy*h*relief,z+sz*d*relief,temp,.96+.19*silver*silver)
    }
    if(j)batch.strip(n)
  }
}

function cirrus(batch,x,y,z,a,r){
  const length=18,n=5
  for(let j=0;j<=length;j++){
    const u=j/length,w=sin(PI*u)
    for(let k=0;k<n;k++){
      const q=k/2-1
      batch.point(x+(u-.5)*r*cos(a),y+w*r*.057+q*r*.075*w+.28*sin(11*u),
        z+(u-.5)*r*sin(a),0xfffcf0,1,.47*w*w*(1-q*q))
    }
    if(j)batch.strip(n,false)
  }
}

export function createRaceSky(scene,gates,lite=false){
  const root=new T.Group()
  root.name='Regatta | observation fleet'
  scene.add(root)
  let seed=281124,disposed=false
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const outer=max(140,...gates.map(g=>hypot(g.x,g.z)))
  const rocky=new Batch(),clouds=new Batch(),wisps=new Batch()
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const cloudMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.FrontSide})
  const drift={value:0}
  const noise=new Uint8Array(128*128)
  let sample=29831
  for(let i=0;i<noise.length;i++)noise[i]=(sample=Math.imul(sample,1664525)+1013904223>>>0)>>>24
  const vapor=new T.DataTexture(noise,128,128,T.RedFormat)
  vapor.minFilter=vapor.magFilter=T.LinearFilter
  vapor.wrapS=vapor.wrapT=T.RepeatWrapping
  vapor.needsUpdate=true
  cloudMaterial.onBeforeCompile=shader=>{
    shader.uniforms.vapor={value:vapor}
    shader.uniforms.drift=drift
    shader.vertexShader='varying vec3 volume;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvolume=position;')
    shader.fragmentShader=`
      varying vec3 volume;
      uniform sampler2D vapor;
      uniform float drift;
      float billow(vec2 p){
        return texture2D(vapor,p/128.).r;
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=vec2(volume.x+.61*volume.z,volume.y+.35*volume.z)*.28+vec2(drift,0.);
      mat2 spin=mat2(1.68,1.29,-1.29,1.68);
      float n=.49*billow(p);
      p=spin*p; n+=.27*billow(p);
      p=spin*p; n+=.15*billow(p);
      p=spin*p; n+=.09*billow(p);
      vec3 normalV=normalize(cross(dFdx(volume),dFdy(volume)));
      float rim=1.-abs(dot(normalize(cameraPosition-volume),normalV));
      float shadow=smoothstep(.24,.78,n-.28*normalV.y);
      outgoingLight*=mix(vec3(1.21,1.18,1.12),vec3(.35,.61,.84),shadow);
      outgoingLight+=vec3(.31,.28,.19)*pow(rim,3.);
      #include <opaque_fragment>
    `)
  }
  const mist=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide})
  mist.forceSinglePass=true
  const fleet=[[],[]]
  const count=lite?10:15
  for(let j=0;j<count;j++){
    const a=(j+rand()*.49)*tau/count
    const x=sin(a),z=cos(a)
    const radius=outer+110+rand()*42
    const altitude=36+rand()*43
    const levels=2+Math.floor(rand()*4)
    for(let k=0;k<levels;k++){
      const size=22+rand()*14-k*2
      const cx=radius*x+rand()*14-7,cy=altitude+24*k,cz=radius*z+rand()*14-7
      billow(clouds,cx,cy,cz,size*1.29,size*.96,size,rand()*tau,lite)
      for(let l=0;l<(lite?4:8);l++){
        const b=l*2.4+rand()*.67
        const r=size*(.34+.33*rand())
        billow(clouds,cx+cos(b)*size,cy+(rand()-.51)*size,cz+sin(b)*size*.84,
          r*1.2,r*.88,r,rand()*tau,lite)
      }
    }
    for(let l=0;l<4;l++){
      const dx=outer+76+rand()*62
      cirrus(wisps,dx*x,67+rand()*83,dx*z,-a,47+rand()*46)
    }
  }
  // Start just outside the track at each bearing and walk inward until the
  // closest leg is 52 m away. A ship and its entire motion fit a 17 m radius.
  const slots=lite?8:14
  for(let i=0;i<slots;i++){
    const a=(i+.37+rand()*.24)*tau/slots
    const dx=sin(a),dz=cos(a)
    let r=i%3===1?70:outer+56
    const step=i%3===1?-1:1
    while(clearance(gates,dx*r,dz*r)<52&&r>16)r+=step
    if(r<=16)r=outer+56
    if(step===1)while(r>96&&clearance(gates,dx*(r-2),dz*(r-2))>=52)r-=2
    const x=dx*r,z=dz*r
    const near=gates.reduce((p,g)=>!p||hypot(x-g.x,z-g.z)<hypot(x-p.x,z-p.z)?g:p,null)
    const y=(near?.y??92)+rand()*19-15
    fleet[i%2].push({x,y,z,a:a+(i%2?PI/2:-PI/2),scale:1.36+rand()*.44,phase:rand()*tau})
    if(i%2===0){
      const offset=outer+63+rand()*19
      crag(rocky,sin(a+.14)*offset,65+rand()*48,cos(a+.14)*offset,8+rand()*6,rand)
    }
  }
  function add(name,g,mat){
    const m=new T.Mesh(g,mat)
    m.name=name
    root.add(m)
    return m
  }
  add('Floating signal stations',rocky.finish(),material)
  const bank=add('Cumulus spires',clouds.finish(),cloudMaterial)
  const haze=add('Wind ribbons',wisps.finish(),mist)
  const dummy=new T.Object3D()
  const ships=fleet.map((items,j)=>{
    const inst=new T.InstancedMesh(airship(j?teal:red),material,items.length)
    inst.name=j?'Turquoise fleet':'Vermilion fleet'
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
    inst.frustumCulled=false
    root.add(inst)
    return inst
  })
  function update(time,position){
    if(disposed)return
    bank.position.set(sin(time*.057)*3,.95*sin(time*.125),cos(time*.049)*2)
    drift.value=time*.076
    haze.position.set(6*sin(time*.15),1.87*sin(time*.32),3*cos(time*.186))
    for(let k=0;k<2;k++){
      const inst=ships[k]
      for(let i=0;i<fleet[k].length;i++){
        const o=fleet[k][i],b=o.phase+time*.53
        dummy.position.set(o.x+sin(b*.58)*1.43,o.y+1.29*sin(b),o.z+cos(b*.53)*1.49)
        dummy.rotation.set(.071*cos(b),o.a+.14*sin(.79*b),.054*sin(b*.82),'YXZ')
        dummy.scale.setScalar(o.scale)
        dummy.updateMatrix()
        inst.setMatrixAt(i,dummy.matrix)
      }
      inst.instanceMatrix.needsUpdate=true
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    scene.remove(root)
    for(const mesh of root.children){
      mesh.geometry.dispose()
      if(mesh.isInstancedMesh)mesh.dispose()
    }
    vapor.dispose()
    for(const m of [material,cloudMaterial,mist])m.dispose()
    root.clear()
  }
  update(0)
  return {update,dispose}
}
