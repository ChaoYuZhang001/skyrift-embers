import {test} from 'node:test'
import assert from 'node:assert/strict'
import {valid,encode,decode} from '../src/save.js'
import {pack,unpack,transferLink} from '../src/transfer.js'

const progress={level:6,xp:94,hp:127,chapter:5,runs:3,shards:59,raceBest:18534,
 wave:0,area:-1,upgrades:{power:2,vitality:1,haste:2}}
const save={v:1,x:-2,z:21,yaw:-.75,face:3.5,lit:3,stars:7,air:0,a:progress}

test('legacy 37-byte journey and pre-vault JSON remain readable',()=>{
 const legacy='AcAAAABC2AAAv0AAAEBgAAAGBTsCAwB_AF5IZgAAAAMCAQKxPQ'
 const old={v:1,x:-2,z:108,yaw:-.75,face:3.5,a:{...progress,wave:2,area:2}}
 assert.equal(Buffer.from(legacy,'base64url').length,37)
 assert.equal(pack(old),legacy)
 assert.deepEqual(unpack(legacy),{...old,lit:0,stars:0,air:0,vault:0})
 assert.deepEqual(decode(encode(old)),old)
})

test('hall checkpoints, victory and rematch retain all other fields',()=>{
 for(const vault of [0,1,2,3,19,20,8,9,10,11,27,28]){
   for(let chapter=0;chapter<=5;chapter++){
     const d={...save,vault,a:{...progress,chapter}}
     assert.equal(valid(d),true)
     const text=transferLink(d).split('#journey=')[1]
     assert.equal(Buffer.from(text,'base64url').length,37)
     assert.deepEqual(unpack(text),d)
     assert.deepEqual(decode(encode(d)),d)
   }
 }
 for(const vault of [19,20]){
   const sky={...save,vault,x:172,z:-150,air:64}
   assert.deepEqual(unpack(pack(sky)),sky)
 }
})

test('invalid hall flags, indoor flight, limits and overworld battle conflicts are rejected',()=>{
 const inside={...save,vault:11}
 const invalid=[...[-1,.1,4,5,6,7,12,13,14,15,16,17,18,21,22,23,24,25,26,29,30,31,32,null,'8',true]
   .map(vault=>({vault})),{air:2},{air:null},{x:-16.01},{z:30.01},
   {a:{...progress,area:2,wave:2}},{a:{...progress,wave:1}},
   {vault:0,a:{...progress,wave:0,area:0}},{vault:0,a:{...progress,wave:3,area:2}},
   {vault:0,a:{...progress,wave:1,area:3}},{vault:0,a:{...progress,wave:1,area:1}}]
 for(const fields of invalid){
   const d={...inside,...fields}
   assert.equal(valid(d),false,JSON.stringify(fields))
   assert.equal(decode(encode(d)),null)
   assert.throws(()=>pack(d),/Invalid progress/)
 }
})

test('a valid checksum cannot make stage 2 with a victory flag playable',()=>{
 const bytes=Buffer.from(pack({...save,vault:27}),'base64url')
 bytes[18]=(26<<3)|progress.chapter
 let crc=65535
 for(const byte of bytes.subarray(0,35)){
   crc^=byte<<8
   for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&65535
 }
 bytes.writeUInt16BE(crc,35)
 assert.equal(unpack(bytes.toString('base64url')),null)
})

test('float32 at the indoor wall and near a full turn repacks canonically',()=>{
 for(const sign of [1,-1]){
   const yaw=sign*(2*Math.PI-1e-9)
   const text=pack({...save,vault:27,x:sign*15.9,z:-sign*29.8,yaw,face:-yaw})
   const restored=unpack(text)
   assert.equal(restored.vault,27)
   assert.equal(pack(restored),text)
 }
})
