import * as T from 'three'

const {sin,cos,PI}=Math,tau=2*PI
const ink=0x231931,slate=0x44314b,plum=0x784352,brass=0xba6324
const gold=0xffb53b,ivory=0xffe8ad,fire=0xff7029,silk=0xb41337

function belfry(scene){
  const root=new T.Group()
  root.name='Sunken belfry'
  scene.add(root)
  const layer=()=>({pos:[],rgb:[],ix:[]})
  const stone=layer(),light=layer(),flags=layer(),wind=[]
  const c=new T.Color()
  function face(points,color,lo=1,hi=lo,g=stone){
    const base=g.pos.length/3
    c.setHex(color)
    for(let j=0;j<points.length;j++){
      const k=j<2?lo:hi
      g.pos.push(...points[j])
      g.rgb.push(c.r*k,c.g*k,c.b*k)
    }
    g.ix.push(base,base+1,base+2)
    if(points.length===4)g.ix.push(base,base+2,base+3)
  }
  function spin(x,z,n,rows){
    const band=([y,r])=>Array.from({length:n},(_,i)=>[x+r*sin(i*tau/n),y,z-r*cos(i*tau/n)])
    let a=band(rows[0])
    for(let k=1;k<rows.length;k++){
      const [,r,tint,lo=.62,hi=1.18,g=stone]=rows[k],b=band(rows[k])
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        face(r?[a[i],a[j],b[j],b[i]]:[a[i],a[j],b[i]],tint,lo,hi,g)
      }
      a=b
    }
  }
  function arch(x,y,z,r,h,w,n=36){
    const at=(i,d,f)=>[x+(r+d)*cos(PI*i/n),y+(h+d)*sin(PI*i/n),z+f]
    for(let i=0;i<n;i++){
      for(const [u,v,depth,tint] of [[0,.14,-.12,gold],[.14,.31,0,ink],[.31,.84,-.08,i%3?plum:slate],[.84,1,-.18,brass]]){
        face([at(i,u*w,depth),at(i+1,u*w,depth),at(i+1,v*w,depth),at(i,v*w,depth)],tint,.81,1.23)
      }
      face([at(i,0,0),at(i+1,0,0),at(i+1,0,w),at(i,0,w)],ink)
      face([at(i,w,0),at(i+1,w,0),at(i+1,w,w),at(i,w,w)],gold)
      if(i%3===1)face([at(i,w,-.2),at(i+1,w,-.2),at(i+.5,w*1.53,-.31)],gold,1,1.47)
    }
  }
  function standard(x,z,y,h,w){
    spin(x,z,8,[[y-.26,.22],[y,.27,gold],[y+.86,0,ivory]])
    function pt(u,v,d=0){
      return [x+w*u,y-h*v+.46*Math.abs(u)*v**5,z+.19*sin(u*7)-d]
    }
    function section(a,b,u,v,col,d=0){
      const offset=flags.pos.length
      face([pt(a,u,d),pt(b,u,d),pt(b,v,d),pt(a,v,d)],col,.74,1.19,flags)
      for(let i=0;i<4;i++)wind.push([offset+i*3+2,flags.pos[offset+i*3+2],i<2?u:v,x])
    }
    for(let j=0;j<14;j++){
      const a=j/14,b=(j+1)/14
      for(let k=0;k<8;k++)section(k/8-.5,(k+1)/8-.5,a,b,j===1||j===12?gold:silk)
      for(const s of [-1,1])section(s*.429,s*.46,a,b,gold,.036)
      if(j>=3&&j<=10){
        const span=.032+.23*Math.exp(-((j-6.4)**2)*.92)
        section(-span,span,a,b,ivory,.13)
      }
    }
  }
  // The near structure occupies the gap beyond the southern cliff, below
  // the minimum flight altitude. The higher arcade lies past z=192.
  for(const s of [-1,1]){
    for(const [x,z,h] of [[7.9,156,10.7],[15.8,155,9.66],[24,156,11.4],[32,158,8.32]]){
      spin(s*x,z,10,[
        [-18,.52],[-8,3.5,ink],[-2,3.18,slate],[-.7,2.75,brass],[.1,2.51,ink],
        [.41,2.07,gold],[h*.64,1.51,plum],[h*.69,1.74,gold],[h*.75,1.69,slate],
        [h*.83,2.05,brass],[h*.9,1.24,ink],[h,0,gold]
      ])
      standard(s*x,z-2.21,h*.76,h*.69,2.55)
      for(const d of [-1,1]){
        spin(s*x+d*1.2,z-1.21,6,[[.22,.22],[h*.63,.17,ivory],[h*.68,.29,brass],[h*.78,0,gold]])
      }
    }
    for(let j=0;j<3;j++)arch(s*(11.83+8*j),3.92,155.12+j*.57,3.31,3.19,.88,18)
    for(const [x,h] of [[23,31],[39,24],[54,18]]){
      spin(s*x,205,12,[
        [-30,.58],[-5,7,ink],[2,6.15,plum],[4,4.59,brass],[h*.67,3.21,slate],
        [h*.7,4.25,gold],[h*.75,4.75,plum],[h*.79,4.12,gold],[h,1.14,ink],
        [h+.62,1.72,gold],[h+7.6,0,ivory]
      ])
      standard(s*x,200,h*.68,h*.65,5.54)
    }
    arch(s*31,11.91,204,7.28,7.9,1.82)
    arch(s*46,8.37,204,7.28,6.7,1.73)
  }
  arch(0,16,204,21,18,3.18,54)
  arch(0,15.3,205,19,16.7,.62,54)
  arch(0,6.4,156,7.96,3.93,.87)
  // A flared cast lip, a dark return wall and a visible hanging clapper.
  const z=156
  spin(0,z,56,[
    [10.59,.36],[9.38,.39,brass],[9.22,.85,gold],[8.94,.89,ink],
    [8.73,1.42,ivory],[8.3,2.5,gold],[7.52,3.07,brass],[7.36,3.19,gold],
    [7.11,3.22,ink],[6.93,3.23,ivory],[4.31,3.46,gold,.62,1.34],
    [4.12,3.61,brass],[3.95,3.65,gold],[3.7,3.68,ink],[3.61,3.7,fire,1.5,1.7,light],
    [3.49,3.73,gold],[2.51,4.28,brass],[1.96,5.12,gold],[1.74,5.19,ivory],
    [1.48,5.22,ink],[1.31,5.21,gold],[1.15,5.15,fire,1.42,1.21,light],
    [1.15,4.68,brass],[1.91,4.3,ink],[3.21,3.03,slate],[5.97,2.68,ink]
  ])
  spin(0,z,12,[[4.68,.17],[.94,.27,ink],[.51,.65,brass],[.08,.56,gold],[-.45,0,fire,1.1,1.4,light]])
  const bell=(a,y,r)=>[r*sin(a),y,z-r*cos(a)]
  for(let i=0;i<24;i++){
    const a=i*tau/24
    face([bell(a,6.91,3.27),bell(a+.112,5.51,3.42),bell(a,4.44,3.53),bell(a-.112,5.51,3.42)],ink)
    face([bell(a,6.57,3.33),bell(a+.058,5.51,3.48),bell(a,4.82,3.54),bell(a-.058,5.51,3.48)],
      i%3?gold:ivory,.92,1.26,light)
    face([bell(a,3.44,3.81),bell(a+.084,2.76,4.21),bell(a,2.13,4.96),bell(a-.084,2.76,4.21)],ivory,.67,1.06)
  }
  // Flush paving outside the combat rings is visible in the high reverse shot.
  const floor=(a,r,y)=>[sin(a)*r,y,112+cos(a)*r]
  for(let i=0;i<96;i++){
    const a=i*tau/96,b=a+tau/96
    face([floor(a,14.26,.029),floor(b,14.26,.029),floor((a+b)/2,15.32,.029)],i%3?brass:gold)
    if(cos(a)<0&&Math.abs(sin(a))<.31)continue
    for(let j=0;j<3;j++){
      const r=16.1+1.21*j,u=a+.018*(j%2),v=b+.018*(j%2)-.002
      face([floor(u,r,.008),floor(v,r,.008),floor(v,r+1.17,.008),floor(u,r+1.17,.008)],
        j===1?plum:slate,.65,1.09)
    }
    face([floor(a,19.81,.011),floor(b,19.81,.011),floor(b,19.99,.011),floor(a,19.99,.011)],gold)
  }
  const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  function mesh(layer,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(layer.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(layer.rgb,3))
    g.setIndex(layer.ix)
    if(material===surface)g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    root.add(m)
    return g.attributes.position
  }
  mesh(stone,surface)
  mesh(light,lit)
  const cloth=mesh(flags,surface)
  cloth.setUsage(T.DynamicDrawUsage)
  return (t,night)=>{
    lit.color.setScalar(.94+.77*night+.11*sin(t*1.9))
    for(const [j,base,v,x] of wind)cloth.array[j]=base-v*(.45+.33*sin(t*2.36-v*6+x))
    cloth.needsUpdate=true
  }
}

export function createSouth(scene){
  let tick
  return (t,night=0)=>{
    tick??=belfry(scene)
    tick(t,night)
  }
}
