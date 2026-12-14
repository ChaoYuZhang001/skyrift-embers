import * as T from 'three'

const {sin, cos, PI, abs, exp, sqrt, max, min}=Math
const tau=PI*2
const indigo=0x182758, ink=0x0a1730, surf=0x007c93, blue=0x185b89
const turquoise=0x10c6c1, pearl=0xf3f3d7, glacier=0xadebe3
const gold=0xf3ac41, sun=0xffdc89, mint=0x8ffff5
const bound=u=>max(0,min(1,u))
const bell=x=>exp(-x*x)
const color=new T.Color(),other=new T.Color()
const blend=(a,b,t)=>color.setHex(a).lerp(other.setHex(b),bound(t))

class Surface {
  vertices=[]
  colors=[]
  indices=[]
  point(x,y,z,c,shade=1){
    const tint=typeof c==='number'?color.setHex(c):c
    this.vertices.push(x,y,z)
    this.colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
  }
  grid(cols,rows,sample,flip=false){
    const start=this.vertices.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      sample(i/cols,j/rows)
      if(i===cols||j===rows)continue
      const a=start+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1
      if(flip)this.indices.push(a,b,c,b,d,c)
      else this.indices.push(a,c,b,b,c,d)
    }
  }
  oval(x,y,z,w,h,d,shade,n=14){
    this.grid(n,9,(u,v)=>{
      const k=sin(v*PI)
      this.point(x+sin(u*tau)*k*w,y-cos(v*PI)*h,z+cos(u*tau)*k*d,shade,.78+.35*v)
    },true)
  }
  // Each lane follows the same deformation field as the skin beneath it.
  lane(n,path,c){
    this.grid(1,n,(u,v)=>{
      const p=path(v,2*u-1)
      this.point(p[0],p[1],p[2],c)
    })
  }
  finish(parent,mat,name){
    const geo=new T.BufferGeometry()
    const attr=new T.Float32BufferAttribute(this.vertices,3)
    attr.setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position',attr)
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.setIndex(this.indices)
    geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(attr.array.length),3).setUsage(T.DynamicDrawUsage))
    geo.boundingSphere=new T.Sphere(new T.Vector3(0,0,2.2),7.85)
    const m=new T.Mesh(geo,mat)
    m.name=name
    parent.add(m)
    return movement(geo,mat.isMeshBasicMaterial)
  }
}

function front(a){
  return -2.04+2.68*a**1.82-.24*sin(a*PI)+.094*bell(a/.108)
}
function chord(a){
  return sqrt(max(0,1-a))*(3.37+1.07*bell(a/.21)-1.44*sin(PI*a))
}
function skin(u,v,side,lift=0){
  const a=abs(u),h=bound(v)
  const width=chord(a)
  const keel=.032+.079*sin(a*PI*1.44)-.085*h+.198*a**3+.061*cos(h*PI*2)
  const thickness=(.102+.501*bell(a/.216))*(1-.24*h)*sqrt(max(0,1-a))*max(0,sin(h*PI))**.55
  const rib=sin(a*73+sin(h*4)*2.8)*.012*sin(PI*h)*sin(PI*a)
  return [5*u,keel+side*(thickness+rib+lift),front(a)+h*width]
}

function disc(hide,glow){
  for(const side of [-1,1]){
    hide.grid(100,44,(s,v)=>{
      const u=2*s-1,a=abs(u)
      const ray=.5+.5*cos(39*a+v*8+cos(11*v+7*a))
      const mottling=.072*sin(82*a+5*v)*cos(54*v-11*a)
      const belt=bell((v-.63-.078*sin(7*a))/.21)
      const blendFactor=side>0?.08+.5*ray+.53*belt+mottling:.04+.24*ray+.64*a**1.63+.16*belt
      let tint=side>0?blend(indigo,turquoise,blendFactor):blend(pearl,turquoise,blendFactor)
      if(v<.086||v>.908)tint=blend(side>0?ink:blue,surf,.51*ray)
      if(a>.94)tint=blend(surf,indigo,(a-.94)/.06)
      const p=skin(u,v,side)
      hide.point(p[0],p[1],p[2],tint,.93+mottling+.055*cos(16*a))
    },side<0)
    for(const s of [-1,1]){
      const seam=(dest,c,start,end,curve,w,lift=.013)=>{
        dest.lane(76,(t,k)=>{
          const a=start+t*(end-start)
          return skin(s*a,curve(a,t)+k*w*(.48+.52*sin(t*PI)),side,lift)
        },c)
      }
      seam(hide,gold,.001,.986,()=>.044,.014)
      seam(glow,sun,.001,.986,()=>.049,.0041,.018)
      seam(hide,gold,.001,.986,()=>.944,.017)
      seam(glow,mint,.013,.967,()=>.923,.0042)
      seam(hide,indigo,.13,.939,(a,t)=>.207+.093*sin(t*6.84-.36),.027)
      seam(glow,mint,.131,.939,(a,t)=>.207+.093*sin(t*6.84-.36),.0067,.016)
      seam(hide,gold,.216,.972,(a,t)=>.773-.177*sin(t*3.45),.0148)
      seam(glow,sun,.216,.972,(a,t)=>.773-.177*sin(t*3.45),.0045,.021)
      for(let l=0;l<9;l++){
        const base=.22+.076*l
        for(const k of [-1,1]){
          const path=(t,w)=>{
            const a=base+.089*t+.035*sin(t*PI)+k*.028*sin(t*PI)**1.7
            const v=.849-.569*t+.042*cos(l*.7)+w*.0054*sin(t*PI)
            return skin(s*a,v,side,.015)
          }
          hide.lane(26,path,k>0?gold:indigo)
        }
      }
      // Paired orbital rosettes on the widest part of the fin.
      for(const [rx,rz,c,n] of [[.104,.19,gold,1],[.089,.154,indigo,2],[.054,.103,mint,3]]){
        const dest=n===3?glow:hide
        dest.lane(64,(t,w)=>{
          const a=t*tau,k=1+w*.034+(n===3?.34*cos(a*4):.059*cos(a*8))
          return skin(s*(.412+rx*k*sin(a)),.477+rz*k*cos(a),side,.022+n*.003)
        },c)
      }
      for(let j=0;j<88;j++){
        const u=.172+.741*((j*.618034)%1)
        const v=.127+.714*((j*.414214)%1)
        const r=(j%11===0?.009:.0021+.0024*(.5+.5*cos(j*7)))
        const c=j%4===0?sun:mint
        const start=glow.vertices.length/3
        const width=max(1,chord(u))
        for(let i=0;i<=8;i++){
          const angle=i*PI*.25
          const d=i?r*(j%11===0?1+.43*cos(4*angle):1):0
          const p=skin(s*(u+d*cos(angle)),v+d*5/width*sin(angle),side,.021)
          glow.point(p[0],p[1],p[2],c,1.18)
          if(i)glow.indices.push(start,start+i,start+i%8+1)
        }
      }
    }
  }
}

function features(hide,glow){
  // A recessed terminal mouth, surrounded by a rolled pale lip.
  hide.oval(0,.067,-1.951,.599,.113,.148,ink,32)
  for(const side of [-1,1]){
    hide.grid(8,42,(a,t)=>{
      const u=2*t-1,k=sqrt(max(0,1-u*u)),r=.012+.019*k
      hide.point(.601*u,.054+side*k*.098+.029*u*u+r*sin(tau*a),-2.007-.081*k+r*cos(tau*a),
        side>0?blue:glacier,.94+.095*cos(a*tau))
    })
    const x=side*.882
    hide.oval(x,.117,-1.832,.253,.226,.303,blue)
    hide.oval(x+side*.079,.14,-2.01,.172,.145,.147,ink)
    hide.oval(x+side*.113,.151,-2.091,.117,.108,.079,gold)
    glow.oval(x+side*.126,.154,-2.108,.096,.092,.079,mint)
    hide.oval(x+side*.152,.158,-2.161,.055,.081,.052,ink)
    glow.oval(x+side*.137,.191,-2.205,.019,.023,.019,pearl,8)
    // Two rolled head fins unfold into thin gold-trimmed cups.
    hide.grid(24,30,(u,t)=>{
      const a=(.5-u)*(tau-.45-t*1.83)
      const w=.194+.077*sin(t*PI)-.124*t*t
      const px=side*(.628+.279*sin(t*2.25)-.123*t+.76*w*sin(a))
      const py=.037+.113*t-.328*sin(3.27*t)+w*cos(a)
      const pz=-1.695-1.219*t-.078*cos(a)*t
      hide.point(px,py,pz,u<.048||u>.952||t>.948?gold:u<.22?glacier:blend(indigo,turquoise,.53+.46*cos(a)),.88+.11*cos(a))
    })
    for(let j=0;j<5;j++){
      const v=.214+.055*j
      const gill=(u,k,lift,w)=>{
        const a=.045+u*(.109-.005*j)
        return skin(side*a,v+.027*sin(PI*u)-.01*u+k*w*sin(PI*u)**.62,-1,lift)
      }
      hide.lane(24,(t,k)=>gill(t,k,.011,.012),indigo)
      hide.lane(24,(t,k)=>gill(t,k,.017,.005),blue)
      glow.lane(24,(t,k)=>gill(t,k,.019,.0017),mint)
    }
    for(const face of [-1,1]){
      hide.lane(38,(t,k)=>skin(side*(.037+.054*sin(PI*t)+.0028*k),.215+.59*t,face,.016),gold)
      glow.lane(38,(t,k)=>skin(side*(.028+.051*sin(PI*t)+.0016*k),.213+.59*t,face,.018),mint)
    }
  }
  for(const face of [-1,1])for(const [r,c] of [[.082,indigo],[.067,gold],[.054,mint]]){
    const target=c===mint?glow:hide
    target.grid(48,3,(u,v)=>{
      const a=u*tau,scale=v*r*(.71+.21*cos(4*a)+.079*cos(8*a))
      target.point(...skin(scale*cos(a),.578+scale*1.42*sin(a),face,.055-r*.42),c,1.08)
    })
  }
  for(const s of [-1,1]){
    hide.grid(14,26,(u,t)=>{
      const w=sin(t*PI)
      hide.point(s*.042*w*sin(PI*u),.13+.52*w*w*(1-u),.38+t*1.39+u*.11, u<.086?gold:blend(blue,turquoise,u))
    })
  }
}

function streamers(hide,glow){
  hide.grid(20,32,(u,v)=>{
    const w=.243-.187*v
    hide.point(w*cos(u*tau),.014+.005*v+w*.66*sin(u*tau),1.51+v*1.43,
      v>.87?gold:sin(u*tau)<0?pearl:surf)
  })
  for(const s of [-1,1]){
    const tail=(u,t)=>{
      const w=.026+.053*(1-t)+.14*bell((t-.837)/.083)
      const a=(u-.5)*tau
      return [s*(.029+.93*t**1.5+.128*sin(t*8)*t)+w*cos(a),
        .018+(.027+.064*bell((t-.84)/.08))*sin(a)*(1-t**8),
        2.723+4.058*t]
    }
    hide.grid(14,76,(u,t)=>{
      const c=t>.941||abs(u-.5)<.08||abs(u-.5)>.43?gold:t>.737?surf:indigo
      hide.point(...tail(u,t),c)
    })
    for(const face of [-1,1])glow.lane(76,(t,k)=>{
      const p=tail(.5+face*.25+k*.035,t)
      p[1]+=.008*face
      return p
    },mint)
    hide.grid(10,28,(u,t)=>{
      const w=.122*(1-t)+.033*sin(t*PI)
      hide.point(s*(.417+.31*t)+w*cos(tau*u),.01+.33*w*sin(tau*u),
        1.627+1.78*t,u<.15||u>.81?gold:blue)
    })
  }
}

// Compute area-weighted smooth normals in the position buffer's local space.
function normals(geometry){
  const p=geometry.attributes.position.array,n=geometry.attributes.normal.array
  const index=geometry.index.array
  n.fill(0)
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2]
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
    n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz
    n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz
    n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],len=sqrt(x*x+y*y+z*z)
    if(len){n[i]=x/len;n[i+1]=y/len;n[i+2]=z/len}
    else n[i+1]=1
  }
  geometry.attributes.normal.needsUpdate=true
}

// Two travelling waves share the same rest-space deformation on both sides.
// Precompute phase, amplitude and tail weights once for every vertex.
function movement(geo,unlit){
  const pos=geo.attributes.position, rest=pos.array.slice()
  const w=new Float32Array(pos.count*8)
  for(let i=0;i<pos.count;i++){
    const x=rest[i*3],z=rest[i*3+2]
    const a=bound(abs(x)/5),s=x<0?-1:1
    const v=bound((z-front(a))/max(.05,chord(a)))
    const strength=a**1.68*(1.46+.29*v)
    const phase=3.66*a+1.13*v+s*.22
    const ripple=.29*a*v**2+.054*bound((-z-2.2)*2)
    const delay=5.3*a+3.3*v+z*.39+s*.72
    const tail=bound((z-2.18)/4.6),lag=tail*(6.69+s*.24)
    const k=8*i
    w[k]=strength*cos(phase)
    w[k+1]=strength*sin(phase)
    w[k+2]=ripple*cos(delay)
    w[k+3]=ripple*sin(delay)
    w[k+4]=tail*cos(lag)
    w[k+5]=tail*sin(lag)
    w[k+6]=tail*sin(1.23*lag+s*.47)
    w[k+7]=tail*cos(1.23*lag+s*.47)
  }
  if(unlit)normals(geo)
  return t=>{
    const beat=t*1.89,s=sin(beat),c=cos(beat)
    const flutter=sin(beat*1.75),bend=cos(beat*1.75)
    const drift=sin(beat*.83),slide=cos(beat*.83)
    const out=pos.array
    for(let j=0,k=0;j<out.length;j+=3,k+=8){
      const rise=s*w[k]-c*w[k+1]
      out[j]=rest[j]*(1-.026*rise*rise)+.74*(drift*w[k+4]-slide*w[k+5])
      out[j+1]=rest[j+1]+rise+flutter*w[k+2]-bend*w[k+3]+.62*(s*w[k+7]-c*w[k+6])
      out[j+2]=rest[j+2]+.046*rise
    }
    pos.needsUpdate=true
    if(!unlit)normals(geo)
  }
}

export function createVisitor(){
  const root=new T.Group(),hide=new Surface(),glow=new Surface()
  root.name='Celestial visitor'
  disc(hide,glow)
  features(hide,glow)
  streamers(hide,glow)
  const velvet=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x071927})
  const luminous=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const animate=hide.finish(root,velvet,'Pearl mantle')
  const gleam=glow.finish(root,luminous,'Luminous filigree')
  function update(time){
    animate(time)
    gleam(time)
    luminous.color.setScalar(1.33+.18*sin(time*2.41))
  }
  update(0)
  return {root,update}
}
