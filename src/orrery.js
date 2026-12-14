// The three constellations couple adjacent rings in different ways.
const plates=[
 {start:[4,2,5],link:[[0],[1],[2]],verse:'日月星辰，皆向北辰。',memory:'海上没有路。父亲把三点星光，描在了我的掌心。'},
 {start:[3,1,4],link:[[0,1],[1],[2,1]],verse:'日升星移，月随两者。',memory:'飞雪遮住了星光。父亲说，记得风从哪边来，也能回家。'},
 {start:[5,2,1],link:[[0,1],[1,2],[2]],verse:'日牵月，月牵星。',memory:'城里的灯一盏盏亮了。原来从这里看下去，家也是一颗星。'}
]
export function createOrrery(root,play,reward){
 const arcs=[...root.querySelectorAll('#rings button')]
 let selected=null,rotation=[],done=false
 function paint(){
   let n=0
   arcs.forEach((arc,i)=>{
     arc.style.setProperty('--angle',rotation[i]*60+'deg')
     const match=rotation[i]%6===0
     arc.classList.toggle('aligned',match)
     if(match)n++
   })
   root.querySelector('#legend').textContent='北辰合相　'+n+' / 3'
   if(n===3&&!done){
     done=true
     play('align')
     reward(selected,plates[selected.id].memory)
   }
 }
 function open(o){
   selected=o;done=false
   const plate=plates[o.id]
   root.querySelector('#inscription').textContent=plate.verse
   rotation=plate.start.slice()
   paint()
 }
 function rotate(i){
   if(!selected||done)return
   for(const j of plates[selected.id].link[i])rotation[j]++
   play('click')
   paint()
 }
 root.querySelectorAll('button').forEach((b,i)=>{b.onclick=()=>rotate(i%3)})
 return {open,rotate}
}
