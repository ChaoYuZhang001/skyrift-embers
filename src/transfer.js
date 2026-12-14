import QR from 'qrcode-generator'
import {valid} from './save.js'
import {anchor,platform} from './skyways.js'

const base='https://chaoyuzhang001.github.io/skyrift-embers/'
const limit=37
const spec=['power','vitality','haste']
const turn=2*Math.PI
// Rounding an angle just under one turn to float32 can put it above 2*pi.
const angle=value=>Math.abs(value)===Math.fround(turn)?value:value%turn
function checksum(bytes){
 let n=0xffff
 for(const byte of bytes.subarray(0,limit-2)){
   n^=byte<<8
   for(let i=0;i<8;i++)n=((n<<1)^((n&0x8000)?0x1021:0))&65535
 }
 return n
}
export function pack(d){
 if(!valid(d))throw Error('Invalid progress')
 const a=d.a,bytes=new Uint8Array(limit),view=new DataView(bytes.buffer)
 bytes[0]=1
 view.setFloat32(1,d.x);view.setFloat32(5,d.z)
 if(!(d.vault&8)&&!d.air&&platform(view.getFloat32(1),view.getFloat32(5))===null){
   const {x,z}=anchor(d.x,d.z)
   view.setFloat32(1,d.x+(x-d.x)*.00001)
   view.setFloat32(5,d.z+(z-d.z)*.00001)
 }
 view.setFloat32(9,angle(d.yaw));view.setFloat32(13,angle(d.face))
 bytes[17]=a.level|((d.wind||0)<<5);bytes[18]=a.chapter|((d.vault||0)<<3);bytes[19]=a.shards|((d.chimes||0)<<6)
 // Spare bits preserve the original 37-byte transfer format. Altitude uses two-metre steps.
 bytes[20]=a.wave|((d.lit||0)<<2)|((d.stars||0)<<4)
 bytes[21]=(a.area+1)|(Math.ceil((d.air||0)/2)<<2)
 view.setUint16(22,Math.ceil(a.hp));view.setUint16(24,a.xp)
 view.setUint16(26,a.raceBest);view.setUint32(28,a.runs)
 spec.forEach((name,i)=>bytes[i+32]=a.upgrades[name])
 view.setUint16(35,checksum(bytes))
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
export function unpack(text){
 if(typeof text!=='string'||!/^[\w-]{50}$/.test(text))return null
 try{
   const bytes=Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
   const v=new DataView(bytes.buffer)
   if(bytes[0]!==1||v.getUint16(35)!==checksum(bytes))return null
   const d={v:1,x:v.getFloat32(1),z:v.getFloat32(5),yaw:v.getFloat32(9),face:v.getFloat32(13),lit:(bytes[20]>>2)&3,
     stars:bytes[20]>>4,air:(bytes[21]>>2)*2,
     vault:bytes[18]>>3,a:{level:bytes[17]&31,chapter:bytes[18]&7,shards:bytes[19]&63,wave:bytes[20]&3,area:(bytes[21]&3)-1,
      hp:v.getUint16(22),xp:v.getUint16(24),raceBest:v.getUint16(26),runs:v.getUint32(28),
      upgrades:Object.fromEntries(spec.map((name,i)=>[name,bytes[32+i]]))}}
   if(bytes[17]>>5)d.wind=bytes[17]>>5
   if(bytes[19]>>6)d.chimes=bytes[19]>>6
   return valid(d)&&pack(d)===text?d:null
 }catch{return null}
}
export function transferLink(data){
 return base+'#journey='+pack(data)
}
export function paintQR(canvas,url){
 const qr=QR(0,'M')
 qr.addData(url)
 qr.make()
 const width=qr.getModuleCount(),scale=7
 canvas.width=canvas.height=(width+8)*scale
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle='#0c192a'
 for(let y=0;y<width;y++)for(let x=0;x<width;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)
}
