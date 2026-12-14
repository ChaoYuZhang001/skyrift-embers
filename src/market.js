import * as T from 'three'

const {sin,cos,PI}=Math,tau=PI*2
const wood=0x864630,oak=0xbc7844,dark=0x452939,gilt=0xffbd52,cream=0xffefc6,brass=0xc78439
const fern=0x29774c,mint=0x87c454
const shops=[
  [-1,14,0xbf1239,0xff4841],
  [1,14,0x047373,0x1ce3b2],
  [-1,6.5,0x392479,0xbd7dff],
  [1,6.5,0xcf5922,0xffc535]
]

function glowMap(){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const c=canvas.getContext('2d',{willReadFrequently:true}),g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fff0c6')
  g.addColorStop(.16,'#ffc459b9')
  g.addColorStop(.53,'#f7812426')
  g.addColorStop(1,'#d4580800')
  c.fillStyle=g;c.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}

export function createMarket(scene){
  const root=new T.Group()
  root.name='Ember market'
  scene.add(root)
  let seed=8624
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const obstacles=[],lights=[],batches=new Map()
  const solid=new T.MeshLambertMaterial({flatShading:true})
  const lantern=new T.MeshBasicMaterial()
  const cube=new T.BoxGeometry(),orb=new T.IcosahedronGeometry(1,0)
  const rod=new T.CylinderGeometry(1,1,1,9),bowl=new T.CylinderGeometry(1,.73,1,12)
  const wheel=new T.TorusGeometry(1,.13,5,16),bud=new T.OctahedronGeometry()
  const dummy=new T.Object3D(),v=new T.Vector3(),up=new T.Vector3(0,1,0)
  let side=1,z=0
  function stamp(g,c,m=solid){
    const key=g.id+':'+m.id
    if(!batches.has(key))batches.set(key,{g,m,list:[]})
    dummy.updateMatrix()
    batches.get(key).list.push([dummy.matrix.clone(),new T.Color(c)])
  }
  function put(g,x,y,u,w,h,d,c,rx=0,ry=0,rz=0,m=solid){
    dummy.position.set(side*x,y,z+u)
    dummy.scale.set(w,h,d)
    dummy.rotation.set(rx,side*ry,side*rz)
    stamp(g,c,m)
  }
  function box(x,y,u,w,h,d,c){put(cube,x,y,u,w,h,d,c)}
  function post(x,y,u,r,h,c){put(rod,x,y,u,r,h,r,c)}
  function beam(a,b,w,c){
    v.set(side*(b[0]-a[0]),b[1]-a[1],b[2]-a[2])
    dummy.position.set(side*(a[0]+b[0])/2,(a[1]+b[1])/2,z+(a[2]+b[2])/2)
    dummy.scale.set(w,v.length(),w)
    dummy.quaternion.setFromUnitVectors(up,v.normalize())
    stamp(cube,c)
  }
  function wall(x,u,r){obstacles.push({x:x*side,z:z+u,r})}
  const pos=[],col=[],indices=[],moves=[]
  const colour=new T.Color()
  function sheet(points,c,lo=1,hi=lo,wind=0,whole=false){
    const start=pos.length/3
    colour.setHex(c)
    for(let i=0;i<points.length;i++){
      const [x,y,u]=points[i],shade=i<2?lo:hi
      if(wind&&(whole||i>=2))moves.push([pos.length,side*x,y,z+u,wind])
      pos.push(side*x,y,z+u)
      col.push(colour.r*shade,colour.g*shade,colour.b*shade)
    }
    indices.push(start,start+1,start+2)
    if(points.length===4)indices.push(start,start+2,start+3)
  }
  function canopy(base,accent){
    const stripes=11
    for(let j=0;j<stripes;j++){
      const a=-2+j*4/stripes,b=a+4/stripes
      const colour=j%2?cream:base
      function arc(k,u){
        const t=k/9
        return [4.82+1.92*t,2.96+.57*t+.57*t*t-.06*cos(u*PI/4),u]
      }
      for(let k=0;k<9;k++){
        sheet([arc(k,a),arc(k,b),arc(k+1,b),arc(k+1,a)],colour,.73+k*.035,.83+k*.032)
      }
      sheet([arc(9,a),arc(9,b),[8,3.06,b],[8,3.06,a]],colour,1,.6)
      for(let n=0;n<6;n++){
        const u=a+n*(b-a)/6,v=u+(b-a)/6
        const edge=(q,d)=>[4.79,2.69-.154*sin((q-a)*PI/(b-a))+d,q]
        sheet([arc(0,u),arc(0,v),edge(v,.056),edge(u,.056)],colour,.73,1,.033)
        sheet([edge(u,.056),edge(v,.056),edge(v,0),edge(u,0)],gilt,1,1.25,.033,true)
      }
      if(!(j%2)){
        const u=(a+b)/2
        sheet([[4.755,2.791,u-.064],[4.755,2.791,u+.064],[4.755,2.64,u]],cream,1,1,.022,true)
        sheet([[4.755,2.791,u-.064],[4.755,2.791,u+.064],[4.755,2.884,u]],cream,1,1,.022,true)
      }
    }
    for(const s of [-1,1]){
      const u=s*1.83
      for(const x of [5.29,7.69]){
        const h=x>7?3.24:3.09
        post(x,h/2,u,.073,h,dark)
        for(const y of [.13,.38,1.13,2.61,h-.11])post(x,y,u,.102,.093,gilt)
        post(x,.21,u,.134,.41,wood)
        wall(x,u,.19)
      }
      post(6.74,3.59,u,.064,1.06,wood)
      post(6.74,4.32,u,.039,.71,gilt)
      put(bud,6.74,4.74,u,.103,.21,.103,gilt)
      beam([4.85,2.86,u],[6.74,3.95,u],.076,wood)
      beam([6.74,3.95,u],[8,3,u],.076,wood)
      beam([5.29,2.16,u],[6.02,3.18,u],.093,oak)
      beam([7.69,2.27,u],[7.02,3.24,u],.096,oak)
      sheet([[6.74,4.54,u],[6.74,4.12,u],[7.88,4.35,u]],base,.67,1.2,.19)
      sheet([[6.76,4.53,u+s*.012],[6.76,4.43,u+s*.012],[7.88,4.35,u+s*.012]],gilt,1,1,.19)
      for(let i=0;i<7;i++){
        const x=4.91+i*.436
        const y=2.935-.24*sin(i*PI/6)
        const next=2.935-.24*sin((i+1)*PI/6)
        beam([x,y,u],[x+.436,next,u],.018,brass)
        const tip=(i%2?.37:.51)
        sheet([[x+.02,y,u],[x+.408,next,u],[x+.218,y-tip,u]],i%3===0?accent:i%3===1?cream:base,.69,1.18,.092)
      }
      lamp(5.02,u,2.15)
    }
    box(6.74,4.047,0,.119,.126,4.13,gilt)
    box(5.28,2.93,0,.145,.129,3.83,wood)
    box(7.68,3.021,0,.135,.129,3.82,wood)
  }
  function lamp(x,u,h){
    post(x,h+.48,u,.016,.57,dark)
    post(x,h+.26,u,.121,.057,gilt)
    post(x,h-.27,u,.136,.048,gilt)
    post(x,h-.39,u,.021,.24,0xbf122d)
    put(bud,x,h-.52,u,.044,.089,.044,gilt)
    put(rod,x,h,u,.152,.487,.152,0xffdc76,0,0,0,lantern)
    for(let j=0;j<5;j++){
      const a=j*tau/5
      post(x+.154*sin(a),h,u+.154*cos(a),.015,.53,brass)
    }
    lights.push(side*x,h,z+u)
  }
  function basket(x,y,u,r){
    put(bowl,x,y+r*.42,u,r,r*.84,r,oak)
    for(let i=0;i<4;i++)post(x,y+(.11+.24*i)*r,u,r*(.79+.084*i),.064*r,i%2?wood:gilt)
    post(x,y+r*.85,u,r*.92,.031,dark)
  }
  function fruit(x,y,u,r,c){
    put(orb,x,y,u,r,r*.99,r,c,.74*rand(),2*rand(),.4*rand())
    if(rand()>.54)put(bud,x+.035,y+r,u,.071,.022,.036,fern,.42,rand(),.44)
  }
  function flowers(x,y,u,r,c){
    for(let i=0;i<13;i++){
      const a=i*2.4,d=Math.sqrt(i/13)*r
      const dx=x+sin(a)*d,dz=u+cos(a)*d,h=y+.32+.16*rand()
      beam([x,y-.02,u],[dx,h,dz],.018,fern)
      put(bud,dx,h-.092,dz,.084,.164,.045,i%3?mint:fern,.65*cos(a),a,-.79*sin(a))
      const shade=i%4?c:cream
      for(let k=0;k<5;k++){
        const b=tau*k/5
        put(bud,dx+.056*sin(b),h+.036*cos(b),dz+.045*cos(b),.066,.056,.056,shade,.16,b,.51)
      }
      put(orb,dx-.045,h+.035,dz,.035,.039,.038,gilt)
    }
  }
  function potion(x,y,u,c){
    put(orb,x,y+.129,u,.112,.151,.112,c)
    post(x,y+.273,u,.063,.124,c)
    post(x,y+.346,u,.078,.047,gilt)
    post(x,y+.396,u,.043,.053,wood)
    post(x,y+.13,u,.107,.058,cream)
    put(bud,x-.078,y+.18,u+.038,.018,.033,.023,cream)
  }
  function goods(index,base){
    for(let i=0;i<5;i++){
      const u=(i-2)*.64
      if(index===2){
        for(let j=0;j<6;j++)potion(5.32+Math.floor(j/3)*.29,.88,u+(j%3-1)*.215,
          [0x9547ef,0xff5b2f,0x19c899,0x479cff,0xde236c][i])
      }else{
        basket(5.47,.855,u,.298)
        if(index===1){
          flowers(5.47,1.064,u,.249,[0xff2260,0xffaf29,0xad57ee,0xffba9a,0xf95468][i])
          continue
        }
        for(let j=0;j<12;j++){
          const a=j*2.4,r=j<7?.199:j<11?.111:0
          const y=j<7?1.146:j<11?1.265:1.373
          const x=5.47+sin(a)*r,v=u+cos(a)*r
          if(index===3&&i%2===0){
            put(orb,x,y,v,.131,.077,.092,0xf7a44e,.21,j,.23)
            put(bud,x,y+.068,v,.069,.011,.02,cream,.021,j,.18)
          }else fruit(x,y,v,.099,[0xab153d,0xffb600,0x93d22e,0xff4723,0x802aa0][i])
        }
      }
    }
    for(let i=0;i<13;i++){
      box(5.47,.452,(i-6)*.25,.801,.707,.243,i%3?wood:oak)
    }
    for(const y of [.17,.78])box(5.47,y,0,.886,.082,3.36,brass)
    box(5.47,.826,0,.974,.081,3.47,oak)
    box(5.007,.49,0,.034,.51,3.36,base)
    for(const y of [.27,.674])box(4.983,y,0,.018,.033,3.36,gilt)
    for(let j=-4;j<=4;j++){
      put(bud,4.97,.465,j*.37,.043,j%2?.076:.17,.076,j%2?cream:gilt)
      if(j%2===0)put(bud,4.949,.465,j*.37,.037,.056,.14,gilt)
    }
    for(let j=-2;j<=2;j++)wall(5.48,.681*j,.53)
    for(let j=-2;j<=2;j++){
      box(7.55,.347,j*.69,.6,.68,.672,wood)
      for(let k=0;k<2;k++)box(7.55,.17+k*.35,j*.69,.665,.053,.676,oak)
      basket(7.55,.69,j*.69,.31)
      if(j%2===0)flowers(7.55,.95,j*.69,.32,index%2?0xffb34d:0xff6393)
      else for(let k=0;k<13;k++)fruit(7.55+.16*sin(k*2.4),.975+.014*k,j*.69+.18*cos(k*2.4),.113,gilt)
      wall(7.55,j*.69,.444)
    }
    for(let j=-2;j<=2;j++)wall(6.51,j*.69,.6)
    box(6.43,.051,0,2.86,.07,3.59,base)
    for(const s of [-1,1])box(6.47,.092,s*1.7,2.75,.018,.066,gilt)
  }
  function cart(x,u,accent){
    box(x,.534,u,1.12,.126,1.77,wood)
    for(let i=0;i<3;i++){
      for(const s of [-1,1]){
        box(x+s*.536,.649+.137*i,u,.082,.112,1.86,i===1?wood:oak)
        box(x,.649+.137*i,u+s*.871,1.15,.112,.067,i===1?wood:oak)
      }
    }
    for(const s of [-1,1]){
      beam([x+s*.41,.474,u+.5],[x+s*.41,.713,u+1.92],.082,wood)
      const xx=x+s*.676
      put(wheel,xx,.474,u-.19,.449,.449,.449,wood,0,PI/2)
      put(wheel,xx+s*.02,.474,u-.19,.407,.407,.32,gilt,0,PI/2)
      for(let i=0;i<10;i++){
        const a=i*tau/10
        beam([xx,.474,u-.19],[xx,.474+sin(a)*.428,u-.19+cos(a)*.428],.041,oak)
      }
      put(rod,xx,.474,u-.19,.116,.25,.116,gilt,0,0,PI/2)
    }
    for(let k=0;k<6;k++){
      const xx=x+.455*(k%2-.5),zz=u+.516*(Math.floor(k/2)-1)
      if(k%2===0)flowers(xx,.933,zz,.27,accent)
      else for(let j=0;j<7;j++)fruit(xx+.12*sin(j*2.4),.92+.014*j,zz+.16*cos(j*2.4),.148,0xf97222)
    }
    for(let j=-1;j<=1;j++)wall(x,u+j*.66,.68)
  }
  shops.forEach(([s,centre,base,accent],i)=>{
    side=s;z=centre
    canopy(base,accent)
    goods(i,base)
    if(i<2)cart(8.94,-1.17,accent)
  })
  for(const {g,m,list} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,list.length)
    list.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,c)})
    mesh.castShadow=m===solid&&(g===cube||g===wheel)
    mesh.receiveShadow=m===solid
    root.add(mesh)
  }
  batches.clear()
  const fabric=new T.BufferGeometry(),vertices=new T.Float32BufferAttribute(pos,3)
  vertices.setUsage(T.DynamicDrawUsage)
  fabric.setAttribute('position',vertices)
  fabric.setAttribute('color',new T.Float32BufferAttribute(col,3))
  fabric.setIndex(indices)
  fabric.computeVertexNormals()
  const sails=new T.Mesh(fabric,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  sails.castShadow=true;sails.receiveShadow=true;root.add(sails)
  const glow=new T.BufferGeometry()
  glow.setAttribute('position',new T.Float32BufferAttribute(lights,3))
  const halo=new T.PointsMaterial({size:3.45,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,map:glowMap()})
  root.add(new T.Points(glow,halo))
  function update(t,night=0){
    for(const [i,x,y,u,w] of moves){
      const phase=3.5*t+u*1.71+x
      vertices.array[i]=x+sin(phase)*w*.42
      vertices.array[i+1]=y+cos(phase)*w*.55
      vertices.array[i+2]=u+w*sin(phase*.81)
    }
    vertices.needsUpdate=true
    const flicker=.032*sin(t*5.77)+.013*cos(t*9.1)
    halo.opacity=.09+night*(.96+flicker)
    lantern.color.setRGB(.81+night*.72+flicker,.81+night*.28,1-night*.43)
    solid.emissive.setRGB(night*.042,night*.012,night*.003)
  }
  update(0)
  return {update,obstacles}
}
