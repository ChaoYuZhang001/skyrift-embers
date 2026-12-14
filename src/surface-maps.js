// Advance the same random stream as the world generator before placing any geometry.
export function bakeGround(){
  let seed=12426
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const pick=a=>a[Math.floor(rand()*a.length)]
  const noise=new Uint8Array(128*128)
  for(let i=0;i<noise.length;i++)noise[i]=rand()*255
  function makeMap(n,draw){
    const canvas=typeof document==='undefined'?new OffscreenCanvas(n,n):document.createElement('canvas')
    canvas.width=canvas.height=n
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    draw(ctx,n)
    return ctx.getImageData(0,0,n,n).data
  }
  const grassMap=makeMap(256,(c,n)=>{
    c.fillStyle='#70ab62';c.fillRect(0,0,n,n)
    for(let i=0;i<6000;i++){
      c.fillStyle=pick(['#c6e16942','#bada6144','#377c5344','#08464622'])
      c.fillRect(rand()*n,rand()*n,rand()*7+2,rand()*4+1)
    }
  })
  const pathMap=makeMap(512,(c,n)=>{
    c.fillStyle='#827979';c.fillRect(0,0,n,n)
    for(let j=0;j<8;j++)for(let i=-1;i<4;i++){
      let x=(i+(j%2)*.5)*128,y=j*64
      c.fillStyle='#afa095';c.fillRect(x+.7,y+.7,127,63)
      c.fillStyle='#f7ecd6';c.fillRect(x+1.5,y+1.5,125,61)
      let grad=c.createLinearGradient(x,y,x+20,y+64)
      grad.addColorStop(0,pick(['#ece2d3','#d5cdbf','#dbd2c6','#ddd4c3']))
      grad.addColorStop(1,pick(['#d0c5b6','#c1b6b2','#bbada6','#c8bdb4']))
      c.fillStyle=grad;c.fillRect(x+2.8,y+2.8,123.6,59.5)
    }
    c.save()
    c.globalCompositeOperation='multiply'
    for(let i=0;i<360;i++){
      const px=rand()*n,py=rand()*n,r=rand()*23+3
      const pool=c.createRadialGradient(px,py,0,px,py,r)
      pool.addColorStop(0,pick(['#5447481b','#49383120','#78747719']))
      pool.addColorStop(1,'#64584a00')
      c.fillStyle=pool;c.fillRect(px-r,py-r,2*r,2*r)
    }
    for(let i=0;i<100;i++){
      let x=rand()*512,y=64*Math.floor(rand()*9)
      c.lineWidth=.7+rand()*.65;c.strokeStyle='#46292140'
      c.beginPath();c.moveTo(x,y)
      const dir=rand()>.5?-1:1
      for(let m=0;m<3+4*rand();m++){
        x+=rand()*12-6;y+=dir*rand()*8
        c.lineTo(x,y)
      }
      c.stroke()
    }
    c.restore()
    let im=c.getImageData(0,0,n,n)
    for(let i=0;i<im.data.length;i+=4){
      let v=(rand()-.5)*23
      for(let j=0;j<3;j++)im.data[i+j]+=v
    }
    c.putImageData(im,0,0)
  })
  return {seed,noise,grassMap,pathMap}
}
