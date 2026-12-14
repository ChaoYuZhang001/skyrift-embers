export function createNarration(){
 const speech=window.speechSynthesis
 let active
 function localVoices(){
   return speech?.getVoices().filter(v=>v.localService&&/^zh[-_](CN|Hans)/i.test(v.lang))||[]
 }
 function stop(){
   if(!active)return
   active.cut.voiced=false
   active=null
   speech.cancel()
 }
 function say(cut,enabled,clock=()=>cut.focus){
   stop()
   cut.voiced=null
   cut.boundary=null
   cut.waiting=false
   if(!enabled)return
   const voices=localVoices()
   if(!voices.length||!window.SpeechSynthesisUtterance)return
   const male=/邮差|失声者/.test(cut.title)
   const u=new SpeechSynthesisUtterance(cut.lines[cut.index])
   u.voice=voices.find(v=>(male?/kangkang|yunxi|yunyang|康康/i:/huihui|xiaoxiao|yaoyao|慧慧|瑶瑶/i).test(v.name))||voices[0]
   u.lang=u.voice.lang
   u.volume=.87
   u.rate=male?.96:.94
   u.pitch=cut.title.includes('失声者')?.76:1
   cut.waiting=true
   u.onstart=()=>{
     if(active?.u!==u)return
     cut.waiting=false;cut.voiced=true
     cut.boundary={index:0,time:clock()}
   }
   u.onboundary=e=>{
     if(active?.u!==u||e.name!=='word'||!Number.isInteger(e.charIndex))return
     cut.waiting=false
     cut.boundary={index:e.charIndex,time:clock()}
   }
   u.onend=u.onerror=e=>{
     if(active?.u!==u)return
     cut.waiting=false
     cut.voiced=e.type==='error'?null:false
     active=null
   }
   active={u,cut}
   try{speech.speak(u)}catch{cut.waiting=false;active=null}
 }
 return {say,stop,get active(){return !!active},get available(){return localVoices().length>0}}
}
