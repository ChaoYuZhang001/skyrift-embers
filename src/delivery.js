const {sin,cos,min,max,exp}=Math
const punctuation=/[，、。！？；：…「」“”\s]/
const soft=/[，、：；]/
const round=/[风钟我说过落去不呼回故路处出住书海古母父着]/
const closure=/[明不没门片慢别爸半把每面吗]/
const accent=/[父海钟信岚响风明回等你]/
const timings=new Map()

// The estimate is a fallback for silent dialogue and local voices which do
// not dispatch word boundaries. Keep the punctuation in the offset table.
export function phrase(text){
 if(timings.has(text))return timings.get(text)
 let duration=.12
 const beats=Array.from(text,(ch,index)=>{
   const pause=punctuation.test(ch)
   const weight=accent.test(ch)?1:.62+.23*Math.sin(2.37*index+1.6)
   const length=pause?(soft.test(ch)?.25:ch==='…'?.33:/[。！？]/.test(ch)?.41:.035):.145+weight*.065
   const start=duration
   duration+=length
   return {start,length,pause,weight,closed:closure.test(ch),round:round.test(ch)}
 })
 const result={beats,duration}
 timings.set(text,result)
 return result
}

export function delivery(cut,t){
 const age=max(0,t-cut.focus)
 const {beats,duration}=phrase(cut.lines[cut.index])
 let local=age
 if(cut.boundary){
   const {index,time}=cut.boundary
   const beat=beats[index]
   if(beat)local=beat.start+max(0,t-time)
 }
 const line=beats.find(b=>b.start+b.length>local)
 const playing=cut.voiced!==false&&!cut.waiting
 const active=playing&&line&&!line.pause&&local>=line.start
 const u=active?(local-line.start)/line.length:0
 const voice=active?line.weight*sin(Math.PI*u)**.82*(line.closed?min(1,u*2.6):1):0
 const tail=playing&&local>=duration&&cut.voiced===true?.35+.26*sin(age*21.8):0
 const pause=!!(line?.pause||local>=duration)
 const beat=exp(-(((age-.72)/.38)**2))+.7*exp(-(((age-3.17)/.56)**2))
 const gaze=.048*cos(age*4.1)+.1*Math.tanh(9*sin(age*1.73))+(pause?.34:0)
 const emphasis=active?max(0,line.weight-.65)*sin(Math.PI*u):0
 return {voice:voice+tail,round:active&&line.round?voice:0,pause,beat,gaze,emphasis}
}
