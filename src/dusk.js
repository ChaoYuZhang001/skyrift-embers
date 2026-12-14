import * as T from 'three'

const {sin,cos,PI,exp,min,max,abs}=Math
const tau=2*PI
const stone=0x211e39, slate=0x3a3457, rim=0x675174, midnight=0x100f22
const gold=0xe6a648, bright=0xffdc8a, bronze=0x9b522c, garnet=0xa01b42
const opal=0xff4761, magenta=0xdd2e70, linen=0xffefae
const V=(x,y,z)=>new T.Vector3(x,y,z)
const sides=[-1,1]
const bound=x=>max(0,min(1,x))
const suits=new WeakMap()

// Surface batches are built only for the boss. No shared source geometry is mutated.
class Cast {
  pos=[]
  rgb=[]
  index=[]
  color=new T.Color()
  point(x,y,z,c,k=1){
    this.color.setHex(c)
    this.pos.push(x,y,z)
    this.rgb.push(this.color.r*k,this.color.g*k,this.color.b*k)
  }
  join(n,open=false){
    const base=this.pos.length/3-2*n
    for(let j=0;j<n-(open?1:0);j++){
      const a=base+j,b=base+(j+1)%n
      this.index.push(a,b,b+n,a,b+n,a+n)
    }
  }
  shell(c,rows,n=14){
    rows.forEach(([y,w,d,x=0,z=0,l=1,bevel=0],i)=>{
      for(let k=0;k<n;k++){
        const a=tau*k/n
        this.point(x+w*sin(a),y+bevel*cos(a),z+d*cos(a),c,l*(.88+.12*cos(a)))
      }
      if(i)this.join(n)
    })
  }
  jewel(x,y,z,r,h,c=opal){
    this.shell(bronze,[[y-h,0,0,x,z],[y,r,r*.57,x,z],[y+h,0,0,x,z]],6)
    this.shell(c,[[y-h*.79,0,0,x,z],[y,r*.71,r*.91,x,z,1.64],[y+h*.8,0,0,x,z]],5)
  }
  // Relief ribbon following a polyline in local XY, with a separate raised ridge.
  edge(c,path,depth=.65){
    const n=6
    for(let i=0;i<path.length;i++){
      const [x,y,z,r,k=1]=path[i], p=path[max(0,i-1)],q=path[min(path.length-1,i+1)]
      const dx=q[0]-p[0],dy=q[1]-p[1],s=1/(Math.hypot(dx,dy)||1)
      for(let j=0;j<n;j++){
        const a=j*tau/n,w=r*cos(a)
        this.point(x-dy*w*s,y+dx*w*s,z+r*depth*sin(a),c,k*(.78+.22*sin(a)))
      }
      if(i)this.join(n)
    }
  }
  wire(c,p,r=.007){this.edge(c,p.map(([x,y,z])=>[x,y,z,r]),.88)}
  ring(c,x,y,z,r,w,n=40){
    this.wire(c,Array.from({length:n+1},(_,j)=>[x+r*sin(tau*j/n),y+r*cos(tau*j/n),z]),w)
  }
  mesh(parent,material,name){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    parent.add(mesh)
    return mesh
  }
}

function mask(parent,metal,light){
  const face=new Cast(), carvings=new Cast(), sockets=new Cast()
  // Vary the depth continuously across the forehead, eye hollows, nose, lips and chin.
  const sections=[
    [-.337,.018,.558],[-.307,.094,.621],[-.243,.16,.626],[-.169,.208,.628],
    [-.096,.253,.634],[.022,.27,.642],[.108,.257,.644],[.217,.236,.622],
    [.311,.174,.57],[.374,.058,.517],[.386,.001,.478]
  ]
  const gaussian=(u,s)=>exp(-((u/s)**2))
  function height(x,y,center){
    const a=abs(x)
    const cheek=.032*gaussian(a-.147,.073)*gaussian(y+.067,.066)
    const nose=.065*gaussian(x,.035)*gaussian(y+.016,.151)+.043*gaussian(x,.043)*gaussian(y+.093,.026)
    const brow=.033*gaussian(y-.099-.24*a,.041)*gaussian(a-.104,.12)
    const hollow=.063*gaussian(y-.02-.22*a,.044)*gaussian(a-.127,.098)
    const lips=.02*gaussian(x,.085)*gaussian(y+.169,.033)
    return center-.9*x*x+cheek+nose+brow-hollow+lips
  }
  const n=53
  for(let i=0;i<=62;i++){
    const y=-.337+i*.723/62
    const upper=sections.findIndex((s,k)=>k>0&&s[0]>=y-.00001)
    const a=sections[upper-1],b=sections[upper],q=(y-a[0])/(b[0]-a[0])
    const width=a[1]+(b[1]-a[1])*q, center=a[2]+(b[2]-a[2])*q
    for(let k=0;k<n;k++){
      const u=2*k/(n-1)-1,x=width*u,z=height(x,y,center)-.077*u**8
      const cavity=gaussian(y-.02-.22*abs(x),.057)*gaussian(abs(x)-.127,.098)
      const patina=.96+.047*sin(x*97+y*67)*sin(y*133)-.3*u*u-.43*cavity
      face.point(x,y,z,gold,patina)
    }
    if(i)face.join(n,true)
  }
  face.shell(stone,[[-.347,.024,.065,0,.434],[-.278,.16,.162,0,.41],[-.06,.269,.229,0,.352],
    [.104,.285,.237,0,.344],[.287,.246,.194,0,.312],[.388,.104,.128,0,.289],[.41,0,0,0,.29]],26)
  const eyes=[]
  for(const s of sides){
    const ridge=(c,path,d)=>carvings.edge(c,path.map(([x,...q])=>[x*s,...q]),d)
    const line=(c,path,r)=>carvings.wire(c,path.map(([x,y,z])=>[s*x,y,z]),r)
    sockets.edge(midnight,[[s*.018,.016,.646,.004],[s*.067,.024,.638,.031],[s*.135,.044,.618,.054],
      [s*.197,.063,.594,.041],[s*.236,.084,.553,.003]],.38)
    const slit=new Cast()
    slit.edge(linen,[[-.094,-.023,.021,.001],[-.045,-.015,.017,.011],[0,0,0,.021],[.048,.011,-.018,.013],[.098,.032,-.05,.001]])
    slit.edge(0xffffff,[[0,-.034,.012,.001],[0,.001,.014,.009],[0,.036,.012,.001]])
    const eye=slit.mesh(parent,light,'Dusk eye')
    eye.position.set(s*.125,.043,.646)
    eye.scale.x=s
    eyes.push(eye)
    ridge(bright,[[.026,.046,.668,.005],[.087,.085,.659,.021],[.156,.107,.641,.033],[.242,.132,.567,.025],[.31,.217,.474,.002]])
    ridge(bronze,[[.023,.001,.659,.002],[.122,-.012,.651,.013],[.186,.011,.625,.016],[.25,.081,.549,.002]])
    ridge(stone,[[.231,.074,.559,.004],[.177,-.013,.642,.012],[.143,-.087,.644,.014],[.142,-.167,.616,.006],[.081,-.269,.625,.001]])
    line(bright,[[.228,.027,.602],[.17,-.06,.652],[.167,-.126,.631],[.16,-.163,.619]],.005)
    ridge(rim,[[.261,.032,.496,.012],[.235,-.081,.554,.036],[.197,-.189,.565,.031],[.077,-.313,.579,.008]])
    ridge(bright,[[.284,.03,.478,.008],[.248,-.087,.563,.013],[.212,-.184,.584,.017],[.152,-.244,.598,.008],[.065,-.317,.602,.003]])
    ridge(midnight,[[.016,-.112,.704,.001],[.036,-.106,.687,.007],[.053,-.113,.666,.003]])
    ridge(bronze,[[0,-.164,.664,.005],[.025,-.159,.658,.012],[.065,-.171,.645,.006],[.093,-.178,.629,.001]])
    ridge(midnight,[[0,-.173,.662,.005],[.038,-.172,.661,.004],[.085,-.178,.632,.001]])
    ridge(bright,[[0,-.186,.66,.006],[.045,-.183,.65,.005],[.079,-.179,.633,.001]])
    line(bronze,[[.023,-.212,.64],[.023,-.278,.627],[.007,-.306,.621]],.004)
    line(bronze,[[.04,.086,.68],[.087,.161,.668],[.16,.205,.617],[.187,.229,.568]],.008)
    line(bright,[[.053,.102,.678],[.091,.174,.668],[.16,.215,.617]],.005)
    carvings.jewel(s*.172,-.079,.649,.015,.031,garnet)
    for(let j=0;j<6;j++){
      const r=.0048+j*.0004
      carvings.jewel(s*(.092+.015*j),.137+.009*j,.666-.009*j,r,r*1.4,bright)
    }
    ridge(stone,[[.174,.152,.563,.008],[.213,.288,.516,.062],[.294,.409,.391,.051],[.342,.637,.276,.001]])
    ridge(gold,[[.167,.157,.571,.006],[.202,.283,.562,.018],[.286,.419,.422,.019],[.342,.64,.276,.001]])
    for(let j=0;j<3;j++){
      const h=.12*j
      ridge(j%2?slate:stone,[[.213,h-.104,.428,.018],[.313,h-.03,.402,.069],[.43,h+.043,.316,.056],[.568,h+.17,.157,.002]])
      ridge(gold,[[.231,h-.103,.477,.003],[.317,h-.044,.461,.011],[.434,h+.037,.354,.009],[.568,h+.17,.157,.001]])
    }
    carvings.ring(gold,s*.305,.024,.483,.065,.009,24)
    carvings.jewel(s*.305,.024,.498,.039,.054)
    line(bright,[[.305,-.03,.483],[.305,-.174,.474],[.308,-.242,.475]],.005)
    carvings.jewel(s*.308,-.229,.475,.032,.082)
  }
  carvings.edge(stone,[[0,.107,.685,.005],[0,.22,.643,.071],[0,.383,.57,.091],[0,.579,.406,.002]])
  carvings.jewel(0,.266,.681,.057,.146)
  carvings.jewel(0,.444,.545,.031,.103,bright)
  carvings.jewel(0,-.268,.636,.017,.044,stone)
  face.mesh(parent,metal,'Gilded funerary mask')
  carvings.mesh(parent,metal,'Crown and inlay')
  sockets.mesh(parent,metal,'Obsidian sockets')
  return eyes
}

function shoulder(root,metal,light){
  const shell=new Cast(),arm=new Cast(),hand=new Cast(),digits=new Cast(),sigil=new Cast()
  shell.shell(stone,[[-.171,.065,.081],[0,.176,.151],[.09,.207,.183],[.13,.161,.143],[.216,.001,.012]])
  for(let i=0;i<4;i++){
    const y=.12-i*.062,w=.225-i*.023
    shell.shell(i%2?slate:stone,[[y-.042,w,w*.83,0,0,1,-.036],[y,w*.91,w*.79,0,0,1.24,-.027]],14)
    shell.shell(gold,[[y-.053,w,w*.84,0,0,.75,-.036],[y-.036,w*1.02,w*.86,0,0,1.26,-.036]],14)
  }
  shell.jewel(0,-.013,.173,.071,.113,magenta)
  shell.ring(bright,0,-.013,.195,.086,.008)
  shell.edge(gold,[[.05,.158,0,.024],[.17,.22,0,.045],[.245,.394,.037,.001]])
  shell.edge(slate,[[.12,.066,0,.044],[.213,.172,0,.054],[.315,.245,0,.001]])
  const pauldron=shell.mesh(root,metal,'Dusk mantle')
  pauldron.position.set(.537,-.144,.147)
  arm.shell(stone,[[-.169,.064,.063],[-.133,.111,.114],[.139,.133,.13],[.173,.08,.074]])
  for(let i=0;i<3;i++){
    const y=.123-i*.107,w=.157-i*.018
    arm.shell(i===1?rim:slate,[[y-.068,w*.76,w*.76],[y,w,w,0,0,1.27,-.044],[y+.015,w*.89,w*.89]],12)
    arm.shell(gold,[[y-.011,w,w,0,0,.95,-.044],[y+.004,w*1.02,w*1.02,0,0,1.2,-.044]],12)
    arm.jewel(0,y-.05,w,.026,.047)
  }
  const vambrace=arm.mesh(root,metal,'Floating vambrace')
  hand.shell(slate,[[-.068,.084,.045],[-.012,.123,.084],[.067,.093,.069],[.092,.049,.055]])
  hand.shell(gold,[[.043,.108,.079],[.063,.104,.075]])
  hand.jewel(0,-.001,.085,.052,.072,opal)
  hand.edge(gold,[[-.093,.028,.01,.029],[-.152,-.008,.02,.028],[-.161,-.065,.031,.022],[-.139,-.101,.048,.001]])
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.052,h=[.138,.165,.148,.111][i]
    digits.edge(stone,[[x,.017,0,.023],[x*1.07,-.047,.018,.024],[x*1.21,-.089,.052,.021],[x*1.1,-h,.089,.006]])
    digits.edge(gold,[[x,-.003,.017,.023],[x*1.07,-.033,.029,.019],[x*1.14,-.053,.047,.003]])
    digits.edge(bright,[[x*1.15,-.067,.048,.019],[x*1.22,-h*.78,.079,.014],[x*1.04,-h,.115,.001]])
    digits.jewel(x,-.009,.04,.012,.016,garnet)
  }
  const palm=hand.mesh(root,metal,'Open hand')
  const fingers=digits.mesh(palm,metal,'Articulated fingers')
  fingers.position.y=-.06
  sigil.ring(opal,0,0,0,.196,.006)
  sigil.ring(linen,0,0,0,.154,.003)
  for(let i=0;i<8;i++){
    const b=i*tau/8
    sigil.jewel(sin(b)*.177,cos(b)*.177,0,.01,.02,linen)
  }
  const glyph=sigil.mesh(palm,light,'Seal of dusk')
  glyph.position.z=.17
  return {pauldron,vambrace,palm,fingers,glyph}
}

function wing(root,metal,light){
  const quills=new Cast(),veins=new Cast()
  for(let i=0;i<8;i++){
    const a=.78-i*.181,len=1.187-.041*i
    const dx=cos(a),dy=sin(a)
    const path=(u,v,w,z)=>[dx*u-dy*v,dy*u+dx*v,z,w]
    const p=(u,v,w,offset=0)=>path(u*len,v,w,-i*.017-u*.138+offset)
    quills.edge(i%2?slate:stone,[p(0,0,.017),p(.28,-.022,.084),p(.54,-.013,.12),p(.79,.025,.065),p(1,.167,.001)],.49)
    quills.edge(gold,[p(.079,.034,.003,.024),p(.286,.048,.021,.049),p(.57,.074,.014,.046),p(.77,.083,.009,.032),p(1,.166,.001)])
    quills.edge(i%2?rim:garnet,[p(.32,-.032,.004,.045),p(.534,-.04,.046,.06),p(.74,-.015,.016,.046),p(.909,.101,.001,.018)])
    veins.edge(i%2?opal:linen,[p(.31,0,.001,.062),p(.506,0,.009,.065),p(.78,.044,.005,.047),p(.948,.14,.001,.018)])
    for(let j=0;j<3;j++){
      const u=.36+j*.093
      quills.edge(bright,[p(u,.039,.003,.061),p(u+.042,.003,.004,.069),p(u+.039,-.025,.001,.074)])
    }
  }
  const wing=quills.mesh(root,metal,'Eight lacquered pinions')
  veins.mesh(wing,light,'Wing filaments')
  wing.position.set(.391,.14,-.193)
  return wing
}

function pennants(parent,metal){
  const cast=new Cast(), segments=24
  const columns=[-1,-.86,-.69,-.11,.11,.69,.86,1]
  const apply=[]
  for(const s of sides)for(let k=0;k<2;k++){
    const first=cast.pos.length/3
    for(let j=0;j<=segments;j++){
      for(const x of columns){
        const c=abs(x)===.86||j===21?gold:abs(x)===.11?magenta:k?slate:garnet
        cast.point(0,0,0,c,.94+.17*cos(x*4+j*.4))
      }
      if(j)cast.join(columns.length,true)
    }
    apply.push({s,k,first})
  }
  const ribbons=cast.mesh(parent,metal,'Votive streamers')
  ribbons.frustumCulled=false
  const g=ribbons.geometry, pos=g.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  return (t,wind,stun)=>{
    for(const {s,k,first} of apply){
      for(let i=0;i<=segments;i++){
        const u=i/segments
        const phase=t*(3.21+k*.19)+s*.68-u*6.7
        const flutter=.5+.5*sin(phase)
        const w=(.058-k*.018)*(1-.38*u)
        const cx=s*(.653-.078*k+u*(.224+.086*k+wind*.35)+u*.099*cos(phase))
        const cy=-.089-.795*u+u*u*(.23*flutter+.17*wind-.109*stun)
        const cz=.116-.21*k-u*(.413+.176*sin(phase))
        for(let j=0;j<columns.length;j++){
          const x=columns[j]
          pos.setXYZ(first+i*columns.length+j,cx+x*w,cy+.021*cos(phase)*x+(i===segments?.073*(1-abs(x)):0),cz+x*w*sin(phase)+.012*x*x)
        }
      }
    }
    pos.needsUpdate=true
    g.computeVertexNormals()
  }
}

export function dressDusk(f){
  if(suits.has(f))return suits.get(f)
  const suit=new T.Group()
  suit.name='Dusk regalia'
  // Adventure reuses the same four actors. Its halo visibility follows the active form.
  Object.defineProperty(suit,'visible',{configurable:true,get:()=>f.boss!==false && f.halo.visible})
  f.head.add(suit)
  const metal=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.22,roughness:.41})
  const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  const eyes=mask(suit,metal,light)
  const limbs=sides.map(s=>{
    const side=new T.Group()
    side.scale.x=s
    suit.add(side)
    return {s,wing:wing(side,metal,light),...shoulder(side,metal,light)}
  })
  const wave=pennants(suit,metal)
  const animate=(t,dt,pose={})=>{
    if(!suit.visible)return
    const wind=bound(pose.windup||0), hit=bound(pose.impact||0),stun=bound((pose.breakTime||0)*4)
    const sweep=pose.move==='sweep'?wind:0, lance=pose.move==='lance'?wind:0
    const nova=pose.move==='nova'?wind:0
    const pulse=sin(t*3.5)*.5+.5, rage=pose.rage?1:0
    const twitch=.014*sin(38*t)*stun
    suit.rotation.x=stun*.264-.064*wind+.111*hit
    suit.rotation.y=.05*sin(t*1.78)+twitch
    metal.emissive.setRGB(.021+.076*wind+.21*hit+.022*rage,.006+.055*hit,.018+.018*stun)
    light.color.setRGB(1.86,.91+.38*pulse+.82*wind-.52*rage,.66+.37*wind-.36*rage)
    for(let i=0;i<2;i++){
      const {s,wing,pauldron,vambrace,palm,fingers,glyph}=limbs[i]
      const bob=.025*sin(t*2.93+.62*s)
      const lead=i?lance:0, shade=i?0:lance
      eyes[i].scale.y=.91+.17*pulse-.31*wind+.34*hit-.63*stun
      eyes[i].rotation.z=.087*wind-.084*stun
      wing.rotation.set(.08*sin(t*3),-.35+.24*sin(2.63*t)-.26*wind+.48*hit,
        .071*cos(t*2.1)+.34*nova+.21*sweep-.39*stun-.17*hit)
      wing.scale.setScalar(1+.07*rage+.1*wind)
      pauldron.position.y=-.138+bob+.104*wind-.108*stun
      pauldron.rotation.z=.132*sin(t*2.1)+.16*wind
      vambrace.position.set(.707+.128*sweep-.12*lead,.35*wind-.423+bob-.076*stun,.267+.16*lead-.146*sweep+.128*hit)
      vambrace.rotation.set(-.52-.73*wind+.42*stun, .24*sin(t*2.19)+.12*sweep, .192*sin(t*1.7)+.32*sweep-.46*lead)
      palm.position.set(.699+.29*sweep-.225*lead+.109*shade+.139*nova,
        -.589+bob+.477*wind+.086*s*sweep-.051*stun,.547-.291*sweep+.246*lead+.053*nova+.27*hit)
      palm.rotation.set(-.271+.164*bob-.38*wind+.23*stun,.212+.29*sweep-.28*lead,.28*sin(t*1.73)-.53*sweep+.47*lead)
      fingers.rotation.x=-.49-.15*cos(t*2.9)+.55*wind-.57*hit+.12*stun
      glyph.visible=wind>.03||hit>.08
      glyph.rotation.z=s*t*2.8
      glyph.scale.setScalar(.39+wind+.63*hit)
    }
    wave(t,wind+hit*.6,stun)
  }
  suits.set(f,animate)
  animate(0,0)
  return animate
}
