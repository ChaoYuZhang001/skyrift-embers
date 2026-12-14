// The worker starts in the document head while the browser receives the engine.
function precompute(){
  let worker,url,timer,finish,result,requested=false
  const ready=new Promise(resolve=>finish=resolve)
  function context(){
    if(requested)return
    const canvas=document.getElementById('world')
    if(!canvas)return
    requested=true
    performance.mark('context-request')
    canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
    performance.mark('context-ready')
  }
  function settle(value){
    if(!finish)return
    clearTimeout(timer)
    worker?.terminate()
    if(url)URL.revokeObjectURL(url)
    result=value
    finish()
    finish=null
  }
  try{
    const code=document.getElementById('first-scene').textContent+'\nself.onmessage=OpeningArt.prepare'
    url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    worker=new Worker(url)
    worker.onmessage=e=>{
      if(e.data==='started'){
        performance.mark('generation-running')
        context()
      }else settle(e.data)
    }
    worker.onerror=e=>{e.preventDefault();settle()}
    worker.onmessageerror=()=>settle()
    const visitor=location.hash!=='#dusk'&&location.hash!=='#regatta'
    performance.mark('generation-start')
    worker.postMessage({visitor})
  }catch{settle()}
  // Give the browser a chance to start the worker before WebGL blocks the main thread.
  const backup=setTimeout(context,105)
  return async()=>{
    if(!requested&&finish)await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,50))])
    clearTimeout(backup)
    context()
    // Network transfer and parsing may outlast the job. Only cap the time
    // actually spent waiting once the engine is ready to consume the data.
    if(finish)timer=setTimeout(()=>settle(),100)
    await ready
    const value=result
    result=null
    performance.mark(value?.ground?'ground-worker':'ground-local')
    if(value?.visitor)performance.mark('visitor-worker')
    return value
  }
}
globalThis.takeFirstScene=precompute()

// Keep only movement keys that are still down when the game takes over.
function watchDirection(){
  const held=new Set()
  function direction(e){
    if(!/^Key[WASD]$/.test(e.code))return
    if(e.type==='keyup')held.delete(e.code)
    else if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!document.hidden&&
        !e.target?.matches?.('input,textarea,select,[contenteditable]'))held.add(e.code)
  }
  const clear=()=>held.clear()
  addEventListener('keydown',direction)
  addEventListener('keyup',direction)
  addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  return ()=>{
    removeEventListener('keydown',direction)
    removeEventListener('keyup',direction)
    removeEventListener('blur',clear)
    document.removeEventListener('visibilitychange',clear)
    return held
  }
}
globalThis.takeDirection=watchDirection()
