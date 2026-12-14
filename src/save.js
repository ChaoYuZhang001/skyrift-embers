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
 if(d?.stars!==undefined&&(!Number.isInteger(d.stars)||d.stars<0||d.stars>7))return false
 if(d?.lit!==undefined&&(!Number.isInteger(d.lit)||d.lit<0||d.lit>3))return false
 if(d?.v!==1 || !a || ![d.x,d.z,d.yaw,d.face].every(Number.isFinite) || !validPosition(d))return false
 if(![a.level,a.xp,a.chapter,a.runs,a.shards,a.raceBest,a.wave,a.area].every(Number.isInteger))return false
 return Number.isFinite(a.hp)&&a.hp>0&&a.level>=1&&a.level<=16&&a.chapter>=0&&a.chapter<=5&&a.runs>=0&&a.raceBest>=0&&a.shards>=0&&a.shards<=63&&
 ['power','vitality','haste'].every(k=>Number.isInteger(a.upgrades?.[k])&&a.upgrades[k]>=0&&a.upgrades[k]<=5)
}
export function encode(d){return 'SKY1.'+btoa(JSON.stringify(d))}
export function decode(s){
 if(s.length>4096 || !s.startsWith('SKY1.'))return null
 try{const d=JSON.parse(atob(s.slice(5)));return valid(d)?d:null}catch{return null}
}
