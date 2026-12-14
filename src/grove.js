import * as T from 'three'

const {sin,cos,abs,max,min,sqrt,PI}=Math
const tau=PI*2
const leaves=[
  [0xf29621,0xffc337,0xf07a14,0xffdd62,0xffad25],
  [0x48a774,0x8cc448,0x75b565,0xb5ce4a],
  [0xef827d,0xffbaa1,0xff9877,0xffdfb7],
  [0xd44853,0xee692e,0xb93a48,0xfa8641]
]
const greens=[0x40835a,0x528f46,0x8fb544,0xa2bc51,0x4e9c65]
const petals=[0xffedbf,0xffbd48,0xfd845c,0xb699ff,0xfff5cc]
const timbers=[0x83523e,0x905d42,0x754638,0x985e38]
const palette=new Map()

// Periodic ridges share one small, mipmapped texture across every limb.
function barkMap(){
  const w=128,h=256,data=new Uint8Array(w*h*4)
  let seed=1781
  for(let j=0;j<h;j++){
    const y=j*tau/h
    for(let i=0;i<w;i++){
      const x=i*tau/w
      const u=x+.086*sin(y*2+x*3)+.041*sin(y*5-x*2)+.013*sin(9*y+7*x)
      const ridges=sin(11*u+1.1*sin(3*y+x))+.67*sin(21*u+2*y)+.46*sin(39*u-3*y)
      const crack=max(0,-ridges-.55),lip=max(0,ridges-.38)
      seed=Math.imul(seed,1664525)+1013904223>>>0
      const grain=(seed/4294967296-.5)*.31
      const level=1+.13*sin(5*u+y)+grain+.33*lip-.45*crack
      const p=(i+w*j)*4
      data[p]=min(255,max(0,level*131))
      data[p+1]=min(255,max(0,level*126+10*lip))
      data[p+2]=min(255,max(0,level*121+14*lip))
      data[p+3]=255
    }
  }
  const map=new T.DataTexture(data,w,h)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=map.needsUpdate=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  return map
}

function batch(){
  const xyz=[],rgb=[],windWeight=[],faces=[]
  function point(x,y,z,color,shade=1,flex=0){
    if(!palette.has(color))palette.set(color,new T.Color(color))
    const c=palette.get(color)
    xyz.push(x,y,z)
    rgb.push(c.r*shade,c.g*shade,c.b*shade)
    windWeight.push(flex)
    return windWeight.length-1
  }
  function mount(scene,wind){
    if(!xyz.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(faces)
    g.computeVertexNormals()
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    if(wind){
      g.setAttribute('bud',new T.Float32BufferAttribute(windWeight,1))
      m.onBeforeCompile=shader=>{
        shader.uniforms.breeze=wind
        shader.vertexShader='uniform float breeze; attribute float bud;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float wave=position.x*1.18+position.z*0.69+breeze*2.4;
          float flutter=sin(position.z*2.45+position.y*4.0+breeze*3.19);
          transformed.x+=bud*(0.041*sin(wave)+0.016*flutter);
          transformed.z+=bud*0.022*cos(wave*1.3);
          transformed.y+=bud*0.024*flutter;
        `)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight+=diffuseColor.rgb*0.138;
          #include <opaque_fragment>
        `)
      }
    }else{
      const bark=barkMap()
      m.addEventListener('dispose',()=>bark.dispose())
      m.onBeforeCompile=shader=>{
        shader.uniforms.cork={value:bark}
        const vary='varying vec3 timber; varying float sideMix;\n'
        shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          timber=position;
          sideMix=smoothstep(.05,.85,normal.x*normal.x);
        `)
        shader.fragmentShader=vary+'uniform sampler2D cork;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 p=timber*vec3(.73,.34,.73);
          vec3 grain=mix(texture2D(cork,p.xy).rgb,texture2D(cork,p.zy).rgb,sideMix);
          float moss=1.-smoothstep(.04,.76,timber.y+grain.g*.53-.24);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.107,.181,.037),.8*moss);
          diffuseColor.rgb*=grain*2.17;
        `)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight+=diffuseColor.rgb*0.083;
          #include <opaque_fragment>
        `)
      }
    }
    const mesh=new T.Mesh(g,m)
    mesh.name=wind?'Grove foliage':'Grove bark'
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  return {point,faces,mount}
}

// Branches share an axis between adjacent rings to prevent sudden twisting.
function bough(wood,rows,color,n=6){
  const axis=new T.Vector3(),v=new T.Vector3(),u=new T.Vector3(0,0,1)
  for(let i=0;i<rows.length;i++){
    const a=rows[max(0,i-1)],b=rows[min(rows.length-1,i+1)]
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    if(abs(axis.dot(u))>.965)u.set(1,0,0)
    v.crossVectors(axis,u).normalize()
    u.crossVectors(v,axis).normalize()
    const [x,y,z,r,tone=1]=rows[i]
    for(let j=0;j<n;j++){
      const angle=j*tau/n,rx=r*cos(angle),rz=r*sin(angle)
      const k=wood.point(x+rx*u.x+rz*v.x,y+rx*u.y+rz*v.y,z+rx*u.z+rz*v.z,
        color,tone*(.96+.17*cos(angle*3)))
      if(i){
        const l=j===n-1?k-n+1:k+1
        wood.faces.push(k-n,l-n,l,k-n,l,k)
      }
    }
  }
}

// Folded leaves have dark bases and lighter, translucent-looking tips.
function blade(batch,x,y,z,a,reach,lift,half,arch,c,flex=1,tone=1){
  const dx=cos(a),dz=sin(a),cx=x+dx*reach*.46,cz=z+dz*reach*.46
  const mid=y+lift*.46+arch
  const p=batch.point(x,y,z,c,.38*tone,flex*.12)
  batch.point(cx+dz*half,mid,cz-dx*half,c,.81*tone,flex*.6)
  batch.point(cx,mid+half*.58,cz,c,1.19*tone,flex*.7)
  batch.point(cx-dz*half,mid-half*.21,cz+dx*half,c,.84*tone,flex*.6)
  batch.point(x+dx*reach,y+lift,z+dz*reach,c,1.26*tone,flex)
  batch.faces.push(p,p+2,p+1,p,p+3,p+2,p+1,p+2,p+4,p+2,p+3,p+4)
}

export function grove(scene,trees,wind,lightweight=false){
  const wood=batch(),buds=batch()
  let seed=0x795a151
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const choose=arr=>arr[Math.floor(rnd()*arr.length)]

  function goldenSpray(x,y,z,colors,scale){
    const count=lightweight?8:15
    for(let j=0;j<count;j++){
      const a=j*2.4+rnd()*.55,r=rnd()*.33*scale
      const size=(.15+rnd()*.21)*scale
      blade(buds,x+cos(a)*r,y+(.5-rnd())*.44*scale,z+sin(a)*r,a,size,
        size*(.54-rnd()*1.83),size*.36,size*.129,choose(colors),1.1,.92+rnd()*.25)
    }
  }

  function flower(x,z,c,h){
    const a=tau*rnd(),r=h*.26
    const u=x+r*cos(a),v=z+r*sin(a)
    const stem=buds.point(x-.011,-.016,z,0x295f41,.51)
    buds.point(x+.012,-.016,z+.008,0x508f3d,.72)
    buds.point(u,h,v,0x98c15c,1,.55)
    buds.faces.push(stem,stem+1,stem+2)
    const size=.054+rnd()*.046
    for(let k=0;k<5;k++){
      const b=k*tau/5+a,dx=cos(b)*size,dz=sin(b)*size
      const y=h+.027+.35*dz
      const n=buds.point(u,h,v,0xffb528,1.15,.55)
      buds.point(u+dx*.79+dz*.43,y,v+dz*.79-dx*.43,c,1.05,.59)
      buds.point(u+dx,y+.007,v+dz,c,1.36,.62)
      buds.point(u+dx*.79-dz*.43,y,v+dz*.79+dx*.43,c,1.17,.59)
      buds.faces.push(n,n+2,n+1,n,n+3,n+2)
    }
  }

  function undergrowth(x,z,r,count){
    const base=rnd()*tau,flowers=choose(petals)
    for(let i=0;i<count;i++){
      const a=base+i*2.3999,d=r*sqrt(rnd())
      const px=x+d*cos(a),pz=z+d*sin(a)
      if(abs(px)<4.53||abs(pz)<4.52||px*px+pz*pz<120)continue
      const margin=min(abs(px),abs(pz))-4.39
      const h=min(.148+rnd()*.26,margin*.59),c=choose(greens)
      if(i%5===0){
        const reach=min(.33+rnd()*.37,margin*.65)
        const dx=cos(a)*reach,dz=sin(a)*reach
        for(let k=0;k<7;k++){
          const t=k/7,u=px+t*dx,v=pz+t*dz,y=h*(sin(t*2.33)+.26*t)
          const length=min((.064+.105*sin(PI*(t+.066)))*(1-.42*t),margin*.36)
          for(const side of [-1,1]){
            blade(buds,u,y,v,a+side*.88,length,.093-.1*t,length*.33,.021,c,.62,.94+.21*t)
          }
        }
        blade(buds,px,-.012,pz,a,reach,h,.026,h*.32,0x76ad43,.62)
      }else{
        const blades=lightweight?4:7
        for(let k=0;k<blades;k++){
          const length=h*(.68+rnd()*.66)
          blade(buds,px,-.013,pz,a+k*2.41,length*(.32+rnd()*.83),length*(.52+rnd()*.51),
            .026+rnd()*.036,length*.25,k%3?c:choose(greens),.62)
        }
      }
      if(i%3===0)flower(px,pz,flowers,h*.91+.163)
    }
  }

  for(const {x,z,h,kind=0,branches} of trees){
    if(abs(x)>20||z< -25||z>41)continue
    const near=abs(x)<9&&z>15&&z<25
    const colors=leaves[kind]||leaves[0],base=h*.055
    const phase=rnd()*tau
    const count=near?(lightweight?26:42):12
    const rings=near?(lightweight?14:20):6
    // Bark flutes grow out of the existing tilted trunk, then branch at its fork.
    for(let j=0;j<=rings;j++){
      const f=j/rings
      const y=h*(f*.409-.003)
      for(let i=0;i<count;i++){
        const angle=tau*i/count
        const a=angle+phase+.156*sin(5*f+phase)+.054*sin(11*f+angle*3)
        const flute=sin(6*angle+f*2)+.37*sin(11*angle-phase-f*4)
        const r=base*(1.108+.054*flute+.022*rnd()+(.37+.12*flute)*(1-f)**7+.082*max(0,f-.74)*4)
        const bow=near?base*.19*sin(PI*f):0
        const px=x+y*.13158+r*cos(a)+bow*cos(phase),pz=z+y*.06579+r*sin(a)+bow*sin(phase)
        const tone=(.887+.09*flute+.22*rnd())*min(1,.49+f*3)
        const p=wood.point(px,y,pz,timbers[i%timbers.length],tone)
        if(j){
          const l=i===count-1?p-count+1:p+1
          wood.faces.push(p-count,p,l,p-count,l,l-count)
          if(j===rings&&i>0&&i<count-1)wood.faces.push(p-i,l,p)
        }
      }
    }
    for(let i=0;i<(near?9:5);i++){
      const a=phase+i*tau/(near?9:5)+.18*rnd(),dx=cos(a),dz=sin(a)
      const extent=base*(2.08+1.45*rnd())
      const root=(u,y,w,bend,tone)=>[x+extent*(u*dx-bend*dz),base*y,z+extent*(u*dz+bend*dx),base*w,tone]
      bough(wood,[root(.097,2.89,.33,0,.94),root(.26,1.42,.45,.034,.87),
        root(.417,.582,.427,.022,.76),root(.639,.178,.289,-.044,.68),
        root(.799,.108,.166,.015,.63),root(1,-.125,.034,.079,.52)],choose(timbers),near?10:5)
      if(near){
        const side=i%2?1:-1
        bough(wood,[root(.54,.29,.19,0,.74),root(.72,.15,.143,side*.116,.67),
          root(.84,.08,.074,side*.243,.62),root(1.08,-.076,.022,side*.3,.5)],timbers[i%4],6)
      }
    }
    for(const [a,b,c] of branches||[]){
      const path=[]
      for(let k=0;k<=8;k++){
        const t=k/8,s=1-t
        const row=a.map((v,i)=>s*s*v+2*s*t*b[i]+t*t*c[i])
        path.push([...row,h*(.004+.024*s+.005*s*s),.88+.18*t])
      }
      bough(wood,path,0x956142,lightweight?7:11)
    }
    if(near){
      // Narrow cork ridges wend across the bark, with a few mossy sprigs.
      for(let j=0;j<(lightweight?16:29);j++){
        const a=phase+j*2.39,start=.028+rnd()*.24,length=.068+rnd()*.116
        const path=[]
        for(let k=0;k<6;k++){
          const f=k/5,y=h*(start+f*length),b=a+.113*sin(5*f+a)+.087*f
          const r=base*(1.134+.023*cos(5*f))
          const px=x+.13158*y+cos(b)*r,pz=z+.06579*y+sin(b)*r
          path.push([px,y,pz,.006+.032*sin(f*PI),.85+.145*f])
          if(j%5===0 && k>1)blade(buds,px,y,pz,b+.54*sin(k*4.1),.133,.064,.052,.027,choose(greens),.28)
        }
        bough(wood,path,j%3?0x593831:0xbd8154,5)
      }
    }
    const limbs=near?9:3
    for(let j=0;j<limbs;j++){
      const a=phase+2.398*j+.14*rnd(),dx=cos(a),dz=sin(a)
      const scale=h*(.19+.096*rnd()),y=h*(.303+j/limbs*.097)
      const p=(t,l,b,r)=>[x+.13158*y+scale*(dx*t-dz*b),y+h*l,z+.06579*y+scale*(dz*t+dx*b),h*r]
      const path=[p(.01,0,0,.037),p(.234,.031,.016,.034),p(.402,.087,-.074,.026),
        p(.66,.119,-.066,.017),p(.814,.152,.037,.011),p(1,.216,.078,.003)]
      bough(wood,path,choose(timbers),near?8:5)
      for(let k=0;k<(near?3:1);k++){
        const side=k%2===0?-1:1
        const target=p(.825+.18*rnd(),.109+.073*rnd()+.026*k,.18*side+.06*k,.002)
        bough(wood,[path[k+2].slice(0,3).concat(h*.012),p(.686+.018*k,.116+.041*k,.122*side,.007),target],0x895437,5)
        goldenSpray(target[0],target[1],target[2],colors,near?1.06:.84)
        if(near)goldenSpray(target[0]+dx*.21,target[1]+.193,target[2]+dz*.244,colors,.87)
      }
    }
    if(near){
      const inward=-Math.sign(x)
      for(let j=0;j<(lightweight?5:10);j++){
        goldenSpray(x+inward*h*(.143+rnd()*.153),h*(.463+.1*rnd()),
          z+h*(.031+rnd()*.138),colors,1.18)
      }
    }
    if(near)undergrowth(x,z,2.26,lightweight?38:68)
  }

  // Low plantings leave the paving and the merchants' counters clear.
  for(const side of [-1,1]){
    for(let k=0;k<(lightweight?36:72);k++){
      const x=side*(4.53+1.95*rnd()),z=14+12*rnd(),a=tau*rnd()
      const c=choose(petals)
      flower(x,z,c,.19+.25*rnd())
      for(let j=0;j<4;j++)blade(buds,x,.001,z,a+j*2.4,.11+rnd()*.13,.12+rnd()*.12,.041,.069,choose(greens),.55)
    }
    for(const [x,z,r,n] of [[5.12,16.44,.78,11],[5.41,18.16,.87,15],[4.93,20.38,.69,13],
      [5.05,21.57,.63,11],[5.24,23.2,.82,13],[5.26,25.35,.98,16],[4.98,11.21,.57,8]]){
      undergrowth(x*side,z,r,lightweight?Math.ceil(n*.61):n)
    }
  }
  wood.mount(scene,null)
  buds.mount(scene,wind)
}
