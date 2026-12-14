import * as T from 'three'
import {createRosa} from './travelers.js'

const {PI,cos,sin,abs,min,max,hypot,atan2}=Math
const sides=[-1,1],tau=PI*2
const cream=0xffefc5,gold=0xffbf50,shoe=0x4b2b31,dark=0x252238,ink=0x23172e
const cloth=-1,hair=-2,skin=-3,scarf=-4

// Geometry is shared within each crowd. The joint number and seam colour
// travel with each vertex, so a raised hand never requires its own draw.
function costume(merchant){
  const pos=[],rgb=[],joint=[],index=[],colors=new Map()
  let bone=0
  function loft(c,rings,n=10,fold=0){
    if(!colors.has(c)) colors.set(c,new T.Color(c<0?0xffffff:c))
    const color=colors.get(c)
    for(let k=0;k<rings.length;k++){
      const [y,r,d,x=0,z=0,tone=1]=rings[k]
      const start=pos.length/3
      for(let i=0;i<n;i++){
        const a=tau*i/n,pleat=fold*cos(a*6+k*.19),shade=tone*(.92+.08*cos(a)+pleat)
        pos.push(x+r*sin(a)*(1+pleat),y,z+d*cos(a)*(1+pleat))
        rgb.push(color.r*shade,color.g*shade,color.b*shade)
        joint.push(bone,c<0?-c:0)
        if(k){
          const q=start+i,b=start+(i+1)%n
          index.push(q-n,b-n,b,q-n,b,q)
        }
      }
    }
  }
  function oval(c,x,y,z,w,h,d,n=8){
    loft(c,[[y-h,0,0,x,z,.58],[y-h*.54,w*.87,d*.87,x,z,.8],
      [y+h*.22,w,d,x,z],[y+h*.78,w*.64,d*.64,x,z,1.08],[y+h,0,0,x,z]],n)
  }
  function gem(c,x,y,z,w,h){
    loft(c,[[y-h,0,0,x,z],[y,w,w*.71,x,z],[y+h,0,0,x,z,1.17]],4)
  }
  for(const s of sides){
    bone=s
    const x=s*.095
    loft(dark,[[.114,.055,.061,x],[.438,.069,.075,x],[.8,.097,.103,x],[.89,.079,.093,x]],8)
    loft(shoe,[[.042,.064,.073,x],[.158,.061,.074,x],[.328,.081,.082,x]],8)
    loft(gold,[[.301,.082,.085,x],[.315,.083,.086,x]],8)
    oval(shoe,x,.061,.046,.074,.068,.136)
    loft(ink,[[.006,.07,.134,x,.046],[.032,.077,.143,x,.046]],8)
  }
  bone=0
  const bottom=merchant?.202:.569
  loft(cloth,[[bottom,.269,.208,0,0,.76],[.657,.214,.169],[.881,.177,.126],
    [1.035,.145,.122],[1.196,.195,.146],[1.31,.219,.129],[1.368,.068,.074]],20,.04)
  loft(gold,[[bottom+.022,.281,.218],[bottom+.046,.276,.216]],20,.035)
  loft(scarf,[[bottom+.056,.27,.215],[bottom+.072,.268,.214]],20,.03)
  loft(shoe,[[.923,.182,.145],[.974,.174,.138],[1.019,.17,.134]],14)
  loft(gold,[[.996,.174,.143],[1.009,.172,.14]],12)
  gem(gold,0,.97,.147,.059,.071)
  gem(scarf,0,.971,.171,.036,.044)
  loft(skin,[[1.299,.071,.067],[1.483,.068,.068]],10)
  loft(scarf,[[1.253,.153,.159,0,0,.64],[1.308,.245,.152],[1.35,.204,.138],[1.38,.087,.09]],16,.032)
  loft(gold,[[1.284,.216,.162],[1.296,.229,.165]],16)
  for(const s of sides){
    bone=0
    for(let i=0;i<5;i++){
      const u=i/4
      oval(gold,s*(.125-.092*u),1.302-u*.098,.133+.025*u,.011,.012,.011,5)
    }
    if(merchant){
      loft(cream,[[.397,.055,.017,s*.053,.207],[.714,.063,.016,s*.058,.161],[.923,.048,.018,s*.042,.132]],8)
      gem(gold,s*.078,.447,.221,.016,.032)
    }
    bone=s*2
    const x=s*.212
    oval(cream,x,1.208,0,.102,.135,.114)
    loft(cream,[[.984,.066,.068,s*.238],[1.157,.084,.081,s*.227],[1.246,.091,.099,x]],10,.032)
    loft(cloth,[[1.103,.092,.091,s*.23],[1.134,.093,.098,s*.225]],10)
    loft(gold,[[1.095,.093,.094,s*.23],[1.109,.096,.095,s*.23]],10)
    bone=s*3
    const arm=s*.239
    loft(skin,[[.729,.038,.04,arm],[.858,.056,.057,arm],[1.028,.063,.067,arm]],8)
    loft(cloth,[[.797,.051,.052,arm],[.824,.055,.055,arm],[.958,.069,.07,arm],[1.024,.067,.072,arm]],10)
    for(const y of [.792,.943]) {
      const r=y<.82?.054:.073
      loft(gold,[[y,r,r,arm],[y+.018,r+.002,r+.003,arm]],8)
    }
    oval(skin,arm,.703,.019,.043,.08,.052)
    oval(skin,s*.211,.705,.058,.023,.038,.026,6)
    if(merchant)for(let j=0;j<4;j++)oval(skin,arm,.645+.004*j,.049-.02*j,.024,.035,.013,5)
  }
  bone=0
  gem(gold,0,1.203,.172,.049,.061)
  gem(0x3acdb9,0,1.204,.19,.028,.036)
  if(!merchant){
    oval(shoe,0,1.104,-.172,.178,.226,.113)
    oval(0xc58147,0,1.208,-.213,.185,.108,.101)
    gem(gold,0,1.174,-.303,.029,.041)
  }
  bone=4
  loft(skin,[[1.376,.019,.032,0,.065,.62],[1.395,.055,.067,0,.038,.84],
    [1.44,.091,.1,0,.014],[1.491,.105,.104,0,.009],
    [1.544,.107,.113],[1.593,.089,.096],[1.62,.031,.041]],16)
  loft(skin,[[1.442,.006,.006,0,.112,.79],[1.451,.011,.012,0,.112],[1.486,.004,.003,0,.11]],8)
  oval(0xdc7266,0,1.416,.111,.016,.004,.004)
  oval(0x833e42,0,1.42,.112,.018,.002,.004)
  oval(0xffb299,0,1.416,.115,.008,.001,.001)
  for(const s of sides){
    oval(skin,s*.101,1.458,-.001,.018,.033,.021,6)
    gem(gold,s*.106,1.414,.006,.009,.024)
    oval(0x9b4540,s*.016,1.422,.11,.006,.002,.002,6)
    for(let j=0;j<3;j++)oval(0xc57451,s*(.052+.006*j),1.458+j%2*.004,.098-j*.003,.0015,.0016,.0018,5)
    loft(hair,[[1.512,.007,.002,s*.022,.111],[1.516,.023,.004,s*.04,.106],[1.52,.014,.003,s*.044,.104]],6)
    bone=5
    oval(0xfff8ee,s*.042,1.483,.104,.022,.013,.006)
    oval(ink,s*.041,1.483,.111,.012,.013,.004)
    oval(0x329b9d,s*.041,1.48,.114,.009,.008,.002)
    oval(ink,s*.041,1.484,.115,.005,.008,.002)
    oval(0xffffff,s*.038,1.488,.117,.003,.003,.002,5)
    loft(ink,[[1.488,.001,.002,s*.019,.113],[1.495,.022,.004,s*.041,.112],[1.497,.011,.003,s*.055,.107]],6)
    bone=4
  }
  loft(hair,[[1.377,.073,.051,0,-.054],[1.464,.116,.084,0,-.041],
    [1.544,.124,.121,0,-.006],[1.609,.099,.105],[1.645,.039,.038]],16)
  for (const s of sides){
    for(let i=0;i<3;i++){
      const d=i*.019
      loft(hair,[[1.402+.055*i,.002,.003,s*(.113-d),.047+d],
        [1.503+.021*i,.024,.02,s*(.101-d),.06+d],
        [1.551+.012*i,.048,.028,s*(.073-d),.081+d],[1.602,.031,.04,s*.019,.057]],8)
    }
  }
  if(merchant){
    for(let j=0;j<6;j++){
      const r=.048-j*.003
      oval(hair,-.121-.017*sin(j*2.3),1.43-j*.043,.056+.027*j,r,r*1.2,r)
    }
    oval(scarf,-.124,1.211,.19,.047,.022,.035)
    gem(gold,-.124,1.177,.198,.023,.04)
    loft(scarf,[[1.571,.135,.139],[1.606,.148,.153],[1.658,.117,.124],[1.686,.056,.062],[1.695,0,0]],18,.055)
    loft(gold,[[1.572,.148,.149],[1.582,.15,.151]],18)
    for(let i=0;i<7;i++){
      const a=tau*i/7
      oval(cream,.106+.03*cos(a),1.584+.03*sin(a),.102,.021,.024,.019,6)
    }
    gem(gold,.106,1.584,.121,.027,.027)
  } else {
    loft(cloth,[[1.566,.211,.215],[1.583,.214,.22],[1.602,.128,.132],[1.676,.091,.092],[1.695,0,0]],14)
    loft(scarf,[[1.601,.136,.138],[1.628,.121,.123]],12)
    gem(gold,0,1.612,.135,.024,.04)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('jointCode',new T.Float32BufferAttribute(joint,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function tailor(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.75,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=`
      attribute vec2 jointCode;
      attribute vec4 movement;
      attribute vec4 expression;
      attribute vec3 coatColor;
      attribute vec3 scarfColor;
      attribute vec3 skinColor;
      attribute vec3 hairColor;
      mat2 spin(float angle){
        float c=cos(angle),s=sin(angle);
        return mat2(c,s,-s,c);
      }
    `+shader.vertexShader
      .replace('#include <color_vertex>',`
        #include <color_vertex>
        float fabric=jointCode.y;
        if(fabric>3.5) vColor.rgb*=scarfColor;
        else if(fabric>2.5) vColor.rgb*=skinColor;
        else if(fabric>1.5) vColor.rgb*=hairColor;
        else if(fabric>0.5) vColor.rgb*=coatColor;
      `)
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 posed=position;
        float limb=abs(jointCode.x), side=sign(jointCode.x);
        float gait=movement.x, stride=movement.y, reach=movement.z, wave=movement.w;
        float tick=expression.x, bob=expression.y, gaze=expression.z, blink=expression.w;
        if(limb>3.5){
          // At conversation distance the merchant uses a separate face and hair rig.
          if(blink<0.)posed=vec3(0.,1.39,0.);
          if(limb>4.5 && blink>=0.) posed.y=1.483+(posed.y-1.483)*blink;
          mat2 nod=spin(0.047*sin(tick*1.57)-0.038+0.046*reach);
          posed.yz=nod*(posed.yz-vec2(1.39,0.))+vec2(1.39,0.);
          objectNormal.yz=nod*objectNormal.yz;
          posed.xz=spin(-gaze)*posed.xz;
          objectNormal.xz=spin(-gaze)*objectNormal.xz;
        }else if(limb>1.5){
          float greet=side>0.?wave:0.;
          if(limb>2.5){
            mat2 bend=spin(-0.26-1.05*reach-1.8*greet-0.48*stride);
            posed.yz=bend*(posed.yz-vec2(1.014,0.))+vec2(1.014,0.);
            objectNormal.yz=bend*objectNormal.yz;
            mat2 show=spin(greet*0.44*sin(tick*7.6));
            posed.xy=show*(posed.xy-vec2(0.239*side,1.014))+vec2(0.239*side,1.014);
            objectNormal.xy=show*objectNormal.xy;
          }
          mat2 swing=spin(0.15+side*0.52*gait-0.5*reach-0.41*greet);
          posed.yz=swing*(posed.yz-vec2(1.269,0.))+vec2(1.269,0.);
          objectNormal.yz=swing*objectNormal.yz;
          mat2 spread=spin(side*(0.094+0.1*reach+0.49*greet));
          posed.xy=spread*(posed.xy-vec2(side*0.212,1.269))+vec2(side*0.212,1.269);
          objectNormal.xy=spread*objectNormal.xy;
        }else if(limb>0.5){
          float foot=side*gait;
          float lift=max(0.,side*cos(tick*7.4))*stride;
          float upper=-0.445*foot-0.41*lift;
          if(posed.y<0.438){
            mat2 lower=spin(0.78*lift);
            posed.yz=lower*(posed.yz-vec2(0.438,0.))+vec2(0.438,0.);
            objectNormal.yz=lower*objectNormal.yz;
          }
          mat2 thigh=spin(upper);
          posed.yz=thigh*(posed.yz-vec2(0.844,0.))+vec2(0.844,0.);
          objectNormal.yz=thigh*objectNormal.yz;
          posed.y-=0.047*foot*foot;
        }
        if(limb<0.5 || limb>1.5){
          posed.y+=bob;
          posed.x+=0.014*gait+0.008*sin(tick*1.62);
          posed.z+=0.064*reach*smoothstep(0.78,1.39,posed.y);
        }
      `)
      .replace('#include <begin_vertex>','vec3 transformed = posed;')
  }
  return m
}

const outfits=[
  [0x2b736b,0xc54342,0xf6b791,0x82391f],
  [0x724c89,0xe97360,0xce9066,0x372232],
  [0x345d8b,0x42ad9a,0xac6746,0x19162b],
  [0xbd5840,0xffca66,0xeaa770,0x9c6134],
  [0x24577a,0xd88331,0xad7452,0x29172c],
  [0x6e4f88,0xeda851,0xefab85,0xcc713c],
  [0x943e52,0xffdea2,0xffc6a3,0x593630],
  [0x388985,0x57386c,0xefab85,0x271730],
  [0xe0b778,0xce4338,0x9e6244,0x201527],
  [0x464c76,0x60c1ba,0xffcb9a,0x964029]
]

function cast(group,merchant,count,mat){
  const g=costume(merchant)
  const actors=new T.InstancedMesh(g,mat,count)
  actors.name=merchant?'Market keepers':'Promenade'
  actors.instanceMatrix.setUsage(T.DynamicDrawUsage)
  actors.frustumCulled=false
  group.add(actors)
  const movement=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  const expression=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  g.setAttribute('movement',movement)
  g.setAttribute('expression',expression)
  const tint=['coatColor','scarfColor','skinColor','hairColor'].map(name=>{
    const value=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    g.setAttribute(name,value)
    return value
  })
  const obj=new T.Object3D(),color=new T.Color()
  let n=0
  return {
    place(x,z,yaw,size,id,t,stride,reach,wave,gaze,portrait=false){
      obj.position.set(x,.027,z)
      obj.rotation.y=yaw
      obj.scale.setScalar(size)
      obj.updateMatrix()
      actors.setMatrixAt(n,obj.matrix)
      const gait=sin(t*7.4)*stride
      const blink=max(.05,min(1,abs(t%4.73-1.8)*11))
      movement.setXYZW(n,gait,stride,reach,wave)
      expression.setXYZW(n,t,.006*sin(t*2.67)+.025*gait*gait,gaze,portrait?-1:blink)
      for(let j=0;j<4;j++){
        color.setHex(outfits[id][j])
        tint[j].setXYZ(n,color.r,color.g,color.b)
      }
      n++
    },
    done(){
      actors.count=n
      actors.visible=n>0
      n=0
      actors.instanceMatrix.needsUpdate=movement.needsUpdate=expression.needsUpdate=true
      for(const a of tint) a.needsUpdate=true
    }
  }
}

const keepers=[[-6.6,14,1],[6.6,14,.977],[-6.6,6.5,1.047],[6.6,6.5,1.021]]
const routes=[
  [-3.31,2.3,20.7,1.25,.42], [3.72,10.4,24.5,1.04,.7],
  [-2.46,17.3,35.8,1.17,.61], [2.66,19.8,36.5,1.09,.39],
  [-2.55,-22.4,-2.6,1.14,.32],[2.44,-27.1,-3.2,1.24,.68],
  [-3.76,-14.2,-3.2,1.02,.52],[3.65,-17,-4.5,1.35,.17],
  [-2.12,2.3,13.9,1.19,.72],[3.78,26.9,40.9,1.21,.88]
]

export function createCitizens(scene){
  const group=new T.Group()
  group.name='Market square'
  scene.add(group)
  const mat=tailor(),stalls=cast(group,true,keepers.length,mat),people=cast(group,false,routes.length,mat)
  let rosa
  const vendor={name:'洛莎',x:-6.6,z:14,y:1.50,yaw:PI/2}
  const crowd=routes.map(([,start,end,speed,phase])=>({
    pos:(end-start)*phase,dir:phase>.55?-1:1,angle:phase>.55?PI:0,wait:0,
    step:phase*12,speed,walk:1,home:false,offset:0
  }))
  function update(t,dt,night=0,p,cut=false){
    group.visible=!p || (abs(p.x)<51 && p.z>-60 && p.z<73 && p.y<24)
    if(!group.visible)return
    const delta=min(.1,max(0,dt))
    let showRosa=false
    for(let i=0;i<keepers.length;i++){
      const [x,z,h]=keepers[i],yaw=x<0?PI*.5:-PI*.5
      const d=p?hypot(p.x-x,p.z-z):100
      if(d>37)continue
      const clock=t+i*2.31
      const interest=max(0,min(1,(5.6-d)*.46))
      const watch=p?interest*max(-.73,min(.73,atan2((z-p.z)*Math.sign(-x),abs(p.x-x)))):0
      const detailed=i===0&&d<7.6
      const wave=detailed&&cut?.merchant?0:max(0,sin(clock*1.08))**3*interest
      const reach=(.46+.33*sin(clock*1.69))*(1-wave*.83)
      const gaze=watch+.12*sin(clock*.84)
      if(detailed){
        showRosa=true
        rosa??=createRosa(group)
        rosa(t,cut,reach,gaze)
      }
      stalls.place(x,z,yaw,h,i,clock,0,reach,wave,gaze,detailed)
    }
    if(rosa&&!showRosa)rosa(t,cut)
    stalls.done()
    for(let i=0;i<routes.length;i++){
      const [x,start,end,,phase]=routes[i],a=crowd[i],length=end-start
      const offDuty=i>1 && night>.39+.052*i
      if(offDuty && a.home)continue
      if(!offDuty)a.home=false
      if(offDuty)a.dir=start>0?1:-1
      if(a.wait>0)a.wait-=delta
      const walking=a.wait<=0 || offDuty
      a.walk+=((walking?1:0)-a.walk)*(1-Math.exp(-delta*11))
      a.step+=delta*(.78+a.speed*.17)
      if(walking) a.pos+=a.speed*delta*a.dir
      if(a.pos<0 || a.pos>length){
        a.pos=max(0,min(length,a.pos))
        if(offDuty){a.home=true;continue}
        a.dir*=-1
        a.wait=1+phase*3.1
      }
      const z=start+a.pos
      const targetAngle=a.dir>0?0:PI
      a.angle+=(targetAngle-a.angle)*(1-Math.exp(-delta*4.5))
      const dx=p?p.x-x:100,dz=p?p.z-z:100
      const yieldToPlayer=max(0,min(1,(1.92-hypot(dx,dz))*1.34))
      const avoid=(dx>0?-1:1)*.96*yieldToPlayer
      a.offset+=(avoid-a.offset)*(1-Math.exp(-delta*8.4))
      const px=Math.sign(x)*max(1.39,min(4.04,abs(x+.124*sin(.32*t+2*i)+a.offset)))
      if(cut || (p && (hypot(p.x-px,dz)<.73 || hypot(dx,dz)>35)))continue
      people.place(px,z,a.angle,.934+.147*phase,4+i%6,a.step,a.walk,0,
        max(0,sin(t*1.2+i))*(1-a.walk),sin(t*.8+i)*.2)
    }
    people.done()
    mat.emissive.setRGB(.015+.063*night,.007+.027*night,.004+.013*night)
  }
  update(0,0)
  return {update,vendor}
}
