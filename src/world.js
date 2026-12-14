import * as T from 'three'
import {createWeather} from './weather.js'
import {grove} from './grove.js'
const {sin,cos,PI,hypot}=Math,TAU=PI*2
export const lands=[[0,0,62],[-112,0,36],[112,0,36],[0,112,36]]
export function onLand(x,z){
  return (Math.abs(z)<4.12 && Math.abs(x)<82)||(Math.abs(x)<4.12&&z>0&&z<82)||lands.some(([a,b,r])=>hypot(a-x,b-z)<r-.65)
}
export function zone(x,z){return x<-69?1:x>69?2:z>69?3:0}
function makeMap(n,draw,repeat=true){
  let c=document.createElement('canvas'); c.width=c.height=n
  draw(c.getContext('2d',{willReadFrequently:true}),n)
  let m=new T.CanvasTexture(c)
  if(repeat) m.wrapS=m.wrapT=T.RepeatWrapping
  m.anisotropy=4;m.colorSpace=T.SRGBColorSpace
  return m
}
export function world(scene,lightweight){
  let seed=12426
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const pick=a=>a[Math.floor(rand()*a.length)]
  function noiseMap(n){
    const data=new Uint8Array(n*n)
    for(let i=0;i<data.length;i++) data[i]=rand()*255
    const tex=new T.DataTexture(data,n,n,T.RedFormat)
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
    return tex
  }
  const sky=new T.Mesh(new T.SphereGeometry(460,42,22),new T.ShaderMaterial({
    uniforms:{shower:{value:0},skyTime:{value:0},noiseT:{value:noiseMap(128)},skyPhase:{value:new T.Vector2()},sunDir:{value:new T.Vector3()}},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float skyTime,shower;uniform sampler2D noiseT;uniform vec2 skyPhase;uniform vec3 sunDir;varying vec3 ray;
      float n(vec2 p){return texture2D(noiseT,p/128.).r;}
      float cloud(vec2 p){
        mat2 m=mat2(1.76,1.02,-1.02,1.76);
        float f=n(p)*.5;p=m*p;f+=.25*n(p);p=m*p;f+=.125*n(p);p=m*p;f+=.0625*n(p);
        return f+.035*n(m*p);
      }
      void main(){
        vec3 d=normalize(ray),sun=normalize(sunDir);
        float dusk=skyPhase.x,night=skyPhase.y;
        float h=max(.0,d.y),b=max(0.,dot(sun,d));
        vec3 col=mix(vec3(.69,.87,1.),vec3(.024,.33,.79),smoothstep(.0,.52,h));
        col=mix(col,vec3(.014,.125,.46),smoothstep(.42,1.,h));
        vec2 p=d.xz/(h+.09)*2.65+vec2(skyTime*.022,1.5);
        float f=cloud(p),ff=cloud(p+vec2(.09,-.15));
        float cover=smoothstep(.42,.64,f)*smoothstep(.0,.1,h);
        vec3 clouds=mix(vec3(.4,.68,.94),vec3(1.35,1.28,1.16),clamp(.77+(f-ff)*4.0-(f-.5)*1.85,.0,1.));
        vec3 twilight=mix(vec3(1.,.36,.145),vec3(.18,.07,.255),smoothstep(.01,.56,h));
        twilight=mix(twilight,vec3(.026,.016,.12),smoothstep(.51,.97,h));
        vec3 midnight=mix(vec3(.065,.093,.223),vec3(.002,.004,.039),smoothstep(-.07,.53,h));
        vec2 sphere=d.xz/(1.+d.y+.01);
        vec2 cell=sphere*280.;
        float pin=n(floor(cell)+.5);
        float star=step(.977,pin)*(1.-smoothstep(.0,.2,length(fract(cell)-.5)));
        float twinkle=.72+.28*sin(pin*1283.+skyTime*2.5);
        midnight+=vec3(.61,.84,1.)*star*twinkle*smoothstep(0.,.23,h);
        col=mix(mix(col,twilight,dusk),midnight,night);
        clouds=mix(clouds,mix(vec3(.34,.126,.166),vec3(1.6,.66,.23),clamp(.53+(f-ff)*2.8-.85*(f-.48),0.,1.)),dusk);
        clouds=mix(clouds,vec3(.048,.079,.18)*(.83+(f-ff)*1.25),night);
        col=mix(col,clouds,cover*(1.-.58*night));
        vec3 beam=mix(mix(vec3(1.,.78,.45),vec3(1.,.425,.14),dusk),vec3(.16,.26,.5),night);
        col+=beam*(.36*pow(b,6.)+1.22*pow(b,44.)+4.0*pow(b,280.)+5.*smoothstep(.9992,.9994,b))*(1.-.85*night);
        col+=vec3(.63,.78,1.)*night*smoothstep(.9987,.9989,b);
        if(d.y<.0){
          vec2 below=(cameraPosition.xz+d.xz*(cameraPosition.y+55.)/max(.026,-d.y))*.021+vec2(skyTime*.03,0.);
          float banks=cloud(below);
          float slope=cloud(below+vec2(.09,-.12))-banks;
          vec3 tint=mix(mix(vec3(.34,.64,.84),vec3(.52,.27,.3),dusk),vec3(.028,.057,.145),night);
          vec3 silver=mix(mix(vec3(1.,1.,1.),vec3(1.,.63,.39),dusk),vec3(.15,.24,.37),night);
          vec3 sea=mix(tint,silver,clamp(smoothstep(.24,.68,banks)+slope*1.7,0.,1.));
          col=mix(col,sea,smoothstep(.0,.35,-d.y));
        }
        // A folded skyline with a separate sunlit snow line and a lower bank of mist.
        if(abs(d.y)<.36){
          vec2 horizon=normalize(d.xz);
          float dip=cameraPosition.y*.0011;
          for(int i=0;i<2;i++){
            float layer=float(i);
            vec2 foot=horizon*(8.0+layer*5.)+cameraPosition.xz*.016+layer*53.;
            float ridge=abs(.5-cloud(foot*1.3))*1.2+.075*cloud(foot*6.);
            float gh=d.y+dip*(1.+layer*.45)+layer*.072;
            float cut=ridge-gh;
            float edge=smoothstep(-.002,.003,cut);
            float mist=smoothstep(-.09,.06,gh);
            float fold=cloud(foot*3.+gh*vec2(1.1,2.6));
            float snow=smoothstep(.12,.2,gh+.12*(fold-.45)-cut*.27);
            vec3 rock=mix(vec3(.21,.43,.635),vec3(.62,.81,.93),fold+.21*layer);
            rock=mix(rock,vec3(.95,1.,1.),snow);
            rock=mix(rock,mix(vec3(.24,.155,.32),vec3(1.,.664,.49),snow*.6+fold*.38),dusk);
            rock=mix(rock,mix(vec3(.022,.044,.095),vec3(.16,.24,.37),snow*.72+fold*.28),night);
            col=mix(col,rock,edge*mist*(.67+.15*layer)*(1.-smoothstep(.305,.36,abs(d.y))));
          }
        }
        if(shower>.001){
          vec3 low=mix(vec3(.44,.59,.72),vec3(.92,.48,.25),dusk);
          vec3 high=mix(vec3(.06,.135,.25),vec3(.089,.073,.17),dusk);
          vec3 bank=mix(low,high,smoothstep(.005,.43,h+(f-.48)*.47));
          bank=mix(bank,vec3(.03,.055,.123)*(1.3-h),night);
          col=mix(col,bank*clamp(.95+2.3*(ff-f),.58,1.3),shower*.81);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-10;scene.add(sky)
  const light=new T.DirectionalLight(0xffe0ae,3.15)
  light.castShadow=true
  light.shadow.mapSize.setScalar(lightweight?1024:2048)
  Object.assign(light.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:165})
  light.shadow.bias=-.00026;light.shadow.normalBias=.032;light.shadow.radius=2
  light.shadow.intensity=.94
  const ambient=new T.HemisphereLight(0xe6f4ff,0xa6b4ec,1.42)
  scene.add(light,light.target,ambient)
  let fill=new T.DirectionalLight(0xb5e2ff,.65);fill.position.set(-10,10,22);scene.add(fill)
  scene.fog=new T.FogExp2(0xb3ddf2,.0082)
  const weather=createWeather(scene,sky,lightweight)
  const batches=new Map(),dummy=new T.Object3D(),rgb=new T.Color(),obs=[]
  const basic=new T.MeshLambertMaterial({flatShading:true}),solid=new T.MeshBasicMaterial()
  const block=new T.BoxGeometry(),rod=new T.CylinderGeometry(.72,1,1,7),stone=new T.DodecahedronGeometry(1),cone=new T.ConeGeometry(1,1,9)
  function put(geo,x,y,z,sx,sy,sz,colour,rx=0,ry=0,rz=0,mat=basic,shadow=true){
    let key=geo.id+'-'+mat.id+'-'+shadow
    if(!batches.has(key))batches.set(key,{geo,mat,shadow,list:[]})
    dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz)
    dummy.rotation.set(rx,ry,rz);dummy.updateMatrix()
    batches.get(key).list.push([dummy.matrix.clone(),new T.Color(colour)])
  }
  function connect(a,b,r,col){
    let p=new T.Vector3(...a),q=new T.Vector3(...b)
    let dist=p.distanceTo(q)
    let rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),q.clone().sub(p).normalize()))
    p.lerp(q,.5)
    put(rod,p.x,p.y,p.z,r,dist,r,col,rot.x,rot.y,rot.z)
  }
  function add(g,m,x,y,z){
    const obj=new T.Mesh(g,m);obj.position.set(x,y,z);obj.receiveShadow=true;scene.add(obj);return obj
  }
  const grassMap=makeMap(256,(c,n)=>{
    c.fillStyle='#70ab62';c.fillRect(0,0,n,n)
    for(let i=0;i<6000;i++){
      c.fillStyle=pick(['#c6e16942','#bada6144','#377c5344','#08464622'])
      c.fillRect(rand()*n,rand()*n,rand()*7+2,rand()*4+1)
    }
  })
  const pathMap=makeMap(512,(c,n)=>{
    c.fillStyle='#827979';c.fillRect(0,0,n,n)
    for(let j=0;j<8;j++)for(let i=-1;i<4;i++){
      let x=(i+(j%2)*.5)*128,y=j*64
      c.fillStyle='#afa095';c.fillRect(x+.7,y+.7,127,63)
      c.fillStyle='#f7ecd6';c.fillRect(x+1.5,y+1.5,125,61)
      let grad=c.createLinearGradient(x,y,x+20,y+64)
      grad.addColorStop(0,pick(['#ece2d3','#d5cdbf','#dbd2c6','#ddd4c3']))
      grad.addColorStop(1,pick(['#d0c5b6','#c1b6b2','#bbada6','#c8bdb4']))
      c.fillStyle=grad;c.fillRect(x+2.8,y+2.8,123.6,59.5)
    }
    c.save()
    c.globalCompositeOperation='multiply'
    for(let i=0;i<360;i++){
      const px=rand()*n,py=rand()*n,r=rand()*23+3
      const pool=c.createRadialGradient(px,py,0,px,py,r)
      pool.addColorStop(0,pick(['#5447481b','#49383120','#78747719']))
      pool.addColorStop(1,'#64584a00')
      c.fillStyle=pool;c.fillRect(px-r,py-r,2*r,2*r)
    }
    for(let i=0;i<100;i++){
      let x=rand()*512,y=64*Math.floor(rand()*9)
      c.lineWidth=.7+rand()*.65;c.strokeStyle='#46292140'
      c.beginPath();c.moveTo(x,y)
      const dir=rand()>.5?-1:1
      for(let m=0;m<3+4*rand();m++){
        x+=rand()*12-6;y+=dir*rand()*8
        c.lineTo(x,y)
      }
      c.stroke()
    }
    c.restore()
    let im=c.getImageData(0,0,n,n)
    for(let i=0;i<im.data.length;i+=4){
      let v=(rand()-.5)*23
      for(let j=0;j<3;j++)im.data[i+j]+=v
    }
    c.putImageData(im,0,0)
  })
  // Generate a relief channel from the same stones, using the joints for deep grooves.
  const relief=pathMap.clone()
  relief.colorSpace=T.NoColorSpace
  relief.needsUpdate=true
  function floor(g,map,scale,colour,x,y,z){
    const attr=g.attributes.uv,pos=g.attributes.position
    for(let i=0;i<attr.count;i++)attr.setXY(i,(pos.getX(i)+x)/scale,(pos.getY(i)-z)/scale)
    const mat=map===pathMap?new T.MeshStandardMaterial({color:colour,map,bumpMap:relief,bumpScale:.026,roughness:.58}):new T.MeshLambertMaterial({color:colour,map})
    const tile=add(g,mat,x,y,z)
    tile.rotation.x=-PI/2
    if(map===pathMap)weather.pave(tile)
  }
  function disk(x,z,y,a,b,col,n=96){
    const shape=add(new T.RingGeometry(a,b,n),new T.MeshLambertMaterial({color:col,side:T.DoubleSide}),x,y,z)
    shape.rotation.x=-PI/2
  }
  function road(x,z,w,d,flip=false){
    floor(new T.PlaneGeometry(w,d),pathMap,6,0xffffff,x,flip?.014:.01,z)
    const run=flip?w:d
    for(let s of [-1,1]){
      for(let [inset,width,c] of [[.18,.36,0x67717b],[.42,.075,0xefbc56],[.63,.09,0x756a63],[.76,.034,0xe7b15c]]){
        const a=s*((flip?d:w)/2-inset)
        put(block,x+(flip?0:a),.018,z+(flip?a:0),flip?run:width,.022,flip?width:run,c,0,0,0,basic,false)
      }
      for(let j=-run/2+1;j<run/2;j+=2){
        const a=s*((flip?d:w)/2-.18)
        put(block,x+(flip?j:a),.036,z+(flip?a:j),.17,.012,.17,0xffd47a,0,PI/4,0,basic,false)
      }
    }
  }
  const types=[0xffffff,0xa6ca96,0x63c1df,0x8b789f]
  function island(x,z,r,i){
    floor(new T.CircleGeometry(r,112),grassMap,4,types[i],x,-.01,z)
    add(new T.CylinderGeometry(r,r*.78,13,64),new T.MeshLambertMaterial({color:0x61596a}),x,-6.57,z)
    for(let j=0;j<r*1.5;j++){
      let a=TAU*j/(r*1.5)
      const q=3+rand()*5
      put(stone,x+(r-3)*cos(a),-q*1.32,z+(r-3)*sin(a),q,q*1.35,q,pick([0x746c78,0x585461,0x656177]),.08,a,.16,basic,false)
    }
    if(i===0)return
    floor(new T.CircleGeometry(16,80),pathMap,5,[0,0xe3cda3,0xb2e2ee,0x817892][i],x,.015,z)
    for(let j of [4,5,12.8,14,15.5])disk(x,z,.026,j,j+.08,0xd69a44)
    for(let j=0;j<16;j++){
      let a=j*TAU/16,bx=x+cos(a)*23,bz=z+sin(a)*23
      if(Math.abs(bx)<6 || Math.abs(bz)<6)continue
      let h=(i===3?11:4)+rand()*8,c=[0,0xfbe1ad,0xc6eaee,0x423854][i]
      for(let [y,w,d,col] of [[.32,2.4,.64,c],[.76,1.9,.36,0xf2bf5e],[h/2,1.42,h,c],[h-.25,1.85,.44,0xdca052],[h+.25,2.1,.48,c]]){
        put(block,bx,y,bz,w,d,w,col,0,-a)
      }
      if(i===3)put(cone,bx,h+3,bz,1.1,5.3,1.1,0x6e4a80)
      put(stone,bx,h+1.38,bz,.4,1.08,.4,i===3?0xff5080:0x70fff8,0,a,0,solid)
      obs.push({x:bx,z:bz,r:1.43})
    }
  }
  lands.forEach(([x,z,r],i)=>island(x,z,r,i))
  road(0,31,8.6,162);road(0,0,224,8.6,true)
  floor(new T.CircleGeometry(10.8,80),pathMap,5,0xeae1d6,0,.05,0)
  for(let i of [3.2,3.38,8,9.6,10.5])disk(0,0,.06,i,i+.1,0xb38646)
  for(let i=0;i<32;i++){
    let a=TAU*i/32
    put(block,9*cos(a),.067,9*sin(a),.6,.01,.6,0x877569,0,-a+PI/4,0,basic,false)
  }
  for(let [dx,dz] of [[1,0],[-1,0],[0,1]]){
    put(block,dx*69,-1,dz*69,dx?19:9,1.98,dx?9:19,0x90959d)
    for(let side of [-1,1])for(let k=59;k<80;k+=4){
      let x=dx*k+dz*side*4.4,z=dz*k+dx*side*4.4
      put(block,x,.53,z,.75,1.1,.75,0xe6d8c2)
      put(block,x,1.12,z,.86,.16,.86,0xd8a559)
      if(k<79)for(let y of [.26,.91])put(block,x+dx*2,y,z+dz*2,dx?4:.18,.19,dx?.18:4,0xffe2ad)
    }
  }
  // Hierarchical branch fans beneath textured sprays of leaves.
  const leaves=makeMap(256,c=>{
    for(let i=0;i<202;i++){
      let a=rand()*TAU,r=Math.sqrt(rand())*105
      c.save();c.translate(128+cos(a)*r,128+sin(a)*r);c.rotate(rand()*PI);c.scale(1.2+rand()*.65,1+rand()*.5)
      c.fillStyle=pick(['#ffffff','#ffcb88','#ffeeb9','#e1bc8f'])
      c.beginPath();c.moveTo(-10,0);c.lineTo(-5,-3);c.lineTo(-6,-6);c.lineTo(0,-4)
      c.lineTo(4,-7);c.lineTo(5,-3);c.lineTo(11,0);c.lineTo(4,3);c.lineTo(2,7)
      c.lineTo(-1,4);c.lineTo(-6,6);c.lineTo(-5,2);c.closePath();c.fill()
      c.fillStyle='#ffefbc88';c.fillRect(-9,-.38,16,.76)
      c.restore()
    }
  },false)
  const wind={value:0}
  const sprays=new T.MeshLambertMaterial({map:leaves,alphaTest:.41,side:T.DoubleSide})
  sprays.onBeforeCompile=shader=>{
    shader.uniforms.breeze=wind
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 at=instanceMatrix[3].xyz;
      transformed.x+=.046*sin(at.x*1.25+at.z*.79+breeze*2.4+position.y);
      transformed.y+=.058*(1.+position.x)*sin(at.z*3.+breeze*3.2+2.2*position.x);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*.19;
      #include <opaque_fragment>
    `)
  }
  const sheet=new T.PlaneGeometry(),wood=0x664638
  const trees=[]
  function tree(x,z,h,kind=0){
    trees.push({x,z,h,kind})
    const colors=[[0xff9a16,0xffbc18,0xf47b10,0xffdc38],[0x52ae86,0x8ac245,0xb2d54c],[0xf1958d,0xffaea7,0xf98f68],[0xb64254,0xee6430,0xcf5652]][kind]
    const base=[x+.05*h,h*.38,z+.025*h]
    connect([x,0,z],base,h*.055,wood)
    for(let j=0;j<7;j++){
      let a=j*2.41+rand()*.4,d=h*(.14+.14*rand())*(j===6?0:1)
      let b=[x+cos(a)*d*.72,h*(.46+.025*j),z+sin(a)*d*.72]
      let p=[x+cos(a)*d,h*(.55+j*.053),z+sin(a)*d]
      connect(base,b,h*.024,wood);connect(b,p,h*.014,wood)
      let r=h*(.16+rand()*.093)
      put(stone,...p,r*.46,r*.31,r*.49,pick(colors),.28,a,.04,basic,true)
      for(let k=0;k<29;k++){
        let u=rand()*TAU,v=rand()*PI
        let f=r*(.84+.51*rand())
        put(sheet,p[0]+sin(u)*sin(v)*r*.86,p[1]+cos(v)*r*.56,p[2]+cos(u)*sin(v)*r*.86,f,f*.94,1,pick(colors),rand()*2-1,u,rand()*PI,sprays,false)
      }
    }
    obs.push({x,z,r:.055*h+.24})
  }
  for(let s of [-1,1]){
    for(let [d,z,h,k] of [[7.7,17,9.5,0],[11.7,8,8,1],[6.9,-8,7.5,0],[13,-17,11,0],[18,20,12,1],[8,33,11,0],[20,40,14,1],[9,46,7,0],[15,-29,8,1]]){
      tree(s*d,z+rand()*2,h*(.91+rand()*.18),k)
    }
    for(let j=0;j<8;j++) tree(s*(88+rand()*45),(j%2?1:-1)*(12+rand()*11),6+rand()*6,s===1?2:1)
    for(let j=0;j<5;j++)tree(s*(13+rand()*9),90+rand()*45,9+rand()*4,3)
  }
  grove(scene,trees,wind,lightweight)
  const lamps=[]
  // Gold lantern posts define the route at ground level.
  for(let s of [-1,1])for(let j of [-26,-14,11,21,32,45,58]){
    let x=4.73*s
    lamps.push([x,j])
    for(let [y,r,h,c] of [[.26,.29,.52,0xe6cfb3],[.58,.22,.23,0xb78039],[1.52,.086,1.9,0x3f3c44],[2.48,.25,.17,0xd59a39],[2.9,.21,.7,0xffeb92],[3.29,.29,.13,0xbd7832]]){
      put(rod,x,y,j,r,h,r,c,0,0,0,y===2.9?solid:basic)
    }
    put(cone,x,3.62,j,.32,.6,.32,0x343753)
    put(stone,x,3.95,j,.08,.2,.08,0xeebb51)
    for(let a=0;a<4;a++) put(rod,x+.2*sin(a*PI/2),2.9,j+.2*cos(a*PI/2),.021,.81,.021,0x7b562c)
    obs.push({x,z:j,r:.5})
  }
  const meadow=new T.BufferGeometry(),verts=[],cols=[]
  for(let i=0;i<(lightweight?7000:13000);i++){
    let x=rand()*47-23.5,z=rand()*77-30
    if(Math.abs(x)<4.37||Math.abs(z)<4.4||hypot(x,z)<10.9)continue
    if(i%13===0){
      let r=.19+rand()*.43
      put(stone,x,.14,z,r,r*.77,r,pick([0x45764b,0x728c44,0xa5b536]),.1,x,0,basic,false)
    }
    if(i%5===0)put(stone,x,.17+rand()*.3,z,.085,.075,.085,pick([0xffcc32,0xffeeae,0xff9360,0xfeeee9,0x9485db]),rand(),x,0,basic,false)
    for(let j=0;j<4;j++){
      let u=x+rand()*.25,v=z+rand()*.25,h=.15+rand()*.33
      verts.push(u-.037,0,v,u+.04,0,v+.03,u+rand()*.23-.06,h,v+rand()*.17)
      rgb.set(pick([0x95c44c,0xc9d745,0x85b85c,0x88b359]))
      cols.push(.045,.17,.05,.06,.23,.08,rgb.r,rgb.g,rgb.b)
    }
  }
  meadow.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  meadow.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  const meadowMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  add(meadow,meadowMaterial,0,0,0)
  const leaf=new T.CircleGeometry(.5,5)
  for(let i=0;i<550;i++)put(leaf,(rand()-.5)*8.4,.043+rand()*.002,5+rand()*30,.06+rand()*.12,.035+rand()*.055,1,pick([0xef9623,0xeabe40,0xd47417]),-PI/2,0,rand()*TAU,basic,false)
  // Floating crags and distant shrines emerge above the cloud layer.
  for(let j=0;j<23;j++){
    let a=TAU*j/23,d=317+rand()*72,h=rand()*54-17,x=d*cos(a),z=d*sin(a),s=4+rand()*13
    if(h<20&&Math.abs(x)<20&&z>0)continue
    if(h<20&&Math.abs(z)<20)continue
    for(let k=0;k<7;k++)put(stone,x+cos(k)*s*.47,h-s*.7-rand()*s,z+sin(k)*s*.47,.56*s,s*(.76+rand()*.6),.54*s,0x645875,.17,k,.08,basic,false)
    put(stone,x,h-s*.36,z,s*1.16,s*.4,s*1.18,0x598453,.04,a,.05,basic,false)
    for(let v=0;v<6;v++){
      const height=(.28+rand()*.46)*s
      put(cone,x+.62*s*sin(v),h+height*.38,z+.53*s*cos(v),s*.17,height,s*.17,0x326159,0,a,0,basic,false)
    }
  }
  for(const {geo,mat,shadow,list} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,list.length)
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
    mesh.castShadow=shadow;mesh.receiveShadow=true;scene.add(mesh)
  }
  batches.clear()
  const shade=makeMap(64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'#171223c0');g.addColorStop(.45,'#21142e8b');g.addColorStop(1,'#271b3d00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  },false)
  const shadowMaterial=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
  const shadow=add(new T.PlaneGeometry(1.36,.99),shadowMaterial,0,.09,0)
  shadow.rotation.x=-PI/2
  const petals=new T.InstancedMesh(leaf,new T.MeshBasicMaterial({side:T.DoubleSide}),155)
  const specs=Array.from({length:petals.count},(_,i)=>{
    petals.setColorAt(i,new T.Color(pick([0xffbd1d,0xffec8f,0xff8c14,0xffdc72])))
    return [rand()*47,rand()*13,rand()*55,rand()+.6]
  })
  petals.frustumCulled=false;scene.add(petals)
  const flock=new T.Group();scene.add(flock)
  const wing=new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.61,.15,-.14,1,.02,.15,0,0,0,1,.02,.15,.42,.02,.19],3))
  let feather=new T.MeshBasicMaterial({color:0x323548,side:T.DoubleSide})
  for(let i=0;i<13;i++){
    let bird=new T.Group();flock.add(bird)
    bird.position.set(i*1.6,rand()*3+i*.5,rand()*7)
    for(let s of [-1,1]){
      const w=new T.Mesh(wing,feather);w.scale.x=s;bird.add(w)
    }
  }
  const radiance=makeMap(128,c=>{
    const gradient=c.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0,'#ffedacff');gradient.addColorStop(.13,'#ffbe56aa')
    gradient.addColorStop(.44,'#ff942b44');gradient.addColorStop(1,'#ff872300')
    c.fillStyle=gradient;c.fillRect(0,0,128,128)
  },false)
  const glimmer=new T.SpriteMaterial({map:radiance,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const pool=new T.MeshBasicMaterial({map:radiance,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const plane=new T.PlaneGeometry(12,12)
  const lampsGroup=new T.Group()
  for(const [x,z] of lamps){
    const lamp=new T.Sprite(glimmer),patch=new T.Mesh(plane,pool)
    lamp.position.set(x,2.9,z);lamp.scale.set(2.7,3.2,1)
    patch.rotation.x=-PI/2;patch.position.set(x,.078,z)
    lampsGroup.add(lamp,patch)
  }
  scene.add(lampsGroup)
  const skyU=sky.material.uniforms
  const palettes=[
    [0xffe0ae,0xffa24d,0x97baff],[0xe6f4ff,0xffc7be,0x728de2],
    [0xa6b4ec,0xa782bf,0x505a95],[0xb5e2ff,0xead4ff,0xb4d8ff],
    [0xb3ddf2,0xf4a57e,0x283765]
  ].map(row=>row.map(c=>new T.Color(c)))
  const targets=[light.color,ambient.color,ambient.groundColor,fill.color,scene.fog.color]
  const smooth=T.MathUtils.smoothstep
  const direction=new T.Vector3()
  const dayTime={dawn:.14,dusk:.448,night:.7}
  const anchor=new T.Vector3(),sunset=new T.Color(0xff9670),embers=new T.Color(0x9c3857)
  const overcast=new T.Color(0xb5cef2),mist=new T.Color(0x8599b2)
  return {obs,light,weather,get night(){return skyU.skyPhase.value.y},update(t,player,camera,period='auto',ground=0,eclipse=0,climate='auto',subject=player){
    const rain=weather.update(t,climate)
    wind.value=t
    sky.position.copy(camera.position);sky.material.uniforms.skyTime.value=t
    const x=Math.round(subject.x/5)*5,z=Math.round(subject.z/5)*5
    const phase=dayTime[period]??((t/660+.14)%1)
    const elevation=sin(phase*TAU)
    const night=Math.max(.82*eclipse,1-smooth(elevation,-.34,.18))
    const dusk=Math.max(eclipse,1-smooth(Math.abs(elevation),.33,.79))
    const lampsOn=Math.min(1,night+dusk*.45+rain*.66)
    targets.forEach((out,i)=>out.copy(palettes[i][0]).lerp(palettes[i][1],dusk).lerp(palettes[i][2],night))
    if(eclipse){
      light.color.lerp(sunset,eclipse*.86)
      scene.fog.color.lerp(embers,eclipse*.64)
    }
    light.intensity=3.35-1.93*night-.41*dusk+.73*eclipse
    ambient.intensity=1.24-.49*night-.29*dusk*(1-night)
    fill.intensity=.65-.22*night
    if(rain>0){
      light.color.lerp(overcast,.46*rain)
      light.intensity*=1-.46*rain
      ambient.color.lerp(overcast,.38*rain*(1-night))
      scene.fog.color.lerp(mist,.55*rain*(1-night))
    }
    direction.set(1.15*cos(phase*TAU),.15+Math.abs(elevation)*.82,-.48)
    skyU.sunDir.value.copy(direction)
    skyU.skyPhase.value.set(dusk,night)
    direction.y=Math.max(.38,direction.y)
    scene.fog.density=.0064+.003*rain-.0019*smooth(player.y,4,42)
    const y=Math.round(subject.y/5)*5
    light.position.copy(direction.normalize().multiplyScalar(83)).add(anchor.set(x,y,z))
    light.target.position.set(x,y,z)
    meadowMaterial.color.setRGB(1-.73*night-.2*dusk,1-.77*night-.44*dusk,1-.55*night-.3*dusk)
    lampsGroup.visible=lampsOn>.01
    glimmer.opacity=lampsOn*(.85+.043*sin(6*t)+.03*cos(11*t))
    pool.opacity=lampsOn*.59
    shadow.visible=ground!==null&&player.y-ground<8
    shadow.position.set(player.x,ground+.087,player.z)
    shadowMaterial.opacity=1/(1+Math.abs(player.y-ground)*1.7)
    specs.forEach(([a,b,c,f],i)=>{
      dummy.position.set((a+t*f*1.28)%47-23.5,13-(b+t*.82*f)%13,c-19+sin(t+a)*1.4)
      dummy.rotation.set(t*f,b+t*1.2,t+a)
      if(camera.fov<55&&dummy.position.distanceToSquared(camera.position)<2.56)dummy.scale.setScalar(0)
      else dummy.scale.set(.126*f,.052*f,.023)
      dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix)
    })
    petals.instanceMatrix.needsUpdate=true
    flock.position.set(sin(t*.091-.65)*48-8,16+3*sin(.1*t),-28+cos(.091*t)*13)
    flock.children.forEach((b,i)=>{b.rotation.y=-1.15+.2*sin(t+i);b.children.forEach((w,k)=>w.rotation.z=(k?1:-1)*(.25+.52*sin(5*t+i)))})
  }}
}
