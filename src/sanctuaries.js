import * as T from 'three'

const {sin,cos,PI,hypot,abs}=Math
const tau=2*PI, brass=0xb47538, gold=0xffc260, pearl=0xfff4d4

// Local +X points away from the city on either island. The two cinematic
// reverses can therefore use the same open axis through the arcade.
function* sanctuary(scene,west) {
  const side=west?-1:1
  const group=new T.Group()
  group.name=west?'Wind belfry':'Tidal cloister'
  group.position.x=side*112
  group.scale.x=side
  const stone=west?0xf2d3a5:0xb7e9ed,trim=west?0xb26b3a:0x4183a3
  const tile=west?0x7b4c39:0x245377,ink=west?0x423044:0x193155
  const light=west?0xffdb71:0x61ffff,cloth=west?0xe4342f:0x8d4caa
  let seed=west?7407:5823
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const tint=new T.Color(),q=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const axis=new T.Vector3(),v=new T.Vector3()
  const layer=()=>({pos:[],rgb:[],index:[]})
  const solid=layer(),bright=layer(),petals=layer()
  const flutter=[]
  function face(points,col,lo=1,hi=lo,g=solid) {
    const start=g.pos.length/3
    tint.setHex(col)
    for(let i=0;i<points.length;i++){
      const k=i<2?lo:hi
      g.pos.push(...points[i])
      g.rgb.push(tint.r*k,tint.g*k,tint.b*k)
    }
    g.index.push(start,start+1,start+2)
    if(points.length===4)g.index.push(start,start+2,start+3)
  }
  function polar(r,a,y=0) {return [r*cos(a),y,r*sin(a)]}
  function tube(a,b,r,w,col,n=6,g=solid) {
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    q.setFromUnitVectors(up,axis.normalize())
    function end(p,r,i){
      v.set(r*sin(i*tau/n),0,r*cos(i*tau/n)).applyQuaternion(q)
      return [v.x+p[0],v.y+p[1],v.z+p[2]]
    }
    let prev=end(a,r,0),top=end(b,w,0)
    for(let i=1;i<=n;i++){
      const next=end(a,r,i),to=end(b,w,i)
      face(w?[prev,next,to,top]:[prev,next,b],col,.67,1.08,g)
      prev=next;top=to
    }
  }
  function column(x,z,y,h,r,w,c,n=8,g=solid){
    tube([x,y,z],[x,y+h,z],r,w,c,n,g)
  }
  function line(a,b,r,c,g=solid){tube(a,b,r,r,c,4,g)}
  function ring(r,w,y,c,n=96,g=solid,dx=0) {
    const p=(d,a)=>[dx+d*cos(a),y,d*sin(a)]
    for(let i=0;i<n;i++){
      const a=i*tau/n,b=a+tau/n
      face([p(r,a),p(r,b),p(r+w,b),p(r+w,a)],c,1,1,g)
    }
  }
  function arc(a,b,h,lift,r){
    function point(t,offset=0) {
      const u=.5-.5*cos(t*PI)
      return [a[0]+(b[0]-a[0])*u,h+lift*sin(t*PI)+offset,a[2]+(b[2]-a[2])*u]
    }
    for(let j=0;j<14;j++){
      const t=j/14,u=(j+1)/14
      line(point(t),point(u),r,j%4?stone:pearl)
      line(point(t,r*.89),point(u,r*.89),r*.29,gold)
      line(point(t,-r*.78),point(u,-r*.78),r*.17,trim)
    }
    const [x,y,z]=point(.5)
    column(x,z,y+.2,.45,r*.92,r*.75,trim,6)
    column(x,z,y+.65,1.13,r*.72,0,gold,6)
    column(x,z,y-.16,-.85,r*.49,0,light,5,bright)
  }
  // The existing 16 m duelling disc and central road stay unobstructed.
  // The compass follows the actual shrine, 3 m in from the island centre.
  for(const [r,w,c] of [[1.85,.09,gold],[2.07,.035,ink],[3.13,.08,trim],[3.36,.057,gold],[7.22,.066,gold],[7.43,.055,ink]])
    ring(r,w,.034,c,80,solid,-3)
  const lobes=west?8:12
  for(let j=0;j<lobes;j++){
    const a=j*tau/lobes
    const p=(d,t=0,h=.031)=>[-3+d*cos(a+t),h,d*sin(a+t)]
    face([p(2.22),p(3.27,-.093),p(j%2?5.33:6.92),p(3.27,.093)],tile)
    face([p(2.41,0,.033),p(3.27,-.043,.033),p(j%2?4.93:6.52,0,.033)],gold)
    for(let k=0;k<4;k++){
      const u=a+k*tau/(4*lobes)
      face([[-3+6.77*cos(u-.015),.031,6.77*sin(u-.015)],[-3+6.77*cos(u+.015),.031,6.77*sin(u+.015)],
        [-3+7.13*cos(u),.031,7.13*sin(u)]],trim)
    }
  }
  for(let row=0;row<3;row++){
    const n=76,r=16+.91*row
    for(let j=0;j<n;j++){
      const a=(j+row*.5)*tau/n,b=a+tau/n-.003
      if(cos(a)<0&&abs(sin(a))<.29)continue
      face([polar(r,a,.009),polar(r,b,.009),polar(r+.87,b,.009),polar(r+.87,a,.009)],
        row===1?stone:trim,.71+rand()*.31,.92)
    }
  }
  for(let j=0;j<10;j++){
    const a=(j+.5)*tau/10
    for(let k=0;k<13;k++){
      const r=18.81+k*1.12,w=1.11/r
      const u=a+.023*sin(k*.68+a)
      face([polar(r,u-w,.012),polar(r,u+w,.012),polar(r+1.03,u+w,.012),polar(r+1.03,u-w,.012)],
        k%4?stone:trim,.81+rand()*.22,1)
    }
  }
  yield
  // The square pillars already have collision radii in world.js. Keep
  // every added pier within the old footprint and span the air above.
  for(let j=1;j<16;j++){
    if(j===8)continue
    const a=j*tau/16,[x,,z]=polar(23,a)
    column(x,z,.12,.21,1.38,1.36,tile)
      for(const s of [-1,1]){
      const dx=x+.83*cos(a+s*.73),dz=z+.83*sin(a+s*.73)
      column(dx,dz,.68,4.87,.18,.14,stone,5)
      column(dx,dz,5.55,.38,.23,.26,gold,5)
      column(dx,dz,5.93,1.14,.24,0,trim,5)
    }
    if(j!==7&&j!==15&&j!==5&&j!==11){
      arc(polar(23,a),polar(23,a+tau/16),5.21,west?3.76:4.58,.45)
    }
    if(j===6)yield
  }
  yield
  // A second, partially ruined silhouette sits beyond the walkable edge.
  for(let j=-5;j<=5;j++){
    const a=j*.311,[x,,z]=polar(38.7,a)
    const h=abs(j)<2?12:abs(j)===2?9.36:2.98+rand()*5
    column(x,z,-10,10.45,3.58,2.15,ink)
    column(x,z,.45,.74,2.14,1.74,trim)
    column(x,z,1.19,h-1.19,1.58,.99,stone)
    column(x,z,h,.45,1.01,1.46,gold)
    column(x,z,h+.45,.7,1.46,1.39,pearl)
    column(x,z,h+1.15,3.66,1.34,0,tile)
    column(x,z,h+4.35,1.92,.24,0,gold,6)
    if(j>=-2&&j<2)arc(polar(38.7,a),polar(38.7,a+.311),9,6.58,.84)
    if(abs(j)>3)continue
    for(const s of [-1,1]){
      const at=(d,y,extra=0)=>[x-(1.48+extra)*cos(a)-d*sin(a),y,z-(1.48+extra)*sin(a)+d*cos(a)]
      const base=at(s*1.14,h-.21)
      line(at(0,h-.21),base,.075,gold)
      const next=at(0,h-5.17)
      face([base,at(0,h-.21),next,at(s*1.14,h-4.39)],cloth,.42,1.06)
      face([at(s*.86,h-.34,.02),at(s*.99,h-.34,.02),at(s*.99,h-4.23,.02),at(s*.86,h-4.34,.02)],gold)
    }
  }
  if(west){
    // The empty bell has no clapper. Wind moves through the hollow lip.
    for(const s of [-1,1]){
      const x=36.84,z=s*5.88
      column(x,z,-5,17,1.17,.7,trim)
      column(x,z,12,1,.98,1.08,stone)
      column(x,z,13,2,.83,0,gold)
    }
    line([36.84,12,-6],[36.84,12,6],.52,ink)
    line([36.84,12.42,-6.4],[36.84,12.42,6.4],.112,gold)
    line([36,12,0],[36.84,12,0],.33,ink)
    column(36,0,10.35,1.65,.21,.21,brass)
    const forms=[[10.62,.18],[10.33,1.04],[9.55,1.62],[7.68,1.87],[6.6,2.13],[6.17,2.74],[5.79,2.74],[5.79,2.53],[6.21,2.34],[7.45,1.66]]
    for(let j=1;j<forms.length;j++){
      const [y,r]=forms[j-1],[h,w]=forms[j]
      column(36,0,y,h-y,r,w,j>7?ink:j===3?trim:gold,24)
    }
    column(36,0,7.37,.23,2.018,1.98,gold,24)
    column(36,0,5.8,.13,2.77,2.77,light,24,bright)
    for(let i=0;i<16;i++){
      const a=tau*i/16
      const at=(r,y,w=0)=>[36+r*cos(a+w),y,r*sin(a+w)]
      face([at(1.66,9.52),at(1.84,8.44,-.101),at(1.91,7.83),at(1.84,8.44,.101)],gold)
    }
  }else{
    // The broken mother-of-pearl shell surrounds a suspended tidal mirror.
    const at=(a,r,dx=0)=>[36.65+dx,7.6+sin(a)*r,cos(a)*r]
    for(let j=0;j<64;j++){
      const a=tau*j/64,b=a+tau/64
      line(at(a,5.68),at(b,5.68),.28,pearl)
      line(at(a,5.28),at(b,5.28),.137,gold)
      face([at(a,5),at(b,5),at(b,4.84),at(a,4.84)],light,.78,1,bright)
      if(j%4===0){
        face([at(a-.15,5.8),at(a,9.37,-.84),at(a+.15,5.8),at(a,5.32,-1.19)],j%8===0?pearl:stone,.62,1.28)
        face([at(a-.04,5.9,-.37),at(a,9.32,-.86),at(a+.04,5.9,-.37)],gold)
      }
    }
    for(let i=0;i<48;i++){
      const a=i*.34,b=a+.34,r=.36+i*.078
      line(at(a,r),at(b,r+.078),.094,light,bright)
    }
    // Two shallow mosaics in the grass reflect the tide at the relics.
    for(const s of [-1,1])for(let j=0;j<40;j++){
      const a=j*tau/40,b=a+tau/40
      const pt=(u,r,y)=>[10+cos(u)*r,y,s*23+sin(u)*r*.69]
      face([pt(a,4.4,.004),pt(b,4.4,.004),pt(0,0,.004)],0x238bab,.74,1.4)
      face([pt(a,4.4,.007),pt(b,4.4,.007),pt(b,4.71,.007),pt(a,4.71,.007)],gold)
      for(let k=1;k<4;k++)if(sin(j*.33+k)>.1){
        const r=k*1.24
        face([pt(a,r,.013),pt(b,r,.013),pt(b,r+.096,.013),pt(a,r+.096,.013)],0xb8feff)
      }
    }
  }
  yield
  // Low sprays of meadow flowers and salt reeds leave the outer paths free.
  const colours=west?[0xffb229,0xff6b2e,0xffeb8d,0xfffbc6]:[0xff85c6,0x977cff,0x52e7ef,0xffefe5]
  for(let i=0;i<410;i++){
    if(i===205)yield
    const r=19.75+rand()*14.83,a=rand()*tau
    const [x,,z]=polar(r,a)
    if((x<0&&abs(z)<4.75)||abs(cos(a*5))*r<6.3)continue
    if(!west&&hypot(x-10,(abs(z)-23)*1.42)<4.81)continue
    const colour=colours[i%4]
    for(let j=0;j<9;j++){
      const u=x+rand()*1.81-.91,w=z+rand()*1.81-.91
      const h=.19+.42*rand(),d=.076+.102*rand()
      face([[u-d,0,w],[u+d,0,w],[u+.34,h,w+.03]],west?0x88bb48:0x268986,.39,1.25)
      face([[u,0,w-d],[u,0,w+d],[u-.19,h*.78,w+.25]],west?0xc1d15a:0x60c2cb,.5,1.2)
      if(j%3)continue
      for(let k=0;k<5;k++){
        const f=k*tau/5
        const outer=(b,scale)=>[u+.29+cos(b)*scale,h+.068,w+sin(b)*scale]
        face([outer(f-.49,d),outer(f+.49,d),[u+.29,h-.06,w]],colour,1.23,.63)
      }
    }
  }
  yield
  // Bands on existing columns and airborne flecks carry movement into
  // the low, orbiting dialogue shot without covering the altar.
  for(const s of [-1,1])for(let j=1;j<=3;j++){
    const [x,,z]=polar(23,s*j*tau/16)
    for(let i=0;i<11;i++){
      const start=petals.pos.length
      const at=(k,d)=>[x-1.22,4.21-k*.284-.23*abs(d),z+d]
      face([at(i,-.51),at(i,.51),at(i+1,.51),at(i+1,-.51)],i===1||i===9?gold:cloth,.83,1.06,petals)
      for(let k=0;k<4;k++)flutter.push([start+k*3,x-1.22,(i+(k>1?1:0))/11,z])
    }
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const illuminate=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  function mesh(data,mat){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(data.pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(data.rgb,3))
    geometry.setIndex(data.index)
    if(mat===material)geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const object=new T.Mesh(geometry,mat)
    object.receiveShadow=mat===material
    group.add(object)
    return geometry.attributes.position
  }
  mesh(solid,material)
  yield
  mesh(bright,illuminate)
  const flags=mesh(petals,material)
  flags.setUsage(T.DynamicDrawUsage)
  const specs=new Float32Array(132*3)
  for(let i=0;i<specs.length;i++)specs[i]=rand()
  const dust=new T.BufferGeometry()
  const particles=new T.BufferAttribute(new Float32Array(specs.length),3).setUsage(T.DynamicDrawUsage)
  dust.setAttribute('position',particles)
  const shimmer=new T.PointsMaterial({color:light,size:.105,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const drifting=new T.Points(dust,shimmer)
  dust.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),31)
  group.add(drifting)
  scene.add(group)
  return (t,night)=>{
    illuminate.color.setScalar(.81+.56*night+.11*sin(t*2.2))
    shimmer.opacity=.61+.24*night
    for(const [index,x,v,z] of flutter)
      flags.array[index]=x-v*(.34+.22*sin(t*3.3+z-v*5))
    flags.needsUpdate=true
    const p=particles.array
    for(let i=0;i<p.length;i+=3){
      const a=specs[i]*tau+t*(west?.096:.024)
      const r=9.5+specs[i+1]*20
      p[i]=cos(a)*r
      p[i+1]=.23+((4*specs[i+2]+t*(west?.15:.35))%4)
      p[i+2]=sin(a)*r
    }
    particles.needsUpdate=true
  }
}

export function createSanctuaries(scene) {
  let first,second,near,far
  return (t,night=0,playerPosition)=>{
    const p=playerPosition?.position??playerPosition
    if(!first){
      if(p&&abs(p.x)<34)return
      // A west-island story immediately cuts to a camera on the east bridge.
      const west=!p||p.x<0
      first=sanctuary(scene,west)
      second=sanctuary(scene,!west)
    }
    if(!near)near=first.next().value
    else if(!far)far=second.next().value
    near?.(t,night)
    far?.(t,night)
  }
}
