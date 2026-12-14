import * as THREE from 'three';

const PI = Math.PI;
const TAU = PI * 2;
const sin = Math.sin, cos = Math.cos;
const ivory = 0xffedd2, pearl = 0xfff6df, stone = 0xe1ceaf;
const shade = 0x9f98a4, slate = 0x545674, gold = 0xf7b942, gilt = 0xffe189;
const lapis = 0x176d9e, cobalt = 0x153264, jade = 0x13888b;
const enamel = 0x06596c, verdigris = 0x28c7bd, bronze = 0xad5821;
const night = 0x172443, glass = 0x52c5df, lamp = 0xffca72;
const colourCache = new Map();

// Flat stone facets with occlusion painted into the bevels. Each district is
// culled separately and needs just one indexed draw for the static masonry.
function mason(glazed=false) {
  // Reuse the same staging buffers across all five districts. Only the
  // occupied range of each attribute is copied into the final geometry.
  const size = glazed ? 8192 : 49152;
  const pos = new Float32Array(size*3), col = new Float32Array(size*3);
  const norm = glazed ? null : new Float32Array(size*3);
  const uv = new Float32Array(size*2), ix = new Uint16Array(size*2);
  let vertices = 0, indices = 0;
  const u = new THREE.Vector3(), v = new THREE.Vector3();
  function face(points, tint, bottom = 1, top = bottom, tex=null, tiles=false) {
    const offset = vertices;
    if (offset+points.length>size) throw new RangeError('Citadel geometry capacity exceeded');
    if (!colourCache.has(tint)) colourCache.set(tint, new THREE.Color(tint));
    const c = colourCache.get(tint);
    if(norm) {
      const [a, b, d] = points;
      u.set(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
      v.set(d[0]-a[0], d[1]-a[1], d[2]-a[2]);
      u.cross(v).normalize();
    }
    const side = Math.abs(u.x) > Math.abs(u.z), flat = !tiles && Math.abs(u.y) > .8;
    // Each half of the atlas spans 20 metres. Translate each face by whole
    // texture courses, keeping the mortar aligned through adjoining facets.
    const axis = side ? 2 : 0, vertical = flat ? 2 : 1;
    const originX = Math.round((points[0][axis]+points[2][axis])*.4)*1.25;
    const originY = Math.round((points[0][vertical]+points[2][vertical])*.4)*1.25;
    const polished = tint===gold || tint===gilt || tint===bronze;
    for (let i = 0; i < points.length; i++) {
      const [x, y, z] = points[i];
      const ao = i < 2 ? bottom : top;
      const p=vertices*3,q=vertices*2;
      pos[p]=x;pos[p+1]=y;pos[p+2]=z;
      if(norm) {
        norm[p]=u.x;norm[p+1]=u.y;norm[p+2]=u.z;
      }
      const value=polished ? ao*(i<2?.94:1.48) : ao;
      col[p]=c.r*value;col[p+1]=c.g*value;col[p+2]=c.b*(.14+.86*value);
      uv[q]=tex ? tex[i*2] : (tiles ? .75 : .25)+((side ? z : x)-originX)*.025;
      uv[q+1]=tex ? tex[i*2+1] : .5+((flat ? z : y)-originY)*.05;
      vertices++;
    }
    ix[indices++]=offset;ix[indices++]=offset+1;ix[indices++]=offset+2;
    if (points.length === 4) {
      ix[indices++]=offset;ix[indices++]=offset+2;ix[indices++]=offset+3;
    }
  }
  function finish(root, material) {
    if (!indices) return;
    const g = new THREE.BufferGeometry();
    for (const [name, data, stride] of [['position', pos, 3], ['color', col, 3], ['normal', norm, 3], ['uv', uv, 2]]) {
      if(data)g.setAttribute(name, new THREE.BufferAttribute(data.slice(0,vertices*stride),stride));
    }
    g.setIndex(new THREE.BufferAttribute(ix.slice(0,indices),1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = !glazed;
    root.add(mesh);
    vertices=indices=0;
  }
  return { face, finish };
}

// A repeatable stone texture keeps the small-scale detail independent of the
// amount of geometry. No network requests are involved.
function masonryMap() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  let seed = 68421;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  ctx.fillStyle = '#9693a1';
  ctx.fillRect(0, 0, 512, 512);
  for(let row=0;row<32;row++){
    const y=row*16;
    const g=ctx.createLinearGradient(0,y,0,y+16);
    g.addColorStop(0,'#fffcf4');g.addColorStop(.13,'#ede8db');
    g.addColorStop(.79,'#e4e0dc');g.addColorStop(1,'#b0abb8');
    for(let col=0;col<=16;col++){
      const x=col*32-(row%2)*16;
      ctx.fillStyle=g;ctx.fillRect(x+.8,y+.7,31.2,15.3);
      ctx.fillStyle=rand()>.5?'#eefaff':'#8e6553';
      ctx.globalAlpha=rand()*.17;ctx.fillRect(x+1,y+1,31,15);
      ctx.globalAlpha=1;
      ctx.fillStyle='#fff9e4';ctx.fillRect(x+1,y+1,1,12);
    }
  }
  // Interlocking scallops, roll shadows and a pale glaze on each lower lip.
  ctx.save();ctx.beginPath();ctx.rect(512,0,512,512);ctx.clip();
  ctx.fillStyle='#163764';ctx.fillRect(512,0,512,512);
  const scale=new Path2D();
  scale.moveTo(0,0);scale.lineTo(16,0);scale.lineTo(16,8);
  scale.quadraticCurveTo(15,15,8,17);scale.quadraticCurveTo(1,15,0,8);scale.closePath();
  for(let j=-1;j<64;j++){
    const y=j*8;
    ctx.save();ctx.translate(512-Math.abs(j%2)*8,y);
    const g=ctx.createLinearGradient(0,0,0,17);
    g.addColorStop(0,'#2c4864');g.addColorStop(.53,'#6e8dbe');
    g.addColorStop(.82,'#d1ecff');g.addColorStop(.94,'#fffdd1');g.addColorStop(1,'#496c91');
    for(let i=0;i<33;i++){
      ctx.fillStyle=g;ctx.fill(scale);
      ctx.strokeStyle='#1b3a65';ctx.lineWidth=.8;ctx.stroke(scale);
      ctx.globalAlpha=rand()*.24;ctx.fillStyle='#144c87';ctx.fill(scale);
      ctx.globalAlpha=1;ctx.translate(16,0);
    }
    ctx.restore();
  }
  ctx.restore();
  const grain=document.createElement('canvas');
  grain.width=grain.height=128;
  const pen=grain.getContext('2d',{willReadFrequently:true}),pixels=pen.createImageData(128,128);
  for(let i=0;i<pixels.data.length;i+=4){
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=rand()*255;
    pixels.data[i+3]=21;
  }
  pen.putImageData(pixels,0,0);
  ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,1024,512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy=4;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// One leaded-glass pattern serves every lancet. Colour and varying lamp
// strength live on the vertices, so dusk only changes one material.
function windowMap() {
  if (typeof document === 'undefined') return null;
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=512;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const light=c.createLinearGradient(0,0,128,0);
  for(const [step,tone] of [[0,'#4265a5'],[.17,'#badcff'],[.5,'#fff8c1'],[.83,'#badcff'],[1,'#4265a5']])
    light.addColorStop(step,tone);
  c.fillStyle=light;c.fillRect(0,0,128,512);
  c.lineWidth=3;c.strokeStyle='#292447';
  for(let j=-1;j<10;j++)for(let i=-1;i<=2;i++) {
    const x=i*46+(j%2)*23,y=j*53;
    c.beginPath();
    c.moveTo(x,y-53);c.lineTo(x+23,y);c.lineTo(x,y+53);c.lineTo(x-23,y);c.closePath();
    c.fillStyle=['#ffc76e','#77f9ff','#fbaccc','#c3ecff'][(i+2*j+8)%4];
    c.globalAlpha=.46;c.fill();c.globalAlpha=1;c.stroke();
  }
  for(const sign of [-1,1]) {
    c.save();c.translate(64,0);c.scale(sign,1);
    c.beginPath();c.moveTo(4,507);c.lineTo(4,196);
    c.quadraticCurveTo(4,151,30,123);
    c.quadraticCurveTo(57,154,57,196);c.lineTo(57,507);
    c.lineWidth=9;c.stroke();
    c.strokeStyle='#ffe9a6';c.lineWidth=3;c.stroke();c.restore();
  }
  for(const y of [98,316]) {
    c.strokeStyle='#241f47';c.lineWidth=5;
    c.beginPath();c.arc(64,y,29,0,TAU);c.fillStyle='#728ecf';c.fill();c.stroke();
    c.beginPath();
    for(let i=0;i<16;i++) {
      const r=i%2?10:i%4?20:31;
      c.lineTo(64+r*sin(i*PI/8),y+r*cos(i*PI/8));
    }
    c.closePath();c.fillStyle='#fff7a4';c.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.anisotropy=2;
  return tex;
}

function standardMap() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0,0,256,640);
  grad.addColorStop(0,'#800d31');
  grad.addColorStop(.29,'#ff2637');
  grad.addColorStop(.66,'#cb0a33');
  grad.addColorStop(1,'#80082e');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,256,768);
  ctx.strokeStyle = '#ffe08e'; ctx.fillStyle = '#ffe08e';
  function trace(points,w,fill=false) {
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    if (fill) ctx.fill();
    else ctx.stroke();
  }
  for (const s of [-1,1]) {
    ctx.save(); ctx.translate(128,0); ctx.scale(s,1);
    trace([[119,0],[119,749],[0,749]],8);
    trace([[103,0],[103,687],[0,733]],3);
    trace([[86,0],[86,83],[0,157]],3);
    trace([[0,0],[0,125],[46,47],[46,0]],0,true);
    trace([[0,172],[80,319],[0,535]],5);
    trace([[0,468],[40,526],[0,673]],3);
    trace([[0,497],[19,527],[0,617]],0,true);
    trace([[0,337],[80,397],[64,400],[41,398],[0,371]],0,true);
    trace([[0,304],[65,237],[53,262],[0,336]],0,true);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(128,322,62,0,TAU);
  ctx.lineWidth = 5; ctx.stroke();
  trace([[128,217],[144,303],[224,322],[144,340],[128,451],[112,340],[32,322],[112,303]],0,true);
  ctx.fillStyle = '#aa142e';
  trace([[128,286],[145,322],[128,363],[111,322]],0,true);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCity(scene) {
  const root = new THREE.Group();
  root.name = 'Citadel';
  scene.add(root);
  const obstacles = [];
  const {face, finish} = mason();
  const panes=mason(true);
  const material = new THREE.MeshLambertMaterial({vertexColors:true, map:masonryMap(), side:THREE.DoubleSide});
  const glassMaterial = new THREE.MeshBasicMaterial({vertexColors:true,map:windowMap(),side:THREE.DoubleSide});
  const textiles = [];
  let ox = 0, oz = 0, co = 1, si = 0;
  function frame(x, z, angle = 0) {
    ox = x; oz = z; co = cos(angle); si = sin(angle);
  }
  function p(x, y, z) { return [ox + co*x + si*z, y, oz - si*x + co*z]; }
  function obstacle(x,z,r) {
    const [px,,pz] = p(x,0,z);
    obstacles.push({x:px, z:pz, r});
  }
  function box(x,y,z,w,h,d,color,lo=.75,hi=1) {
    const a = p(x-w/2,y,z+d/2), b = p(x+w/2,y,z+d/2);
    const c = p(x+w/2,y,z-d/2), e = p(x-w/2,y,z-d/2);
    const [A,B,C,D] = [a,b,c,e].map(([x,y,z]) => [x,y+h,z]);
    face([a,b,B,A],color,lo,hi); face([b,c,C,B],color,lo,hi);
    face([c,e,D,C],color,lo,hi); face([e,a,A,D],color,lo,hi);
    face([A,B,C,D],color,hi); face([e,c,b,a],color,.58);
  }
  // Revolve [elevation, radius, tint, lower AO, upper AO] around the tower.
  function profile(x,z,n,rows,tiles=false) {
    const step = TAU/n;
    const ring = ([y,r]) => Array.from({length:n},(_,i) => p(x+r*sin((i-.5)*step), y,z+r*cos((i-.5)*step)));
    let a = ring(rows[0]);
    for (let k=1; k<rows.length; k++) {
      const [,r,c,lo=1,hi=lo] = rows[k];
      const b = ring(rows[k]);
      for (let i=0; i<n; i++) {
        const j = (i+1)%n;
        face(r ? [a[i],a[j],b[j],b[i]] : [a[i],a[j],b[j]],c,lo,hi,null,
          tiles && (c===jade || c===cobalt || c===lapis));
      }
      a = b;
    }
  }
  function banner(x,y,z,w,h) {
    const [px,,pz] = p(x,y,z);
    textiles.push({x:px,y,z:pz,co,si,w,h});
    box(x,y,z,w*1.26,.065*w,.065*w,gold);
    for (const s of [-1,1]) box(x+s*w*.63,y-.04*w,z,.09*w,.16*w,.09*w,gilt);
  }
  // Lancet windows with projecting hoods and recessed sills.
  function lancet(x,z,a,y,w,h,tint,detail) {
    const dx = cos(a), dz = -sin(a);
    function pt(s,t,r) {return p(x+dx*s*w-dz*r,y+t*h,z+dz*s*w+dx*r);}
    function windowLayer(width,base,top,depth,c,lo,hi) {
      const a = pt(-width,base,depth), b = pt(width,base,depth);
      const d = pt(-width,top-.24,depth), e = pt(width,top-.24,depth);
      face([a,b,e,d],c,lo,hi);
      face([d,e,pt(0,top,depth)],c,hi);
    }
    windowLayer(.53,0,1.01,.025,night,.81,.44);
    const warm=tint===lamp;
    const base=warm?1.46:1.11,edge=warm?1.01:.83;
    const a1=pt(-.412,.03,.045),a2=pt(.412,.03,.045);
    const a3=pt(.412,.712,.045),a4=pt(-.412,.712,.045);
    panes.face([a1,a2,a3,a4],tint,base,edge,[0,0,1,0,1,.75,0,.75]);
    panes.face([a4,a3,pt(0,.958,.045)],tint,edge,.84,[0,.75,1,.75,.5,1]);
    if (detail) {
      const d=.13+.072*w;
      for(const s of [-1,1]) {
        const q=pt(s*.48,-.02,d),m=pt(s*.48,.75,d),c=pt(0,1.01,d);
        face([q,m,pt(s*.412,.713,.049),pt(s*.412,.03,.049)],shade,.8,.29);
        face([m,c,pt(0,.961,.049),pt(s*.412,.713,.049)],slate,.74,.43);
        face([q,pt(s*.62,-.02,.06),pt(s*.62,.77,.06),m],pearl,.51,1.21);
        face([m,pt(s*.62,.77,.06),pt(0,1.098,.078),c],pearl,.83,1.26);
        face([pt(s*.59,.771,.085),pt(s*.69,.776,.082),pt(0,1.13,.089),pt(0,1.084,.092)],gold,.72,1.34);
      }
      face([pt(-.67,-.04,d),pt(.67,-.04,d),pt(.67,.015,d),pt(-.67,.015,d)],stone,.44,1.33);
      face([pt(-.67,.015,d),pt(.67,.015,d),pt(.59,.021,.04),pt(-.59,.021,.04)],gilt);
    }
  }
  function finial(x,z,y,r,h,n=8) {
    profile(x,z,n,[
      [y,r],[y+h*.22,r*.51,gold,.59,1.32],[y+h*.34,r*.66,gilt],
      [y+h*.56,r*.29,gold],[y+h,0,gilt,1,1.35]
    ]);
  }
  function spire(x,z,y,r,h,n,major,roof=lapis) {
    const course = [[y,r*.72],[y+h*.015,r*.99,cobalt,.52],[y+h*.045,r,gold,.83,1.18],
      [y+h*.14,r*.77,roof,.55,1],[y+h*.18,r*.75,roof]];
    if (major) {
      course.push([y+h*.19,r*.78,cobalt,.55],[y+h*.21,r*.735,jade,1.4]);
      for (let k=1;k<=3;k++) {
        const t = k*.109+.21, radius=.735-(t-.21)*1.04;
        course.push([y+h*t,r*radius,roof,.76,1.11],[y+h*(t+.009),r*(radius-.02),cobalt,.4]);
      }
    }
    course.push([y+h*.69,r*.235,roof,.85,1.25],[y+h*.695,r*.257,gold],
      [y+h*.72,r*.219,gilt],[y+h*.875,r*.076,roof],[y+h*.895,r*.116,gold],[y+h*.923,r*.08,gilt],[y+h,0,gold]);
    profile(x,z,n,course,true);
    if (!major) return;
    for(let i=0; i<n; i++) {
      const a = TAU*(i-.5)/n;
      const at = (theta,d,k) => p(x+sin(theta)*r*d,y+k*h,z+cos(theta)*r*d);
      const da = .034;
      face([at(a-da,.758,.21),at(a+da,.758,.21),at(a+da*2,.09,.875),at(a-da*2,.09,.875)],
        i%2 ? gold : gilt, .79,1.47);
      if(r>3.1 && z < -1) {
        const heading=i*TAU/n;
        const point=(s,t,relief=0)=>{
          const radius=r*(.958-1.04*t)*cos(PI/n)+relief;
          return p(x+sin(heading)*radius+cos(heading)*s*r,y+t*h,
            z+cos(heading)*radius-sin(heading)*s*r);
        };
        const width=1.39/n;
        // A pair of folded gold leaves surrounds the enamel on each facet.
        for(const sign of [-1,1]) {
          const e=width*sign;
          face([point(0,.184,.12),point(e,.324,.1),point(0,.678,.08)],gold,.93,1.35);
          face([point(0,.236,.14),point(e*.77,.328,.135),point(0,.555,.145)],enamel,.62,1.56);
          face([point(0,.255,.16),point(e*.48,.34,.16),point(0,.452,.18)],verdigris,1.33,.71);
        }
        panes.face([point(0,.271,.19),point(width*.24,.333,.19),point(0,.417,.21),point(-width*.24,.333,.19)],
          i%2?lamp:glass,1.45,1.61,[.5,.2,.81,.5,.5,.85,.19,.5]);
      }
      if(i%2===0) {
        const xx=x+r*.93*sin(a), zz=z+r*.93*cos(a);
        const length=r>5.1 ? .41 : .32;
        profile(xx,zz,4,[
          [y+h*.04,r*.08],[y+h*.11,r*.105,stone,.45,.94],
          [y+h*.146,r*.09,pearl],[y+h*.164,r*.124,gold],
          [y+h*length,0,i%4 ? lapis : gold,.8,1.39]
        ]);
      }
    }
    finial(x,z,y+h*.9,r*.112,h*.18,6);
  }
  function tower(x,z,r,h,spireH,detail=0,roof=lapis) {
    const n = detail === 2 ? 12 : 8;
    const crown = h-.48*r;
    obstacle(x,z,r > 6 ? r*1.23 : r*1.05);
    profile(x,z,n,[
      [-.32,r*1.14],[.21*r,r*1.14,shade,.21,.84],[.24*r,r*1.14,stone],
      [.36*r,r,stone],[.41*r,r*1.04,shade],[.44*r,r,pearl],
      [h*.48,r,ivory,.61,1],[h*.48+.09*r,r*1.07,stone,.6,.91],
      [h*.48+.17*r,r*1.07,pearl],[h*.48+.23*r,r*.91,stone],
      [crown,r*.91,ivory,.62,1],[crown+.09*r,r*.997,gold,.6,1],
      [crown+.29*r,r*1.12,shade,.43,.89],[crown+.32*r,r*1.12,gilt],
      [h,r*1.12,pearl],[h+.05*r,r,gold]
    ]);
    for (let i=0; i<n; i++) {
      const a = i*TAU/n;
      const distance = cos(PI/n)*r;
      const width = r*(n===8 ? .332 : .232);
      const tall = Math.min(h*.295,width*4.4);
      const enriched=detail>0 && cos(a)>-.54;
      if(detail && z<0) {
        const tangent=r*sin(PI/n);
        const at=(u,k,d)=>p(x+sin(a)*d*r+cos(a)*u*tangent,
          h+k*r,z+cos(a)*d*r-sin(a)*u*tangent);
        const out=1.12*cos(PI/n);
        // Frieze and corbels sit above the lancets and below the slate roof.
        face([at(-1,-.155,out+.01),at(1,-.155,out+.01),at(1,-.019,out+.01),at(-1,-.019,out+.01)],
          enamel,.7,1.2);
        for(const s of [-1,1]){
          face([at(0,-.301,out+.048),at(s*.94,-.06,out+.025),at(s*.86,-.022,out+.024),at(0,-.195,out+.04)],
            s>0 ? gold : gilt,.8,1.32);
          face([at(0,-.37,out+.047),at(s*.26,-.167,out+.052),at(0,-.023,out+.054)],
            s>0 ? bronze : gold,.79,1.44);
        }
        panes.face([at(0,-.25,out+.064),at(.127,-.152,out+.064),at(0,-.078,out+.064),at(-.127,-.152,out+.064)],
          lamp,1.36,1.02,[.5,.12,.86,.5,.5,.9,.14,.5]);
      }
      lancet(x+sin(a)*distance*.91,z+cos(a)*distance*.91,a,crown-tall-r*.16,
        width,tall,i%3===1 ? lamp : glass,enriched);
      if (detail && !(i===0 && (detail===1 || r > 6))) {
        lancet(x+sin(a)*distance,z+cos(a)*distance,a,h*.425-tall,width,tall,i%3===0 ? glass : lamp,detail>1&&enriched);
      }
      if (detail===2) {
        const u = a + PI/n;
        const xx = x + sin(u)*r*.985, zz = z + cos(u)*r*.985;
        profile(xx,zz,4,[
          [.03,r*.193],[r*.79,r*.179,stone,.4,1],[r*.91,r*.13,pearl],
          [h*.48,r*.119,ivory,.74,1],[h*.49,r*.14,gold],[h*.53,r*.085,pearl],
          [h-.39*r,r*.079,stone,.67,.92],[h,r*.092,gold],[h+r*.44,0,gilt]
        ]);
      }
    }
    if (detail===1) banner(x,h*.48,z+r*.97,.61*r,Math.min(h*.38,r*2.5));
    if (detail===2 && r < 6 && h > 15) {
      profile(x,z,n,[
        [h,r],[h+.04*r,r*1.21,stone],[h+.18*r,r*1.21,pearl],
        [h+.58*r,r*.63,roof,.74,1.2],[h+.62*r,r*.68,gold],
        [h+.68*r,r*.68,stone],[h+1.31*r,r*.64,pearl,.67,.9]
      ]);
      for (let i=0; i<n; i++) {
        const a = i*TAU/n;
        const d = r*.66*cos(PI/n);
        lancet(x+d*sin(a),z+d*cos(a),a,h+r*.74,r*.16,r*.51,lamp,false);
        const xx=x+r*1.03*sin(a),zz=z+r*1.03*cos(a);
        if (i%3===0) {
          profile(xx,zz,6,[[h,r*.174],[h+.79*r,r*.156,ivory,.58,1],[h+.83*r,r*.188,gold]]);
          spire(xx,zz,h+.83*r,r*.22,r*.94,6,false,jade);
        } else finial(xx,zz,h+.18*r,r*.087,r*.52,4);
      }
      spire(x,z,h+1.29*r,r*.843,spireH*.68,n,true,roof);
    } else spire(x,z,h,r*1.26,spireH,n,detail>0,roof);
  }
  function tracery(x,z,y,r,dir=1) {
    const at=(a,d,u)=>p(x+r*sin(a)*d,y+r*cos(a)*d,z+dir*r*u);
    for(let j=0;j<12;j++) {
      const a=TAU*j/12,b=a+TAU/12;
      face([at(a,1.14,0),at(b,1.14,0),at(b,1,.15),at(a,1,.15)],pearl,.51,1.24);
      face([at(a,1,.15),at(b,1,.15),at(b,.85,.09),at(a,.85,.09)],gold,1.24,.82);
      face([at(a,.85,.09),at(b,.85,.09),at(0,0,.03)],night);
      const u=(a+b)*.5;
      const c=j%2 ? 0x86efff : 0xff9a65;
      panes.face([at(u,.15,.075),at(a+.03,.57,.087),at(u,.79,.098),at(b-.03,.57,.087)],c,
        1.07,1.34,[.5,.24,.18,.55,.5,.85,.82,.55]);
    }
  }
  // Carved diagonal ribs flank the nave. Narrow at the spring and broad at
  // the shoulder, with the gilded coping following the same profile.
  function flyingRib(x,z,y,span,lift,depth) {
    const point=(u,h,v)=>p(x+u*span,y+lift*(1-Math.sqrt(1-u))+h,z+v*depth);
    for(let j=0;j<12;j++) {
      const a=j/12,b=(j+1)/12;
      const level=u=>.56+.87*Math.pow(u,4)+.17*cos(u*PI);
      const A=level(a),B=level(b);
      for(const side of [-1,1]) {
        face([point(a,0,side),point(b,0,side),point(b,B,side),point(a,A,side)],j%3?pearl:stone,.41,1.24);
        face([point(a,A,side),point(b,B,side),point(b,B+.13,side),point(a,A+.13,side)],gold,.74,1.24);
      }
      face([point(a,A+.13,-1),point(a,A+.13,1),point(b,B+.13,1),point(b,B+.13,-1)],gilt);
      face([point(a,0,-1),point(a,0,1),point(b,0,1),point(b,0,-1)],shade,.67,.47);
    }
  }
  // The bridge has a true opening. Its pointed arch rises from the spring line
  // at the pier tops. The carved voussoirs step forward on both faces.
  function bridge(x,z,w,spring,rise,depth,grand=false) {
    const pieces = grand ? 24 : 14;
    const deck = spring+rise + (grand ? 1.08 : .71);
    const a = w*.5;
    function point(i,thickness,relief) {
      const t = (i*2/pieces)-1;
      const k = Math.abs(sin(t*PI*.5));
      const y = spring + rise * Math.sqrt(Math.max(0,1-.57*k-.43*k*k));
      return p(x+sin(t*PI*.5)*(a+thickness),y+thickness*(1-.55*k),z+relief);
    }
    const t = grand ? .62 : .38;
    for (const s of [-1,1]) {
      const pier = x + s*(a+t*.53);
      const width = t*1.7;
      // Fit the rectangular pier feet with overlapping circles, skipping
      // samples already contained by their adjacent tower.
      const radius = width*.5+.13;
      const end = depth*.5+.175-radius*.36;
      const steps = Math.ceil(end*1.6/radius);
      for (let j=0; j<=steps; j++) {
        const sample = z+end*(2*j/steps-1);
        const [px,,pz] = p(pier,0,sample);
        if (!obstacles.some(o=>Math.hypot(px-o.x,pz-o.z)+radius <= o.r)) {
          obstacle(pier,sample,radius);
        }
      }
      box(pier,0,z,width,spring+.32,depth+.08,stone,.49,1);
      box(pier,.06,z,width+.26,.29,depth+.35,shade);
      box(pier,.35,z,width+.14,.21,depth+.23,pearl);
      box(pier,spring-.3,z,width+.14,.27,depth+.22,pearl);
      box(pier,spring-.035,z,width+.16,.095,depth+.28,gold);
      for (const dir of [-1,1]) {
        box(pier,.54,z+dir*(depth*.5+.053),width*.57,spring-.86,.072,ivory,.66,.91);
      }
    }
    for (let i=0;i<pieces;i++) {
      const off = depth*.5;
      const tile = (i%3) ? pearl : stone;
      for (const s of [-1,1]) {
        const f = point(i,t,s*off), g = point(i+1,t,s*off);
        const topA = [f[0],deck,f[2]], topB = [g[0],deck,g[2]];
        face([f,g,topB,topA],ivory,.74,.9);
        face([point(i,0,s*off),point(i+1,0,s*off),g,f],tile,.61,1.1);
        face([point(i,.07,s*(off+.014)),point(i+1,.07,s*(off+.014)),
          point(i+1,.15,s*(off+.014)),point(i,.15,s*(off+.014))],gold);
        if(grand){
          const edge=(k,d,h)=>point(k,d,s*(off+h));
          face([edge(i,.16,.031),edge(i+1,.16,.031),edge(i+1,.52,.032),edge(i,.52,.032)],enamel,.68,1.13);
          face([edge(i,.49,.04),edge(i+1,.49,.04),edge(i+1,.65,.13),edge(i,.65,.13)],gilt,.86,1.34);
          face([edge(i,.65,.13),edge(i+1,.65,.13),edge(i+1,.73,.015),edge(i,.73,.015)],bronze);
          if(i%2===0)panes.face([edge(i,.34,.061),edge(i+.5,.18,.061),edge(i+1,.34,.061),edge(i+.5,.47,.061)],
            glass,1.14,1.63,[.06,.5,.5,.17,.94,.5,.5,.83]);
        }
      }
      face([point(i,0,-off),point(i+1,0,-off),point(i+1,0,off),point(i,0,off)],shade,.67,.53);
    }
    box(x,deck,z,w+.92,.26,depth+.75,pearl);
    box(x,deck+.26,z,w+.73,.13,depth+.6,gold);
    box(x,deck+.39,z,w+.46,.67,depth+.3,grand?enamel:stone,.59,.97);
    box(x,deck+1.06,z,w+.78,.125,depth+.52,pearl);
    for (let j=0; j<=Math.floor(w/2);j++) {
      const xx = x-w*.5+j*w/Math.floor(w/2);
      box(xx,deck+.39,z,.39,.99,depth+.56,ivory);
      if(grand) finial(xx,z,deck+1.38,.21,j%2===0 ? 1.15 : .58,4);
    }
    if(grand) {
      const y = deck+.51;
      for(const s of [-1,1]) {
        const front = z+s*(depth*.5+.37);
        for(const side of [-1,1]) {
          const d=side*w;
          const crest=(u,k,h)=>p(x+side*u,y+k,front+s*h);
          for(let j=0;j<3;j++){
            const top=.09+j*.24,far=3.16-j*.57;
            face([crest(.43,-.09,.043),crest(far,top,.024),crest(far+.36,top+.26,.024),
              crest(.83,.24,.057)],j%2?gilt:gold,.67,1.45);
          }
          tracery(x+d*.362,z+s*(depth*.5+.035),deck-1.56,.72,s);
          for(let j=0;j<4;j++) {
            const centre=x+d*(.155+.092*j);
            const height=.97+.24*j;
            const at=(f,h,v=.012)=>p(centre+f,y+h,front+s*v);
            face([at(-.46,.68),at(.46,.68),at(0,.68+height)],stone,.61,1.03);
            face([at(-.35,.683,.046),at(.35,.683,.046),at(0,.42+height,.046)],lapis,.69,.97);
            face([at(-.105,.8,.061),at(.105,.8,.061),at(0,.31+height,.061)],gilt);
          }
        }
        const star = (angle,r,d=0) => p(x+r*sin(angle),y+r*cos(angle),front+s*d);
        for (let i=0;i<24;i++) {
          const u = TAU*i/24, v = TAU*(i+1)/24;
          face([star(u,1.15,.084),star(v,1.15,.084),star(v,1.36,.16),star(u,1.36,.16)],gold);
          face([star(u,1.36,.16),star(v,1.36,.16),star(v,1.47,-.064),star(u,1.47,-.064)],bronze);
          face([star(u,1.15,.084),star(v,1.15,.084),star(0,0,.066)],enamel);
          face([star(u,.82,.092),star(v,.82,.092),star((u+v)/2,1.13,.139)],gilt,1,1.48);
        }
        for (let i=0; i<8; i++) {
          const u = i*PI/4;
          face([star(u-.4,.28,.1),star(u+.4,.28,.1),star(u,i%2?.77:1.64,.1)],gilt);
          panes.face([star(u,.32,.11),star(u+PI/4,.32,.11),star(0,0,.22)],glass,1.5,2.5,[.1,.3,.9,.3,.5,.8]);
        }
      }
    }
  }
  function gate(w,z,r,h,top,arch,depth) {
    for (const s of [-1,1]) tower(s*(w*.5+r*.91),z,r,h,top,1);
    bridge(0,z,w,arch*.55,arch*.45,depth,true);
  }

  frame(0,-52);
  tower(0,-1.5,6.05,29.5,15,2);
  // Raised aureole framing the high central light.
  for(const s of [-1,1]){
    const q=(x,y,z)=>p(s*x,y,z);
    face([q(.95,19.37,4.09),q(1.43,19.76,4.24),q(1.43,24.71,4.24),q(.95,24.12,4.09)],enamel,.68,1.51);
    face([q(1.43,19.76,4.24),q(1.66,19.81,4.14),q(1.66,24.78,4.14),q(1.43,24.71,4.24)],gilt,.71,1.54);
    face([q(.95,24.12,4.09),q(1.43,24.71,4.24),q(0,27.29,4.48),q(0,26.67,4.08)],gold,.84,1.56);
    face([q(1.43,24.71,4.24),q(1.66,24.78,4.14),q(0,27.29,4.48)],bronze);
    for(let j=0;j<4;j++){
      const y=20.03+j*1.13;
      panes.face([q(1.22,y,4.31),q(1.4,y+.5,4.31),q(1.22,y+.96,4.31),q(1.04,y+.5,4.31)],
        j%2?lamp:glass,1.03,1.23,[.5,.12,.81,.5,.5,.88,.19,.5]);
    }
  }
  // The sealed solar vault terminates the main avenue.
  for (const s of [-1,1]) {
    const x=s*2.51;
    profile(x,5.09,8,[
      [0,.77],[.84,.77,slate,.32,1],[1.1,.61,gold],
      [5.76,.42,ivory,.65,1],[6.02,.62,gold],[6.31,.61,stone]
    ]);
    spire(x,5.09,6.31,.91,3.42,8,false);
    box(s*1.095,0,4.8,2.19,6,1.36,night,.52,.84);
    box(s*1.07,.31,5.49,1.59,5.35,.065,cobalt);
    box(s*.107,.01,5.52,.089,6.07,.06,gold);
    for (let j=0;j<4;j++) {
      box(s*.91,.78+j*1.54,5.544,1.7,.081,.063,gold);
    }
  }
  for(let i=0;i<2;i++) {
    const width = i ? 1.92 : 2.28, d = i ? 5.561 : 5.526;
    face([p(-width,5.9,d),p(width,5.9,d),p(0,i?8.46:9,d)],i ? cobalt : gold);
  }
  for(const s of [-1,1]) {
    face([p(s*2.28,5.9,5.526),p(0,9,5.526),p(0,9,4.25),p(s*2.28,5.9,4.25)],lapis);
  }
  for(let i=0;i<16;i++) {
    const jewel=(a,r,z) => p(sin(a*PI/8)*r,3.25+cos(a*PI/8)*r,z);
    face([jewel(i,.55,5.63),jewel(i+1,.55,5.63),jewel(i+.5,i%2?.82:1.49,5.72)],gilt);
    face([jewel(i,.55,5.63),jewel(i+1,.55,5.63),jewel(0,0,5.87)],glass,1.4,2.6);
  }
  for (const s of [-1,1]) {
    flyingRib(s*10.28,3.04,15.75,-s*5.52,8.26,.42);
    flyingRib(s*10.53,3.23,13.05,-s*5.76,6.2,.29);
    tower(s*4.36,2.5,2.1,22,9,0,jade);
    tower(s*11.42,1,3.5,s<0 ? 20.7 : 18.4,11,2);
    tower(s*18,2.8,2.45,s<0 ? 13.3 : 16.3,7.58,0,jade);
    tower(s*24.32,5.6,3.14,s<0 ? 15.5 : 19.74,8.5,1);
    bridge(s*7.9,1,6.2,6,5.3,4.5);
    bridge(s*20.3,4.4,7.55,4.8,3.8,3.6);
    for (const y of [11.2,21.1]) {
      const xx = s*3.82;
      profile(xx,3.52,8,[[y,.12],[y+2.6,1.13,stone,.38,.94],[y+7,1,ivory],[y+7.38,1.22,gold]]);
      spire(xx,3.52,y+7.38,1.51,6,8,false,jade);
    }
    banner(s*2.85,20,5,1.76,7.41);
    // Narrow pinnacles rise along the central roof, above the lower ring.
    const px=s*5.41;
    profile(px,-.44,6,[
      [26,.87],[31,1.19,stone,.61,1],[31.42,1.37,gilt],
      [34.58,.93,pearl,.61,.91],[34.91,1.09,gold],[35,1.19,pearl]
    ]);
    spire(px,-.44,35,1.5,5.47,6,false,jade);
    lancet(px,.51,0,31.63,.51,2.65,lamp,true);
  }
  tracery(0,4.49,11.94,1.98);
  // The central rose window has a solid, faceted sunburst and concentric tracery.
  for (let i=0; i<32; i++) {
    const radial = (j,r,d) => p(r*sin(j*TAU/32),17.7+r*cos(j*TAU/32),d);
    const circle = (d,r1,r2,c) => face([radial(i,r1,d),radial(i+1,r1,d),radial(i+1,r2,d),radial(i,r2,d)],c);
    circle(4.52,2.25,2.48,pearl);
    circle(4.55,2.03,2.25,gold);
    circle(4.6,.6,2.03,night);
    circle(4.68,.59,.76,gilt);
    circle(4.68,1.72,1.79,gilt);
    panes.face([radial(i,.625,4.69),radial(i+1,.625,4.69),radial(0,0,5.2)],glass,1.42,2.25,[.12,.35,.88,.35,.5,.78]);
    panes.face([radial(i,.87,4.64),radial(i+1,.87,4.64),radial(i+.5,i%4===0 ? 1.99 : 1.63,4.64)],
      i%4 ? glass : gilt,1,1.6,[.12,.16,.88,.16,.5,.93]);
  }
  finish(root,material);

  frame(0,0);
  gate(13.5,-32,2.95,13.5,7.22,9.36,3.73);
  for (const s of [-1,1]) {
    flyingRib(s*11.21,-31.81,10.12,s*6.91,3.27,.24);
    tower(s*19.63,-34.36,3.64,s<0?13:17.12,8.21,1,cobalt);
    tower(s*15.77,-41.6,2.45,s<0?15.53:12.1,8.63,0,jade);
    bridge(s*14.6,-32.88,7,3.14,2.98,2.1);
    tower(s*29.48,-28.44,3.42,s<0?20.44:15.7,9.65,2);
    tower(s*33.52,-24.89,1.91,9.7,6.8,0,jade);
    bridge(s*24.55,-31.2,8.16,4,3.8,2.7);
  }
  finish(root,material);

  // Two transverse gates and a more distant southern watch face each bridge.
  for (const s of [-1,1]) {
    frame(s*50.7,0,-s*PI*.5);
    gate(12.12,0,2.7,11.42,6.4,8.32,3.45);
    tower(-s*17,-.5,3.34,s>0?18.41:15,8.45,2);
    tower(s*19,1.63,3.15,s<0?14.62:11.31,7.9,1);
    bridge(-s*12.8,0,5.14,3.31,2.98,2.93);
    bridge(s*13.6,.9,6.22,3.28,3.71,2.73);
    frame(s*36,-12,-s*PI*.28);
    tower(0,0,3.73,s>0?11.66:15.48,8.7,1,jade);
    tower(-s*5.29,-1.84,1.84,10,4.4,0,cobalt);
    frame(s*36,22,-s*PI*.64);
    tower(0,0,3.8,13.21,s<0?7.72:10,2);
    tower(s*7,0,2.12,10,6.71,1,jade);
    bridge(s*4.15,0,3.31,3.14,3.17,2.34);
    frame(s*26.15,40,-s*PI*.78);
    tower(0,0,4.33,s<0?12.3:16.4,8.7,1);
    tower(-s*5.7,-2,1.9,9.51,4.23,0,cobalt);
    finish(root,material);
  }
  frame(0,51,PI);
  gate(12.62,0,3,12.85,8,8.6,3.6);
  finish(root,material);

  panes.finish(root,glassMaterial);
  const cols=6, rows=16, count=(cols+1)*(rows+1);
  const fabric = new THREE.BufferGeometry();
  const vertices = new THREE.BufferAttribute(new Float32Array(textiles.length*count*3),3);
  vertices.setUsage(THREE.DynamicDrawUsage);
  const tex = [], triangles = [];
  for(let k=0;k<textiles.length;k++) {
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const a=k*count+j*(cols+1)+i;
      tex.push(i/cols,1-j/rows);
      if(j<rows && i<cols) triangles.push(a,a+cols+1,a+1, a+1,a+cols+1,a+cols+2);
    }
  }
  fabric.setAttribute('position',vertices);
  fabric.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  fabric.setIndex(triangles);
  const flags = new THREE.Mesh(fabric,new THREE.MeshBasicMaterial({map:standardMap(),side:THREE.DoubleSide}));
  root.add(flags);
  function update(t,dt,night=0) {
    const gleam=night*(1+.039*sin(t*1.3)+.015*cos(t*2.51));
    glassMaterial.color.setRGB(.84+1.64*gleam,.89+1.16*gleam,.99+.52*gleam);
    flags.material.color.setRGB(1-.38*night,1-.45*night,1-.27*night);
    for(let k=0;k<textiles.length;k++) {
      const f=textiles[k];
      for(let j=0;j<=rows;j++) {
        const v=j/rows, phase=4*t-v*6+k*3.8;
        const sway=v*v*f.w*(.14+.11*sin(phase));
        for(let i=0;i<=cols;i++) {
          const u=i/cols-.5;
          const x=f.w*u+sway;
          const z=f.w*v*(.2+.11*cos(phase+u*7)+.07*sin(phase*.46-u*15));
          const y=f.y-f.h*v+f.w*(.64*v**6*Math.abs(u)+.04*v*sin(phase+u));
          vertices.setXYZ(k*count+j*(cols+1)+i,f.x+f.co*x+f.si*z,y,f.z-f.si*x+f.co*z);
        }
      }
    }
    vertices.needsUpdate = true;
  }
  update(0);
  return {update,obstacles};
}
