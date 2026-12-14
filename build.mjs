import {build} from 'esbuild'
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
const read=p=>readFile(p,'utf8')
const script=await build({
 entryPoints:['src/main.js'],bundle:true,minify:true,write:false,legalComments:'inline',target:'es2020',format:'iife',
 plugins:[{name:'explicit-ice',setup(b){
   b.onLoad({filter:/peerjs[\\/]dist[\\/]bundler\.mjs$/},async ({path})=>{
     const contents=(await read(path)).replace(/iceServers:\s*\[[\s\S]*?\],\s*sdpSemantics:/,'iceServers: [], sdpSemantics:')
     return {contents,loader:'js'}
   })
 }}]
})
const game=script.outputFiles[0].text
if(/["'`]turns?:/i.test(game))throw Error('Unexpected TURN configuration')
const css=await read('src/ui.css')
const files=['three','lucide','peerjs','peerjs-js-binarypack','eventemitter3','webrtc-adapter','sdp','@msgpack/msgpack','pathfinding','heap']
const notices=[]
const mit=await read('node_modules/three/LICENSE')
notices.push('qrcode-generator\nCopyright (c) 2009 Kazuhiko Arase\n'+mit.slice(mit.indexOf('Permission is hereby granted')))
for (const name of files){
 const base='node_modules/'+name
 const lic=(await readdir(base).catch(()=>[])).find(f=>/^licen[sc]e(\.md|\.txt)?$/i.test(f))
 if(lic)notices.push(name+'\n'+await read(base+'/'+lic))
 else {
   const doc=await read(base+'/README.md')
   const index=doc.lastIndexOf('\nLicense')
   if(index<0)throw Error('Missing license for '+name)
   notices.push(name+doc.slice(index))
 }
}
const html=(await read('index.html')).replace('/*GAME*/',()=>game).replace('/*UI*/',()=>css).replace('</body>',()=>'<!--\n'+notices.join('\n').replaceAll('--','- -')+'\n-->\n</body>')
await mkdir('docs',{recursive:true})
await writeFile('docs/index.html',html)
await writeFile('docs/.nojekyll','')
console.log('HTML',Buffer.byteLength(html),'bytes, gzip',gzipSync(html).byteLength,'bytes')
