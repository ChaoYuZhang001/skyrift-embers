import * as T from 'three'

const {sin,cos,PI}=Math,tau=PI*2
const ivory=0xffeed0,gold=0xffb83a,bronze=0xa95724,ink=0x192445,teal=0x086474

// Unit aperture lies in XY. The rider approaches from +Z and exits toward -Z.
function arch(lite){
  const pos=[],rgb=[],detail=[],index=[],c=new T.Color()
  const point=(a,r,z)=>[r*sin(a),r*cos(a),z]
  function face(points,color,light=0,base=1,top=base,run=null){
    const first=pos.length/3
    c.setHex(color)
    for(let i=0;i<points.length;i++){
      const shade=i<2?base:top
      pos.push(...points[i])
      rgb.push(c.r*shade,c.g*shade,c.b*shade)
      detail.push(light,run?run[i]:0)
    }
    index.push(first,first+1,first+2)
    if(points.length===4)index.push(first,first+2,first+3)
  }
  const n=lite?48:96
  // The apothem, not the circumradius, determines the unobstructed opening.
  const inside=1.002/cos(PI/n)
  const bands=[
    [inside,-.041],[inside,.041,gold,1],
    [1.032,.071,ivory,1],[1.061,.078,gold,0],
    [1.101,.052,teal,0],[1.157,.053,ivory,0],
    [1.176,.065,gold,0],[1.199,.031,bronze,0],
    [1.199,-.031,ink,0],[1.169,-.061,gold,0],
    [1.053,-.06,ivory,0],[inside,-.041,teal,0]
  ]
  for(let j=0;j<n;j++){
    const a=tau*j/n,b=tau*(j+1)/n
    for(let i=1;i<bands.length;i++){
      const [r,z]=bands[i-1],[R,Z,col,lamp]=bands[i]
      face([point(a,r,z),point(b,r,z),point(b,R,Z),point(a,R,Z)],
        col,lamp,i===5&&j%3===0?.54:.81,i===3?1.46:1.09)
    }
    const mid=(a+b)*.5
    face([point(mid-.009,1.106,.057),point(mid+.009,1.106,.057),
      point(mid+.005,1.148,.057),point(mid-.005,1.148,.057)],j%3?bronze:ink)
    if(j%3===0)face([point(a,1.069,.081),point(b,1.069,.081),point(mid,1.097,.068)],gold,1)
  }
  // Four long cardinal spines alternate with shorter gilded vanes.
  for(let j=0;j<16;j++){
    const a=j*tau/16,major=j%4===0,minor=j%2===1
    const h=major?.61:minor?.145:.335,w=major?.121:minor?.052:.088
    const p=(u,v,z)=>point(a+w*u,1.144+v*h,z)
    for(const s of [-1,1]){
      face([p(0,-.02,.096),p(s,.19,.053),p(0,1,.018)],s>0?gold:ivory,0,.74,1.36)
      face([p(s,.19,.053),p(0,0,-.072),p(0,1,.018)],s>0?bronze:teal)
      if(minor)continue
      face([p(0,.076,.105),p(s*.65,.23,.084),p(0,.83,.042)],ink)
      face([p(0,.11,.112),p(s*.42,.24,.091),p(0,.68,.062)],s>0?teal:gold,1)
      if(major){
        face([p(s*.52,.12,.112),p(s*1.94,.042,.069),p(s*1.31,.389,.042),p(s*.93,.51,.018)],ivory,0,.53,1.26)
        face([p(s*.64,.155,.117),p(s*1.59,.102,.071),p(s*1.09,.41,.047)],teal)
        face([p(s*.74,.2,.126),p(s*1.42,.166,.092),p(s*1.13,.286,.089)],gold,1)
      }
    }
    if(minor)continue
    for(let k=0;k<8;k++){
      const rim=i=>p(.52*sin(i*PI/4),.106+.089*cos(i*PI/4),.125)
      face([rim(k),rim(k+1),p(0,.106,.183)],k%2?ivory:gold,1,.72,1.57)
    }
  }
  // Thin gold selvedges share the same deformation as the woven bands.
  const steps=lite?9:19
  for(const s of [-1,1])for(let k=0;k<(lite?1:2);k++){
    const tip=(v,u)=>{
      const x=1.31+.18*k+v*(.29+.14*k)
      const y=-.041-.11*k-.4*v-.13*sin(PI*v)
      const width=(.117-k*.049)*(1-.49*v)
      return [s*(x+u*width),y+u*width*.44,-.036-v*(1.41-.45*k)]
    }
    for(let j=0;j<steps;j++){
      const a=j/steps,b=(j+1)/steps
      for(const [u,v,col] of [[-1,-.81,gold],[-.81,.81,k?teal:0xbd223c],[.81,1,gold]]){
        face([tip(a,u),tip(a,v),tip(b,v),tip(b,u)],col,0,1.13,.84,[a,a,b,b])
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('detail',new T.Float32BufferAttribute(detail,2))
  g.setIndex(index)
  g.boundingSphere=new T.Sphere(new T.Vector3(),2.67)
  return g
}

const solidVertex=`
  attribute vec2 detail;
  attribute vec3 phase;
  uniform float clock;
  varying vec3 paint;
  varying vec3 world;
  varying vec3 status;
  varying float luminous;
  void main(){
    vec3 p=position;
    float v=detail.y;
    float gust=clock*3.7-v*7.8+sign(p.x)*.96+phase.z;
    p.y+=v*(.12*sin(gust)+.045*sin(2.2*gust));
    p.x+=v*.083*cos(gust*.78);
    vec4 q=modelMatrix*instanceMatrix*vec4(p,1.);
    world=q.xyz;
    luminous=detail.x;
    paint=color;
    status=phase;
    gl_Position=projectionMatrix*viewMatrix*q;
  }`

const solidFragment=`
  varying vec3 paint;
  varying vec3 world;
  varying vec3 status;
  varying float luminous;
  uniform float clock;
  void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 v=normalize(cameraPosition-world);
    vec3 sun=normalize(vec3(.39,.78,.44));
    float gloss=pow(max(0.,dot(reflect(-sun,n),v)),17.);
    float shade=.65+.54*max(0.,dot(n,sun))+.12*n.y;
    float activeGate=1.-step(.5,abs(status.x));
    vec3 hue=vec3(1.,.49,.048);
    if(status.x<-.5)hue=vec3(.085,.49,.56);
    else if(status.x>2.5)hue=vec3(.73,.073,.085);
    else if(status.x>1.5)hue=vec3(.21,.37,.61);
    else if(status.x>.5)hue=vec3(.045,.88,.68);
    vec3 col=paint*shade+gloss*vec3(.49,.38,.17);
    col=mix(col,col*vec3(1.32,.86,.47)+vec3(.13,.046,.004),activeGate);
    float past=step(.5,status.x);
    col=mix(col,col*.28+vec3(.026,.042,.072),past);
    float beat=.91+.09*sin(3.8*clock);
    col=mix(col,hue*(.79+1.89*activeGate*beat)+paint*.24,luminous);
    col+=hue*status.y*(1.08+luminous);
    float haze=smoothstep(30.,194.,length(cameraPosition-world));
    col=mix(col,vec3(.34,.54,.72),haze*(.54-.36*activeGate));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

// A single ring geometry renders the heart, rim halo and crossing pulse.
// Its centre has no triangles, including in the transparent pass.
function signals(lite){
  const pos=[],idx=[],uv=[]
  const n=lite?64:112
  for(const [r,w,kind] of [[.43,.025,0],[1.021,.117,1],[1.05,.048,2]]){
    const first=pos.length/3
    for(let i=0;i<=n;i++){
      const a=i*tau/n
      for(const u of [-1,1]){
        pos.push(sin(a)*(r+u*w),cos(a)*(r+u*w),.095)
        uv.push(u,kind)
      }
      const j=first+i*2
      if(i<n)idx.push(j,j+1,j+2,j+2,j+1,j+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return g
}

const glowVertex=`
  attribute vec3 phase;
  varying vec4 signal;
  varying vec2 xy;
  void main(){
    vec3 p=position;
    bool impact=uv.y>1.5;
    if(impact){
      p.xy*=1.+.91*(1.-phase.y);
      p.z-=.38+1.46*(1.-phase.y);
    }
    signal=vec4(uv,phase.xy);
    xy=p.xy;
    if(impact?phase.y<.001:abs(phase.x)>.5){
      gl_Position=vec4(2.,2.,2.,1.);
    }else{
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
    }
  }`

const glowFragment=`
  varying vec4 signal;
  varying vec2 xy;
  uniform float clock;
  void main(){
    float d=abs(signal.x);
    float power=1.-smoothstep(.0,1.,d);
    vec3 hue=vec3(1.,.63,.085);
    if(signal.y<.5){
      float arc=cos(12.*atan(xy.y,xy.x)-clock*.93);
      power*=(.29+.47*smoothstep(-.88,-.63,arc));
      hue=vec3(.02,1.,.94);
    }else if(signal.y<1.5){
      power=power*power*.77;
    }else{
      power*=signal.w;
      hue=signal.z>2.5?vec3(1.,.09,.085):signal.z>1.5?vec3(.45,.74,1.):vec3(.09,1.,.75);
    }
    gl_FragColor=vec4(hue,power);
    #include <colorspace_fragment>
  }`

export function createGates(scene,gates,lite=false){
  const group=new T.Group()
  group.name='Compass gates'
  const count=gates.length
  const clock={value:0}
  const phases=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
  phases.setUsage(T.DynamicDrawUsage)
  const frames=gates.map(({x,y,z,yaw,pitch,r})=>{
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))
    return matrix.scale(new T.Vector3(r,r,r)).setPosition(x,y,z)
  })
  function batch(geometry,vertexShader,fragmentShader,transparent){
    geometry.setAttribute('phase',phases)
    const material=new T.ShaderMaterial({
      uniforms:{clock},vertexShader,fragmentShader,side:T.DoubleSide,
      vertexColors:!transparent,transparent,depthWrite:!transparent,
      blending:transparent?T.NormalBlending:T.NoBlending,
      forceSinglePass:true
    })
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const solid=batch(arch(lite),solidVertex,solidFragment,false)
  const glow=batch(signals(lite),glowVertex,glowFragment,true)
  glow.renderOrder=1
  scene.add(group)
  const crossing=new Float64Array(count).fill(-Infinity)
  const visible=new Int32Array(count).fill(-1)
  let prior=-1,lastTime=-Infinity,disposed=false
  function update(time,index,results,position){
    if(disposed)return
    clock.value=time
    if(time<lastTime||index<prior)crossing.fill(-Infinity)
    else if(prior>=0)for(let j=prior;j<index&&j<count;j++)crossing[j]=time
    prior=index
    lastTime=time
    let used=0,dirty=false
    for(let j=0;j<count;j++){
      const gate=gates[j],delta=j-index
      const age=Math.max(0,time-crossing[j])
      const impact=Math.max(0,1-age/.84)
      const range=position?Math.hypot(position.x-gate.x,position.y-gate.y,position.z-gate.z):0
      if(delta!==0&&!impact&&(range>(lite?136:195)||delta>(lite?4:7)||delta< -2))continue
      if(visible[used]!==j){
        visible[used]=j
        solid.setMatrixAt(used,frames[j])
        glow.setMatrixAt(used,frames[j])
        dirty=true
      }
      const hit=results?.[j]
      const state=delta>0?-1:delta===0?0:hit==='miss'?3:hit==='heart'?1:2
      phases.setXYZ(used,state,impact,j*1.79)
      used++
    }
    solid.count=glow.count=used
    if(dirty)solid.instanceMatrix.needsUpdate=glow.instanceMatrix.needsUpdate=true
    phases.needsUpdate=true
  }
  function dispose(){
    if(disposed)return
    disposed=true
    group.removeFromParent()
    for(const mesh of group.children){
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose()
    }
    group.clear()
  }
  return {update,dispose}
}
