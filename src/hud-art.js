// Rasterize the fixed HUD finishes once. Keep hit regions and text in the DOM.
export function prepareHud(){
 const c=document.createElement('canvas')
 const pen=c.getContext('2d',{willReadFrequently:true})
 function paint(name,w,h,draw){
   c.width=w;c.height=h
   draw()
   document.documentElement.style.setProperty('--'+name,'url("'+c.toDataURL()+'")')
 }
 function wash(g,stops){
   for(const [pos,color] of stops)g.addColorStop(pos,color)
   pen.fillStyle=g
   pen.fillRect(0,0,c.width,c.height)
 }
 paint('vignette',220,220,()=>wash(pen.createRadialGradient(110,110,0,110,110,156),[
   [.5,'#14233a00'],[.74,'#14233a14'],[1,'#0a162a52']
 ]))
 paint('plaque',160,1,()=>wash(pen.createLinearGradient(0,0,160,0),[
   [0,'#0a2139bf'],[.62,'#172f478f'],[1,'#172f4700']
 ]))
 for(const [name,colors] of [
   ['enamel',['#52616bbd','#22364dd4','#142434da','#172632fc']],
   ['azure',['#51e4d0dd','#148da4ec','#17678bf0','#103553fb']]
 ]){
   paint(name,164,164,()=>{
     wash(pen.createRadialGradient(82,149,0,82,112,128),[
       [0,colors[0]],[.53,colors[1]],[.89,colors[2]],[1,colors[3]]
     ])
     pen.translate(82,82)
     for(const [radius,width,color] of [[78,4,'#101d314c'],[73,1.2,'#ffebae89'],[70,1,'#fff5d635']]){
       pen.beginPath();pen.arc(0,0,radius,0,Math.PI*2)
       pen.lineWidth=width;pen.strokeStyle=color;pen.stroke()
     }
     for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
       pen.save();pen.rotate(angle)
       pen.fillStyle='#fff3c3';pen.beginPath()
       pen.moveTo(0,66);pen.lineTo(3,74);pen.lineTo(0,81);pen.lineTo(-3,74);pen.fill()
       pen.restore()
     }
   })
 }
}
