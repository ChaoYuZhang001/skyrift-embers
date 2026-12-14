import {validPosition} from './skyways.js'
const key='skyrift.1'
export function get(k=key){
 try{return JSON.parse(localStorage.getItem(k))}catch{return null}
}
export function set(data,k=key){
 try{localStorage.setItem(k,JSON.stringify(data));return true}catch{return false}
}
export function valid(d){
 const a=d?.a
 if(d?.v!==1 || !a || ![d.x,d.z,d.yaw,d.face].every(Number.isFinite))return false
 const {vault=0,air=0}=d
 if(!Number.isInteger(vault)||vault<0||vault>31||!Number.isFinite(air))return false
 if(d.wind!==undefined&&(!Number.isInteger(d.wind)||d.wind<0||d.wind>7))return false
 if(d.chimes!==undefined&&(!Number.isInteger(d.chimes)||d.chimes<0||d.chimes>3))return false
 const stage=vault&7,inside=!!(vault&8),won=!!(vault&16)
 // Victory survives a rematch at stage 3 and leaving the hall at either stage.
 if(won?stage!==3&&stage!==4:stage>3)return false
 if(inside){
   if(air!==0||a.area!==-1||a.wave!==0||Math.abs(d.x)>16||Math.abs(d.z)>30)return false
 }else if(!validPosition(d))return false
 if(d?.stars!==undefined&&(!Number.isInteger(d.stars)||d.stars<0||d.stars>7))return false
 if(d?.lit!==undefined&&(!Number.isInteger(d.lit)||d.lit<0||d.lit>3))return false
 if(![a.level,a.xp,a.chapter,a.runs,a.shards,a.raceBest,a.wave,a.area].every(Number.isInteger))return false
 if(a.area===-1){
   if(a.wave!==0)return false
 }else if(a.area<0||a.area>2||a.wave<1||a.wave>(a.area===2?2:1)||
          (a.area!==a.chapter-1&&!(a.area===2&&a.chapter===5)))return false
 return Number.isFinite(a.hp)&&a.hp>0&&a.level>=1&&a.level<=16&&a.chapter>=0&&a.chapter<=5&&a.runs>=0&&a.raceBest>=0&&a.shards>=0&&a.shards<=63&&
 ['power','vitality','haste'].every(k=>Number.isInteger(a.upgrades?.[k])&&a.upgrades[k]>=0&&a.upgrades[k]<=5)
}
export function encode(d){return 'SKY1.'+btoa(JSON.stringify(d))}
export function decode(s){
 if(typeof s!=='string'||s.length>4096 || !s.startsWith('SKY1.'))return null
 try{const d=JSON.parse(atob(s.slice(5)));return valid(d)?d:null}catch{return null}
}
