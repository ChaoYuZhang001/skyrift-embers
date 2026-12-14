import * as T from 'three'
const {sin,cos,PI,min,max}=Math

// The altar is 3.035 m high. Batch the filigree by geometry rather than
// drawing a separate object for every stitch, stone and point of the coronet.
export function createKeepsake(scene){
 const shelf=new T.Group(),crown=new T.Group()
 scene.add(shelf)
 shelf.position.set(0,3.037,-30.14)
 shelf.add(crown)
 crown.position.x=-.202
 const sphere=new T.SphereGeometry(1,24,14),gem=new T.OctahedronGeometry(1)
 const bevel=new T.TorusGeometry(1,.056,8,48)
 const rim=new T.CylinderGeometry(.988,.96,1,48,1,true)
 const gold=0xffc766,edge=0xffe6a2,velvet=0xc2213b,dark=0x430f26,ruby=0xe33b44
 const material=new T.MeshPhongMaterial({shininess:38,specular:0x725542,side:T.DoubleSide})
 function batch(parent,build){
   const temp=new T.Object3D(),groups=new Map()
   function put(shape,color,x,y,z,w,h,d,ax=0,ay=0,az=0){
     temp.position.set(x,y,z)
     temp.scale.set(w,h,d)
     temp.rotation.set(ax,ay,az,'YXZ')
     temp.updateMatrix()
     if(!groups.has(shape))groups.set(shape,[])
     groups.get(shape).push([temp.matrix.clone(),new T.Color(color)])
   }
   build(put)
   for(const [g,parts] of groups){
     const o=new T.InstancedMesh(g,material,parts.length)
     parts.forEach(([m,c],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,c)})
     parent.add(o)
   }
 }
 batch(crown,put=>{
   put(rim,0xbd6425,0,.048,0,.175,.073,.175)
   for(const y of [.012,.078])put(bevel,gold,0,y,0,.174,.174,.166,PI/2)
   for(let i=0;i<16;i++){
     const a=i*PI/8,x=sin(a),z=cos(a),h=i%2?.049:i%4?.083:.112
     put(gem,gold,x*.172,.089,z*.172,.041,h,.017,-.17,a)
     put(gem,edge,x*.188,.079,z*.188,.016,h*.62,.009,-.15,a)
     put(gem,i%2?ruby:0x31dbe2,x*.18,.042,z*.18,.025,.032,.018,0,a)
     put(sphere,edge,x*(.172+h*.17),.09+h,z*(.172+h*.17),.009,.009,.009)
   }
 })
 for(const s of [-1,1]){
   const shoe=new T.Group()
   shelf.add(shoe)
   shoe.position.set(.167+s*.076,0,.001+s*.016)
   shoe.rotation.y=.23+s*.086
   batch(shoe,put=>{
     put(sphere,dark,0,.023,0,.067,.022,.134)
     put(sphere,gold,0,.03,0,.068,.018,.135)
     put(sphere,velvet,0,.052,.003,.068,.04,.131)
     put(sphere,velvet,0,.075,-.056,.062,.062,.074)
     put(sphere,dark,0,.122,-.056,.052,.018,.063)
     put(bevel,edge,0,.13,-.055,.054,.062,.082,PI/2)
     put(sphere,0x1b1421,0,.127,-.055,.048,.011,.053)
     for(const side of [-1,1]){
       put(sphere,ruby,side*.025,.113,.034,.031,.012,.022,-.4,0,side*.38)
       put(bevel,edge,side*.026,.12,.034,.025,.016,.038,-1.06,0,side*.38)
       put(gem,gold,side*.013,.096,.069,.009,.005,.039,.18,-side*.37)
     }
     put(sphere,edge,0,.115,.033,.013,.014,.014)
     for(let j=-10;j<=10;j++){
       const a=j*.143
       put(sphere,gold,.067*sin(a),.052,.003+.129*cos(a),.0023,.003,.0023)
     }
   })
 }
 const dust=new Float32Array(86*3)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(dust,3))
 const lights=new T.Points(geometry,new T.PointsMaterial({color:0xffdd89,transparent:true,
   size:.006,opacity:.92,blending:T.AdditiveBlending,depthWrite:false}))
 lights.frustumCulled=false
 shelf.add(lights)
 return (t,won,age)=>{
   shelf.visible=won
   if(!won)return
   const v=max(0,age-.12)
   // Free fall followed by two shorter arcs with energy lost on contact.
   const y=v<.32?.5-4.8828125*v*v:v<.51?4.9*(v-.32)*(.51-v):v<.58?4.9*(v-.51)*(.58-v):0
   crown.position.y=y
   crown.rotation.y=.29+min(.6,v)*.71
   crown.rotation.z=.135*sin(29*v)*max(0,1-v/.63)
   for(let i=0;i<86;i++){
     dust[3*i]=.45*sin(i*184.2)+.026*sin(i+t)
     dust[3*i+1]=((t*.058+i*.3451)%.64)
     dust[3*i+2]=.24*cos(i*73.2)
   }
   geometry.attributes.position.needsUpdate=true
 }
}
