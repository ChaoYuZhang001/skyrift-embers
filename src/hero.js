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
  indices = []
  point(x, y, z, color, value) {
    const c = linear(color)
    this.pos.push(x, y, z)
    this.rgb.push(c.r * value, c.g * value, c.b * value)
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
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.castShadow = shadows
    mesh.receiveShadow = shadows
    parent.add(mesh)
    return mesh
  }
}

function sculptHead(head, material) {
  const a = new Form()
  a.loft(flesh, [
    [-.008,.016,.031,0,-.066,.68], [.012,.05,.073,0,-.036,.8],
    [.054,.082,.092,0,-.017], [.105,.1,.099,0,-.009],
    [.161,.1,.103], [.214,.08,.088], [.242,.02,.025]
  ], 18)
  a.loft(flesh, [[.057,.01,.01,0,-.1,.72],[.069,.012,.021,0,-.103],[.123,.007,.005,0,-.103]], 8)
  a.seam(0x9e4b45,.0026,[[-.018,.034,-.105],[0,.032,-.109],[.018,.035,-.105]])
  for (const s of sides) {
    a.oval(flesh,s*.092,.088,.003,.016,.036,.021)
    a.oval(blush,s*.102,.085,.002,.009,.019,.014)
    a.oval(gold,s*.103,.058,.002,.009,.01,.01)
    a.gem(s*.105,.033,.002,.009)
    a.oval(shell,s*.04,.097,-.098,.022,.009,.006)
    a.oval(0x1d606a,s*.038,.097,-.105,.008,.009,.003)
    a.oval(ink,s*.038,.097,-.108,.004,.006,.002)
    a.oval(pearl,s*.042,.1,-.11,.002,.002,.001)
    a.seam(ink,.003,[[s*.018,.1,-.109],[s*.036,.106,-.106],[s*.056,.106,-.098],[s*.066,.109,-.091]])
    a.seam(steel,.004,[[s*.017,.12,-.11],[s*.045,.13,-.104],[s*.064,.129,-.092]])
  }
  a.loft(0x91acca, [
    [.045,.072,.057,0,.044,.6], [.1,.11,.091,0,.034,.8],
    [.166,.119,.122,0,.013], [.218,.104,.109,0,.012], [.26,.04,.047,0,.002]
  ], 16)
  // Layers fan away from the part, breaking the silhouette around the nape.
  for (let row = 0; row < 2; row++) {
    for (let j = -7; j <= 7; j++) {
      const th = (j + row*.34) * .285
      const x = sin(th), z = cos(th)
      const k = sin(j*47 + row*71)
      const y = .068 + row*.058 + .017*k
      const tone = (j + row + 8) % 3
      const color = row === 1 ? [0xfaf9ef,ice,0xe3ecf2][tone] : [0xabbedb,ice,0x92accc][tone]
      const r = .118 + row*.011
      a.strand(color, [
        [-.022,.242 + row*.021,.009,.015,.008],
        [x*.078,.239 + row*.012,z*.082+.017,.041,.019],
        [x*r,.168 + row*.025,z*r+.017,.037,.023],
        [x*r+.009,.112 + row*.044,z*(r+.003)+.02,.03,.018,.88],
        [x*(r-.012)+.019,y-.031,z*(r+.006)+.035,.02,.013,.84],
        [x*(r+.017)+.031,y-.072,z*(r+.039)+.053+k*.022,.0005,.0005,1.1],
      ], 6, [z, 0, -x])
    }
  }
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const k = j*.016
      a.strand(j%2 === 0 ? ice : pearl, [
        [-.02,.254,0,.017,.014],
        [s*(.06-k),.235,-.075,.041,.028],
        [s*(.1-k),.176,-.072-k,.029,.019],
        [s*(.116-k),.111+j*.015,-.061-k,.016,.012,.93],
        [s*(.101-k),.021+j*.032,-.073-k,.001,.001,.75],
      ])
    }
    a.strand(gold, [
      [s*.109,.132,-.055,.008,.009],
      [s*.126,.156,-.016,.011,.018],
      [s*.135,.19,.015,.008,.015],
      [s*.146,.227,.049,.001,.001]
    ])
    a.gem(s*.125,.146,-.045,.013)
  }
  a.strand(pearl, [[-.033,.239,.024,.017,.014],[-.056,.284,-.021,.015,.012],[-.08,.285,-.047,.001,.001]])
  a.mesh(head, material)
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
    a.oval(leather,s*.164,.086,.012,.055,.065,.078)
    a.oval(brass,s*.171,.09,-.055,.018,.018,.01)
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
  const upper = joint(chest,'Shoulder',s*.226,.443,0)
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
      [y+.088,.066,.094,shift,0,1.08,tilt],[y+.105,.006,.015,shift]
    ],12)
    a.loft(i===2 ? gold : brass,[
      [y,.091,.112,shift,0,.92,tilt],[y+.013,.096,.122,shift,0,1.17,tilt],
      [y+.024,.092,.115,shift,0,.98,tilt]
    ],12)
  }
  for(const f of sides) {
    a.seam(gold,.008,[[0,.059,f*.072],[s*.053,.048,f*.11],[s*.105,.057,f*.088],[s*.157,.109,f*.039]])
    a.oval(light,s*.048,-.032,f*.118,.009,.009,.008)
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
  const ctx = canvas.getContext('2d')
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
  const cols = 16, rows = 24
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
  const mat = new T.MeshStandardMaterial({vertexColors:true,map:brocade(),side:T.DoubleSide,roughness:.78,emissive:0x300104})
  const cloth = new T.Mesh(geo,mat)
  cloth.position.set(0,.467,.162)
  cloth.castShadow = true
  cloth.receiveShadow = true
  cloth.name = 'Embroidered mantle'
  chest.add(cloth)
  return (t,flow,turn) => {
    let n = 0
    for(const s of sides) {
      for(let j=0;j<=rows;j++) {
        const v = j/rows, vv = v*v
        const split = max(0,(v-.52)/.48)
        const wave = sin(t*3.3 - v*6 + flow*1.5)
        const wind = (.118 + flow*.075) * vv + (.064*wave + .018*sin(t*7 - v*9))*v
        const shift = (wind - turn*.48*vv) * 1.18
        for(let i=0;i<=cols;i++) {
          const u = i/cols
          const m = u*s
          const tail = .11-.195*abs(u-.32) - .035*u + s*.044*split
          const length = v*1.02 + vv*(tail + .035*cos(m*8+t*2 - v*7))
          const spread = .21+v*.136+vv*(.068+flow*.04) + wave*vv*.028
          const gap = (.109 + flow*.17 + .036*sin(t*3+s))*pow(split,1.47)
          const x = m*spread + s*gap + shift
          const y = -length*(1-.43*flow) - v*u*.023 + .04*vv*sin(t*4 - 7*v + m*3)
          const z = -.058*u*u + v*.21 + flow*.64*v + .052*sin(3*v)
            + (.033+vv*.029)*sin(m*13+2*v+.46*wave)
            + .066*vv*sin(t*5-7*v+m*4) + .028*vv*sin(t*9-11*v+11*m)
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

const clamp = n => min(1,max(0,n||0))
export function createHero() {
  const root = new T.Group()
  root.name = 'Traveler'
  const rig = joint(root,'Rig')
  rig.scale.setScalar(1.035)
  const hips = joint(rig,'Pelvis',0,.935,0)
  const chest = joint(hips,'Spine')
  const head = joint(chest,'Head',0,.568,-.028)
  const material = new T.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.07,side:T.DoubleSide})
  sculptHead(head,material)
  sculptBody(chest,material)
  const arms = sides.map(s => {
    const arm = sculptArm(chest,material,s)
    arm.magic = sigil(arm.palm)
    return arm
  })
  const legs = sides.map(s => sculptLeg(hips,material,s))
  const cape = mantle(chest)
  let pace = 0, gait = 0, flow = 0
  function update(t,dt,state={}) {
    const speed = clamp(state.speed), attack = clamp(state.attack), skill = clamp(state.skill)
    const hurt = sin(PI*clamp(state.hurt)), dodge = sin(PI*clamp(state.dodge))
    const air = sin(PI*clamp(state.jump))
    const motion = min(.08,max(0,dt))
    gait += (speed-gait)*(1-Math.exp(-14*motion))
    pace = (pace + motion*(6+7*gait)) % tau
    const stride = gait*(1-dodge)*(1-air)
    const step = sin(pace)*stride
    const cast = pow(max(0,sin(skill*PI)),.78)
    const hit = sin(attack*PI)
    const lunge = hit*Math.tanh(11*(attack-.33))
    const thrust = max(0,lunge)
    const breath = sin(t*2.4)
    flow += (clamp(.7*gait+.6*air+.86*dodge+.4*hit+.5*cast)-flow)*(1-Math.exp(-9*motion))
    hips.position.y = .926 - .039*stride - .034*stride*cos(pace*2)
      - .24*dodge - .045*hurt - .057*cast - .043*hit
    hips.position.x = .012*step
    hips.rotation.y = -.12*step
    chest.rotation.set(-.015-.018*breath-.23*stride-.49*dodge-.12*air+.23*hurt-.15*thrust+.068*cast,
      step*.32+.49*lunge+.025*sin(t*1.86), -.03*step + .1*dodge - .07*hurt+.065*hit)
    head.rotation.set(.02+.22*stride+.25*dodge+.042*sin(t*1.6),-.16*step+.08*sin(t*.79)-.35*lunge,.022*breath)
    // Drive the ankle through its contact patch, then solve both leg segments.
    // At full extension the runner leaves the ground for the flight phase.
    const spread = .077+.12*cast+.06*dodge
    for (const {s,thigh,calf,foot} of legs) {
      const recovery = max(0,s*cos(pace))
      const toe = -.83*stride*recovery+.125*step*s-.56*air
      const reach = .475*step*s + s*(.047*(1-stride)+.186*hit+.088*cast+.249*air+.113*dodge)
      const lift = .245*stride*recovery*recovery + (s>0?.24:.103)*air
      const sole = .102*cos(toe)-.058*sin(toe)+.137*abs(sin(toe))
      const height = max(.22,(hips.position.y-.008-sole-lift)/cos(spread))
      const a = .425, b = .397
      const knee = Math.acos(min(.997,max(-1,(reach*reach+height*height-a*a-b*b)/(2*a*b))))
      const swing = Math.atan2(reach,height)+Math.atan2(b*sin(knee),a+b*cos(knee))
      thigh.rotation.set(swing,-s*.075,s*spread,'YZX')
      calf.rotation.x = -knee
      foot.rotation.set(knee-swing,0,-s*spread)
      foot.rotateX(toe)
    }
    for (const {s,upper,lower,magic} of arms) {
      const punch = s>0 ? hit : 0
      const extend = s>0 ? thrust : 0
      const spread = .18+.043*breath+stride*.063+air*.72+.41*dodge
      upper.rotation.set(-.225-.13*stride-.7*step*s-.68*dodge+.43*air
        + (s>0?1.51*lunge:-.38*lunge) + .48*cast + .19*hurt,
        s*(.11+.13*stride+.18*air-.2*cast)+.43*thrust, s*(spread+.2*hit+1.14*cast-.2*extend))
      lower.rotation.set(.35+.66*stride+.48*dodge+.49*air+.24*hurt+.83*punch-.78*extend+.54*cast,
        -.12*s, -.087*s)
      const power = max(cast,s>0?hit:0)
      magic.visible = power>.012
      if(magic.visible) {
        magic.rotation.set(PI/2,t*4*s,0,'YXZ')
        magic.scale.setScalar(power*(1+cast*.65))
        magic.material.opacity = power
      }
    }
    material.emissive.setRGB(hurt*.44+cast*.034,cast*.135,cast*.17)
    cape(t,flow,lunge)
  }
  update(0,0)
  return {root,update}
}
