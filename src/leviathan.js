import * as T from 'three'

const {sin,cos,abs,sqrt,pow,PI}=Math

// Sample both surfaces of a continuous fin. The outer wing lags behind
// the shoulders, and a second wave curls the flexible trailing edge.
export function createLeviathan(scene){
 const root=new T.Group()
 scene.add(root)
 const motions=[]
 function skin(n,m,sample,material){
   const g=new T.BufferGeometry(),index=[],colors=[]
   const p=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3)
   g.setAttribute('position',p.setUsage(T.DynamicDrawUsage))
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const a=j*(n+1)+i
     if(i<n&&j<m)index.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)
     const color=sample(i/n,j/m,0)[3]
     colors.push(color.r,color.g,color.b)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.setIndex(index)
   const mesh=new T.Mesh(g,material)
   mesh.frustumCulled=false
   root.add(mesh)
   motions.push(t=>{
     let k=0
     for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
       const [x,y,z]=sample(i/n,j/m,t)
       p.setXYZ(k++,x,y,z)
     }
     p.needsUpdate=true
     if(!material.isMeshBasicMaterial)g.computeVertexNormals()
   })
 }
 const velvet=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x08182c})
 const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const deep=new T.Color(0x102157),teal=new T.Color(0x1fb4ce),aqua=new T.Color(0x89fffe).multiplyScalar(1.6)
 const gold=new T.Color(0xffcd62).multiplyScalar(1.55),pearl=new T.Color(0xc5fff4),tint=new T.Color()
 function wing(x,v,t,f){
   const u=abs(x),w=sqrt(1-u)
   const lead=-5.8+6.3*pow(u,1.74)-.42*sin(PI*u)
   const span=w*(8.7+3.9*Math.exp(-u*u*27)-2.8*sin(u*PI))
   const wave=sin(t*1.85-u*2.65-v*1.3)
   const h=w*sin(v*PI)**.59*(.46+1.43*Math.exp(-u*u*26))
   const y=pow(u,1.62)*(5.1*wave+.97)+h*f+.35*v*v*cos(t*2-u*4)
   return [15*x*(1-.075*u*wave*wave),y,lead+span*v]
 }
 for(const f of [-1,1]){
   skin(88,38,(u,v,t)=>{
     const x=u*2-1,a=abs(x)
     if(t===0){
       const stripe=.5+.5*cos(27*a+v*15+sin(9*a)*2.3)
       tint.copy(f<0?teal:deep).lerp(f<0?pearl:teal,.22+stripe*.24+.17*cos(v*6.28))
       if(v>.96||v<.028)tint.copy(gold)
     }
     return [...wing(x,v,t,f),tint]
   },velvet)
   if(f===1)for(const side of [-1,1]){
     for(const k of [0,1,2]){
       skin(78,1,(s,b,t)=>{
         const a=.035+.94*s
         const v=[.092+.048*sin(a*8),.34+sin(a*9)*.12,.83-.18*sin(a*3.14)][k]
         const p=wing(side*a,v+.011*b,t,f)
         p[1]+=f*.038
         return [...p,k===1?aqua:gold]
       },light)
     }
     skin(38,6,(s,b,t)=>{
       const angle=b*2*PI,w=(1-s)*.44+.065
       const x=side*(1.95+.51*sin(s*4.5))
       return [x+w*cos(angle),.01+.57*s*sin(t*2+s*3)+w*sin(angle),-4.45-s*3.15,s>.78?gold:teal]
     },velvet)
     const eye=new T.Mesh(new T.SphereGeometry(.24,14,10),new T.MeshBasicMaterial({color:aqua}))
     eye.position.set(side*2.29,.32,-5.36);root.add(eye)
   }
 }
 for(const k of [-2,-1,0,1,2]){
   skin(56,4,(s,b,t)=>{
     const z=abs(k)===2?2.01+14*s:4.5+s*(k?18:24)
     const w=(1-s)*.29+.27*Math.exp(-((s-.91)**2)*520)
     const x=k*(1.68+s*1.54)+s*sin(t*1.8-s*6+k)*1.42
     const h=sin(t*2.5-s*8+k)*s*1.9
     return [x+w*(2*b-1),h+.23*sin(b*PI)*(1-s),z,b===0||b===1||s>.87?gold:k?aqua:teal]
   },light)
 }
 const spots=[]
 for(let i=0;i<210;i++){
   const x=sin(i*72.31)*.947,v=.21+.55*(i*.618%1)
   spots.push([x,v,i%2?1:-1])
 }
 const dust=new T.BufferGeometry()
 const dots=new T.BufferAttribute(new Float32Array(spots.length*3),3)
 dust.setAttribute('position',dots)
 const flecks=new T.Points(dust,new T.PointsMaterial({size:.105,color:aqua}))
 flecks.frustumCulled=false;root.add(flecks)
 root.userData.animate=t=>{
   for(const move of motions)move(t)
   spots.forEach(([x,v,f],i)=>{
     const pt=wing(x,v,t,f)
     dots.setXYZ(i,pt[0],pt[1]+f*.064,pt[2])
   })
   dots.needsUpdate=true
 }
 return root
}
