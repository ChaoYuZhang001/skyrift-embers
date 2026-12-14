import * as T from 'three'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const {sin,cos,PI}=Math
const tau=2*PI
const skin=0xe7a77d, warm=0xe19a77, rose=0xdf9272, crease=0xb36d53
const ivory=0xf9e7bd, teal=0x105458, deep=0x0a303c, gold=0xe9ac46, light=0xffde89

// Sweep elliptical sections along a cubic guide. Parallel transport keeps
// the cross section continuous as a finger bends toward the shell.
class Surface {
  xyz=[]
  color=[]
  faces=[]
  sweep(tint,keys,guide=[1,0,0],n=16,samples=3,flute=0){
    const path=new T.CatmullRomCurve3(keys.map(k=>V(...k)))
    const base=new T.Color(tint)
    const steps=(keys.length-1)*samples
    let u=V(...guide)
    for(let j=0;j<=steps;j++){
      const t=j/steps,p=path.getPoint(t), tangent=path.getTangent(t)
      if(Math.abs(u.dot(tangent))>.995)u=Math.abs(tangent.z)<.9?V(0,0,1):V(0,1,0)
      const v=tangent.clone().cross(u).normalize()
      u=v.clone().cross(tangent).normalize()
      const idx=Math.min(keys.length-2,Math.floor(j/samples)),f=j/samples-idx
      const a=keys[idx],b=keys[idx+1]
      const r=a[3]*(1-f)+b[3]*f,d=(a[4]??a[3])*(1-f)+(b[4]??b[3])*f
      const shade=(a[5]??1)*(1-f)+(b[5]??1)*f
      const start=this.xyz.length/3
      for(let i=0;i<n;i++){
        const angle=i*tau/n,fold=1+flute*cos(9*angle+t*3)
        const x=r*cos(angle)*fold,y=d*sin(angle)*fold
        this.xyz.push(p.x+u.x*x+v.x*y,p.y+u.y*x+v.y*y,p.z+u.z*x+v.z*y)
        const k=shade*(.958+.042*sin(angle))*fold
        this.color.push(base.r*k,base.g*k,base.b*k)
        if(j){
          const l=start+i,h=start+(i+1)%n
          this.faces.push(l-n,h-n,h,l-n,h,l)
        }
      }
    }
  }
  cord(c,r,points,n=6){
    this.sweep(c,points.map(([x,y,z])=>[x,y,z,r]),[0,0,1],n,1)
  }
  finish(node,mat,name){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    const m=new T.Mesh(g,mat)
    m.name=name
    m.castShadow=m.receiveShadow=true
    node.add(m)
  }
}

function sleeve(group,cloth,metal){
  const base=V(.329,.43,-.016)
  const axis=V(1,.438,-.081).normalize()
  const up=V(-axis.y,axis.x,0).normalize(),front=axis.clone().cross(up)
  function pt(l,y=0,z=0){
    return base.clone().addScaledVector(axis,l).addScaledVector(up,y).addScaledVector(front,z).toArray()
  }
  const a=new Surface(), b=new Surface()
  function band(surface,c,rows,flute=0){
    surface.sweep(c,rows.map(([l,r,d=r,v=1])=>[...pt(l),r,d,v]),up.toArray(),48,2,flute)
  }
  band(a,teal,[[.13,.122,.125,.53],[.188,.16,.158],[.233,.145,.161,.75],
    [.283,.173,.191],[.36,.186,.184],[.415,.174,.172,.87],[.52,.196,.201],
    [.74,.218,.21],[1.06,.244,.224],[1.42,.251,.235],[1.58,.267,.246]],.034)
  band(a,ivory,[[.002,.106],[.005,.138],[.029,.144],[.083,.145]],.023)
  band(a,deep,[[.033,.133],[.042,.156],[.061,.161],[.196,.171],[.236,.178],[.245,.143]])
  band(a,teal,[[.064,.164],[.145,.17],[.213,.177]])
  for(const [l,r,w] of [[.046,.159,.011],[.068,.165,.004],[.194,.177,.004],[.215,.18,.014],[.245,.172,.005]]){
    band(b,gold,[[l,r],[l+w*.5,r+.003],[l+w,r]])
  }
  function polar(l,q,r=.164+.079*(l-.064)){
    return pt(l,(r+.003)*sin(q),(r+.003)*cos(q))
  }
  for(let j=0;j<16;j++){
    const q=j*tau/16
    b.cord(gold,.0023,[[.077,0],[.132,.19],[.187,0],[.132,-.19],[.077,0]].map(([l,m])=>polar(l,q+m)))
    b.cord(light,.002,[[.096,0],[.131,.064],[.165,0],[.131,-.064],[.096,0]].map(([l,m])=>polar(l,q+m)))
    b.cord(gold,.003,[polar(.121,q),polar(.144,q)])
    for(const l of [.082,.18])b.cord(light,.0015,[polar(l,q+.143),polar(l,q+.24)])
  }
  for(const side of [-1,1]){
    const q=side*.93
    b.cord(gold,.0048,[[.252,.18],[.283,.191],[.36,.195],[.42,.186],[.52,.207],[.74,.226],[1.06,.249],[1.42,.26],[1.58,.267]].map(([l,r])=>polar(l,q,r)))
  }
  a.finish(group,cloth,'Tailored sea-green sleeve')
  b.finish(group,metal,'Goldwork')
}

function signet(group,metal,stone){
  const ring=new Surface()
  ring.sweep(gold,[[.148,.255,-.09,.034],[.146,.251,-.092,.041],
    [.139,.224,-.105,.04],[.139,.22,-.106,.034]],[1,0,0],28,2)
  for(const [x,y,z] of [[.147,.249,-.093],[.14,.226,-.103]]){
    ring.sweep(light,[[x,y+.002,z+.001,.04],[x,y,z,.043],[x,y-.003,z-.001,.04]],[1,0,0],24,1)
  }
  ring.sweep(gold,[[.143,.237,-.079,.031,.024],[.143,.237,-.058,.036,.029],
    [.143,.237,-.052,.033,.026]],[1,0,0],10,1)
  const gem=new Surface()
  gem.sweep(0x1d7774,[[.143,.237,-.055,.028,.022],[.143,.237,-.047,.023,.018],
    [.143,.237,-.044,.018,.014],[.143,.237,-.044,0,0]],[1,0,0],10,1)
  ring.cord(light,.0018,[[.143,.249,-.042],[.153,.237,-.042],[.143,.225,-.042],[.133,.237,-.042],[.143,.249,-.042]])
  ring.cord(gold,.0012,[[.143,.244,-.042],[.143,.23,-.042]])
  ring.finish(group,metal,'Signet')
  gem.finish(group,stone,'Jade intaglio')
}

export function createHand(scene){
  const material=(roughness,metalness=0)=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide})
  const flesh=material(.62), cloth=material(.88), metal=material(.285,.47), nails=material(.41)
  flesh.emissive.setRGB(.042,.013,.007)
  metal.emissive.setRGB(.078,.034,.006)
  const palm=new Surface()
  palm.sweep(skin,[[.063,.265,-.037,.038,.058,.75],[.086,.285,-.044,.091,.092,.86],
    [.128,.303,-.042,.13,.117],[.202,.338,-.036,.145,.121],
    [.265,.385,-.023,.129,.11],[.323,.429,-.016,.112,.103],[.412,.462,-.016,.11,.107]],
    [1,-1,0],32,4)
  palm.sweep(warm,[[.095,.234,.045,.028,.028],[.147,.279,.061,.066,.054],
    [.211,.323,.047,.083,.056],[.263,.368,.028,.05,.045],[.301,.394,.019,.002,.002]],
    [1,-1,0],20,4)
  palm.finish(scene,flesh,'Palm and thenar')
  sleeve(scene,cloth,metal)
  const joints=[]
  function digit(name,rows,isThumb,spread,bend){
    const pivot=new T.Group()
    pivot.name=name
    pivot.position.set(...rows[0].slice(0,3))
    const node=new T.Group()
    node.position.copy(pivot.position).multiplyScalar(-1)
    pivot.add(node)
    scene.add(pivot)
    joints.push({pivot,bend,spread})
    const a=new Surface(),n=new Surface()
    a.sweep(isThumb?warm:skin,rows,[1,0,0],24,4)
    const k=rows.length-4
    const front=isThumb?1:-1
    const nail=[]
    for(let i=0;i<4;i++){
      const [x,y,z,r,d=r]=rows[k+i]
      const width=r*[.41,.69,.83,.28][i]
      nail.push([x,y,z+front*(d*.885),width,.0039,i===0?.86:1])
    }
    n.sweep(0xf3bcaa,nail,[1,0,0],16,4)
    const [x0,y0,z0,w]=nail[2]
    n.cord(ivory,.0011,Array.from({length:11},(_,i)=>{
      const p=i/5-1
      return [x0+w*p*.84,y0+.002*p*p,z0+front*(.004-.002*p*p)]
    }))
    for(const j of [2,4]){
      const [x,y,z,r,d=r]=rows[j]
      for(const dy of [0,.005])a.cord(crease,.00082,Array.from({length:12},(_,i)=>{
        const q=(i/11-.5)*1.62
        return [x+sin(q)*r,y+dy+.003*cos(2*q),z+front*d*cos(q)]
      }),5)
    }
    a.finish(node,flesh,'Phalanges')
    n.finish(node,nails,'Nail')
    return node
  }
  digit('Thumb',[
    [.169,.308,.061,.061,.051],[.137,.268,.092,.065,.054],
    [.105,.217,.121,.056,.047,.91],[.084,.184,.134,.055,.046],
    [.067,.155,.128,.047,.04,.9],[.055,.143,.124,.047,.04],
    [.045,.121,.115,.046,.041],[.039,.098,.107,.039,.036],
    [.038,.083,.102,.028,.027],[.038,.074,.1,.003,.004]
  ],true,.115,-.35)
  digit('Index',[
    [.045,.314,-.034,.056,.05],[.002,.292,-.066,.049,.046],
    [-.036,.25,-.101,.044,.043,.94],[-.052,.208,-.123,.043,.04],
    [-.054,.172,-.129,.041,.038,.92],[-.052,.151,-.128,.038,.035],
    [-.047,.126,-.122,.037,.034],[-.043,.103,-.108,.036,.035],
    [-.04,.083,-.097,.026,.026],[-.04,.074,-.094,.003,.003]
  ],false,-.108,.285)
  digit('Middle',[
    [.109,.294,-.07,.053,.054],[.082,.26,-.112,.046,.042],
    [.058,.224,-.144,.043,.043],[.041,.185,-.151,.04,.038],
    [.034,.148,-.143,.037,.037,.89],[.032,.12,-.136,.036,.035],
    [.035,.096,-.119,.035,.032],[.035,.076,-.115,.033,.031],
    [.035,.061,-.112,.024,.023],[.034,.052,-.11,.003,.003]
  ],false,-.054,.32)
  const ring=digit('Ring finger',[
    [.186,.287,-.06,.054,.045],[.151,.265,-.083,.041,.039],
    [.144,.238,-.099,.036,.036],[.137,.209,-.111,.036,.034],
    [.127,.18,-.123,.036,.032,.89],[.119,.15,-.123,.032,.031],
    [.116,.128,-.118,.032,.029],[.114,.112,-.102,.029,.026],
    [.114,.104,-.088,.02,.018],[.114,.101,-.081,.003,.004]
  ],false,.078,.218)
  signet(ring,metal,material(.174,.27))
  digit('Little finger',[
    [.244,.317,-.028,.045,.047],[.228,.287,-.046,.038,.039],
    [.212,.254,-.063,.033,.031],[.201,.226,-.071,.031,.029],
    [.194,.198,-.074,.032,.029,.92],[.19,.178,-.069,.029,.026],
    [.186,.16,-.056,.027,.025],[.184,.146,-.041,.025,.022],
    [.184,.141,-.026,.018,.017],[.184,.141,-.02,.002,.002]
  ],false,.159,.161)
  const update=(grip=1)=>{
    const g=Math.max(0,Math.min(1,grip)),open=1-g*g*(3-2*g)
    for(const {pivot,bend,spread} of joints) pivot.rotation.set(bend*open,0,spread*open)
  }
  update(1)
  return update
}
