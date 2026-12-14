import * as T from 'three'

const {PI, sin, cos, abs, max, min} = Math
const tau=PI*2, pair=[-1,1]
const ivory=0xffedce, pearl=0xfff8e9, brass=0xa35a24, gold=0xffba4e, gilt=0xffdf8c
const night=0x181533, plum=0x462761, violet=0x704392, dusk=0x332143, obsidian=0x100e24
const fire=0x5affec
const colors=new Map()
const clamp=v=>max(0,min(1,Number(v)||0))
function joint(parent,name,x=0,y=0,z=0){
  const g=new T.Group()
  g.name=name
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

// Each joint has one indexed mesh. Finish and flex weights encode metal,
// astral inlay, billowing hems and fingers without per-detail draw calls.
class Relief {
  p=[]
  c=[]
  index=[]
  weights=[]
  flex=0
  point(x,y,z,color,v=1){
    if(!colors.has(color)) colors.set(color,new T.Color(color))
    const c=colors.get(color)
    this.p.push(x,y,z)
    this.c.push(c.r*v,c.g*v,c.b*v)
    const metal=color===brass||color===gold||color===gilt?1:color===ivory||color===pearl?.46:0
    this.weights.push(metal,color===fire?1:0,this.flex)
  }
  join(n,loop=true){
    const start=this.p.length/3-2*n
    for(let j=0;j<n-(loop?0:1);j++){
      const a=start+j,b=start+(j+1)%n
      this.index.push(a,b,b+n,a,b+n,a+n)
    }
  }
  shell(color,rings,n=16,carve=0){
    rings.forEach(([y,width,depth,x=0,z=0,shade=1,point=0],j)=>{
      for(let i=0;i<n;i++){
        const a=tau*i/n, flute=cos(8*a)*carve
        this.point(x+width*sin(a)*(1+flute),y-point*max(0,cos(a))**4,z+depth*cos(a)*(1+flute),
          color,shade*(1+.075*cos(a*2)+flute))
      }
      if(j) this.join(n)
    })
  }
  gem(color,x,y,z,w,h,d=w*.64,n=8){
    this.shell(color,[[y-h,0,0,x,z,.5],[y-h*.2,w,d,x,z,.84],[y+h*.22,w*.9,d,x,z,1.2],[y+h,0,0,x,z,1.4]],n)
  }
  line(color,points,r=.012,n=6){
    const vec=points.map(([x,y,z])=>new T.Vector3(x,y,z))
    let up=new T.Vector3(0,0,1)
    points.forEach(([x,y,z,w=r,d=w],j)=>{
      const axis=vec[min(j+1,vec.length-1)].clone().sub(vec[max(0,j-1)]).normalize()
      const cross=up.clone().cross(axis)
      if(cross.lengthSq()<1e-6) cross.crossVectors(new T.Vector3(0,1,0),axis)
      cross.normalize()
      up=axis.clone().cross(cross)
      for(let i=0;i<n;i++){
        const a=tau*i/n, u=w*cos(a), v=d*sin(a)
        this.point(x+u*cross.x+v*up.x,y+u*cross.y+v*up.y,z+u*cross.z+v*up.z,color,.94+.12*sin(a))
      }
      if(j) this.join(n)
    })
  }
  circle(color,x,y,z,r,w=.012,n=40){
    this.line(color,Array.from({length:n+1},(_,i)=>[x+r*cos(i*tau/n),y+r*sin(i*tau/n),z]),w,5)
  }
  // Ridged, two-tone plates taper to a fine point, with a raised gold border.
  plate(color,from,arc,end,w,trim=gold,center=gilt){
    for(let i=0;i<=10;i++){
      const u=i/10,v=1-u
      const x=from[0]*v*v+arc[0]*2*u*v+end[0]*u*u
      const y=from[1]*v*v+arc[1]*2*u*v+end[1]*u*u
      const z=from[2]*v*v+arc[2]*2*u*v+end[2]*u*u
      const dx=(arc[0]-from[0])*v+(end[0]-arc[0])*u
      const dy=(arc[1]-from[1])*v+(end[1]-arc[1])*u
      const width=w*(.15*v+sin(PI*u)**.85)*(1-.19*u)
      const k=width/Math.hypot(dx,dy)
      for(const m of [-1,-.907,-.84,-.43,-.082,0,.082,.43,.84,.907,1]){
        const q=abs(m),raised=.38*(1-q)+(q>.88?.056:0)
        this.point(x-k*dy*m,y+k*dx*m,z+raised*width,q>.88?trim:q===0?center:color,
          (.58+u*.76)*(m>0?.85:1.13))
      }
      if(i) this.join(11,false)
    }
  }
  mesh(parent,mat){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setAttribute('relief',new T.Float32BufferAttribute(this.weights,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,mat)
    mesh.name=parent.name+' relief'
    parent.add(mesh)
    return mesh
  }
}

function astralSurface(energy){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.67})
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,energy)
    shader.vertexShader=`
      attribute vec3 relief;
      uniform vec4 pulse;
      varying vec3 vFinish;
      varying vec3 vEtch;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFinish=relief;
      vEtch=position;
      float time=pulse.x;
      if(relief.z>0.0){
        float flow=relief.z*relief.z;
        transformed.x+=flow*(0.13*sin(2.8*time+position.y*4.0)+0.12*pulse.y*sign(position.x));
        transformed.z+=flow*(0.12*sin(time*3.1+position.x*6.0+position.y*4.2)-0.26*pulse.y);
        transformed.y+=flow*0.065*cos(time*3.0+position.x*3.2);
      }else if(relief.z<0.0){
        float joint=max(-position.y-0.15,0.0);
        float bend=joint*(3.2-2.8*pulse.y+0.32*cos(time*2.5+position.x*13.0));
        transformed.y+=joint*(1.0-cos(bend));
        transformed.z+=joint*sin(bend);
        transformed.x+=position.x*joint*pulse.y;
      }
    `)
    shader.fragmentShader=`
      uniform vec4 pulse;
      uniform vec3 flame;
      varying vec3 vFinish;
      varying vec3 vEtch;
    `+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        roughnessFactor-=0.39*vFinish.x;
        metalnessFactor+=0.41*vFinish.x;
      `)
      .replace('#include <opaque_fragment>',`
        vec3 viewDir=normalize(vViewPosition);
        float edge=pow(1.0-saturate(dot(viewDir,normal)),2.4);
        float sheen=dot(reflect(-viewDir,normal),vec3(0.26,0.95,0.03));
        float glint=pow(saturate(1.0-abs(sheen-0.45)),14.0);
        vec3 rim=mix(vec3(0.13,0.067,0.099),vec3(0.61,0.65,0.88),smoothstep(-0.16,0.11,sheen));
        outgoingLight+=diffuseColor.rgb*(0.15+vFinish.x*(rim*0.79+glint*0.84));
        outgoingLight+=edge*(flame*0.22+vec3(0.15,0.083,0.106));
        float current=0.88+0.19*sin(pulse.x*4.2+vEtch.y*6.0)+pulse.y*0.51;
        float facet=saturate(dot(normal,normalize(vec3(0.5,0.7,0.7))));
        float spark=pow(facet,6.0)*(0.8+0.4*sin(pulse.x*5.1+vEtch.x*17.0));
        vec3 astralGlow=current*flame*(0.68+1.25*facet+0.59*edge)+vec3(0.91,0.81,0.71)*spark;
        outgoingLight=mix(outgoingLight,astralGlow,vFinish.y);
        outgoingLight+=vec3(1.1,0.39,0.27)*pulse.z;
        if(pulse.w>0.0){
          float dust=fract(sin(dot(floor(vEtch*27.0),vec3(38.27,43.11,91.03)))*438.33);
          float burn=0.44+0.23*sin(5.0*vEtch.y+3.0*vEtch.x)+0.25*dust-1.14*pulse.w;
          if(burn<0.0) discard;
          outgoingLight+=flame*(1.0-smoothstep(0.0,0.086,burn))*2.2;
        }
        #include <opaque_fragment>
      `)
  }
  return mat
}

function regalia(chest,mat){
  const a=new Relief()
  a.shell(night,[[-.27,.36,.236],[.08,.29,.21],[.4,.45,.283],[.75,.623,.36],[.98,.616,.31],[1.112,.22,.18]],32,.028)
  for(let j=0;j<4;j++){
    const y=.013+j*.137,w=.324+j*.044
    a.shell(j%2===0?ivory:pearl,[[y,w,.245+j*.018,0,0,.64,.081],[y+.15,w+.058,.287+j*.02,0,0,1.11,.038]],24,.028)
    a.shell(gold,[[y,w+.02,.258+j*.019,0,0,.83,.08],[y+.026,w+.031,.271+j*.019,0,0,1.14,.08]],24)
  }
  a.shell(plum,[[-.176,.391,.29],[-.1,.407,.3],[.008,.344,.26],[.063,.34,.255]],24,.058)
  a.shell(obsidian,[[.94,.305,.224],[1.12,.21,.183],[1.35,.132,.129]],20)
  for(const s of pair){
    a.plate(pearl,[.038*s,.376,.33],[.375*s,.725,.46],[.68*s,1.05,.16],.224)
    a.plate(ivory,[.131*s,.442,.34],[.552*s,.513,.367],[.74*s,.837,.077],.102)
    a.plate(gold,[.015*s,.654,.396],[.294*s,.968,.377],[.557*s,1.189,.171],.11,gilt,brass)
    a.plate(plum,[.019*s,.76,.395],[.33*s,.93,.345],[.648*s,1.213,.065],.056,gold,fire)
    a.plate(ivory,[.21*s,-.099,.184],[.395*s,-.361,.338],[.667*s,-.669,.067],.173)
    a.plate(gilt,[.113*s,-.13,.27],[.22*s,-.31,.329],[.45*s,-.573,.245],.079,brass,fire)
    a.line(gold,[[s*.036,-.043,.312],[s*.222,-.109,.268],[s*.392,-.062,.131]],.024)
    for(let j=0;j<3;j++){
      const x=.237+j*.08,y=.573+j*.067
      a.gem(gold,s*x,y,.416-j*.013,.025,.05)
    }
  }
  a.gem(brass,0,-.119,.285,.183,.252,.088)
  a.gem(gold,0,-.119,.326,.139,.218,.083)
  a.gem(night,0,-.119,.382,.089,.145,.041)
  a.gem(fire,0,-.119,.415,.046,.101,.036)
  a.gem(night,0,.655,.409,.264,.356,.049,12)
  for(const [r,color,w] of [[.267,gold,.022],[.212,brass,.022],[.186,fire,.009]]) a.circle(color,0,.665,.458,r,w)
  a.mesh(chest,mat)
}

function face(head,mat){
  const a=new Relief()
  a.shell(obsidian,[[-.292,.016,.024,0,.15],[-.155,.164,.186,0,.045],[.048,.206,.237],[.215,.182,.205],[.298,.1,.094]],18)
  a.shell(ivory,[[.076,.211,.228,0,0,.76,.076],[.162,.23,.235],[.251,.192,.196],[.324,.083,.107],[.335,.004,.004]],24,.026)
  for(const s of pair){
    a.plate(ivory,[s*.157,.112,.131],[s*.213,-.069,.206],[s*.056,-.312,.216],.085,gold,brass)
    a.plate(pearl,[s*.024,.006,.244],[s*.161,.112,.222],[s*.308,.152,.023],.07,gilt,brass)
    a.plate(gold,[s*.17,.017,.136],[s*.33,.243,.158],[s*.382,.458,.006],.077,brass,gilt)
    a.plate(ivory,[s*.122,.086,.19],[s*.212,.367,.216],[s*.227,.613,.062],.087,gold,fire)
    a.line(fire,[[s*.014,-.047,.251,.004],[s*.078,-.027,.255,.021],[s*.162,.012,.206,.002]],.014,7)
    a.line(gilt,[[s*.158,.018,.148],[s*.251,-.059,.088],[s*.251,-.236,.061]],.012)
    a.gem(fire,s*.251,-.264,.061,.022,.052)
    a.plate(brass,[s*.029,-.134,.247],[s*.077,-.209,.247],[0,-.338,.228],.027,gold,gilt)
  }
  a.plate(gold,[0,-.113,.269],[0,.258,.287],[0,.704,.098],.087,brass,gilt)
  a.gem(night,0,.198,.322,.078,.149,.047,4)
  a.gem(fire,0,.198,.36,.052,.104,.03,4)
  a.gem(fire,0,.502,.205,.022,.052)
  a.mesh(head,mat)
}

function dial(ring,mat,r,count,ornate){
  const a=new Relief()
  a.circle(gold,0,0,0,r,r*.022,64)
  a.circle(ornate?brass:fire,0,0,.009,r*.886,r*.012,56)
  if(ornate) a.circle(fire,0,0,0,r*.809,.006,52)
  for(let j=0;j<count;j++){
    const angle=tau*j/count
    const at=(f,z=0)=>[r*f*cos(angle),r*f*sin(angle),z]
    const long=j%4===0
    a.line(long?gilt:gold,[at(.91,.012),at(long?1.23:1.052,.009)],r*(long?.024:.012),4)
    if(long){
      a.gem(fire,...at(.995,.02),r*.038,r*.049)
      if(ornate){
        const q=angle+tau/count*2
        a.line(gold,[at(.89),[r*cos(q)*.63,r*sin(q)*.63,.01],[r*cos(q+tau/count*2)*.89,r*sin(q+tau/count*2)*.89,0]],.008)
      }
    }
  }
  a.mesh(ring,mat)
}

function raiment(waist,mat){
  const a=new Relief()
  const bands=[-3,-2,-1,0,1,2,3]
  for(const lane of bands){
    const theta=lane*.866, s=sin(theta), c=cos(theta)
    const length=lane===0?1.613:1.942-.168*cos(lane*2.33)
    for(let j=0;j<=24;j++){
      const u=j/24
      a.flex=u
      for(let i=0;i<=20;i++){
        const v=i/10-1, q=abs(v)
        const pleat=cos(v*6.4+u*2.8)
        const radial=.308+u*.467+.047*pleat
        const width=v*(.176+.23*u)
        const x=s*radial+c*width
        const y=-length*u+u*u*(.251*q+.046*sin(v*6+lane))
        const z=c*radial-s*width-.62*u*u
        const seam=q>.89||j===22||j===24
        const glyph=abs(q-.35*abs(j-17)/3)<.045 && j>=13 && j<=21
        a.point(x,y,z,seam||glyph?gold:q===0&&j>8&&j<16?gilt:lane===0?violet:plum,.78+.21*pleat)
      }
      if(j) a.join(21,false)
    }
  }
  a.flex=0
  for(const s of pair){
    a.shell(night,[[-1.743,.078,.125,s*.271,-.17],[-1.228,.115,.145,s*.218,-.083],[-.79,.153,.174,s*.188],[-.097,.179,.19,s*.163]])
    a.plate(ivory,[s*.177,-.788,.132],[s*.28,-1.437,.171],[s*.32,-1.823,-.087],.156)
    a.gem(gold,s*.224,-1.007,.177,.12,.177)
    a.gem(fire,s*.224,-1.007,.286,.043,.077)
    a.gem(brass,s*.276,-1.813,-.103,.096,.218,.16)
  }
  a.mesh(waist,mat)
}

function plume(mat,parent){
  const a=new Relief()
  const tips=[[.48,-1.65],[.84,-1.53],[1.23,-1.41],[1.67,-1.23],[2.02,-.96],
    [2.33,-.64],[2.58,-.26],[2.77,.16],[2.87,.64],[2.94,1.14],[2.88,1.57]]
  tips.forEach(([x,y],i)=>{
    const k=i/10,rx=.29+k,ry=.22+.65*k
    const mid=[(x+rx)*.5+.028,(y+ry)*.5-.63*k,-.25+.32*k]
    a.plate(i%3?plum:night,[rx,ry,-.32],mid,[x,y,-.39],.245,brass,fire)
    a.plate(i%3===0?pearl:ivory,[rx,ry,.027],[mid[0]-.19,mid[1]+.13,.07],
      [x*.86,y*.82,-.24],.17,gold,gilt)
    a.plate(i%2?night:violet,[rx-.11,ry-.027,.117],[mid[0]-.29,mid[1]+.27,.15],
      [x*.73,y*.57,.034],.118,gold,fire)
  })
  const arc=[[.01,.033,.043,.188],[.297,.272,.156,.219],[.628,.651,.215,.172],
    [.925,.839,.145,.132],[1.52,.927,.067,.094],[1.94,1.005,.024,.044],[2.38,1.227,-.065,.002]]
  a.line(night,arc,.11,10)
  for(const s of pair) a.line(gold,arc.map(([x,y,z,w])=>[x,y+s*w*.83,z+w*.61,w*.17]),.022)
  a.line(fire,arc.map(([x,y,z,w])=>[x,y,z+w,w*.086]),.016)
  for(let i=0;i<6;i++){
    const u=i/5
    a.plate(ivory,[.35+u,.42+.491*u,.218],[.52+1.1*u,.94+.047*u,.199],
      [.76+1.42*u,1.179+.249*sin(u*PI),-.127],.101,gold,fire)
  }
  for(const [x,y,r] of [[.75,.701,.184],[1.403,.918,.099]]){
    a.gem(gold,x,y,.312,r,r*1.45,r*.69,6)
    a.gem(obsidian,x,y,.376,r*.81,r*1.22,r*.55,6)
    a.gem(fire,x,y,.411,r*.54,r*.94,r*.44,6)
  }
  return a.mesh(parent,mat)
}

function arm(chest,s,mat){
  const arm=joint(chest,'Shoulder',s*.613,.853,.008)
  arm.scale.x=s
  const elbow=joint(arm,'Elbow',0,-.587,0)
  const wrist=joint(elbow,'Hand',0,-.54,0)
  const a=new Relief()
  a.shell(night,[[-.693,.096,.09],[-.527,.153,.143],[-.242,.183,.169],[-.044,.207,.211],[.09,.147,.144]])
  for(let i=0;i<3;i++){
    const y=-.369+i*.145
    a.shell(i===1?plum:ivory,[[y,.251,.244,.033,0,.65,.063],[y+.084,.271,.262,.039],[y+.173,.215,.219,.032],
      [y+.241,.061,.081,.03],[y+.246,0,0,.03]],20,.044)
    a.shell(gold,[[y,.265,.259,.033,0,.77,.059],[y+.035,.28,.277,.036,0,1.2,.055]],20,.043)
  }
  a.plate(pearl,[-.108,.042,.217],[.264,.229,.18],[.481,.375,-.101],.137)
  a.plate(gold,[.091,-.009,.245],[.299,.077,.313],[.511,.22,.106],.072,gilt,brass)
  a.gem(brass,.098,-.079,.283,.114,.183)
  a.gem(fire,.098,-.079,.344,.067,.115)
  a.mesh(arm,mat)
  const b=new Relief()
  b.shell(night,[[-.614,.094,.093],[-.446,.117,.113],[-.214,.139,.143],[.034,.124,.125],[.087,.063,.08]])
  b.shell(ivory,[[-.464,.119,.134],[-.252,.159,.156],[-.071,.183,.186]],20,.034)
  for(const [y,r] of [[-.47,.141],[-.416,.146],[-.129,.192],[-.074,.194]]){
    b.shell(gold,[[y,r,r],[y+.023,r+.009,r+.009]],12)
  }
  b.plate(plum,[0,-.016,.15],[.045,-.247,.193],[0,-.527,.126],.101,gold,fire)
  b.gem(fire,.009,-.246,.23,.036,.088)
  b.mesh(elbow,mat)
  const hand=new Relief()
  hand.shell(brass,[[-.231,.104,.061],[-.15,.139,.086],[-.046,.12,.074],[.035,.088,.064]],12)
  hand.gem(night,0,-.132,.08,.092,.114,.041)
  hand.gem(fire,0,-.138,.104,.048,.074,.034)
  hand.flex=-1
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.063,l=.395-.031*abs(i-1)
    hand.line(ivory,[[x,-.179,.014,.036],[x*1.18,-.259,.026,.034],[x*1.24,-.327,.055,.026],[x*1.25,-l,.095,.014]],.032)
    hand.gem(gold,x*1.18,-.264,.026,.039,.037,.039)
    hand.gem(gold,x*1.24,-.327,.055,.029,.022,.03)
  }
  hand.line(gold,[[-.099,-.089,0,.052],[-.161,-.136,.04,.044],[-.18,-.197,.091,.034],[-.147,-.242,.143,.012]])
  hand.mesh(wrist,mat)
  const seal=joint(wrist,'Invocation',0,-.121,.316)
  dial(seal,mat,.346,16,false)
  return {arm,elbow,wrist,seal,s}
}

export function createWarden(scene){
  const root=joint(scene,'Asti')
  const body=joint(root,'Ascension',0,2.44,0)
  const chest=joint(body,'Cuirass')
  const head=joint(chest,'Crowned mask',0,1.328,.031)
  const halo=joint(chest,'Solar dial',0,1.261,-.341)
  const core=joint(chest,'Solar heart',0,.665,.505)
  const energy={pulse:{value:new T.Vector4()},flame:{value:new T.Color()}}
  const mat=astralSurface(energy)
  regalia(chest,mat)
  face(head,mat)
  raiment(body,mat)
  dial(halo,mat,.746,40,true)
  const jewel=new Relief()
  jewel.gem(fire,0,0,0,.113,.176,.113,6)
  jewel.circle(gilt,0,0,0,.165,.012,20)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    jewel.gem(gold,.161*cos(a),.161*sin(a),.029,.018,.034,.022,4)
  }
  jewel.mesh(core,mat)
  const arms=pair.map(s=>arm(chest,s,mat))
  const right=joint(chest,'Right wing',.399,.72,-.362)
  const left=joint(chest,'Left wing',-.399,.72,-.362)
  left.scale.x=-1
  left.add(plume(mat,right).clone())

  function update(t,pose={}){
    const cast=clamp(pose.cast),rage=!!pose.rage,hurt=clamp(pose.hurt),fade=clamp(pose.dissolve)
    const rise=cast*cast*(3-2*cast),breath=sin(t*1.94)
    energy.pulse.value.set(t,cast,hurt,fade)
    if(rage) energy.flame.value.setRGB(1.48,.072,.008)
    else energy.flame.value.setRGB(.047,1,.85)
    body.visible=fade<1
    body.position.y=2.52+.099*breath+.18*rise+.35*fade
    body.rotation.y=.041*sin(t*.98)
    chest.rotation.set(.042*breath-.123*rise-.107*hurt,.039*sin(t*.84),.025*sin(t*1.41)+.04*hurt)
    head.rotation.set(.116+.063*sin(t*1.76)-.27*rise-.21*hurt,.132*sin(t*.823),.044*sin(t*1.21))
    halo.rotation.z=t*(rage?.35:.156)+rise*.87
    core.rotation.z=-t*(rage?1.85:.8)-rise*1.6
    core.scale.setScalar(.94+.081*sin(t*4.1)+rise*.316)
    for(const {arm,elbow,wrist,seal,s} of arms){
      const drift=.062*sin(t*2.27+s*.74)
      arm.rotation.set(-.086-.45*rise+drift,.168*s,s*(.269+rise*1.427+.076*breath+drift))
      elbow.rotation.set(-.541-.514*rise+drift,-.18,.022+.107*rise)
      wrist.rotation.set(.231+.109*breath+.461*rise,.154+.214*rise,.102*s+drift)
      seal.visible=cast>.025
      seal.rotation.set(.47*rise,.17*rise,t*1.4+rise*1.12)
      seal.scale.setScalar(cast*(1+.095*sin(t*6.78)))
    }
    for(const s of pair){
      const wing=s>0?right:left
      wing.rotation.set(-.084+.043*sin(t*2.1),s*(.188-.128*rise+.059*sin(t*2.64)),
        s*(-.205+.29*rise+.038*sin(t*1.94+.7)))
    }
  }
  update(0)
  return {root,update}
}
