import * as T from 'three'

const {sin,cos,PI}=Math, tau=PI*2
const basalt=0x1b213b, stone=0x645e71, ivory=0xe7d8c3, blue=0x263758
const brass=0xb47736,gold=0xffbc59, pale=0xffe8ac, coal=0x121429

function texture(w,h,paint) {
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  paint(ctx,w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function rose(ctx,size) {
  const r=size/2
  ctx.translate(r,r)
  ctx.fillStyle='#11182d'
  ctx.fillRect(-r,-r,size,size)
  ctx.scale(size/1024,size/1024)
  const blues=['#67faff','#2378ff','#abe7ff','#3247dd','#f39891','#934aff']
  function circle(x,y,r,fill,line,width) {
    ctx.beginPath();ctx.arc(x,y,r,0,tau)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke()}
  }
  function petal(y,h,w,fill,edge,width) {
    ctx.beginPath();ctx.moveTo(0,y)
    ctx.bezierCurveTo(-w,y-h*.38,-w*.58,y-h*.84,0,y-h)
    ctx.bezierCurveTo(w*.58,y-h*.84,w,y-h*.38,0,y)
    ctx.fillStyle=fill;ctx.fill()
    ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke()
  }
  circle(0,0,505,'#131134','#ffc258',8)
  for(const [n,inner,outer] of [[72,438,490],[48,346,422],[36,105,345]]) {
    for(let j=0;j<n;j++) {
      ctx.rotate(tau/n)
      ctx.beginPath();ctx.arc(0,0,outer,0,tau/n-.011)
      ctx.arc(0,0,inner,tau/n-.011,0,true);ctx.closePath()
      ctx.fillStyle=blues[(j%2?j%4:(j*7)%6)]
      ctx.fill();ctx.strokeStyle='#131334';ctx.lineWidth=3;ctx.stroke()
    }
  }
  for(let i=0;i<12;i++) {
    ctx.rotate(PI/6)
    circle(0,-386,55,'#0d2143','#ffd68b',6)
    circle(0,-386,40,i%2?'#fc755a':'#37adff','#bffaff',6)
    for(let j=0;j<4;j++) {
      ctx.save();ctx.translate(0,-386);ctx.rotate(PI/2*j)
      petal(0,37,12,'#ffeba1','#302b62',2);ctx.restore()
    }
    petal(-54,287,107,i%2?'#007edf':'#483dc4','#131334',12)
    petal(-82,232,75,i%2?'#cdeeff':'#4fe9ff','#ffcb6c',6)
    petal(-95,198,51,i%2?'#ff9a53':'#fa5e88','#342159',6)
    petal(-112,147,30,'#fff8a8','#fffde7',5)
    circle(0,-478,9,'#ffefb3')
  }
  circle(0,0,106,'#161547','#ffe68a',10)
  circle(0,0,88,'#f99a37','#40cfff',5)
  for(let j=0;j<8;j++) {
    ctx.rotate(PI/4)
    petal(0,j%2?72:105,26,'#fffbb2','#fffbef',3)
  }
  circle(0,0,31,'#fffef5')
}

function lancet(ctx,w,h) {
  ctx.fillStyle='#091933';ctx.fillRect(0,0,w,h)
  ctx.lineWidth=5
  for(let j=0;j<15;j++)for(let i=-1;i<=4;i++) {
    const x=(i+.5*(j%2))*64,y=j*74
    ctx.beginPath();ctx.moveTo(x,y-74);ctx.lineTo(x+32,y)
    ctx.lineTo(x,y+74);ctx.lineTo(x-32,y);ctx.closePath()
    ctx.fillStyle=['#347afd','#49cfff','#594ade','#405be3','#99329e','#57cff8'][(i+3*j+6)%6]
    ctx.fill();ctx.strokeStyle='#19143c';ctx.stroke()
  }
  for(let side of [-1,1]) {
    ctx.save();ctx.translate(w/2,0);ctx.scale(side,1)
    ctx.strokeStyle='#ffdc7a';ctx.lineWidth=6
    ctx.beginPath();ctx.moveTo(7,h);ctx.lineTo(7,333);ctx.quadraticCurveTo(7,238,61,184)
    ctx.quadraticCurveTo(116,238,116,333);ctx.lineTo(116,h);ctx.stroke()
    for(let k=0;k<6;k++) {
      const y=k*129+286
      ctx.beginPath();ctx.moveTo(61,y-46)
      ctx.quadraticCurveTo(124,y+20,61,y+61)
      ctx.quadraticCurveTo(0,y+20,61,y-46)
      ctx.fillStyle=k%2?'#fd7955':'#7537bc';ctx.fill()
      ctx.strokeStyle='#ffe698';ctx.lineWidth=5;ctx.stroke()
      ctx.beginPath();ctx.arc(61,y+9,16,0,tau);ctx.fillStyle='#fff2a0';ctx.fill()
    }
    ctx.restore()
  }
  ctx.beginPath();ctx.arc(128,148,54,0,tau);ctx.fillStyle='#ff8732';ctx.fill()
  ctx.strokeStyle='#fff3b2';ctx.lineWidth=10;ctx.stroke()
  ctx.beginPath();ctx.arc(128,148,31,0,tau);ctx.fillStyle='#fffcd2';ctx.fill()
}

function tapestry(ctx,w,h) {
  const g=ctx.createLinearGradient(0,0,w,0)
  for(const [x,c] of [[0,'#670e2a'],[.27,'#e72142'],[.54,'#8b1224'],[.81,'#dd1931'],[1,'#660e2e']])
    g.addColorStop(x,c)
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#ffcc66';ctx.fillStyle='#ffde9a'
  for(const x of [10,23]) {
    ctx.lineWidth=x===10?8:2
    ctx.strokeRect(x,-12,w-2*x,h-x)
  }
  ctx.translate(w/2,h*.42)
  for(const s of [-1,1]) {
    ctx.save();ctx.scale(s,1)
    ctx.beginPath();ctx.moveTo(0,-233);ctx.lineTo(85,-15);ctx.lineTo(0,292)
    ctx.lineWidth=5;ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,-184);ctx.lineTo(20,-24);ctx.lineTo(96,0)
    ctx.lineTo(20,21);ctx.lineTo(0,217);ctx.fill()
    for(let j=0;j<3;j++) {
      ctx.beginPath();ctx.moveTo(0,82+j*35);ctx.lineTo(89,17+j*24)
      ctx.lineTo(74,56+j*26);ctx.fill()
    }
    ctx.restore()
  }
  ctx.beginPath();ctx.arc(0,0,51,0,tau);ctx.lineWidth=7;ctx.stroke()
}

function paving(ctx,w,h) {
  let seed=95653
  function rand(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
  ctx.fillStyle='#111326';ctx.fillRect(0,0,w,h)
  const cell=w/16
  for(let i=0;i<16;i++)for(let j=0;j<32;j++) {
    const x=i*cell,y=j*cell
    const t=rand()*.13
    const grad=ctx.createLinearGradient(x,y,x+cell,y+cell)
    const tone=i===4||i===11||i===0||i===15
    grad.addColorStop(0,tone?'#655c66':'#342f48')
    grad.addColorStop(.63,tone?'#847277':'#42435b')
    grad.addColorStop(1,tone?'#494456':'#1f243b')
    ctx.fillStyle=grad;ctx.fillRect(x+1,y+1,cell-1,cell-1)
    ctx.fillStyle='rgba(189,220,255,'+t+')';ctx.fillRect(x+1,y+1,cell-1,cell-1)
    ctx.strokeStyle='#c2ad8b44';ctx.lineWidth=1;ctx.strokeRect(x+2,y+2,cell-4,cell-4)
  }
  const noise=document.createElement('canvas')
  noise.width=noise.height=128
  const grain=noise.getContext('2d',{willReadFrequently:true})
  const p=grain.createImageData(128,128)
  for(let i=0;i<p.data.length;i+=4) {
    p.data[i]=p.data[i+1]=p.data[i+2]=rand()*255
    p.data[i+3]=14
  }
  grain.putImageData(p,0,0)
  ctx.fillStyle=ctx.createPattern(noise,'repeat')
  ctx.fillRect(0,0,w,h)
  ctx.translate(w*.5,h*.5)
  ctx.strokeStyle='#e4ad5c';ctx.fillStyle='#f4bc62'
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1)
    for(const x of [2.8,2.92,3.1,3.88,5,5.1]) {
      ctx.lineWidth=x===3.1?4:1.4
      ctx.beginPath();ctx.moveTo(x*cell,-h/2);ctx.lineTo(x*cell,h/2);ctx.stroke()
    }
    for(let j=-16;j<=16;j++) {
      ctx.save();ctx.translate(cell*3.5,cell*j);ctx.rotate(PI/4)
      ctx.fillRect(-6,-6,12,12);ctx.strokeRect(-13,-13,26,26);ctx.restore()
    }
    ctx.restore()
  }
  for(const [y,r] of [[.5,3.8],[-7.5,5.25],[8.5,2.28]]) {
    ctx.save();ctx.translate(0,cell*y)
    for(const k of [.42,.47,.77,.83,.97,1]) {
      ctx.beginPath();ctx.arc(0,0,k*r*cell,0,tau);ctx.lineWidth=k===.97?4:1.6;ctx.stroke()
    }
    for(let j=0;j<32;j++) {
      ctx.rotate(tau/32)
      ctx.beginPath();ctx.moveTo(-5,.84*r*cell);ctx.lineTo(0,.95*r*cell)
      ctx.lineTo(5,.84*r*cell);ctx.closePath();ctx.fill()
      if(j%2)continue
      ctx.beginPath();ctx.moveTo(-10,.49*r*cell);ctx.lineTo(0,.76*r*cell)
      ctx.lineTo(10,.49*r*cell);ctx.closePath();ctx.stroke()
    }
    ctx.restore()
  }
}

// The polished floor reflects the corresponding glass planes analytically.
// There is no additional camera, render target or scene pass.
function floorMaterial(roseMap,windowMap) {
  return new T.ShaderMaterial({
    uniforms:{stone:{value:texture(1024,2048,paving)},rose:{value:roseMap},
      glass:{value:windowMap},power:{value:1},
      traveler:{value:new T.Vector3()},guardian:{value:new T.Vector3()}},
    vertexShader:`varying vec3 world;
      void main(){vec4 p=modelMatrix*vec4(position,1.0);world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 world;
      uniform sampler2D stone,rose,glass;
      uniform float power;
      uniform vec3 traveler,guardian;
      float penumbra(vec2 q,vec2 direction,float spread){
        float proj=clamp(dot(q,direction)/dot(direction,direction),0.,1.);
        vec2 d=q-proj*direction;
        return exp(-dot(d,d)/(spread*(.42+proj)))*(1.-proj*.76);
      }
      void main(){
        vec3 v=normalize(world-cameraPosition);
        vec3 ref=vec3(v.x,-v.y,v.z);
        vec2 st=(world.xz+vec2(16.,31.))/vec2(32.,64.);
        vec3 rock=texture2D(stone,vec2(st.x,1.-st.y)).rgb;
        vec3 c=rock*vec3(.75,.84,1.13);
        float distortion=(rock.r-.07)*.13;
        float dz=(-32.-world.z)/min(-.001,ref.z);
        vec2 north=world.xy+dz*ref.xy+distortion;
        vec2 coord=(north-vec2(0.,13.5))/15.;
        float m=1.-smoothstep(.38,.55,length(coord));
        vec3 image=texture2D(rose,.5+coord,2.1).rgb*m*step(ref.z,0.);
        float dx=(17.7-world.x*sign(ref.x))/max(.001,abs(ref.x));
        vec2 east=world.zy+dx*ref.zy;
        vec2 win=vec2(mod(east.x+5.,10.)-5.,east.y-9.5);
        vec2 wp=win/vec2(5.3,12.);
        image+=texture2D(glass,.5+wp+distortion,2.1).rgb*
          (1.-smoothstep(.3,.55,max(abs(wp.x),abs(wp.y))));
        vec2 lamp=vec2(abs(world.x)-12.3,mod(world.z+10.,10.)-5.);
        float light=exp(-.19*dot(lamp,lamp));
        c*=.98-.54*light;
        c+=vec3(1.,.39,.07)*light*.25;
        float spill=pow(max(0.,cos((world.z+world.x*.54)*.628)),9.);
        c+=spill*vec3(.05,.09,.17)*smoothstep(-11.,14.,world.x);
        c+=image*(.17+.3*pow(1.-abs(v.y),3.))*power;
        c+=vec3(.04,.035,.08)*smoothstep(10.,55.,length(world-cameraPosition));
        vec2 a=world.xz-traveler.xy;
        vec2 b=world.xz-guardian.xy;
        float ankle=.53*exp(-dot(a,a)*6.);
        float cape=.45*penumbra(a,vec2(-.86,1.44),.35);
        float wing=.55*penumbra(b,vec2(-1.7,3.2),2.22);
        c*=1.-min(.83,(ankle+cape)*traveler.z+wing*guardian.z);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
}

export function createPalace(scene) {
  scene.background=new T.Color(0x0c0e22)
  scene.fog=new T.FogExp2(0x36385e,.0107)
  const sky=new T.HemisphereLight(0xd9e7ff,0xe9a083,1.56)
  const sun=new T.DirectionalLight(0xffd9a3,2.28)
  sun.position.set(16,30,-28)
  const fill=new T.DirectionalLight(0xa4cbff,1.21)
  fill.position.set(-18,14,12)
  scene.add(sky,sun,fill)
  const obstacles=[]
  const stoneMat=new T.MeshLambertMaterial({side:T.DoubleSide})
  const luminous=new T.MeshBasicMaterial({side:T.DoubleSide,fog:false})
  const masonry=new Map()
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,10)
  const spike=new T.ConeGeometry(1,1,8),gem=new T.OctahedronGeometry()
  const plane=new T.PlaneGeometry()
  const roseMap=texture(1024,1024,rose),windowMap=texture(256,1024,lancet)
  const floor=floorMaterial(roseMap,windowMap)
  const tiles=new T.Mesh(new T.PlaneGeometry(38,76),floor)
  tiles.rotation.x=-PI/2
  scene.add(tiles)
  const cloth=new T.MeshBasicMaterial({map:texture(256,768,tapestry),side:T.DoubleSide})
  const glass=new T.MeshBasicMaterial({map:windowMap,side:T.DoubleSide,fog:false})
  const roseLight=new T.MeshBasicMaterial({map:roseMap,side:T.DoubleSide,fog:false})
  const dummy=new T.Object3D(), up=new T.Vector3(0,1,0)
  const dir=new T.Vector3()
  function stamp(g,mat,c) {
    const key=g.id+'-'+mat.id
    let group=masonry.get(key)
    if(!group) {
      group={g,mat,items:[]}
      masonry.set(key,group)
    }
    dummy.updateMatrix()
    group.items.push([dummy.matrix.clone(),new T.Color(c)])
  }
  function put(g,x,y,z,w,h,d,c,mat=stoneMat,angle=0) {
    dummy.position.set(x,y,z)
    dummy.scale.set(w,h,d)
    dummy.rotation.set(0,angle,0)
    stamp(g,mat,c)
  }
  function box(x,y,z,w,h,d,c) {put(cube,x,y,z,w,h,d,c)}
  function pillar(x,y,z,r,h,c) {put(rod,x,y,z,r,h,r,c)}
  function beam(a,b,w,c,mat=stoneMat) {
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const h=dir.length()
    dummy.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
    dummy.scale.set(w,h+w*.13,w)
    dummy.quaternion.setFromUnitVectors(up,dir.normalize())
    stamp(cube,mat,c)
  }
  function rib(x,z,toX,toZ,y,h,w,trim=true) {
    let a=[x,y,z]
    for(let i=1;i<=13;i++) {
      const u=i/13,t=1-cos(u*PI/2)
      const b=[x+(toX-x)*t,y+h*(sin(u*PI/2)*.83+.17*t),z+(toZ-z)*t]
      beam(a,b,w,i%4===0?stone:ivory)
      if(trim)beam([a[0],a[1]-w*.51,a[2]],[b[0],b[1]-w*.51,b[2]],w*.23,gold)
      a=b
    }
  }
  const pane=new T.Shape()
  pane.moveTo(-.5,0);pane.lineTo(-.5,.73)
  pane.quadraticCurveTo(-.46,.91,0,1)
  pane.quadraticCurveTo(.46,.91,.5,.73)
  pane.lineTo(.5,0);pane.closePath()
  const pointed=new T.ShapeGeometry(pane,12)
  const uv=pointed.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+.5)
  const torus=new T.TorusGeometry(1,.035,6,64)
  const disc=new T.CircleGeometry(1,96)
  const candleLights=[]
  function candle(x,y,z,s=1) {
    pillar(x,y+.2*s,z,.155*s,.4*s,brass)
    pillar(x,y+.52*s,z,.076*s,.54*s,ivory)
    put(gem,x,y+.93*s,z,.085*s,.231*s,.085*s,0xfff0a4,luminous)
    candleLights.push([x,y+.93*s,z,s])
  }
  function candelabra(x,z) {
    pillar(x,.19,z,.43,.38,basalt)
    pillar(x,.45,z,.36,.13,gold)
    pillar(x,1.23,z,.115,1.54,brass)
    pillar(x,1.95,z,.23,.21,gold)
    candle(x,2.01,z,1.22)
    for(const s of [-1,1]) {
      beam([x,1.36,z],[x,1.71,z+s*.49],.093,gold)
      candle(x,1.69,z+s*.49,.92)
    }
  }
  function column(x,z) {
    const sign=Math.sign(x)
    obstacles.push({x,z,r:1.47})
    for(const [y,r,h,c] of [
      [.28,1.46,.56,basalt],[.66,1.34,.2,brass],[.94,1.22,.38,stone],
      [1.27,1.17,.29,gold],[7.53,.97,12.28,blue],[3.48,1.06,.2,gold],
      [11.91,1.11,.41,stone],[12.18,1.17,.16,gold],[13.26,1.4,.9,stone],
      [13.79,1.61,.18,brass],[14.06,1.69,.35,ivory]
    ])pillar(x,y,z,r,h,c)
    for(let i=0;i<8;i++) {
      const a=i*tau/8,u=x+sin(a)*.96,v=z+cos(a)*.96
      pillar(u,7.08,v,.147,11.51,i%2?stone:ivory)
      pillar(u,12.8,v,.221,.43,gold)
      put(spike,u,13.89,v,.25,1.84,.25,brass)
    }
    const xx=x-sign*1.2
    put(plane,xx,8.04,z,2.04,7.14,1,0xffffff,cloth,-sign*PI/2)
    beam([xx,11.63,z-1.24],[xx,11.63,z+1.24],.11,gold)
    for(const s of [-1,1])put(gem,xx,11.63,z+s*1.28,.19,.24,.19,gold)
    candelabra(x-sign*1.64,z)
    obstacles.push({x:x-sign*1.64,z,r:.52})
  }
  for(const s of [-1,1]) {
    box(s*18.42,13,0,1.23,26,79,basalt)
    box(s*17.78,1.2,0,.51,2.4,77,stone)
    for(const y of [.44,2.4,3.11,16.1,17.2])box(s*17.62,y,0,.67,.15,77,gold)
    for(let z=-30;z<=30;z+=10) {
      put(pointed,s*17.68,3.54,z,5.32,12,1,0xffffff,glass,-s*PI/2)
      for(const q of [-1,1]) {
        pillar(s*17.59,7.88,z+q*2.78,.23,8.81,ivory)
        rib(s*17.55,z+q*2.79,s*17.55,z,12.16,3.83,.37)
      }
      if(z>=-20) {
        rib(13.48*s,z-5,13.48*s,z,13.89,5.5,.54)
        rib(13.48*s,z+5,13.48*s,z,13.89,5.5,.54)
      }
    }
    for(let z=-25;z<=25;z+=10) {
      column(s*13.48,z)
      rib(s*13.48,z,0,z,13.94,9.92,.84)
      for(const q of [-1,1])rib(s*13.48,z,0,z+q*5,14.21,9.51,.41)
    }
    for(let z=-35;z<=35;z+=10) {
      box(s*17.6,11,z,1.32,22,1.37,blue)
      box(s*16.86,10.1,z,.21,20.2,.62,brass)
    }
  }
  box(0,25.7,0,38,1.1,79,coal)
  for(let z=-25;z<=25;z+=10) {
    pillar(0,23.64,z,1.03,1.42,brass)
    pillar(0,22.94,z,.85,.35,gold)
    beam([0,23.87,z-5],[0,23.87,z+5],.74,stone)
    if(z%20===5 || z%20===-15) {
      pillar(0,20.21,z,.044,5.3,brass)
      const crown=new T.Mesh(new T.TorusGeometry(2.61,.135,6,32),new T.MeshLambertMaterial({color:gold}))
      crown.position.set(0,17.62,z);crown.rotation.x=PI/2;scene.add(crown)
      for(let i=0;i<12;i++) {
        const x=2.61*sin(tau*i/12),d=z+2.61*cos(tau*i/12)
        candle(x,17.62,d,.87)
        if(i%3===0)beam([x,17.62,d],[0,20.93,z],.047,brass)
        put(gem,x,17.05,d,.127,.58,.127,pale,luminous)
      }
    }
  }
  // Altar and entrance walls both sit beyond the walkable and camera bounds.
  for(const s of [-1,1]) {
    const back=s<0?-32.4:37.4
    const front=back-s*.7
    box(0,13,back,38,26,.91,basalt)
    put(disc,0,13.5,front,7.5,7.5,1,0xffffff,roseLight)
    for(const [r,c] of [[7.71,gold],[8.18,stone],[8.59,ivory]])put(torus,0,13.5,front-s*.19,r,r,6,c)
    for(let j=0;j<24;j++) {
      const a=j*tau/24
      const f=(r,d=0)=>[sin(a)*r,13.5+cos(a)*r,front-s*d]
      beam(f(7.65),f(j%3?8.54:9.26,.38),.23,gold)
      if(j%3===0)put(gem,...f(9.12,.4),.34,.54,.34,pale,luminous)
    }
    for(const q of [-1,1]) {
      pillar(q*9.68,8.2,front,.89,16.4,stone)
      pillar(q*9.68,16.41,front,1.1,.61,gold)
      put(spike,q*9.68,19.31,front,1.15,5.42,1.15,brass)
      rib(q*9.68,front,0,front,16.38,7.61,.6)
      put(plane,q*12.36,10.36,front,2.92,15,1,0xffffff,cloth)
      put(pointed,q*15.63,2.85,front,2.51,12.4,1,0xffffff,glass)
    }
  }
  for(let j=0;j<4;j++) {
    box(0,.19+j*.38,-31.46,11.83-j*1.14,.38,2.85-j*.48,stone)
    box(0,.35+j*.38,-31.46,11.94-j*1.14,.1,2.93-j*.48,gold)
  }
  box(0,2.2,-31.38,5.27,1.38,1.55,blue)
  box(0,2.94,-31.38,5.66,.19,1.84,gold)
  for(let j=-7;j<=7;j++)if(j)candle(j*.331,3.02,-30.7,j%3?1.15:1.63)
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) {
      const x=s*(4.6+i*.79),h=4.4+i*1.26
      pillar(x,h*.5,-31.16,.34,h,gold)
      put(spike,x,h+1.02,-31.16,.46,2.21,.46,ivory)
      pillar(x,h-.25,-31.16,.42,.24,pale)
    }
    put(cube,s*1.77,2.7,36.41,3.47,5.4,.49,blue)
    for(const x of [.13,3.42])box(s*x,2.68,36.09,.16,5.36,.26,gold)
    for(const y of [.43,1.79,3.27,4.92])box(s*1.72,y,36.14,3.54,.13,.23,brass)
  }
  for(const {g,mat,items} of masonry.values()) {
    const m=new T.InstancedMesh(g,mat,items.length)
    for(let j=0;j<items.length;j++) {
      m.setMatrixAt(j,items[j][0]);m.setColorAt(j,items[j][1])
    }
    scene.add(m)
  }
  masonry.clear()
  const fire=new T.PointsMaterial({size:2.02,vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,map:texture(64,64,ctx=>{
      const g=ctx.createRadialGradient(32,32,0,32,32,32)
      g.addColorStop(0,'#fffad0');g.addColorStop(.15,'#ffbf6fc4')
      g.addColorStop(.46,'#ec751b48');g.addColorStop(1,'#ea421100')
      ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
    })})
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(candleLights.flatMap(a=>a.slice(0,3)),3))
  g.setAttribute('color',new T.Float32BufferAttribute(candleLights.flatMap(a=>[a[3],1,1]),3))
  scene.add(new T.Points(g,fire))
  const rays=new T.BufferGeometry(),pos=[],uvs=[],indices=[]
  function shaft(a,b,w,d) {
    const i=pos.length/3
    pos.push(a[0],a[1],a[2]-w,a[0],a[1],a[2]+w,b[0],b[1],b[2]+d,b[0],b[1],b[2]-d)
    uvs.push(0,1,1,1,1,0,0,0)
    indices.push(i,i+1,i+2,i+2,i+3,i)
  }
  for(let z=-20;z<=20;z+=10) {
    shaft([17.58,14.4,z],[-9,.027,z+9],2.64,3.91)
    shaft([17.44,12.6,z-2.18],[-9,.027,z+7.16],.85,1.37)
    shaft([17.49,12.36,z+1.9],[-6,.027,z+10.45],.77,1.12)
  }
  rays.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  rays.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));rays.setIndex(indices)
  const glow=new T.ShaderMaterial({
    side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,transparent:true,
    uniforms:{time:{value:0},brightness:{value:1}},
    vertexShader:`varying vec2 q;
      void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;uniform float time,brightness;
      void main(){
        float a=sin(q.x*3.14159)*smoothstep(.0,.55,q.y)*(1.-smoothstep(.57,1.,q.y));
        a*=.72+.2*sin(q.x*26.+time*.21)+.11*sin(q.x*43.-time*.74);
        gl_FragColor=vec4(.63,.79,1.,a*.19*brightness);
      }`
  })
  scene.add(new T.Mesh(rays,glow))
  const relic=new T.Mesh(gem,new T.MeshBasicMaterial({color:0xffbe66}))
  relic.scale.set(.47,1.1,.47);relic.position.set(0,4.31,-30.88)
  scene.add(relic)
  const shards=new T.BufferGeometry(),dust=new Float32Array(730*3)
  shards.setAttribute('position',new T.BufferAttribute(dust,3).setUsage(T.DynamicDrawUsage))
  const drift=new T.Points(shards,new T.PointsMaterial({
    color:0xffd792,size:.063,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending
  }))
  drift.frustumCulled=false
  scene.add(drift)
  function update(t,stage=0,p,b,fade=0) {
    if(p)floor.uniforms.traveler.value.set(p.x,p.z,1/(1+p.y*1.6))
    else floor.uniforms.traveler.value.set(0,0,0)
    if(b)floor.uniforms.guardian.value.set(b.x,b.z,1-fade)
    const won=stage>=4
    const power=1+stage*.11
    glow.uniforms.time.value=t
    glow.uniforms.brightness.value=power
    floor.uniforms.power.value=power
    roseLight.color.setRGB(power,1+.13*stage,1.14+stage*.05)
    glass.color.setScalar(.84+stage*.11)
    fire.opacity=.79+.044*cos(t*7)+.06*sin(t*4)+stage*.022
    sky.intensity=1.56+stage*.083
    relic.material.color.setHex(won?0x71fffb:0xffbe66)
    relic.rotation.y=t*.91
    relic.position.y=4.44+.14*sin(t*2)+stage*.37
    for(let i=0;i<dust.length/3;i++) {
      dust[i*3]=((i*17.043)%28)-14+.44*sin(i+t*.4)
      dust[i*3+1]=(i*.752+t*(.24+.014*(i%12)))%14
      dust[i*3+2]=(i*37.63%63)-31+.65*cos(i+t*.25)
    }
    shards.attributes.position.needsUpdate=true
  }
  update(0)
  return {update,obstacles}
}
