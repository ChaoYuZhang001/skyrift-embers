import {bakeVisitor} from './visitor-buffers.js'
import {bakeGround} from './surface-maps.js'

export {bakeVisitor,deform} from './visitor-buffers.js'
export {bakeGround} from './surface-maps.js'

export function prepare({data}){
  self.postMessage('started')
  const visitor=data.visitor?bakeVisitor():null
  // Missing OffscreenCanvas only affects the ground. The ray can still be transferred.
  let ground
  try{ground=bakeGround()}catch{}
  const buffers=new Set()
  function collect(object){
    if(ArrayBuffer.isView(object))buffers.add(object.buffer)
    else if(object&&typeof object==='object')for(const v of Object.values(object))collect(v)
  }
  collect(visitor)
  collect(ground)
  self.postMessage({visitor,ground},Array.from(buffers))
}
