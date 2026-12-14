import {destinations} from './skyways.js'

const $=id=>document.getElementById(id)
const {hypot,min,abs}=Math
function stick(x=0,y=0){
 const r=hypot(x,y)
 if(r<=.17)return [0,0]
 const scale=min(1,(r-.17)/.83)/r
 return [x*scale,y*scale]
}
const resting={x:0,y:0,rx:0,ry:0,attack:false,rise:false,dive:false}
export function createPad({menu,next,trace,depart,action,unlock,note}){
 let current=null,last=0,lastMode='',highlight=null,selection=0,nav=0,repeatAt=0,active=false,blocked=0
 const setActive=v=>{
   if(active===v)return
   active=v
   document.body.classList.toggle('controller',v)
   if(!v)focus(null)
 }
 function focus(el){
   if(highlight===el)return
   highlight?.classList.remove('pad-focus')
   highlight=el
   if(!el)return
   el.classList.add('pad-focus')
   el.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function reset(){
   last=blocked=nav=0
   current=null;lastMode=''
   setActive(false)
 }
 for(const event of ['pointerdown','keydown'])window.addEventListener(event,()=>setActive(false),true)
 window.addEventListener('blur',reset)
 let disabled=false
 function poll(mode,indoor,now){
   if(disabled||!navigator.getGamepads||document.hidden||!document.hasFocus())return resting
   let pads
   try{pads=navigator.getGamepads()}catch{disabled=true;reset();return resting}
   const pad=Array.from(pads).find(o=>o?.connected&&o.mapping==='standard')
   if(!pad){if(current!==null)reset();return resting}
   if(current!==pad.index){reset();current=pad.index}
   let bits=0
   for(let i=0;i<16;i++)if(pad.buttons[i]?.pressed)bits|=1<<i
   const edge=bits&~last
   last=bits
   const pressed=i=>!!(edge&1<<i)
   const [x,y]=stick(pad.axes[0],pad.axes[1]),[rx,ry]=stick(pad.axes[2],pad.axes[3])
   if(edge||x||y||rx||ry){
     if(!active){unlock();setActive(true);lastMode='~'}
   }
   if(!active)return resting
   if(mode!==lastMode){
     focus(null)
     selection=mode==='incoming'?1:0
     nav=0
     if(!mode&&lastMode&&lastMode!=='~')blocked=bits
     lastMode=mode
   }
   blocked&=bits
   if(mode==='song'){
     if(pressed(1)||pressed(9))next(true)
     else if(pressed(2))note(0)
     else if(pressed(0))note(1)
     else if(pressed(3))note(2)
     else if(pressed(5))note(3)
     return resting
   }
   if(mode==='story'){
     if(pressed(1)||pressed(9))next(true)
     else if(pressed(0)||pressed(3))next()
     return resting
   }
   if(mode){
     if(pressed(1)||pressed(9)){menu();return resting}
     const dir=bits&4096||y<-.53?-1:bits&8192||y>.53?1:bits&16384||x<-.53?-2:bits&32768||x>.53?2:0
     const step=dir&&(dir!==nav||now>=repeatAt)?Math.sign(dir):0
     if(step)repeatAt=now+(dir===nav?150:380)
     nav=dir
     if(mode==='atlas'){
       if(indoor)return resting
       const n=destinations.length
       selection=(selection+step+n)%n
       const dest=destinations[selection]
       const info=$('atlasInfo')
       const caption='‹　'+dest.name+'　›'
       if(info.textContent!==caption)info.textContent=caption
       if(pressed(0)){menu();depart(dest)}
       return resting
     }
     const list=Array.from($(mode).querySelectorAll('button,input,select,textarea'))
       .filter(o=>!o.disabled&&!o.closest('#rings')&&o.getClientRects().length)
     if(!list.length){focus(null);return resting}
     selection=min(selection,list.length-1)
     const el=list[selection]
     const range=el.type==='range',select=el.tagName==='SELECT'
     if(step&&abs(dir)===2&&(range||select)){
       if(range){step>0?el.stepUp():el.stepDown()}
       else el.selectedIndex=(el.selectedIndex+step+el.length)%el.length
       el.dispatchEvent(new Event(range?'input':'change',{bubbles:true}))
     }else if(step)selection=(selection+step+list.length)%list.length
     focus(list[selection])
     if(pressed(0)){
       if(select){el.selectedIndex=(el.selectedIndex+1)%el.length;el.dispatchEvent(new Event('change'))}
       else list[selection].click()
     }
     return resting
   }
   const panel=pressed(9)?'settings':pressed(8)?'atlas':pressed(12)?'journal':pressed(13)?'talents':pressed(14)?'party':''
   if(panel){menu(panel);return resting}
   if(pressed(6)||pressed(11))trace()
   for(const [i,id] of [[0,'jump'],[1,'dodge'],[2,'attack'],[3,'interact'],[4,'flight'],[5,'skill'],[7,'attack']]){
     if(pressed(i))action(id)
   }
   const held=bits&~blocked
   return {x,y,rx,ry,attack:!!(held&132),rise:!!(held&1),dive:!!(held&32)}
 }
 return {poll}
}
