import * as T from 'three'

const { cos, sin, PI, abs, min, max, pow } = Math
const tau = PI * 2
const V = (x, y, z) => new T.Vector3(x, y, z)
const sides = [-1, 1]
const ink = 0x141732, blue = 0x243865, lapis = 0x395484, steel = 0x7485a3
const umber = 0x412639, leather = 0x724038, brass = 0xbe702d, gold = 0xffc666
const light = 0xffe8a1, shell = 0xece7cf, pearl = 0xfbfbf2, ice = 0xcee1ee
const flesh = 0xebae87, blush = 0xcc7964, ruby = 0xb0122f, red = 0xf02b38
const mint = 0x53ffee
const polished = new Set([gold,brass,light,shell,steel,mint])
const silver = new Set([ice,pearl,0x91acca,0xe3ecf2,0xabbedb,0x92accc,0xd8e5f5,0xfaf5ec,0xfff8e4,0xe6effc,0xfff9ea])
const colors = new Map()
function linear(c) {
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)
}

function joint(parent, name, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.name = name
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

// A single indexed surface per joint, including trim, jewels and locks of hair.
class Form {
  pos = []
  rgb = []
  finish = []
  indices = []
  point(x, y, z, color, value) {
    const c = linear(color)
    this.pos.push(x, y, z)
    this.rgb.push(c.r * value, c.g * value, c.b * value)
    this.finish.push(polished.has(color)?1:0,silver.has(color)?1:0,color===mint?1:0)
  }
  bridge(n) {
    const start = this.pos.length / 3 - n * 2
    for (let i = 0; i < n; i++) {
      const a = start + i, b = start + (i + 1) % n
      this.indices.push(a, b, b + n, a, b + n, a + n)
    }
  }
  // Loft elliptical sections, ordered from the sole up to the crown.
  loft(color, rings, n = 12, folds = 0) {
    rings.forEach(([y, w, d, x = 0, z = 0, shade = 1, tilt = 0], j) => {
      for (let i = 0; i < n; i++) {
        const a = tau * i / n
        const flute = folds * cos(6 * a + j * .22)
        const s = sin(a), c = cos(a)
        this.point(x + s*w*(1+flute), y + tilt*s, z + c*d*(1+flute), color, shade*(.94 + .06*c*c + flute))
      }
      if (j) this.bridge(n)
    })
  }
  oval(color, x, y, z, w, h, d, n = 10) {
    this.loft(color, [
      [y-h,.001,.001,x,z,.56], [y-h*.67,w*.74,d*.74,x,z,.77],
      [y,w,d,x,z], [y+h*.67,w*.74,d*.74,x,z,1.09], [y+h,.001,.001,x,z]
    ], n)
  }
  // Sweep a tapered elliptical section along a curved seam or ribbon.
  strand(color, path, n = 6, axis = [1, 0, 0]) {
    const points = path.map(p => V(...p))
    const guide = V(...axis)
    for (let j = 0; j < path.length; j++) {
      const tangent = points[min(j+1, path.length-1)].clone().sub(points[max(0, j-1)]).normalize()
      const v = tangent.clone().cross(guide)
      if (v.lengthSq() < 1e-6) v.crossVectors(tangent, V(0,0,1))
      v.normalize()
      const u = v.clone().cross(tangent)
      const [x, y, z, w, d = w, value = 1] = path[j]
      for (let i = 0; i < n; i++) {
        const a = tau*i/n
        const p = w*cos(a), q = d*sin(a)
        this.point(x + p*u.x + q*v.x, y + p*u.y + q*v.y, z + p*u.z + q*v.z,
          color, value * (.9 + .13 * sin(a) + .09 * cos(2*a)))
      }
      if (j) this.bridge(n)
    }
  }
  seam(color, width, path, n = 5) {
    this.strand(color, path.map(p => [...p, width]), n, [0, 0, 1])
  }
  gem(x, y, z, r, color = mint) {
    this.loft(brass, [[y-r*1.55,0,0,x,z], [y,r,r*.55,x,z], [y+r*1.55,0,0,x,z,1.4]], 4)
    this.loft(color, [[y-r*1.16,0,0,x,z], [y,r*.72,r*.87,x,z,1.6], [y+r*1.16,0,0,x,z]], 4)
  }
  mesh(parent, material, shadows = true) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('finish',new T.Uint8BufferAttribute(this.finish,3))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.castShadow = shadows
    mesh.receiveShadow = shadows
    parent.add(mesh)
    return mesh
  }
}

// Different finishes on the same draw call. The soft sky stripe in reflected
// view space catches the gold edges even when facing away from the sun.
function costumeMaterial() {
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.035,side:T.DoubleSide})
  mat.onBeforeCompile = shader => {
    shader.vertexShader='attribute vec3 finish; varying vec3 vFinish;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish = finish;')
    shader.fragmentShader='varying vec3 vFinish;\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        roughnessFactor -= 0.34 * vFinish.x + 0.18 * vFinish.y;
        metalnessFactor += 0.37 * vFinish.x;
      `)
      .replace('#include <opaque_fragment>',`
        vec3 viewDir = normalize(vViewPosition);
        float rim = 1.0 - saturate(dot(normal,viewDir));
        vec3 reflected = reflect(-viewDir,normal);
        float stripe = dot(reflected,vec3(0.26,0.96,0.0));
        float glint = pow(max(0.0,1.0-abs(stripe-0.44)),23.0);
        vec3 reflection = mix(vec3(0.11,0.085,0.07),vec3(0.54,0.69,0.84),smoothstep(-0.15,0.14,stripe));
        outgoingLight += vFinish.x * (diffuseColor.rgb*(reflection*0.68+glint*0.64) + vec3(0.15*rim*rim));
        outgoingLight += vFinish.z * vec3(0.05,0.61,0.42);
        float shine = pow(max(0.0,1.0-abs(normal.y-0.39)),8.0);
        outgoingLight += vFinish.y * (vec3(0.13,0.17,0.22)*rim*rim + vec3(0.19,0.19,0.15)*shine);
        #include <opaque_fragment>
      `)
  }
  return mat
}

// The face is a curved continuous surface. The canvas coordinates here use
// millimetres, with the brow and lips anchored to the sculpted features.
function portrait() {
  if (typeof document === 'undefined') return {map:null}
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const c = canvas.getContext('2d',{willReadFrequently:true})
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const fill = (d,color) => {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  const stroke = (d,color,w) => {
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke(new Path2D(d))
  }
  const radial = (x,y,w,h,color) => {
    c.save()
    c.translate(x,y)
    c.scale(w,h)
    const g = c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle = g
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  let previous = -1
  function paint(t, mood, hurt) {
    const phase = t%11.57
    const blink = start => {
      const x = phase-start
      if (x<0 || x>.206) return 0
      return min(1,x/.062,(.206-x)/.118)
    }
    const shut = max(blink(2.1),blink(5.56),blink(5.91)*.78,blink(10.34),hurt*.94)
    const open = 1-Math.round(8*shut)/8
    const focus = Math.round(mood*3)
    const gaze = focus ? 0 : phase<2.1 ? 0 : phase<5.56 ? 2 : phase<10.34 ? -1 : 1
    const key = (open*8*4+focus)*5 + gaze + 1
    if (key===previous) return
    previous = key
    c.setTransform(1.6,0,0,-1.6,192,352)
    c.fillStyle = '#f6b995'
    c.fillRect(-120,-20,240,240)
    radial(0,100,85,134,'#ffdcc1')
    radial(0,0,70,30,'#b6766966')
    radial(0,63,23,18,'#de8063aa')
    radial(0,46,7,9,'#713c3544')
    radial(0,19,18,5,'#713c3544')
    radial(0,36,32,17,'#ba414737')
    radial(0,72,5,27,'#fff5d7b0')
    for (const s of sides) {
      c.save()
      c.scale(s,1)
      radial(57,76,36,21,'#ed735e6d')
      radial(41,108,31,17,'#68324874')
      radial(41,93,26,10,'#a655515f')
      radial(39,85,23,3,'#ffe2c3e0')
      radial(10,60,6,3,'#98473bbc')
      radial(8,61,3,1.4,'#682d30bf')
      const iris = 38+s*gaze
      const up = 93.6+open*(17-focus*.87)
      const arch = 94+open*5
      const line = 'M15 97 Q31 '+up+' 47 '+up+' Q59 '+up+' 65 '+(arch+4)
      const eye = line+' Q53 90 36 91 Q20 92 15 97'
      if(open>.01) {
        const sclera = c.createLinearGradient(0,92,0,112)
        sclera.addColorStop(0,'#ffefe6')
        sclera.addColorStop(.49,'#fffdf6')
        sclera.addColorStop(1,'#797587')
        fill(eye,sclera)
        c.save()
        c.clip(new Path2D(eye))
        c.translate(iris,101)
        const irisColor = c.createLinearGradient(0,-11,0,11)
        irisColor.addColorStop(0,'#8affe7')
        irisColor.addColorStop(.38,'#219999')
        irisColor.addColorStop(.72,'#163957')
        irisColor.addColorStop(1,'#100e2b')
        const circle = (x,y,r,color) => {
          c.beginPath()
          c.arc(x,y,r,0,tau)
          c.fillStyle = color
          c.fill()
        }
        circle(0,0,11.5,'#262139')
        circle(0,0,10,irisColor)
        for (let i=0; i<10; i++) {
          const a = i*.27+.24
          stroke('M'+(cos(a)*6)+' '+(-sin(a)*6)+' L'+(cos(a)*9)+' '+(-sin(a)*9),'#d2ffcd99',.55)
        }
        circle(0,.8,5.4,'#11122a')
        circle(3.5*s,4,3.25,'#f2ffff')
        circle(-4*s,-4,1.6,'#d5ffff')
        c.restore()
      }
      stroke('M18 95 Q43 85 61 98','#824f4c',1.1)
      stroke('M19 102 Q39 '+(up+12)+' 62 '+(arch+10),'#b063509e',1.8)
      fill(line+' L73 '+(arch+10)+' Q64 '+(arch+1)+' 50 '+(up-1.9)+' Q34 '+(up-3)+' 15 97','#241932')
      stroke(line,'#251a2d',2.1)
      stroke('M53 '+(up-1)+' L69 '+(arch+12),'#2f1b32',1.05)
      fill('M14 '+(122-focus*1.8)+' Q44 136 58 130 L74 124 Q42 130 20 '+(118-focus*1.7)+' Z','#62464a')
      stroke('M17 '+(121-focus*1.6)+' Q44 134 61 129','#a78472',1.2)
      c.restore()
    }
    fill('M-23 35 Q-12 37 -6 39 L0 37 L6 39 Q13 36 23 35 Q0 20 -23 35','#dc8675')
    stroke('M-23 36 Q-17 34 -10 34 Q0 32 9 34 Q17 34 22 37','#6b3640',1.7)
    radial(1,29,9,2,'#ffe2c1')
    map.needsUpdate = true
  }
  paint(0,0,0)
  return {map,paint}
}

function sculptFace(head) {
  const {map,paint} = portrait()
  const face = new Form(), uv = []
  // Chin, jaw, cheeks, brow and forehead cross sections.
  const shape = [[-8,11,27,-67],[0,30,60,-43],[12,47,71,-37],[34,67,87,-23],
    [57,80,92,-17],[79,90,99,-11],[99,95,98,-10],[126,99,104,-5],
    [161,99,104,0],[213,80,87,0],[242,19,18,0]]
  const sections = 52
  let j=0
  for (let y=-8; y<=242; y+=5) {
    while (y>shape[j+1][0]) j++
    const a=shape[j], b=shape[j+1], f=(y-a[0])/(b[0]-a[0])
    const r=a[1]*(1-f)+b[1]*f, depth=a[2]*(1-f)+b[2]*f, z=a[3]*(1-f)+b[3]*f
    for (let i=0;i<sections;i++) {
      const angle = tau*i/sections
      const x = r*sin(angle), front = max(0,cos(angle))
      const bump = (xc,yc,w,h) => Math.exp(-(((abs(x)-xc)/w)**2 + ((y-yc)/h)**2))
      const anatomy = 13*bump(0,71,10,13)+7*bump(0,88,12,25)+4*bump(10,64,8,6)
        + 3*bump(0,33,24,7)+3*bump(0,11,26,8)+5*bump(51,79,30,15)
        + 4*bump(38,123,31,10)-2*bump(37,102,27,12)
      const shade = 1-.17*bump(36,111,23,13)-.19*bump(0,59,16,6)-.15*bump(0,20,19,4)
      face.point(x*.001,y*.001,(z-depth*cos(angle)-front*anatomy)*.001,map?0xffffff:flesh,shade)
      uv.push(.5+x/240,(y+20)/240)
    }
    if(y>-8) face.bridge(sections)
  }
  const material = new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.74})
  const mesh=face.mesh(head,material)
  mesh.name='Portrait'
  mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return paint
}

function sculptHead(head, material) {
  const paint = sculptFace(head)
  const a = new Form()
  for (const s of sides) {
    a.oval(flesh,s*.092,.088,.003,.016,.036,.021)
    a.oval(blush,s*.102,.085,.002,.009,.019,.014)
    a.oval(gold,s*.103,.058,.002,.009,.01,.01)
    a.gem(s*.105,.033,.002,.009)
  }
  a.loft(0x91acca, [
    [.045,.072,.057,0,.044,.6], [.1,.11,.091,0,.034,.8],
    [.173,.115,.109,0,.016], [.218,.091,.096,0,.012], [.253,.034,.058,0,.002]
  ], 22)
  // Small cubic guides let individual locks lift away from the crown and curl.
  function lock(color,guide,axis=[1,0,0],thin=false) {
    const path=[]
    for(let i=0;i<guide.length-1;i++) {
      const b=guide[i],c=guide[i+1],before=guide[max(0,i-1)],after=guide[min(guide.length-1,i+2)]
      for (const t of [0,.5]) {
        const p = b.map((v,k)=>v+.5*t*((c[k]-before[k])+t*((2*before[k]-5*v+4*c[k]-after[k])+
          t*(3*(v-c[k])+after[k]-before[k]))))
        p[5]=.84+.24*sin((i+t)*PI/(guide.length-1))
        path.push(p)
      }
    }
    path.push(guide[guide.length-1])
    a.strand(color,path,thin?4:7,axis)
  }
  for (let row=0;row<2;row++) {
    for (let j=-6;j<=6;j++) {
      const th = (j + row*.41) * .294
      const x = sin(th), z = cos(th)
      const k = sin(j*47 + row*71)
      const y = .047 + row*.052 + .023*k
      const tone = (j + row + 8) % 3
      const color = row ? [pearl,ice,0xe3ecf2][tone] : [0xabbedb,ice,0x92accc][tone]
      const r = .112 + row*.011
      const axis = [z,0,-x]
      const points = [
        [-.026,.238 + row*.018,.002,.011,.009],
        [x*.065-.006,.231+row*.011,z*.066+.017,.037,.026],
        [x*r,.168 + row*.019,z*r+.012,.034,.02],
        [x*(r-.003)+.012,.114 + row*.035,z*(r+.003)+.019,.031,.018],
        [x*(r-.011)+.018,y+.018,z*(r-.001)+.035,.019,.013],
        [x*(r+.017)+.034,y-.048,z*(r+.014)+.052+k*.025,.0004,.0004],
      ]
      lock(color,points,axis)
      if(row) {
        lock(j%2 ? 0xfff8e4 : 0xe6effc,points.map(([px,py,pz,w,d],i)=>[
          px+x*d+z*w*.33,py+.004+k*.006,pz+z*d-x*w*.33,w*.085,d*.074
        ]),axis,true)
        if (j%2) lock(ice,[
          [x*.108,.192,z*.115,.006,.004],
          [x*.133,.143,z*.133+.033,.005,.004],
          [x*.121+.022,.084,z*.127+.047,.003,.003],
          [x*.174+.028,y-.071,z*.183+.068,.0003,.0003],
        ],axis,true)
      }
    }
  }
  for(const s of sides) {
    for(let j=0;j<4;j++) {
      const u=j/3
      const points=[
        [-.019,.245,-.024,.024,.016],
        [s*(.07-.048*u)-.009,.222+.015*u,-.074-.013*u,.037,.027],
        [s*(.101-.047*u),.169+.026*u,-.066-.044*u,.028,.019],
        [s*(.109-.041*u),.108+.051*u,-.057-.053*u,.015,.014],
        [s*(.097-.028*u),.034+.084*u,-.081-.032*u,.0005,.0005]
      ]
      lock([ice,pearl,0xd8e5f5,0xfaf5ec][j],points)
      lock(0xfff9ea,points.map(([x,y,z,w,d],i)=>[x+w*.28,y+.003,z-d,w*.076,d*.055]),[1,0,0],true)
    }
    lock(ice,[[s*.105,.175,-.037,.01,.008],[s*.12,.126,-.051,.008,.008],
      [s*.114,.074,-.094,.004,.004],[s*.109,.008,-.068,.0003,.0003]])
    for(let j=0;j<3;j++) {
      const h = j*.021
      a.strand(j===1?light:gold, [
        [s*.109,.116,-.06,.002,.002],
        [s*.131,.129+h*.34,-.058+h,.01,.009],
        [s*.143,.151+h*.44,-.041+h,.012,.012],
        [s*(.161-h*.4),.184+h,-.015+h,.0004,.0004]
      ],6,[0,1,0])
    }
    a.gem(s*.128,.135,-.067,.011)
  }
  lock(pearl,[[-.029,.252,-.016,.01,.011],[-.036,.254,-.064,.019,.019],
    [.002,.222,-.104,.021,.017],[.014,.182,-.126,.017,.011],[-.008,.143,-.133,.0001,.0001]])
  lock(ice,[[-.044,.238,-.092,.008,.009],[-.021,.226,-.119,.009,.007],
    [-.004,.185,-.13,.006,.005],[-.031,.125,-.121,.0002,.0002]])
  lock(ice,[[-.031,.237,.012,.017,.009],[-.038,.273,-.008,.012,.008],[-.068,.279,-.013,.008,.007],
    [-.099,.26,-.037,.0005,.0005]])
  lock(pearl,[[-.014,.248,.041,.01,.009],[.01,.268,.067,.007,.006],[.039,.264,.101,.0004,.0004]])
  const hair=a.mesh(head,material)
  hair.name='Wind-swept locks'
  return (t,mood,hurt,wind)=>{
    paint?.(t,mood,hurt)
    hair.rotation.x=.014*sin(t*3.2)-wind*.086
    hair.rotation.z=.012*sin(t*2.2)+wind*.018*sin(t*8)
  }
}

function sculptBody(chest, material) {
  const a = new Form()
  a.loft(blue, [
    [-.08,.173,.121,0,0,.64], [.02,.173,.117], [.14,.146,.104],
    [.213,.153,.11], [.36,.206,.136,0,-.006],
    [.451,.225,.129], [.493,.204,.105], [.538,.072,.085]
  ], 24, .032)
  a.loft(flesh, [[.485,.077,.08],[.592,.063,.067],[.646,.068,.07]],12)
  for (const s of sides) {
    a.strand(shell, [
      [s*.164,.466,-.067,.055,.02],[s*.132,.412,-.108,.049,.021],
      [s*.098,.325,-.124,.046,.015],[s*.044,.235,-.114,.037,.013],
      [-s*.033,.127,-.11,.03,.011]
    ])
    a.seam(gold,.007,[[s*.175,.478,-.085],[s*.152,.372,-.113],[s*.12,.305,-.111],[s*.072,.227,-.118]])
    a.seam(gold,.009,[[s*.108,.473,-.12],[s*.054,.333,-.146],[s*.005,.262,-.136]])
    a.seam(brass,.006,[[s*.015,.342,-.153],[s*.068,.358,-.15],[s*.096,.397,-.144]])
    a.seam(gold,.004,[[s*.013,.332,-.155],[s*.061,.338,-.15],[s*.085,.363,-.149]])
    a.oval(light,s*.105,.397,-.145,.011,.011,.008)
    a.oval(umber,s*.164,.086,.012,.052,.065,.078)
    a.oval(leather,s*.17,.112,-.037,.044,.041,.044)
    a.oval(brass,s*.171,.09,-.08,.014,.014,.008)
    a.seam(brass,.005,[[s*.16,.104,-.087],[s*.115,.054,-.122],[s*.07,.047,-.132],[0,.101,-.146]])
  }
  a.gem(0,.398,-.157,.036)
  a.loft(umber, [[.063,.18,.134],[.084,.18,.134],[.18,.164,.12],[.183,.166,.125]],16)
  for (const y of [.077,.155]) {
    a.loft(brass, [[y,.189,.143,0,0,.9,.026],[y+.009,.187,.144,0,0,1.4,.026]],16)
  }
  a.loft(leather, [[.084,.187,.14,0,0,.81,.026],[.115,.188,.141,0,0,1,.026]],16)
  a.gem(-.014,.115,-.147,.041,light)
  // Cowl and double folds over the shoulders.
  a.loft(ruby, [
    [.393,.224,.165,0,0,.68], [.445,.277,.17],
    [.497,.269,.17], [.541,.18,.15], [.569,.119,.125]
  ], 24,.039)
  a.loft(red, [
    [.416,.202,.173,0,0,.66,.021],[.45,.244,.184,0,0,.88,.02],
    [.499,.218,.172,0,0,1,.02],[.508,.182,.147,0,0,1,.02]
  ],24,.023)
  a.loft(0xe22538, [
    [.48,.176,.167,0,0,.7,-.023],[.513,.204,.172,0,0,1,-.021],
    [.564,.155,.147,0,0,1,-.016],[.582,.104,.112]
  ],24,.028)
  for (const s of sides) {
    a.seam(gold,.008,[[s*.225,.486,-.085],[s*.16,.456,-.145],[s*.08,.42,-.182],[0,.41,-.18]])
    a.seam(brass,.007,[[s*.232,.496,.069],[s*.16,.451,.144],[s*.083,.423,.181],[0,.411,.191]])
    a.oval(gold,s*.176,.465,.139,.034,.044,.016)
    a.gem(s*.175,.467,.155,.021)
  }
  a.gem(0,.443,-.19,.037)
  a.gem(0,.438,.199,.031,light)
  a.mesh(chest, material)
}

function sculptArm(chest, material, s) {
  const upper = joint(chest,'Shoulder',s*.22,.443,0)
  const lower = joint(upper,'Elbow',0,-.295,0)
  const palm = joint(lower,'Palm',0,-.301,-.008)
  const a = new Form()
  a.loft(blue,[[-.315,.05,.06],[-.267,.063,.067],[-.198,.071,.079],[-.112,.085,.092],[0,.084,.093]],12,.038)
  a.loft(ink,[[-.156,.077,.088],[-.1,.097,.11],[-.043,.099,.116]],12)
  for (let i=0;i<3;i++) {
    const y = -.153+i*.078
    const shift = s*(.016 + i*.006), tilt = s*(.012+i*.009)
    a.loft(i===2 ? shell : lapis,[
      [y,.09,.109,shift,0,.68,tilt],[y+.045,.091,.12,shift,0,1,tilt],
      [y+.081,.071,.094,shift,0,1.08,tilt],[y+.096,.042,.064,shift,0,1.08,tilt*.62],
      [y+.105,.003,.005,shift]
    ],18)
    a.loft(i===2 ? gold : brass,[
      [y,.091,.112,shift,0,.92,tilt],[y+.013,.096,.122,shift,0,1.17,tilt],
      [y+.024,.092,.115,shift,0,.98,tilt]
    ],12)
  }
  for(const f of sides) {
    a.seam(gold,.008,[[0,.059,f*.072],[s*.053,.048,f*.11],[s*.105,.057,f*.088],[s*.157,.109,f*.039]])
    a.oval(light,s*.048,-.032,f*.118,.009,.009,.008)
    a.seam(brass,.004,[[s*.097,.021,f*.083],[s*.114,.031,f*.063],[s*.136,.059,f*.032]])
    a.gem(s*.059,.033,f*.12,.015)
  }
  a.strand(gold,[[s*.102,.011,0,.018,.065],[s*.135,.064,0,.02,.05],[s*.163,.12,.015,.001,.001]])
  a.loft(gold,[[-.256,.068,.073],[-.244,.069,.074]],12)
  a.mesh(upper,material)
  const b = new Form()
  b.loft(ink,[[-.335,.042,.05],[-.211,.045,.054],[-.094,.061,.068],[-.016,.058,.061],[.037,.031,.043]],12)
  b.loft(steel,[[-.234,.05,.058],[-.196,.058,.065],[-.072,.068,.075],[-.027,.072,.071]],10)
  b.loft(blue,[[-.215,.056,.061],[-.081,.071,.078],[-.052,.075,.075]],10)
  for (const y of [-.244,-.211,-.091,-.064]) {
    const r = y < -.16 ? .057 : .074
    b.loft(y===-.211 ? brass : gold,[[y,r,r+.007],[y+.012,r+.004,r+.011]],12)
  }
  b.seam(gold,.009,[[s*.067,-.038,.032],[s*.064,-.114,.048],[s*.053,-.192,.041],[s*.041,-.226,.038]])
  b.gem(s*.042,-.127,.068,.026)
  b.oval(umber,0,-.298,0,.044,.066,.048)
  b.oval(leather,-s*.022,-.299,-.041,.02,.039,.021)
  for (let i=0;i<4;i++) {
    const z = -.037+.024*i
    b.oval(leather,s*.014,-.345+abs(z)*.5,z,.023,.034,.014,6)
    b.oval(brass,s*.031,-.32,z,.012,.011,.012,6)
  }
  b.mesh(lower,material)
  return {upper,lower,palm,s}
}

function sculptLeg(hips, material, s) {
  const thigh = joint(hips,'Hip',s*.098,-.008,0)
  const calf = joint(thigh,'Knee',0,-.425,0)
  const foot = joint(calf,'Ankle',0,-.397,0)
  const a = new Form()
  a.loft(ink,[[-.474,.051,.061],[-.409,.068,.073],[-.321,.074,.086],[-.16,.09,.104],[-.064,.098,.11],[.066,.069,.084]],12)
  for(const y of [-.304,-.275]) {
    a.loft(leather,[[y,.08,.094,0,0,.92,.027],[y+.022,.082,.098,0,0,1,.027]])
  }
  a.loft(blue,[[-.36,.098,.116,0,0,1,-s*.062],[-.193,.115,.132],[-.054,.109,.133],[.079,.086,.098]],18,.044)
  a.loft(brass,[[-.362,.106,.124,0,0,.76,-s*.062],[-.346,.109,.124,0,0,1.2,-s*.062]],16)
  a.loft(lapis,[[-.299,.115,.135,s*.016,0,.91,-s*.057],[-.087,.12,.139,s*.013,0,1,-s*.024],[.041,.094,.113]],18,.039)
  for(const f of sides) {
    a.seam(gold,.007,[[s*.014,.017,f*.123],[s*.021,-.156,f*.144],[s*.026,-.299,f*.143],[s*.082,-.34,f*.11],[s*.12,-.35,f*.048]])
    a.gem(s*.048,-.257,f*.137,.017,light)
  }
  a.mesh(thigh,material)
  const b = new Form()
  b.loft(umber,[[-.428,.056,.063],[-.353,.054,.061],[-.187,.074,.087,0,.018],[-.081,.077,.091,0,.012],[.031,.073,.076]],12)
  b.loft(blue,[[-.349,.059,.064],[-.227,.072,.082,0,.011],[-.118,.081,.091,0,.012],[-.069,.084,.096,0,.009]],12)
  b.loft(steel,[[-.329,.021,.019,0,-.048],[-.117,.067,.048,0,-.048],[-.07,.062,.049,0,-.042]],8)
  for(const y of [-.372,-.334,-.123,-.071]) {
    const r = y<-.15 ? .064 : .087
    b.loft(y===-.071 || y===-.334 ? gold : leather,[[y,r,r*1.13,0,.007],[y+.017,r+.003,r*1.13+.003,0,.007]],12)
  }
  b.oval(steel,0,-.012,-.068,.072,.086,.047)
  b.gem(0,-.004,-.114,.044,lapis)
  b.seam(gold,.006,[[s*.067,-.064,-.057],[s*.044,-.148,-.081],[s*.024,-.267,-.072],[0,-.334,-.067]])
  b.mesh(calf,material)
  const c = new Form()
  c.loft(ink,[[-.102,.002,.001,0,-.044],[-.101,.066,.137,0,-.058],[-.078,.072,.143,0,-.059],[-.065,.07,.131,0,-.058]],14)
  c.loft(leather,[[-.076,.071,.145,0,-.059],[-.046,.072,.136,0,-.058],[-.023,.064,.119,0,-.044],[.022,.057,.068],[.051,.054,.063]],14)
  c.loft(brass,[[-.069,.057,.062,0,-.146],[-.046,.058,.056,0,-.143],[-.026,.031,.026,0,-.139]],10)
  c.mesh(foot,material)
  return {thigh,calf,foot,s}
}

// Gold thread, a compass rose and a pair of feathers share one local atlas.
function brocade() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  const shade = ctx.createLinearGradient(0,0,0,1024)
  shade.addColorStop(0,'#840628')
  shade.addColorStop(.28,'#f62232')
  shade.addColorStop(.62,'#dc112b')
  shade.addColorStop(.9,'#af0929')
  shade.addColorStop(1,'#710026')
  ctx.fillStyle = shade
  ctx.fillRect(0,0,512,1024)
  const g = ctx.createLinearGradient(0,0,0,1024)
  g.addColorStop(0,'#b36c2a')
  g.addColorStop(.18,'#ffce61')
  g.addColorStop(.32,'#fff3b5')
  g.addColorStop(.59,'#e4872b')
  g.addColorStop(.88,'#ffdc86')
  g.addColorStop(1,'#c56927')
  const draw = (path,w = 0,paint = g) => {
    const p = new Path2D(path)
    ctx.fillStyle = ctx.strokeStyle = paint
    if (w) {
      ctx.lineWidth = w
      ctx.stroke(p)
    } else ctx.fill(p)
  }
  ctx.translate(256,0)
  ctx.lineJoin = 'miter'
  for (const s of sides) {
    ctx.save()
    ctx.scale(s,1)
    draw('M0 20 L155 170 L155 325 L76 485 L0 676 Z',0,'#a408293f')
    draw('M251 0 L251 1017 L5 1017 L5 636',11)
    draw('M236 0 L236 1002 L19 1002 L19 706',3)
    draw('M225 197 L225 676 L212 596 L215 322 Z',0,'#ffc45988')
    draw('M0 80 L88 152 L110 202 L168 151 L130 229 L109 216 L75 159 Z')
    draw('M47 272 Q132 256 196 113 Q193 250 47 272')
    draw('M58 299 Q159 271 187 204 Q161 302 58 299')
    draw('M54 322 Q120 314 158 271 Q119 350 54 322')
    draw('M48 333 Q94 371 157 314 Q129 363 78 362 L40 348 Z')
    draw('M37 357 Q51 380 98 383 Q48 400 27 369 Z')
    draw('M105 400 L0 536 L41 443 Z')
    draw('M33 453 L21 497 L146 371 L63 492 L0 554',4)
    draw('M0 572 L125 437 L125 479 L205 389 L113 540 L113 491 Z',0,'#ffae4a80')
    draw('M204 625 L204 884 L172 935 L96 864 L37 927 L106 836 L172 907 Z')
    draw('M24 985 L93 912 L159 973 L219 847 L219 977 Z',0,'#9f0829')
    draw('M36 983 L92 913 L157 974 L215 881 L215 982 L36 983',5)
    draw('M92 787 L109 825 L92 853 L75 825 Z')
    draw('M92 749 L132 824 L92 877 L53 824 Z',3)
    draw('M220 704 L206 738 L220 769 L232 738 Z')
    draw('M36 704 L27 679 L36 638 L46 679 Z')
    draw('M181 359 L190 380 L181 400 L170 380 Z')
    draw('M160 546 L178 576 L160 596 L142 576 Z',4)
    draw('M122 156 Q156 109 184 90 Q223 54 222 138 Q222 180 202 202',2)
    draw('M200 103 Q214 115 197 149 L190 130 Z')
    draw('M199 335 Q125 420 209 476 Q232 502 191 550 Q167 571 180 604',2.4)
    draw('M146 539 Q66 526 65 644 Q65 702 104 684 C126 673 98 635 85 663',2.4)
    draw('M109 725 Q143 684 125 656 Q107 627 138 598 Q93 617 114 657 Q134 690 109 725')
    draw('M64 713 Q37 658 64 583 Q30 607 45 666 Z')
    draw('M127 779 Q144 796 152 759 Q156 797 143 808 Z')
    draw('M166 923 Q172 896 188 896 Q169 883 166 861 Q163 883 146 896 Q163 896 166 923')
    draw('M178 452 Q196 488 175 505 Q168 481 178 452')
    for(let i=0;i<14;i++) {
      ctx.save()
      ctx.translate(224,29+69*i)
      draw('M0 -15 L5 0 L0 15 L-5 0 Z',1.7,'#ffd784b0')
      ctx.restore()
    }
    for(let j=0;j<6;j++) {
      ctx.fillStyle = '#ffc456'
      ctx.fillRect(176,673+j*29,4,7)
    }
    ctx.restore()
  }
  draw('M0 107 L42 246 L86 288 L40 332 L0 437 L-40 332 L-86 288 L-42 246 Z',8)
  draw('M0 156 L19 257 L58 288 L19 312 L0 392 L-19 312 L-58 288 L-19 257 Z',0,'#fff2a7')
  draw('M0 229 L26 287 L0 332 L-26 287 Z',0,'#841826')
  draw('M0 247 L14 287 L0 312 L-14 287 Z',0,'#9dfaff')
  draw('M0 414 L12 463 L0 485 L-12 463 Z')
  draw('M0 549 L15 579 L0 619 L-15 579 Z')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function mantle(chest) {
  const cols = 24, rows = 32
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array((cols+1)*(rows+1)*6), 3)
  pos.setUsage(T.DynamicDrawUsage)
  const uv = [], indices = [], rgb = []
  for(const s of sides) {
    for(let j = 0; j <= rows; j++) {
      for(let i = 0; i <= cols; i++) {
        const index = uv.length / 2
        const u = i/cols * s, v = j/rows
        uv.push(.5 + u*.5, 1-v)
        const shade = .92+.18*cos(u*13+v*2.6) - .09*cos(u*22-v*2.2)
        rgb.push(shade,shade,shade)
        if(i<cols && j<rows) {
          const b = index + cols + 1
          if (s>0) indices.push(index,b,index+1, index+1,b,b+1)
          else indices.push(index,index+1,b,index+1,b+1,b)
        }
      }
    }
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(indices)
  geo.boundingSphere = new T.Sphere(V(0,-.47,.39),1.4)
  const mat = new T.MeshStandardMaterial({vertexColors:true,map:brocade(),side:T.DoubleSide,roughness:.8,emissive:0x280104})
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        float thread = smoothstep(0.064,0.24,diffuseColor.g);
        roughnessFactor -= 0.42 * thread;
        metalnessFactor += 0.29 * thread;
      `)
      .replace('#include <opaque_fragment>',`
        vec3 viewDir = normalize(vViewPosition);
        float rim = pow(1.0 - saturate(dot(normal,viewDir)),2.2);
        outgoingLight += vec3(0.32,0.039,0.025) * rim;
        float shine = 0.28 + 0.59 * pow(max(0.0,1.0-abs(normal.y+normal.x*0.4-0.22)),6.0);
        outgoingLight += thread * shine * vec3(1.0,0.57,0.16);
        #ifdef USE_MAP
          float satin=pow(max(0.0,1.0-abs(normal.x*0.85+normal.y*0.26-0.18)),8.0);
          outgoingLight += (1.0-thread)*satin*vec3(0.059,0.009,0.014);
          float stone=smoothstep(0.19,0.57,diffuseColor.b);
          outgoingLight += stone*vec3(0.1,0.52,0.51);
          vec2 weaveUV=vMapUv*vec2(812.0,1420.0);
          float fade = 1.0-smoothstep(0.9,3.2,max(fwidth(weaveUV).x,fwidth(weaveUV).y));
          outgoingLight *= 1.0+fade*0.053*sin(weaveUV.x+weaveUV.y)*sin(weaveUV.y-weaveUV.x);
        #endif
        #include <opaque_fragment>
      `)
  }
  const cloth = new T.Mesh(geo,mat)
  cloth.position.set(0,.467,.162)
  cloth.castShadow = true
  cloth.receiveShadow = true
  cloth.name = 'Embroidered mantle'
  chest.add(cloth)
  return (t,flow,turn,tilt,impulse) => {
    cloth.rotation.x=tilt*.71
    let n = 0
    for(const s of sides) {
      for(let j=0;j<=rows;j++) {
        const v = j/rows, vv = v*v
        const split = max(0,(v-.59)/.41)
        const phase = t*3.3 - v*6 + flow*1.5
        const wave = sin(phase)
        const wind = (.155 + flow*.078) * vv + (.10*wave+.032*sin(t*5.1-v*9))*v
        const shift = wind - turn*.52*vv
        const twist = split*split*sin(t*4-v*3+s*1.8)
        const gap = (.095 + flow*.095 + .046*sin(t*3+s))*pow(split,1.47)
        const wake=impulse*vv
        const spread = .212+v*.123+vv*(.073+flow*.042) + wave*vv*.034+.082*wake
        for(let i=0;i<=cols;i++) {
          const u = i/cols
          const m = u*s
          const tail = .112-.235*abs(u-.37) - .046*u + s*.07*split
          const length = v*1.061 + vv*(tail + .025*cos(m*8+t*2 - v*7))
          const x = m*spread + s*gap + shift + .056*twist
          const y = -length*(1-.37*flow) - v*u*.023 + .07*vv*sin(t*4-7*v+m*3)+.076*twist*u+wake*(.136+.068*u)
          const z = -.057*u*u + v*.235 + flow*.68*v + .051*sin(3*v)+wake*(.144+.063*cos(m*8-v*4))
            + (.025+vv*.042)*sin(m*13+2*v+.46*wave)
            + .084*vv*sin(t*5-7*v+m*4) + .024*vv*sin(t*7-11*v+11*m)
            + .009*sin(27*m-2*v+wave) + .122*twist*u
          pos.setXYZ(n++,x,y,z)
        }
      }
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
}

function sigil(palm) {
  const f = new Form()
  for (let i = 0; i<12; i++) {
    const a = tau*i/12
    const x = cos(a)*.186, y = sin(a)*.186
    f.gem(x,y,0,i%3===0?.024:.012,i%3===0?light:mint)
    const b = a + PI/3
    f.seam(mint,.003,[[x,y,0],[cos(b)*.186,sin(b)*.186,0]])
  }
  for (const r of [.142,.196,.202]) {
    f.strand(r===.196?light:mint,Array.from({length:41},(_,i)=>{
      const a = tau*i/40
      return [r*cos(a),r*sin(a),0,r===.196?.0035:.002]
    }),4,[0,0,1])
  }
  f.oval(mint,0,0,0,.047,.047,.047)
  const mat = new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,side:T.DoubleSide,toneMapped:false})
  const mesh = f.mesh(palm,mat,false)
  mesh.position.set(0,-.139,0)
  mesh.receiveShadow = false
  return mesh
}

// Feather roots overlap the arch. Each vane lifts in the middle and tapers
// to a different point on the trailing edge, leaving a deep, scalloped fan.
function plume(a, start, mid, tip, width, palette, vein = true) {
  const [x,y,z] = start, [cx,cy,cz] = mid, [tx,ty,tz] = tip
  const cross = [-1,-.91,-.4,-.045,0,.045,.36,.93,1]
  const widths = [.072,.59,.91,1,.98,.87,.73,.57,.38,.19,.003]
  let index = a.pos.length/3
  for(let i=0;i<widths.length;i++) {
    const u=i/(widths.length-1), v=1-u
    const dx=(cx-x)*v+(tx-cx)*u, dy=(cy-y)*v+(ty-cy)*u
    const k=width*widths[i]/Math.hypot(dx,dy)
    const xx=x*v*v+2*v*u*cx+u*u*tx
    const yy=y*v*v+2*v*u*cy+u*u*ty
    const zz=z*v*v+2*v*u*cz+u*u*tz
    for(let j=0;j<cross.length;j++) {
      const p=cross[j]
      const edge=abs(p)>.95, shaft=vein && j===4 && i>1 && i<9
      const notch = i>5 && i%2===0 && edge ? .81 : 1
      const arc=(1-abs(p))*.32 + (shaft?.047:0)
      const color = shaft ? light : palette[i]
      a.point(xx-k*dy*p*notch,yy+k*dx*p*notch,zz+arc*width*widths[i],
        color,edge?.57:p<0?.84:1.22)
      if(j && i) {
        const n=index-cross.length
        a.indices.push(n-1,index-1,index,n-1,index,n)
      }
      index++
    }
  }
}

function wingGeometry() {
  const a = new Form()
  const flight = [ink,blue,0x19608a,0x138ca8,0x20baca,0x6de6e1,0xb8fbf2,0xe1f6ff,pearl,light,pearl]
  const shadow = [ink,ink,blue,0x26568d,0x317db1,0x43b1d7,0x80dbe7,0xb7f4ff,0xe0f5ff,ice,pearl]
  const cover = [ink,blue,lapis,0x59a6bc,0x87dfed,0xd5f7fb,pearl,light,gold,brass,light]
  const tips = [
    [.34,-.41,.39],[.51,-.49,.43],[.69,-.53,.48],[.91,-.54,.51],
    [1.14,-.5,.56],[1.37,-.44,.57],[1.56,-.37,.57],[1.77,-.26,.55],
    [1.94,-.13,.55],[2.08,.025,.53],[2.17,.215,.49],[2.26,.413,.42],
    [2.23,.628,.35],[2.24,.902,.27]
  ]
  for (let i=0;i<tips.length;i++) {
    const u=i/(tips.length-1)
    const [x,y,z]=tips[i]
    const rx=.057+1.07*u, ry=.04+.49*sin(1.45*u)
    plume(a,[rx,ry,.018+u*.026],[(rx+x)*.5+.06,(ry+y)*.5-.28*u+.054,.185+u*.11],
      tips[i],.143+.051*sin(PI*u),i%3===1 ? shadow : flight,i%2===1)
  }
  for (let i=0;i<12;i++) {
    const u=i/11, rx=.075+.973*u, ry=.053+.51*sin(1.52*u)
    const tx=.241+1.63*u, ty=-.232+.18*u+.634*u*u
    plume(a,[rx,ry,.086+u*.043],[(rx+tx)*.5+.023,ry*.46+ty*.54-.065*u,.267],
      [tx,ty,.419-u*.055],.12+.044*sin(PI*u),i%2 ? shadow : flight)
  }
  for(let i=0;i<10;i++) {
    const u=i/9
    const x=.059+1.019*u,y=.052+.508*sin(1.63*u)
    plume(a,[x,y,.166],[x+.067+u*.096,y-.104,.319],
      [x+.178+.232*u,y-.262+.191*u,.376],.088,cover,false)
  }
  // Lacquered spar, gold crest and turquoise stones at the two joints.
  const arch=[
    [-.047,-.043,0,.074,.072],[.137,.071,.137,.13,.087],
    [.372,.274,.174,.14,.071],[.537,.395,.21,.117,.065],
    [.806,.507,.226,.117,.052],[1.038,.539,.245,.071,.053],
    [1.363,.599,.27,.057,.027],[1.641,.664,.278,.011,.008],[1.764,.735,.278,.001,.001]
  ]
  a.strand(blue,arch,10,[0,1,0])
  for (const s of sides) {
    a.strand(gold,arch.map(([x,y,z,w,d],j)=>[
      x,y+s*w*.89,z+d*.5,min(.025,w*.53),min(.022,d*.5),.87+.25*sin(j*1.44)
    ]),7,[0,1,0])
  }
  a.strand(light,arch.map(([x,y,z,w,d])=>[x,y,z+d,w*.083,.006]),6,[0,1,0])
  for (const [x,y,z,r] of [[.178,.091,.224,.103],[.785,.524,.268,.086],[1.098,.557,.3,.042]]) {
    a.oval(brass,x,y,z,r,r,r*.46,14)
    a.oval(ink,x,y,z+.021,r*.84,r*.84,r*.48,14)
    a.gem(x,y,z+.046,r*.74)
    for(const s of sides) a.strand(light,[
      [x+s*r*.47,y-r*.74,z+.049,.004,.005],
      [x+s*r*.83,y,z+.048,.012,.01],
      [x+s*r*.62,y+r*.6,z+.057,.009,.01],
      [x+s*r*.38,y+r*1.52,z+.051,.001,.001]
    ])
  }
  for (let i=0;i<4;i++) {
    const x=.39+i*.143, y=.377+i*.061
    plume(a,[x,y,.243],[x+.042,y+.095,.272],[x+.128+i*.082,y+.246-i*.022,.222],
      .037+i*.005,cover,false)
  }
  for(let i=0;i<5;i++) {
    const x=1.18+i*.137,y=.576+i*.033
    a.strand(i%2?light:gold,[[x,y,.281,.009,.012],[x+.128,y+.044,.323,.017,.018],
      [x+.29,y+.113,.312,.009,.014],[x+.431,y+.235,.301,.0005,.0005]],6,[0,1,0])
  }
  // Suprathin silk pennants share the feather mesh and flex more than bone.
  const ribbons = a.pos.length/3
  for (const lane of [0,1]) {
    let index=a.pos.length/3
    for(let j=0;j<=22;j++) {
      const u=j/22
      const x=.785+u*(.746+lane*.167)+.08*sin(u*tau)
      const y=.5-u*(1.41+lane*.122)-.085*sin(u*PI)
      const z=.302+u*(.656+lane*.281)
      const w=(.032+.02*lane)*(.84+.29*sin(u*PI))*(j===22?.02:1)
      for(const v of [-1,-.76,.76,1]) {
        a.point(x+v*w,y+v*w*.53,z,abs(v)===1?light:lane?red:ruby,1)
        if(j && v!==-1) a.indices.push(index-5,index-1,index,index-5,index,index-4)
        index++
      }
    }
  }
  return {form:a,ribbons}
}

function skyWings(chest,material) {
  const {form,ribbons} = wingGeometry()
  const group=joint(chest,'Sunwings',0,.422,.149)
  const wing=form.mesh(group,material)
  wing.name='Starboard'
  const geometry=wing.geometry
  geometry.boundingSphere=new T.Sphere(V(1.01,0,.16),2.24)
  const other=wing.clone()
  other.scale.x=-1
  other.name='Port'
  group.add(other)
  const position=geometry.attributes.position
  position.setUsage(T.DynamicDrawUsage)
  const base=position.array.slice()
  const blueTone=geometry.attributes.color
  let goldTone
  function gilded() {
    if(goldTone) return goldTone
    goldTone=blueTone.clone()
    for(let i=0;i<goldTone.count;i++) {
      const red=blueTone.getX(i),green=blueTone.getY(i),blue=blueTone.getZ(i)
      if(blue>red || green>red) {
        const v=max(green,blue*.64)
        goldTone.setXYZ(i,.055+v*1.47,.017+v*v*.688+.107*v,.031+.48*red*red)
      }
    }
    return goldTone
  }
  return (t,flight,bank,crown,tilt)=>{
    group.visible=flight>.002
    if(!group.visible) return
    const palette=crown?gilded():blueTone
    if (geometry.attributes.color!==palette) geometry.setAttribute('color',palette)
    const phase=t*2.65+.36*sin(t*1.46)
    const flap=sin(phase)*.046 + sin(t*5.3)*.014
    group.rotation.x=tilt+.045*sin(phase+.9)
    const fold=1-flight
    group.scale.set(flight**.57,flight**.72,flight**.72)
    for (const side of sides) {
      const mesh=side<0?other:wing
      mesh.position.x=side*.167
      mesh.rotation.set(.025*side*bank,-side*(fold*1.03+.072),
        side*(fold*.535+flap)-.048*bank,'ZXY')
    }
    // Both halves share a buffer. Lag the wing tip behind the leading edge
    // and let the hems trail through the air without extra draw calls.
    for(let i=0;i<ribbons;i++) {
      const n=i*3, x=base[n], y=base[n+1], z=base[n+2]
      position.array[n+1]=y+x*x*.023*sin(phase-x*.95-z*.62)
      position.array[n+2]=z+.028*x*sin(phase*.77-x*.6)
    }
    for(let i=ribbons;i<position.count;i++) {
      const n=i*3, v=(i-ribbons)%92, u=Math.floor(v/4)/22
      const wave=t*5.47-u*8.55+(i-ribbons>=92?1:0)
      position.setXYZ(i,base[n]+u*(.145*sin(wave)-.27*bank),
        base[n+1]+.087*u*sin(wave+1),base[n+2]+u*.126*cos(wave*.81))
    }
    position.needsUpdate=true
  }
}

const clamp = n => min(1,max(0,n||0))
function smooth(start,end,value){
  const x=clamp((value-start)/(end-start))
  return x*x*(3-2*x)
}

// The astral focus is dormant until combat. It uses the existing costume
// material for its enamel and gold, plus one translucent band of star glass.
function starPrism(root,palm,material){
  const focus=joint(palm,'Starlight',0,-.02,0)
  const frame=new Form(),glass=new Form()
  frame.loft(blue,[[-.178,.016,.016],[-.141,.027,.027],[.094,.027,.027],[.147,.043,.043]],10)
  for(const y of [-.144,-.107,.079,.11,.131]){
    const r=y>.099?.046:.032
    frame.loft(gold,[[y,r,r],[y+.009,r+.003,r+.003]],10)
  }
  frame.gem(0,-.176,0,.038)
  for(let i=0;i<4;i++){
    const a=i*PI/2,x=sin(a),z=cos(a)
    frame.strand(i%2?gold:light,[
      [x*.029,.104,z*.029,.018,.015],[x*.112,.173,z*.112,.027,.018],
      [x*.083,.252,z*.083,.021,.012],[x*.121,.339,z*.121,.001,.001]
    ],6,[z,0,-x])
    frame.gem(.115*x,.179,.115*z,.024)
    glass.strand(0x63f1ff,[
      [x*.102,.237,z*.102,.002,.002],[x*.105,.484,z*.105,.011,.008],
      [x*.076,.82,z*.076,.006,.006],[x*.023,1.366,z*.023,.001,.001]
    ],4,[z,0,-x])
  }
  frame.mesh(focus,material,false)
  const crystal=joint(focus,'Star glass',0,.147,0)
  glass.loft(0x52e7ff,[[0,.028,.028],[.158,.088,.066],[.295,.073,.052],
    [1.118,.026,.021],[1.34,.001,.001]],6)
  glass.loft(0xeeffff,[[.016,.019,.018],[.2,.046,.038],[1.175,.009,.009],[1.369,.001,.001]],5)
  glass.gem(0,.068,0,.064,light)
  const glow=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide})
  glow.forceSinglePass=true
  glass.mesh(crystal,glow,false)
  const tip=joint(crystal,'Starlight tip',0,1.369,0)
  const ribbonGeometry=new T.BufferGeometry()
  const rows=19,columns=5
  const vertices=new T.BufferAttribute(new Float32Array(rows*columns*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(rows*columns*4),4).setUsage(T.DynamicDrawUsage)
  const indices=[]
  for(let j=0;j<rows-1;j++) for(let k=0;k<columns-1;k++){
    const a=j*columns+k,b=a+columns
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  ribbonGeometry.setAttribute('position',vertices)
  ribbonGeometry.setAttribute('color',colors)
  ribbonGeometry.setIndex(indices)
  ribbonGeometry.setDrawRange(0,0)
  const tint=glow.clone()
  tint.forceSinglePass=true
  const trail=new T.Mesh(ribbonGeometry,tint)
  trail.name='Afterglow'
  trail.frustumCulled=false
  root.add(trail)
  const frames=Array.from({length:rows},()=>({base:V(0,0,0),end:V(0,0,0),age:0}))
  const direction=V(0,0,0),up=V(0,1,0),a=V(0,0,0),b=V(0,0,0)
  const worldQ=new T.Quaternion(),palmQ=new T.Quaternion(),inverse=new T.Matrix4()
  const stops=[0,.35,.84,.952,1],alpha=[.015,.115,.39,.91,.035]
  let count=0,previous=0,style=-1
  return (t,dt,attack,pattern,level,directionX,directionY,power)=>{
    focus.visible=level>.015
    trail.visible=false
    if(!focus.visible){
      count=previous=0
      return
    }
    focus.scale.setScalar(level)
    crystal.scale.y=(.64+.344*power+.026*sin(t*5))*level
    crystal.rotation.y=t*2.17+attack*4
    const warm=pattern===3
    glow.color.setRGB(warm?3.45:1,warm?.69:1,warm?.28:1)
    glow.opacity=.68+.196*power+.069*sin(t*6.8)
    // Express a world-space arc in the animated palm's local frame.
    palm.updateWorldMatrix(true,false)
    worldQ.setFromRotationMatrix(inverse.extractRotation(root.matrixWorld))
    palmQ.setFromRotationMatrix(inverse.extractRotation(palm.matrixWorld)).invert()
    inverse.copy(root.matrixWorld).invert()
    a.setFromMatrixPosition(palm.matrixWorld).applyMatrix4(inverse)
    const reach=level*(.147+1.369*crystal.scale.y)*1.035
    directionY=max(directionY,-Math.asin(clamp((a.y-.125)/reach)))
    const planar=cos(directionY)
    direction.set(sin(directionX)*planar,sin(directionY),-cos(directionX)*planar)
    direction.applyQuaternion(worldQ).applyQuaternion(palmQ).normalize()
    focus.quaternion.setFromUnitVectors(up,direction)
    focus.rotateY(.32+attack*.68)
    if(!attack || attack<previous || style!==pattern || dt>.1) count=0
    previous=attack
    style=pattern
    if(!attack) return
    const life=warm?.165:pattern===2?.142:.112
    if(dt>0){
      for(let i=0;i<count;i++) frames[i].age+=dt
      while(count && frames[count-1].age>life) count--
      if(attack>.081 && attack<.829){
        const sample=frames.pop()
        frames.unshift(sample)
        tip.updateWorldMatrix(false,false)
        crystal.getWorldPosition(sample.base)
        tip.getWorldPosition(sample.end)
        sample.age=0
        count=min(rows,count+1)
        if(count>1 && sample.base.distanceToSquared(frames[1].base)>3.8)count=1
      }
    }
    if(count<2)return
    // Past samples stay in world space while the body moves or turns.
    for(let i=0;i<count;i++){
      const sample=frames[i],fade=1-sample.age/life
      a.copy(sample.base).applyMatrix4(inverse)
      b.copy(sample.end).applyMatrix4(inverse)
      for(let j=0;j<columns;j++){
        const index=i*columns+j,u=stops[j]
        direction.lerpVectors(a,b,u)
        vertices.setXYZ(index,direction.x,direction.y,direction.z)
        colors.setXYZW(index,warm?1:.085+u*.31,warm?.25+u*.47:.77+u*.22,warm?.071+u*.18:1,
          alpha[j]*fade*fade*(.32+.67*power))
      }
    }
    vertices.needsUpdate=colors.needsUpdate=true
    ribbonGeometry.setDrawRange(0,(count-1)*(columns-1)*6)
    trail.visible=true
  }
}

// The wrist targets stay in the traveler's forward frame while the spine turns.
const down=V(0,-1,0),aim=V(),elbow=V(),forearm=V()
const chestFrame=new T.Quaternion(),shoulderQ=new T.Quaternion(),elbowQ=new T.Quaternion()
function projectArm(arm,x,y,z,weight){
  const {s,upper,lower}=arm
  aim.set(x,y,z).applyQuaternion(chestFrame)
  const reach=T.MathUtils.clamp(aim.length(),.115,.594)
  aim.normalize()
  const along=(.295**2-.301**2+reach*reach)/(2*reach)
  elbow.set(s*.81,-.86,.48).applyQuaternion(chestFrame)
  elbow.addScaledVector(aim,-elbow.dot(aim)).normalize()
  elbow.multiplyScalar(Math.sqrt(max(0,.295**2-along**2))).addScaledVector(aim,along)
  forearm.copy(aim).multiplyScalar(reach).sub(elbow).normalize()
  shoulderQ.setFromUnitVectors(down,elbow.normalize())
  upper.quaternion.slerp(shoulderQ,weight)
  forearm.applyQuaternion(shoulderQ.invert())
  elbowQ.setFromUnitVectors(down,forearm)
  lower.quaternion.slerp(elbowQ,weight)
}

export function createHero() {
  const root = new T.Group()
  root.name = 'Traveler'
  const rig = joint(root,'Rig')
  rig.scale.setScalar(1.035)
  const hips = joint(rig,'Pelvis',0,.935,0)
  const chest = joint(hips,'Spine')
  const head = joint(chest,'Head',0,.568,-.028)
  const material = costumeMaterial()
  const expression = sculptHead(head,material)
  sculptBody(chest,material)
  const arms = sides.map(s => sculptArm(chest,material,s))
  const legs = sides.map(s => sculptLeg(hips,material,s))
  const cape = mantle(chest)
  let wings,prism,stance=0
  let pace = 0, gait = 0, flow = 0, turn = 0, yaw = null
  function update(t,dt,state={}) {
    const speed = clamp(state.speed), attack = clamp(state.attack), skill = clamp(state.skill)
    const dash=clamp(state.dodge)
    const hurt = sin(PI*clamp(state.hurt)), dodge = sin(PI*dash)
    const flight=clamp(state.flight)
    const bank=flight*T.MathUtils.clamp(Number(state.bank)||0,-1,1)
    const air = sin(PI*clamp(state.jump))*(1-flight)
    const motion = min(.08,max(0,dt||0))
    gait += (speed-gait)*(1-Math.exp(-14*motion))
    const delta = root.rotation.y-(yaw??root.rotation.y)
    yaw = root.rotation.y
    const angular = Math.atan2(sin(delta),cos(delta))
    turn += (T.MathUtils.clamp(angular/max(.01,motion)*.18,-1,1)-turn)*(1-Math.exp(-7*motion))
    pace = (pace + motion*(6+7.4*gait)) % tau
    const stride = gait*(1-dodge)*(1-air)*(1-flight)
    const step = sin(pace)*stride
    const style=state.counter && attack?3:state.combo===2?2:state.combo===1?1:0
    const reverse=style===1,spin=style===2,counter=style===3
    const echo=!!(state.echo&&skill&&!counter)
    const progress=counter?attack:echo?skill:0
    const impact=counter?.31:.32
    const action=smooth(0,.139,progress)*(1-smooth(.614,1,progress))
    const transfer=smooth(.138,impact,progress)
    const recoil=smooth(impact+.034,.57,progress)
    const load=action*(1-transfer),drive=action*transfer*(1-recoil),follow=action*recoil
    const wake=smooth(impact-.095,impact+.121,progress)*(1-smooth(.51,.964,progress))
    const cast=echo?action:smooth(0,.215,skill)*(1-smooth(.532,1,skill))
    const bloom=echo?drive+.43*follow:smooth(.185,.378,skill)*(1-smooth(.51,.934,skill))
    const hit=counter?action:smooth(0,.152,attack)*(1-smooth(.613,1,attack))
    const twist=reverse?-1:1
    const cut=smooth(.137,.538,attack)
    const lunge=counter?-.85*load+.52*drive+.88*follow:hit*(cut*2-1)*twist
    const thrust=counter?drive+.28*follow:smooth(.149,.312,attack)*(1-smooth(.421,.789,attack))
    const burst=smooth(0,.152,dash)*(1-smooth(.623,1,dash))
    const ready=(state.combat||attack||skill) && !flight
    stance+=((ready?1:0)-stance)*(1-Math.exp(-motion*(ready?16:10)))
    if(!motion && ready && !prism) stance=1
    const guard=stance*(1-hit)*(1-cast)*(1-dodge)*(1-flight)
    // Only the visual rig turns. Gameplay continues to aim down local -Z.
    const revolution=spin?tau*(.066*smooth(0,.174,attack)+.934*smooth(.174,.825,attack)):0
    rig.rotation.y=revolution
    const breath = sin(t*2.14+.22*sin(t*.83))
    const rest = (1-stride)*(1-cast)*(1-hit)*(1-air)*(1-dodge)*(1-flight)
    const sway = (.023*sin(.82*t)+.014*sin(.49*t))*rest
    flow += (clamp(.7*gait+.6*air+.86*dodge+.4*hit+.5*cast+flight)-flow)*(1-Math.exp(-9*motion))
    hips.position.y = .926 - .039*stride - .034*stride*cos(pace*2)
      - .197*burst-.07*dodge-.045*hurt-.146*cast+.112*bloom-.045*hit-.065*thrust-.045*guard
    hips.position.x = .012*step+sway+.087*burst+.042*lunge
    hips.position.z = -.111*thrust-.054*bloom+.068*(cast-bloom)-.082*burst
    hips.position.y += flight*.043*sin(t*2.65-.6)
    const tilt=flight*(.36+.239*gait+.026*sin(t*1.76))
    hips.rotation.set(-tilt-.066*hit-.132*burst,-.12*step+sway+.29*lunge-.15*guard-.24*burst,
      -.36*bank+.142*burst-.038*lunge,'ZXY')
    chest.rotation.set(-.015-.018*breath-.23*stride-.69*burst-.12*air+.23*hurt-.21*thrust-.23*cast+.39*bloom-.063*guard,
      step*.32+.53*lunge+.025*sin(t*1.86)+turn*.13+.17*burst-.18*guard+.221*cast-.339*bloom,
      -.03*step+.094*dodge-.07*hurt+.118*lunge+turn*.18*(1-flight)-sway*1.42)
    head.rotation.set(.02+.22*stride+.52*burst+.035*sin(t*1.6)+tilt*.72+.169*thrust+.143*cast-.32*bloom,
      -.16*step+.11*sin(t*.79)-.47*lunge+turn*.16-.18*bank+.27*guard,.022*breath-turn*.11+.15*bank)
    if(action){
      // Sink into the rear leg, then carry the weight past the planted foot.
      hips.position.y+=counter?-.097*load+.018*drive+.027*follow:-.044*drive+.041*follow
      hips.position.z+=.072*load-.097*drive-.041*follow
      hips.position.x+=counter?.09*load+.039*drive:-.045*load+.048*drive
      chest.rotation.x+=counter?.109*load-.086*drive+.106*follow:.301*load-.449*drive+.055*follow
      chest.rotation.z+=counter?-.08*load+.046*drive:-.098*load+.077*drive
      head.rotation.x+=counter?-.096*load+.103*drive-.122*follow:-.255*load+.398*drive
      head.rotation.y-=.213*lunge+.153*load*(echo?1:0)
      chestFrame.multiplyQuaternions(hips.quaternion,chest.quaternion).invert()
    }
    // Drive the ankle through its contact patch, then solve both leg segments.
    // At full extension the runner leaves the ground for the flight phase.
    const spread = .077+.2*cast+.087*dodge+.102*hit+.058*guard
    for (const {s,thigh,calf,foot} of legs) {
      const recovery = max(0,s*cos(pace))
      const toe = -.83*stride*recovery+.125*step*s-.56*air
      const contact = .475*step*(1+.263*cos(pace)**2)*(1-.39*max(hit,cast))
      const reach = contact*s + s*(.047*(1-stride)+.158*hit+.088*cast+.249*air+.239*burst+.074*guard)
        -.111*thrust-.082*burst
      const lift = .245*stride*recovery*recovery + (s>0?.24:.103)*air+(s<0?.183:.036)*burst
      const sole = .102*cos(toe)-.058*sin(toe)+.137*abs(sin(toe))
      const height = max(.22,(hips.position.y-.008-sole-lift)/cos(spread))
      const a = .425, b = .397
      const knee = Math.acos(min(.997,max(-1,(reach*reach+height*height-a*a-b*b)/(2*a*b))))
      const swing = Math.atan2(reach,height)+Math.atan2(b*sin(knee),a+b*cos(knee))
      thigh.rotation.set(swing,-s*.075,s*spread,'YZX')
      calf.rotation.x = -knee
      foot.rotation.set(knee-swing,0,-s*spread)
      foot.rotateX(toe)
      if(flight) {
        const drift=sin(t*2.19+s*1.28)
        thigh.rotation.x+=(.058+s*.17+.064*drift-swing)*flight
        thigh.rotation.z+=.081*s*flight+.108*bank
        calf.rotation.x+=(knee-.44-s*.086+.06*drift)*flight
        foot.rotation.x+=(-.6-foot.rotation.x)*flight
      }
    }
    for (const arm of arms) {
      const {s,upper,lower}=arm
      const lead=s>0
      const spread = .163+.025*breath+stride*.075+air*.72
      upper.position.y = .434+.008*breath+.016*stride*cos(pace)*s+.015*cast+.033*thrust
      upper.rotation.set(-.225-.13*stride-.77*step*s+.43*air+.076*s*rest+.19*hurt+.24*guard,
        s*(.11+.13*stride+.18*air)-.13*guard,s*(spread+.078*guard))
      lower.rotation.set(.35+.75*stride-.16*step*s+.49*air+.24*hurt+(lead?.46:.73)*guard,
        -.12*s, -.087*s + sway)
      if(action){
        const push=transfer*(1-recoil)
        if(echo){
          projectArm(arm,s*(.365-.291*push-.06*recoil),
            -.187+.32*push+.408*recoil+(lead?.038:-.038),-.21-.391*push-.078*recoil,action)
        }else if(lead){
          projectArm(arm,.235-.337*push-.476*recoil,
            -.298+.418*push+.71*recoil,.025-.633*push-.313*recoil,action)
        }else{
          projectArm(arm,-.075-.291*push-.19*recoil,
            .026-.284*push-.365*recoil,-.457+.71*push+.531*recoil,action)
        }
      }else if(hit){
        if(lead){
          const arc=spin?-.13:reverse?-.18:-.79*lunge
          upper.rotation.x+=(1.11+.28*thrust+arc-upper.rotation.x)*hit
          upper.rotation.y+=((spin?-.66:.68*lunge)+.242-upper.rotation.y)*hit
          upper.rotation.z+=((spin?.84:.235-.42*lunge)-upper.rotation.z)*hit
          lower.rotation.x+=(.85-.68*thrust+.22*cut-lower.rotation.x)*hit
          lower.rotation.y+=(-.145+.26*lunge-lower.rotation.y)*hit
        }else{
          upper.rotation.x+=(-.69-.29*lunge+.34*(1-thrust)-upper.rotation.x)*hit
          upper.rotation.z+=(-.58-.23*thrust-upper.rotation.z)*hit
          lower.rotation.x+=(1.17-.79*thrust-lower.rotation.x)*hit
        }
      }
      if(cast&&!echo){
        upper.rotation.x+=(.338-upper.rotation.x)*cast+1.51*bloom
        upper.rotation.y+=(s*.42-upper.rotation.y)*cast-s*.795*bloom
        upper.rotation.z+=(s*.13-upper.rotation.z)*cast+s*.96*bloom
        lower.rotation.x+=(1.572-lower.rotation.x)*cast-1.316*bloom
        lower.rotation.z+=s*(-.36*cast+.49*bloom)
      }
      if(burst){
        upper.rotation.x+=((lead?-1.09:.46)-upper.rotation.x)*burst
        upper.rotation.z+=(s*(.415+.19*dodge)-upper.rotation.z)*burst
        lower.rotation.x+=((lead?.113:1.19)-lower.rotation.x)*burst
      }
      if(flight) {
        const glide=flight*(1-max(cast,hit))
        upper.rotation.x+=(-.54-upper.rotation.x+.052*sin(t*2.1))*glide
        upper.rotation.z+=(s*.948-upper.rotation.z-.14*bank)*glide
        lower.rotation.x+=(.136-lower.rotation.x)*glide
        lower.rotation.z+=s*.064*glide
      }
      const power = max(cast,counter?thrust:0)
      if(power>.012 && !arm.magic)arm.magic=sigil(arm.palm)
      const magic=arm.magic
      if(magic)magic.visible=power>.012
      if(magic?.visible) {
        if(echo){
          magic.quaternion.copy(lower.quaternion).invert()
          shoulderQ.copy(upper.quaternion).invert()
          magic.quaternion.multiply(shoulderQ).multiply(chestFrame)
          magic.rotateY(s*(.78*(1-transfer)+.39*recoil))
          magic.rotateZ(t*4*s)
        }else magic.rotation.set(PI/2,t*4*s,0,'YXZ')
        magic.scale.setScalar(power*(.87+bloom*(echo?.37:1.32)))
        magic.material.opacity = power
      }
    }
    const level=max(stance,hit)*(1-flight)*(1-cast*.91)
    if(level>.015 && !prism)prism=starPrism(root,arms[1].palm,material)
    if(prism){
      const sweep=spin?1.835:counter?1.043-1.107*transfer-.551*recoil:-1.61*lunge
      const elevation=counter?-.46+.641*transfer+.673*recoil:reverse?.173*lunge:spin?.095:-.712*lunge
      const azimuth=.79*(1-hit)+hit*sweep+.78*burst-revolution
      const pitch=(.407+.041*breath)*(1-hit)+elevation*hit+.15*burst
      prism(t,dt,attack,style,level,azimuth,pitch,thrust)
    }
    material.emissive.setRGB(hurt*.44+cast*.034+(counter?.174*thrust:0),cast*.135,cast*.17)
    expression(t,max(hit,cast),hurt,flow)
    cape(t,flow*(1-.47*flight),lunge+.58*turn+.33*bank+(echo?.38*load-.29*wake:0),tilt,wake)
    if(flight && !wings) wings=skyWings(chest,material)
    wings?.(t,flight,bank,!!state.crowned,tilt)
  }
  update(0,0)
  return {root,update}
}
