import * as T from 'three'
import {prepareHud} from './hud-art.js'
import {createElement,Map as MapIcon,Users,BookOpen,Volume2,VolumeX,Settings,Wind,Sparkles,Feather,ChevronsUp,WandSparkles,SkipForward,ChevronDown,X,Maximize,Home,ArrowLeftRight,Copy,Download,Orbit,Plus,MessageCircle,Compass,ChevronsDown,PlaneLanding,Sun,Moon,Star} from 'lucide'
import {BellRing,RotateCcw} from 'lucide'
import {createCitizens} from './citizens.js'
import {createMarket} from './market.js'
import {createChimes,arch,vendor,posts} from './chimes.js'
import {createCurrent} from './current.js'
import {regatta} from './regatta.js'
import {createPad} from './pad.js'
import {phrase} from './delivery.js'
import {createNarration} from './narration.js'
import {createOptics} from './optics.js'
import {createTrial,entrance,drawHallMap} from './trial.js'
import {createHero} from './hero.js'
import {createCity} from './city.js'
import {createParty} from './party.js'
import {world,onLand,zone} from './world.js'
import {createPassage} from './passage.js'
import {createAdventure,shoreStory,prologue,homecoming,counterWindow} from './adventure.js'
import {planner} from './route.js'
import {createSound} from './sound.js'
import {islands,gap,clearance,platform,summit,createFlight} from './skyways.js'
import {highlands} from './highlands.js'
import {createOrrery} from './orrery.js'
import {drawMap,names,selectDestination} from './atlas.js'
import {get,set,decode,encode,valid} from './save.js'
import {unpack,paintQR,transferLink} from './transfer.js'
import {createSouth} from './south.js'
import {createSanctuaries} from './sanctuaries.js'
import {createCinema} from './cinema.js'
import {createLanterns} from './lanterns.js'
performance.mark('game-start')
launch()
async function launch(){

const $=id=>document.getElementById(id)
const icons={duelResult:BellRing,tune:BellRing,again:RotateCcw,flight:Feather,north:ChevronDown,sun:Sun,moon:Moon,star:Star,orrery:Orbit,atlas:MapIcon,talents:Orbit,party:Users,journal:BookOpen,audio:Volume2,menu:Settings,settings:Settings,
  skill:Sparkles,attack:WandSparkles,jump:ChevronsUp,dodge:Wind,interact:MessageCircle,skip:SkipForward,next:ChevronDown,
  close:X,screen:Maximize,back:Home,transfer:ArrowLeftRight,copy:Copy,restore:Download,trace:Compass}
function showText(el,s){if(el.textContent!==s)el.textContent=s}
for(const el of document.querySelectorAll('[data-i]')){
 el.prepend(createElement(icons[el.dataset.i]))
 if(el.title)el.setAttribute('aria-label',el.title)
}
let notice,deferred=''
function toast(msg){
 if(!$('story').hidden){deferred=msg;return}
 clearTimeout(notice)
 $('toast').textContent=msg
 $('toast').classList.add('shown')
 notice=setTimeout(()=>$('toast').classList.remove('shown'),2400)
}
const {sin,cos,min,max,hypot,atan2,PI,abs}=Math
const clamp=(v,l,h)=>max(l,min(v,h))
const turn=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k
const canvas=$('world')
const duel=location.hash==='#dusk'
const saved=get(),data=duel?{x:0,z:103,yaw:Math.PI,face:Math.PI,
 a:{chapter:3,area:2,wave:2,level:5,upgrades:{power:1,vitality:2,haste:1}}}:valid(saved)?saved:null
if(duel){
 $('ui').classList.add('duel')
 $('clock').hidden=$('exitDuel').hidden=$('duelLock').hidden=false
 $('transfer').hidden=true
 $('back').lastChild.textContent='退出试炼'
}
const options=Object.assign({quality:'auto',sound:true,sensitivity:1,period:'auto',weather:'auto'},get('skyrift.options'))
let linkPeriod=location.hash==='#rain'?'dusk':null,linkWeather=linkPeriod?'rain':null
const period=()=>linkPeriod??options.period
const weather=()=>linkWeather??options.weather
const sound=createSound(),narration=createNarration()
function audio(){
 sound.setEnabled(options.sound)
 if(!options.sound)narration.stop()
 $('audio').replaceChildren(createElement(options.sound?Volume2:VolumeX))
 $('sounds').checked=options.sound
 set(options,'skyrift.options')
}
audio()
$('audio').onclick=()=>{options.sound=!options.sound;audio();sound.unlock()}
function refreshStorySound(){
 const on=options.sound&&sound.running
 const button=$('storySound')
 button.replaceChildren(createElement(on?Volume2:VolumeX))
 button.title=on?'静音':'开启声音'
 button.setAttribute('aria-label',button.title)
 button.setAttribute('aria-pressed',String(on))
}
$('storySound').onclick=()=>{
 const turnOn=$('storySound').getAttribute('aria-pressed')!=='true'
 options.sound=turnOn
 audio()
 if(turnOn){sound.unlock();sound.play('click')}
 refreshStorySound()
}
$('sounds').onchange=()=>{options.sound=$('sounds').checked;audio();sound.unlock()}
window.addEventListener('pointerdown',e=>{
 if(!$('storySound').contains(e.target))sound.unlock()
},{capture:true})
const coarse=matchMedia('(pointer:coarse)').matches
const first=await globalThis.takeFirstScene()
delete globalThis.takeFirstScene
const heldDirections=globalThis.takeDirection()
delete globalThis.takeDirection
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
if(!gl){
 $('intro').querySelector('span').textContent='无法启动 WebGL 2，请检查浏览器的硬件加速设置。'
 throw Error('WebGL 2 unavailable')
}
const camera=new T.PerspectiveCamera(63,1,.07,570),scene=new T.Scene()
// Let the browser bring up the GPU while we build the first view on the CPU.
prepareHud()
const terrain=world(scene,coarse,first?.ground)
performance.mark('terrain-ready')
const city=createCity(scene),hero=createHero(),player=hero.root
performance.mark('city-ready')
const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const renderFrame=createOptics(renderer,scene,camera,coarse,terrain.light)
let ratio=coarse?1.25:1.5
function resize(){
 const w=innerWidth,h=innerHeight
 camera.aspect=w/h;camera.fov=w<h?70:63
 camera.updateProjectionMatrix()
 const q=options.quality
 renderer.setPixelRatio(min(devicePixelRatio||1,q==='high'?2:q==='speed'?.8:ratio,Math.sqrt((q==='high'?6000000:3000000)/(w*h))))
 renderer.setSize(w,h,false)
}
addEventListener('resize',resize);resize()
performance.mark('renderer-ready')
renderFrame.prepare(options.quality)
renderer.compile(scene,camera)
performance.mark('compile-terrain')
scene.add(player)
if(location.hash==='#regatta'){
 renderer.setRenderTarget(null)
 regatta({scene,camera,hero,terrain,renderFrame,options,sound,coarse,resize:()=>{
   ratio=max(.75,ratio-.2);resize()
 }})
}else adventure()

function adventure(){
const walls=city.obstacles.concat(terrain.obs,[{x:3,z:8,r:.75},{x:-13,z:12,r:.75}])
walls.push(...posts)
let plan=planner(walls)
let market,citizens,chimeScene
let chimes=data?.chimes??0,trackingApples=chimes===1||chimes===2
const appleObjective=()=>chimes===1?arch:vendor
function populate(){
 if(market)return
 market=createMarket(scene)
 walls.push(...market.obstacles)
 plan=planner(walls)
 citizens=createCitizens(scene)
 performance.mark('market-ready')
}
function music(){
 return chimeScene??=createChimes(scene,play,()=>{
   chimes=2
   next(true)
   play('align')
   toast('风铃的回声 · 返回洛莎的摊位')
 })
}
function talk(){
 trackingHall=false
 if(lanterns.tracking)lanterns.toggle()
 trackingApples=true
 const first=chimes===0,done=chimes===2
 if(done){chimes=3;trackingApples=false;s.resonant=true;game.gain(86)}
 if(first)chimes=1
 const lines=first?
   ['尝一个吧。以前苹果花开的时候，桥上的风铃一响，阿岚就知道该来接我了。','他走后，风铃再没响过。你去东桥时，能不能替我把那首小曲儿捡回来？']:
   done?['听见了。最后一声故意慢了半拍……是阿岚的老毛病。','这枚铃铛送给你。要是赶路时听见了，记得有人在等你回家。']:
   ['去东桥，听那三枚风铃唱完，再照着它们的声音敲一遍。']
 story({title:'果商 · 洛莎',lines,x:vendor.x,z:vendor.z,merchant:true})
 if(done)toast('获得回风 · 完美闪避使星潮冷却缩短 3 秒')
 save()
}
function appleGuide(){
 if(s.raceTime||s.enemy||chimes===3||indoors||fly.flying||fly.height||cut)return
 s.markers.push(vendor)
 if(chimes===1)s.markers.push(arch)
 if(trackingApples){
   s.questTitle='苹果与风铃'
   s.objective=['去果摊找洛莎','复奏东桥的风铃','告诉洛莎你听见的曲子'][chimes]
   s.target=appleObjective()
 }
 if(gap(p,vendor)<3.92)s.interact='与洛莎交谈'
 if(chimes===1&&gap(p,arch)<3.35)s.interact='聆听风铃'
}
function beginSong(){
 trackingApples=true;trackingHall=false
 if(lanterns.tracking)lanterns.toggle()
 clearKeys();route=[];lock=false;autoYaw=null;speed=fall=dodge=0;p.y=0
 cut={song:true,title:'苹果与风铃',start:elapsed,index:0}
 $('ui').hidden=$('dialogue').hidden=true
 $('story').hidden=false;$('skip').lastChild.textContent='离开'
 music().open()
}
function playNote(i){
 if(cut?.song)i<3?chimeScene.press(i):chimeScene.replay()
}
let route=[],lock=duel
const p=player.position
p.set(data?.x??0,0,data?.z??22)
player.rotation.y=data?.face??0
let yaw=data?.yaw??0,pitch=.314,zoom=5.82,shake=0,fall=0,dodge=0,rollAngle=0
let elapsed=0,panel='',cut=null,loaded=false,freezeSave=false,lastStep=0,autoYaw=null
const keys=heldDirections,pulses=new Set(),held=new Set(),stick={x:0,y:0,id:null}
let drag=null,speed=0,travel=0,anim={}
let eclipse=0,raging=false
let cameraCombat=duel?1:0,impact=0,hitPause=0,input,slowTime=0,trialTime=0,echoShot=0
const echoLight={source:new T.Vector3(),flash:0,gold:0,focus:0}
const pad=createPad({menu,trace,next,depart,note:playNote,action:id=>pulses.add(id),unlock:()=>sound.unlock()})
let cinema,landscape,hall,current,passage
let wind=data?.wind??0
let indoors=false,trackingHall=false
const fly=createFlight(p,player,walls,play,toast,save,data)
const dial=createOrrery($('orrery'),play,(o,memory)=>{
 menu()
 fly.align(o.id)
 story({title:o.name+' · 星盘',lines:[memory,...(fly.stars===7?['星图已合。风里，传来一双金翼舒展的声音。']:[])],x:o.x,z:o.z,alt:o.y})
 if(fly.stars===7)toast('获得鎏金羽翼 · 飞行更快，冲刺冷却缩短')
})
function snapshot(){return {v:1,x:p.x,z:p.z,yaw,face:player.rotation.y,a:game.serialize(),chimes,wind,vault:((hall?.flags??data?.vault??0)&23)|(indoors?8:0),lit:lanterns.lit,stars:fly.stars,air:fly.flying?max(1,p.y):0}}
function save(){
 if(!duel&&loaded&&!freezeSave&&!cut?.replay&&!set(snapshot()))toast('浏览器未能保存，请使用进度码')
}
function respawn(){
 if(current?.active)finishCurrent()
 if(indoors)leaveHall()
 trackingApples=trackingHall=false
 route=[];lock=false
 fly.reset();p.set(0,0,22);yaw=0;autoYaw=null;player.rotation.y=0;fall=dodge=speed=0;pitch=.314
}
function play(name){
 if(name==='perfect'){slowTime=.48;hitPause=.07;impact=.76}
 if(name==='shatter'){shake=.18;hitPause=.11;impact=.78}
 if(name==='reversal'||name==='resonate'){
   echoLight.flash=1
   echoLight.gold=Number(name==='resonate')
   shake=max(shake,name==='reversal'?.12:.1)
   hitPause=max(hitPause,.08)
   impact=1
 }
 if(name==='crash')shake=.085
 if(name==='hurt')shake=.22
 if(name==='hit'||name==='kill'){
   impact=name==='kill'?1:.58
   shake=.08;hitPause=name==='kill'?.048:.031
 }
 if(name==='dodge')impact=.26
 if(name==='skill')shake=.13
 sound.play(name)
}
function clearKeys(){
 keys.clear();held.clear();pulses.clear();stick.x=stick.y=0;stick.id=null;drag=null
 $('stick').firstChild.style.transform=''
}
const storyTime=()=>cut?.replay?cut.clock:elapsed
function deliverLine(){
 const line=cut.lines[cut.index]
 showText($('dialogue').querySelector('span'),line)
 if(cut.ending)showText($('dialogue').querySelector('b'),cut.index===2?'守钟人 · 弥拉':cut.title)
 cut.until=storyTime()+(cut.durations?.[cut.index]??clamp(phrase(line).duration+1.17,4.1,18))
 narration.say(cut,options.voice&&options.sound,storyTime)
}
function story(info){
 if(!info.replay){
   route=[];lock=false
   hitPause=impact=0
   autoYaw=null;speed=0;fall=dodge=0;p.y=fly.height
 }
 if($('toast').classList.contains('shown')){
   deferred=$('toast').textContent
   $('toast').classList.remove('shown')
 }
 if(!info.temple)cinema??=createCinema(scene)
 if(info.ending)populate()
 $('storySound').hidden=!info.ending
 if(info.ending)refreshStorySound()
 clearKeys()
 cut={...info,start:elapsed,focus:elapsed,index:0,clock:elapsed}
 if(info.ending)cut.listener={position:new T.Vector3(info.x,0,info.z+2)}
 $('story').hidden=false;$('ui').hidden=true
 showText($('dialogue').querySelector('b'),info.title)
 deliverLine()
 play('story')
}
function next(skip=false){
 if(!cut)return
 if(cut.song){
   if(!skip)return
   player.visible=true
   chimeScene.close()
   $('dialogue').hidden=false;$('skip').lastChild.textContent='跳过'
 }
 narration.stop()
 if(skip||++cut.index>=cut.lines.length){
   if(!cut.temple&&!cut.song)cinema.end()
   camera.fov=camera.aspect<1?70:63
   camera.updateProjectionMatrix()
   const finale=cut.finale
   if(!cut.replay)save()
   cut=null;$('story').hidden=true;$('ui').hidden=false
   if(finale)tally()
   if(deferred){toast(deferred);deferred=''}
 }else{
   cut.focus=storyTime()
   deliverLine()
   if(!cut.ending)play('click')
 }
}
$('skip').onclick=()=>next(true);$('dialogue').onclick=()=>next()
$('story').onclick=e=>{if(e.target===$('story'))next()}
const game=createAdventure(scene,{duel,walk,sound:play,toast,save,respawn,story},data?.a),s=game.state
const lanterns=createLanterns(scene,data?.lit,toast,play)
const sanctuaries=createSanctuaries(scene),south=createSouth(scene)
const party=createParty(scene,$('party'),toast)
const gatePresence=new T.Group()
gatePresence.position.set(0,0,-44.9)
s.blessed=!!(data?.vault&16)
s.resonant=chimes===3
function prepareHall(){
 hall??=createTrial(game,{toast,save,story,play,leave:leaveHall},data?.vault??0)
}
function changeRoom(enter,restore=false){
 indoors=enter;trackingHall=trackingApples=false
 clearKeys();route=[];lock=false;autoYaw=null
 fly.reset()
 fall=dodge=shake=speed=hitPause=impact=cameraCombat=0
 game.clearCombat()
 if(!restore){
   p.set(0,0,enter?24:-42.4)
   player.rotation.y=yaw=enter?0:PI
 }
 pitch=enter?.232:.314
 document.querySelector('[data-action=flight]').hidden=enter
 $('region').textContent=enter?'晨曦城 · 王宫':'浮光王域'
 if(enter){
   prepareHall()
   if(lanterns.tracking)lanterns.toggle()
   hall.scene.add(player)
   const hp=s.hp
   hall.init()
   if(restore)s.hp=hp
   hall.guide(p)
   if(!restore)play('seal')
 }else{
   scene.add(player)
   game.update(0,elapsed,player,{})
 }
 save()
}
function leaveHall(){changeRoom(false)}
if(data?.vault&8)changeRoom(true,true)
else {
 if(!duel&&Math.abs(p.x)<56&&p.z>-35&&p.z<72)passage=createPassage(scene,play,first?.visitor)
 populate()
 landscape=highlands(scene,islands)
 landscape(0,fly.stars,p)
}
if(first){first.ground=null;first.visitor=null}
renderer.compile(indoors?hall.scene:scene,camera)
// Resolve shader status before drawing, while the GPU queue is still short.
for(const program of renderer.info.programs)program.getUniforms()
performance.mark('programs-ready')
renderer.setRenderTarget(null)
performance.mark('systems-ready')
const menus={duelResult:'沉钟试炼',orrery:'星盘',atlas:'浮光王域',talents:'旅者天赋',journal:'旅途记录',party:'同行',settings:'设置',incoming:'接续旅程'}
function talents(){
 showText($('stat'),'等级 '+s.level+'　·　经验 '+s.xp+' / '+s.nextXp+'　·　天赋点 '+s.points)
 $('traits').replaceChildren()
 for(let [id,label,tip] of [['power','共鸣','攻击和星潮伤害增加 18%'],['vitality','生息','生命上限增加 25'],['haste','流转','星潮冷却缩短 0.5 秒']]){
   let row=document.createElement('div'),b=document.createElement('button'),text=document.createElement('div'),note=document.createElement('small')
   text.textContent=label+'　'+s.upgrades[id]+' / 5';note.textContent=tip;text.append(note)
   b.append(createElement(Plus));b.title='提升'+label;b.disabled=s.points===0||s.upgrades[id]===5
   b.onclick=()=>{game.upgrade(id);talents()}
   row.append(text,b);$('traits').append(row)
 }
}
function menu(id=''){
 if(cut)return
 if(duel&&s.verdict&&id!=='duelResult')id='duelResult'
 if(duel&&id&&id!=='duelResult'&&id!=='settings')return
 if(panel===id&&id==='duelResult')return
 if(panel===id)id=''
 clearKeys();panel=id
 $('overlay').hidden=!id;$('ui').hidden=!!id
 for(let key of Object.keys(menus))$(key).hidden=key!==id
 if(!id){canvas.focus();save();return}
 play('click')
 $('heading').textContent=menus[id];$('badge').replaceChildren(createElement(icons[id]||ArrowLeftRight))
 if(id==='talents')talents()
 if(id==='party')party.open()
 if(id==='atlas'){
   if(indoors){$('heading').textContent='烬光圣堂';drawHallMap($('large'),p,yaw,s,hall.stage,true)}
   else drawMap($('large'),p,yaw,s,party.position,true)
   $('atlasInfo').textContent=s.questTitle+'　·　'+s.objective
 }
 if(id==='journal'){
   $('endingTrack').hidden=$('memoryTrack').hidden=!!current?.active
   const flags=hall?.flags??data?.vault??0
   $('hallStatus').textContent=flags&16?'日冕祝福 · 伤害提升 10%':'王宫北门 · 封印 '+(flags&7)+' / 3'
   $('hallTrack').hidden=!!s.enemy||!!s.raceTime||fly.flying||!!fly.height
   $('hallTrack').lastChild.textContent=indoors?'离开圣堂':trackingHall?'取消追踪':'追踪'
   $('appleStatus').textContent=['晨曦城 · 洛莎的果摊','东桥 · 复奏风铃','与洛莎交谈','回风 · 完美闪避冷却缩短 3 秒'][chimes]
   $('appleTrack').hidden=chimes===3||indoors||!!s.enemy||!!s.raceTime||fly.flying||!!fly.height
   $('appleTrack').lastChild.textContent=trackingApples?'取消追踪':'追踪'
   $('windStatus').textContent=wind?'最佳 '+wind+' / 7'+(wind>=3?' · 长风祝福':' · 点亮三环'):'随星鳐穿越七环 · 点亮三环'
   $('windTrack').hidden=indoors||!!s.enemy||!!s.raceTime
   $('windTrack').lastChild.textContent=current?.active?'退出':wind?'再战':'启程'
   $('skyStatus').textContent=fly.stars===7?'鎏金羽翼 · 已获得':'星盘　'+fly.count+' / 3　·　'+fly.next().name
   $('skyTrack').hidden=indoors||fly.stars===7||!!s.enemy||!!s.raceTime
   $('nightStatus').textContent=lanterns.lit===3?'三灯重明 · 已获得引路星':('晨曦城 · '+(lanterns.available?'星夜':'入夜后可追踪')+'　'+lanterns.lit+' / 3')
   $('nightTrack').hidden=indoors||!lanterns.available||fly.flying||!!fly.height
   $('nightTrack').lastChild.textContent=lanterns.tracking?'取消追踪':'追踪'
   let el=$('journal')
   el.querySelector('h2').textContent=s.questTitle
   el.querySelector('p').textContent=s.objective
   let ol=el.querySelector('ol');ol.replaceChildren()
   chapters.forEach((name,i)=>{
     let li=document.createElement('li')
     li.textContent=i<=s.chapter?name+(i<s.chapter?'　·　已完成':''):'尚未开启'
     if(i===s.chapter)li.className='current';ol.append(li)
   })
   $('numbers').textContent='记忆碎片 '+s.fragments+' / 6　·　沉钟殿 '+s.runs+' 次　·　逐风送信 '+(s.raceBest?(s.raceBest/1000).toFixed(2)+' 秒':'未完成')
 }
 if(id==='settings'){
   $('autoStory').checked=!!options.autoStory
   $('voice').checked=!!options.voice
   $('voice').disabled=!narration.available
   $('voiceLabel').textContent=narration.available?'本机中文朗读':'本机中文朗读不可用'
   $('period').value=period()
   $('weather').value=weather()
   $('storage').hidden=true;$('quality').value=options.quality;$('sensitivity').value=options.sensitivity
 }
}
for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>menu(b.dataset.panel)
$('close').onclick=()=>panel==='duelResult'?exitDuel():menu()
$('large').onclick=e=>{
 if(indoors)return
 const target=selectDestination($('large'),e)
 if(target){menu();depart(target)}
}
function trackApples(on){
 populate()
 if(lanterns.tracking)lanterns.toggle()
 trackingHall=false;trackingApples=on
 route=[];autoYaw=null
 if(on){s.target=appleObjective();trace()}
}
$('appleTrack').onclick=()=>{menu();trackApples(!trackingApples)}
$('hallTrack').onclick=()=>{
 trackingApples=false
 menu()
 if(indoors){leaveHall();return}
 trackingHall=!trackingHall
 if(lanterns.tracking)lanterns.toggle()
 route=[];autoYaw=null
 if(trackingHall){
   s.target=entrance
   trace()
 }
}
function finishCurrent(score){
 if(!current?.active)return
 current.exit()
 p.y=max(p.y,clearance(p.x,p.z))
 fly.release(p.y)
 yaw=player.rotation.y
 $('rush').hidden=true
 $('ui').classList.remove('current','ready')
 clearKeys()
 if(score!==undefined){
   const reward=score>=3&&wind<3
   wind=max(wind,score)
   if(reward){game.gain(120);fly.bless()}
   toast('点亮 '+score+' / 7　·　'+(reward?'获得长风祝福与 120 经验':score>=3?'长风相伴':'在旅途记录中重新挑战'))
 }
 save()
}
function chase(){
 if(indoors||s.enemy||s.raceTime||panel||cut){toast('请在户外空闲时追逐星鳐');return}
 if(current?.active){finishCurrent();return}
 trackingApples=trackingHall=false
 if(lanterns.tracking)lanterns.toggle()
 clearKeys();route=[];autoYaw=null;lock=false;fall=dodge=speed=0
 fly.release(p.y)
 current??=createCurrent(scene,play)
 current.enter(p)
 $('ui').classList.add('current')
 play('takeoff')
}
function replay(){
 if(!cut&&!panel&&!current?.active)story({...shoreStory,replay:true})
}
$('memoryTrack').onclick=()=>{menu();replay()}
function replayEnding(){
 if(!cut&&!panel&&!current?.active)story({...homecoming,replay:true})
}
$('endingTrack').onclick=()=>{menu();replayEnding()}
$('windTrack').onclick=()=>{menu();chase()}
$('rush').onclick=()=>pulses.add('dodge')
$('skyTrack').onclick=()=>{menu();depart(fly.next())}
$('nightTrack').onclick=()=>{
 trackingApples=trackingHall=false;route=[];autoYaw=null;lanterns.toggle();menu()
 if(lanterns.tracking)requestAnimationFrame(()=>{if(lanterns.tracking&&s.target?.type==='lamp')trace()})
}
$('overlay').onclick=e=>{if(e.target===$('overlay'))menu()}
for(const k of ['autoStory','voice'])$(k).onchange=e=>{
 options[k]=e.target.checked;set(options,'skyrift.options')
}
$('quality').onchange=e=>{options.quality=e.target.value;set(options,'skyrift.options');resize()}
for(const k of ['period','weather'])$(k).onchange=e=>{
 if(k==='period')linkPeriod=null
 else linkWeather=null
 options[k]=e.target.value
 set(options,'skyrift.options')
 terrain.update(elapsed,p,camera,period(),platform(p.x,p.z),eclipse,weather())
}
$('sensitivity').oninput=e=>{options.sensitivity=Number(e.target.value);set(options,'skyrift.options')}
$('screen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('此浏览器暂不支持全屏')}
}
function exitDuel(){
 history.replaceState(null,'',location.pathname+location.search)
 location.reload()
}
$('exitDuel').onclick=$('returnDuel').onclick=exitDuel
function retry(){
 if(!duel||panel!=='duelResult')return
 p.set(0,0,103)
 player.rotation.y=yaw=PI
 pitch=.314;zoom=5.82;lock=true
 cameraCombat=1
 raging=false;eclipse=0
 echoLight.flash=echoLight.focus=echoShot=trialTime=impact=hitPause=shake=slowTime=fall=speed=dodge=0
 autoYaw=null;anim={};route=[]
 game.restartDuel(player)
 menu()
 hud()
}
$('againDuel').onclick=retry
$('enterDuel').onclick=()=>{location.hash='dusk'}
$('enterRace').onclick=()=>{location.hash='regatta'}
function tally(){
 const won=s.verdict==='victory'
 const best=get('skyrift.duel')
 const record=won&&(!best||trialTime<best)
 if(record)set(trialTime,'skyrift.duel')
 $('verdict').textContent=won?'暮钟重鸣':s.verdict==='withdraw'?'离开战场':'余音渐息'
 const total=trialTime.toFixed(2)+' 秒'
 $('score').textContent='用时 '+total+'　·　伤害 '+s.damage+'\n精准闪避 '+s.parries+'　·　破防 '+s.breaks+
   (s.lunges+s.echoes?'\n追击 '+s.lunges+'　·　震弦 '+s.echoes:'')+
   (record?'\n新纪录':best?'\n最快 '+Number(best).toFixed(2)+' 秒':'')
 menu('duelResult')
}
$('back').onclick=()=>{if(duel)return exitDuel();respawn();menu();toast('已返回晨曦城')}
const chapters=['未响的钟','风的名字','镜中的海','深处的回声','给弥拉的信','余音']
const summary=a=>'Lv. '+a.level+' · '+chapters[a.chapter]
let outgoing='',pending=null
$('transfer').onclick=()=>{
 $('storage').hidden=!$('storage').hidden
 if($('storage').hidden)return
 const current=snapshot()
 $('outgoing').textContent=summary(current.a)
 $('code').value=encode(current)
 outgoing=transferLink(current)
 paintQR($('qr'),outgoing)
 $('storage').scrollIntoView({block:'nearest'})
}
$('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText(outgoing);toast('已复制接续链接')}
 catch{$('code').value=outgoing;$('code').select();toast('接续链接已选中')}
}
$('copy').onclick=async()=>{
 $('code').select()
 try{await navigator.clipboard.writeText($('code').value);toast('已复制进度码')}
 catch{toast(document.execCommand('copy')?'已复制进度码':'请手动复制选中内容')}
}
function offer(d){
 if(!d)return toast('进度码无效')
 pending=d
 $('incomingName').textContent=summary(d.a)+(d.vault&8?' · 烬光圣堂':'')
 $('compare').textContent=data?'将覆盖本机存档　'+summary(s):'接续后将保存在此设备上'
 menu('incoming')
}
$('restore').onclick=()=>{
 const text=$('code').value.trim()
 offer(decode(text)||unpack(text.split('#journey=').pop()))
}
$('acceptSave').onclick=()=>{
 if(!pending||!set(pending))return toast('浏览器未能保存')
 freezeSave=true;location.reload()
}
$('declineSave').onclick=()=>menu()
function readLink(){
 if(duel){if(location.hash!=='#dusk')location.reload();return}
 if(location.hash==='#dusk'||location.hash==='#regatta'){save();location.reload();return}
 if(location.hash==='#rain'){
   history.replaceState(null,'',location.pathname+location.search)
   linkPeriod='dusk';linkWeather='rain'
   if(panel==='settings'){$('period').value=period();$('weather').value=weather()}
   terrain.update(elapsed,p,camera,period(),platform(p.x,p.z),eclipse,weather())
   return
 }
 if(location.hash==='#homecoming'){
   history.replaceState(null,'',location.pathname+location.search)
   replayEnding()
   return
 }
 if(location.hash==='#prologue'){
   history.replaceState(null,'',location.pathname+location.search)
   if(!cut&&!panel&&!current?.active)story({...prologue,replay:true,listener:{position:new T.Vector3(3,0,10)}})
   return
 }
 if(location.hash==='#memory'){
   history.replaceState(null,'',location.pathname+location.search)
   replay()
   return
 }
 if(location.hash==='#wind'){
   history.replaceState(null,'',location.pathname+location.search)
   if(!current?.active)chase()
   return
 }
 if(location.hash==='#market'){
   history.replaceState(null,'',location.pathname+location.search)
   if(!cut&&!panel&&!indoors&&!s.enemy&&!s.raceTime&&!fly.flying&&!fly.height&&chimes<3)trackApples(true)
   return
 }
 if(location.hash==='#palace'){
   history.replaceState(null,'',location.pathname+location.search)
   if(!cut&&!panel&&!indoors&&!s.enemy&&!s.raceTime&&!fly.flying&&!fly.height){
     if(lanterns.tracking)lanterns.toggle()
     route=[];trackingApples=false;trackingHall=true;s.target=entrance
     trace()
   }
   return
 }
 if(!location.hash.startsWith('#journey='))return
 const transfer=unpack(location.hash.slice(9))
 history.replaceState(null,'',location.pathname+location.search)
 if(cut)next(true)
 if(panel==='incoming')menu()
 offer(transfer)
}
addEventListener('hashchange',readLink)
function depart(target){
 if(duel)return
 if(current?.active){finishCurrent();if(!target)return}
 if(indoors)return
 trackingApples=trackingHall=false
 if(s.enemy||s.raceTime){toast('挑战中无法起飞');return}
 route=[];lock=false;autoYaw=null;fall=dodge=speed=0
 if(lanterns.tracking)lanterns.toggle()
 if(target)fly.steer(target)
 else if(fly.flying)fly.land()
 else fly.takeoff()
}
function trace(){
 if(current?.active){finishCurrent();return}
 if(fly.flying||fly.height){
   if(!fly.flying&&gap(p,fly.next())<3.5){pulses.add('interact');return}
   depart(fly.next())
   return
 }
 if(!s.target)return
 if(s.enemy){
   lock=!lock
   autoYaw=null
   hud()
   return
 }
 if(route.length){route=[];autoYaw=null;return}
 autoYaw=atan2(p.x-s.target.x,p.z-s.target.z)
 if(!s.raceTime&&!s.enemy&&hypot(p.x-s.target.x,p.z-s.target.z)>2.5){
   route=indoors?[s.target]:plan(p,s.target)
   if(!route.length)toast('暂时无法到达，请移至道路后重试')
 }
}
$('duelLock').onclick=$('trace').onclick=trace
const hot={KeyM:'atlas',KeyC:'talents',KeyP:'party',KeyJ:'journal',Escape:'settings'}
const act={KeyV:'flight',KeyF:'interact',KeyE:'interact',KeyQ:'skill',KeyK:'attack',Space:'jump',ShiftLeft:'dodge',ShiftRight:'dodge'}
addEventListener('keydown',e=>{
 if(duel&&s.verdict&&!cut){
   if(!e.repeat&&e.code==='Escape')exitDuel()
   else if(!e.repeat&&e.code==='Enter')retry()
   return
 }
 if(e.code==='Escape'){if(!e.repeat){if(cut)next(true);else menu(panel?'':'settings')}return}
 if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
 sound.unlock()
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
 if(e.repeat)return
 if(cut?.song){
   if(/^Digit[123]$/.test(e.code))playNote(Number(e.code.at(-1))-1)
   if(e.code==='KeyR')playNote(3)
   return
 }
 if(cut){if(['Enter','KeyF','Space','KeyE'].includes(e.code))next();return}
 if(panel==='orrery'&&/^Digit[123]$/.test(e.code)){dial.rotate(Number(e.code.at(-1))-1);return}
 if(hot[e.code])return menu(hot[e.code])
 if(panel)return
 if(e.code==='KeyT')trace()
 keys.add(e.code)
 if(act[e.code])pulses.add(act[e.code])
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',clearKeys)
addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearKeys();save()}
 sound.suspend(document.hidden)
 if(document.hidden)narration.stop()
 if(document.hidden&&duel&&!panel&&!cut)menu('settings')
})
for(const button of document.querySelectorAll('[data-action]')){
 const name=button.dataset.action
 // Opening a dialogue on touch-down can send its synthesized click to the new overlay.
 if(name==='interact'){
   button.onclick=()=>pulses.add(name)
   continue
 }
 button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);held.add(name);pulses.add(name)}
 button.onlostpointercapture=()=>held.delete(name)
 button.onclick=e=>{if(!e.detail)pulses.add(name)}
}
const joystick=$('stick')
function joy(e){
 if(e.pointerId!==stick.id)return
 let b=joystick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
 let f=max(hypot(x,y),b.width*.34)
 stick.x=x/f;stick.y=y/f
 joystick.firstChild.style.transform='translate('+stick.x*b.width*.32+'px,'+stick.y*b.width*.32+'px)'
}
joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);stick.id=e.pointerId;joy(e)}
joystick.onpointermove=joy
joystick.onlostpointercapture=()=>{stick.id=null;stick.x=stick.y=0;joystick.firstChild.style.transform=''}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(drag||panel||cut)return
 canvas.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0,start:performance.now(),button:e.button}
}
canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const x=e.clientX-drag.x,y=e.clientY-drag.y
 drag.x=e.clientX;drag.y=e.clientY;drag.total+=hypot(x,y)
 lock=false;autoYaw=null;yaw-=x*.005*options.sensitivity;pitch=clamp(pitch+y*.003*options.sensitivity,.12,1.3)
}
canvas.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 if(drag.total<7&&performance.now()-drag.start<420)pulses.add(current?.active||drag.button===2?'dodge':'attack')
 drag=null
}
canvas.onlostpointercapture=()=>drag=null
canvas.onwheel=e=>{zoom=clamp(zoom+.004*e.deltaY,3.7,9)}
function walk(dx,dz){
 let x=p.x+dx,z=p.z+dz
 if(indoors){x=clamp(x,-15.9,15.9);z=clamp(z,-29.8,29.8)}
 if(fly.height){
   if(platform(x,z)===fly.height){p.x=x;p.z=z}
   else if(platform(x,p.z)===fly.height)p.x=x
   else if(platform(p.x,z)===fly.height)p.z=z
   return
 }
 if(!onLand(x,z)){
   if(onLand(p.x,z))x=p.x
   else if(onLand(x,p.z))z=p.z
   else return
 }
 for(let o of indoors?hall.obstacles:walls){
   const ax=x-o.x,az=z-o.z,d2=ax*ax+az*az
   if(d2<o.r*o.r){
     const factor=o.r/Math.sqrt(d2||1)
     x=o.x+ax*factor;z=o.z+az*factor
   }
 }
 if(indoors){p.x=clamp(x,-15.9,15.9);p.z=clamp(z,-29.8,29.8)}
 else if(onLand(x,z)){p.x=x;p.z=z}
}
function down(k){return keys.has(k)?1:0}
function simulate(dt){
 if(current?.active){
   if(pulses.has('flight')||pulses.has('attack')){finishCurrent();return}
   const score=current.update(dt,player,pulses.has('dodge'))
   pulses.clear()
   yaw=player.rotation.y
   game.update(dt,elapsed,player,{})
   anim={...fly.animate(dt),bank:current.bank,speed:0}
   if(score!==undefined)finishCurrent(score)
   return
 }
 let x=down('KeyD')-down('KeyA')+stick.x+input.x,y=down('KeyS')-down('KeyW')+stick.y+input.y
 const steering=down('ArrowLeft')-down('ArrowRight')-1.23*input.rx*options.sensitivity
 if(steering){autoYaw=null;lock=false}
 if(!s.enemy)lock=false
 let aimYaw=null
 if(lock){
   aimYaw=atan2(p.x-s.enemy.x,p.z-s.enemy.z)
   autoYaw=aimYaw
 }
 yaw+=steering*dt*2.3
 if(autoYaw!==null){
   yaw=turn(yaw,autoYaw,1-Math.exp(-dt*12))
   if(Math.abs(sin(yaw-autoYaw))<.001)autoYaw=null
 }
 pitch=clamp(pitch+(down('ArrowDown')-down('ArrowUp')+1.81*input.ry*options.sensitivity)*dt,.12,1.3)
 let desired=min(1,hypot(x,y))
 if(desired>.1||pulses.size||s.enemy||steering||drag){
   if(route.length)autoYaw=null
   route=[]
 }
 if(pulses.has('flight'))depart()
 if(fly.flying){
   const manual=desired>.1
   if(pulses.has('attack')||pulses.has('interact'))fly.land()
   if(fly.goal&&!drag&&!steering){
     const a=atan2(p.x-fly.goal.x,p.z-fly.goal.z)
     yaw=turn(yaw,a,1-Math.exp(-dt*3.4))
   }
   const rise=Number(input.rise||held.has('jump')||!!down('Space')),dive=Number(input.dive||held.has('skill')||!!down('KeyQ'))
   fly.move(dt,{x,y,yaw,rise,dive,dash:pulses.has('dodge'),manual})
   pulses.clear()
   game.update(dt,elapsed,player,{})
   anim={speed:0,...fly.animate(dt)}
   return
 }
 if(route.length){
   while(route.length&&hypot(p.x-route[0].x,p.z-route[0].z)<.82)route.shift()
   if(hypot(p.x-s.target.x,p.z-s.target.z)<2.42)route=[]
   if(route.length){
     travel=atan2(p.x-route[0].x,p.z-route[0].z)
     autoYaw=travel;desired=1
   }else{
     speed=0;autoYaw=atan2(p.x-s.target.x,p.z-s.target.z)
   }
 }else if(desired>.1)travel=(aimYaw??yaw)+atan2(-x,-y)
 speed+=(desired-speed)*(1-Math.exp(-dt*18))
 let actions={attackPressed:pulses.has('attack'),attack:!!(input.attack||held.has('attack')||down('KeyK')||pulses.has('attack')),skill:pulses.has('skill'),dodge:false,interact:pulses.has('interact')}
 const startCounter=!indoors&&s.riposte>0&&(actions.attackPressed||actions.skill)
 const driving=startCounter||(s.counter&&s.attack<.31)||(s.echo&&s.skill<.32)
 if(startCounter)dodge=0
 if(pulses.has('dodge')&&!driving&&!dodge&&!fall){
   actions.from={x:p.x,y:p.y,z:p.z}
   dodge=.001;rollAngle=desired>.1?travel:s.enemy?.boss&&!indoors?yaw+PI/2:player.rotation.y;actions.dodge=true
 }
 if(pulses.has('jump')&&!driving&&!fall&&!dodge){fall=.001;play('jump')}
 pulses.clear()
 if(dodge){
   const end=min(1,dodge+dt/.47)
   const delta=4.7*((end-dodge)+.18*(sin(PI*end)-sin(PI*dodge)))
   walk(-sin(rollAngle)*delta,-cos(rollAngle)*delta)
   player.rotation.y=turn(player.rotation.y,rollAngle,1-Math.exp(-dt*28))
   dodge=end<1?end:0
 }else{
   if(!indoors&&s.enemy?.boss&&desired<.1&&actions.attack&&!s.riposte&&!s.counter&&!s.echo){
     const dx=s.enemy.x-p.x,dz=s.enemy.z-p.z,r=hypot(dx,dz)
     if(r>3.23&&r<6){
       const v=min(r-3.23,dt*5.8)/r
       walk(dx*v,dz*v)
     }
   }
   let distance=speed*dt*(s.attack||s.skill?4.6:8.2)
   if(!driving&&speed>.01){
     walk(-sin(travel)*distance,-cos(travel)*distance)
     player.rotation.y=turn(player.rotation.y,travel,1-Math.exp(-dt*15))
   }
   if(speed>.4&&!fall&&elapsed-lastStep>.305){play('step');if(!indoors)terrain.weather.footprint(p,elapsed,player.rotation.y);lastStep=elapsed}
 }
 if(fall){fall+=dt/.81;if(fall>=1){fall=0;play('land')}}
 p.y=fly.height+6.3*fall*(1-fall)
 if(indoors){
   hall.update(dt,elapsed,player,actions)
   s.blessed=!!(hall.flags&16)
   anim={speed,attack:s.attack,combo:s.combo,skill:s.skill,hurt:s.hurt,jump:fall,dodge,combat:!!s.enemy}
   return
 }
 if(actions.interact&&!fly.height&&!s.enemy&&!s.raceTime&&chimes<3){
   if(gap(p,vendor)<3.92){talk();return}
   if(chimes===1&&gap(p,arch)<3.35){beginSong();return}
 }
 if(actions.interact&&gap(p,entrance)<3.5&&!s.enemy&&!s.raceTime){
   changeRoom(true)
   anim={}
   return
 }
 if(fly.height&&actions.interact){
   const o=summit(p.x,p.z)
   if(o&&gap(p,o)<3.65&&!(fly.stars&1<<o.id)){
     menu('orrery');$('heading').textContent=o.name+' · 星盘';dial.open(o)
   }
   actions.interact=false
 }
 if(actions.interact&&lanterns.interact(elapsed)){
   actions.interact=false;route=[];autoYaw=null;save()
 }
 game.update(dt,elapsed,player,actions)
 anim={speed,attack:s.attack,combo:s.combo,skill:s.skill,hurt:s.hurt,jump:fall,dodge,combat:!!s.enemy,counter:s.counter,echo:s.echo,...fly.animate(dt)}
 if(duel&&s.verdict&&!cut)tally()
}
const pivot=new T.Vector3(),pos=new T.Vector3(),look=new T.Vector3(),aim=new T.Vector3()
function cameraFrame(dt){
 shake*=Math.exp(-dt*9)
 if(current?.active)current.camera(pos,look,p,camera.aspect<.85)
 else if(cut){
   if(cut.song)chimeScene.camera(elapsed,camera,pos,look)
   else if(cut.temple)hall.camera(cut,elapsed,camera,pos,look)
   else cinema.frame(cut,storyTime(),player,camera,pos,look,play)
 }else{
   cameraCombat+=((s.enemy?1:0)-cameraCombat)*(1-Math.exp(-dt*7))
   impact*=Math.exp(-dt*10)
   const vsDusk=!indoors&&s.enemy?.boss
   const shot=vsDusk&&lock?(s.counter||s.echo?1:s.riposte?.42:0):0
   echoShot+=(shot-echoShot)*(1-Math.exp(-dt*(shot>echoShot?13:5)))
   echoLight.flash=vsDusk?echoLight.flash*Math.exp(-dt*5.7):0
   echoLight.focus=vsDusk?echoShot:0
   if(vsDusk&&(echoShot>.001||echoLight.flash>.001)){
     const d=max(.01,gap(p,s.enemy))
     const inset=min(.55,1.54/d)
     echoLight.source.set(s.enemy.x+(p.x-s.enemy.x)*inset,s.cast?.breakTime?1.72:2.34,s.enemy.z+(p.z-s.enemy.z)*inset)
   }
   const push=echoShot*min(1,camera.aspect)*clamp((zoom-3.7)/2,0,1)
   const g=fly.glide,lift=cameraCombat*.19,ang=min(1.39,pitch+lift+g*(fly.descending?.42:.17))-.25*push
   pivot.set(p.x,1.13+p.y-(fly.flying?0:(p.y-fly.height)*.48),p.z)
   let length=zoom*(1+.33*cameraCombat)*(camera.aspect>1.92?1.09:1)
   length+=.24*speed+.3*sin(PI*dodge)-.39*impact-1.23*push
   length+=g*(max(camera.aspect<.8?10.4:7.9,zoom+1.8)-length)+fly.boost*.7
   if(indoors){
     const dx=sin(yaw)*cos(ang),dz=cos(yaw)*cos(ang)
     if(abs(dx)>.001)length=min(length,(17-Math.sign(dx)*p.x)/abs(dx))
     if(abs(dz)>.001)length=min(length,(33.5-Math.sign(dz)*p.z)/abs(dz))
     length=max(1.25,length)
   }
   if(p.y<4)for(let o of indoors?hall.obstacles:walls){
     let x=o.x-p.x,z=o.z-p.z,d=x*sin(yaw)+z*cos(yaw)
     if(d<=0||d>length+o.r||o.r<.75)continue
     let side=x*cos(yaw)-z*sin(yaw)
     if(Math.abs(side)<o.r+.2)length=min(length,max(1.52,(d-Math.sqrt((o.r+.2)**2-side**2)-.25)/cos(ang)))
   }
   pos.set(p.x+length*sin(yaw)*cos(ang),pivot.y+length*sin(ang),p.z+length*cos(yaw)*cos(ang))
   let targetPitch=ang-.277+.068*push+(vsDusk?.076:.137)*cameraCombat+g*.087+min(.4,max(0,1.24/length-.225))
   look.set(pos.x-sin(yaw)*cos(targetPitch)*10,pos.y-sin(targetPitch)*10,pos.z-cos(yaw)*cos(targetPitch)*10)
   if(vsDusk&&lock){
     const offset=min(1,camera.aspect*.85)*(1.23*cameraCombat+1.26*push)
     pos.x+=cos(yaw)*offset
     pos.z-=sin(yaw)*offset
     look.y+=clamp((gap(p,s.enemy)-3)*.066,0,.47)
   }
 }
 camera.position.copy(pos)
 if(!cut){camera.position.x+=shake*sin(elapsed*91);camera.position.y+=shake*.7*cos(elapsed*74)}
 camera.lookAt(look);camera.updateMatrixWorld()
}
function skyGuide(){
 s.stars=fly.stars
 if(current?.active){current.guide(s);return}
 if(!fly.flying&&!fly.height){
   if(s.enemy||s.raceTime){trackingApples=trackingHall=false;return}
   appleGuide()
   if(!cut&&gap(p,entrance)<12)prepareHall()
   if(trackingHall){s.target=entrance;s.questTitle='烬光圣堂';s.objective='前往王宫北门'}
   if(gap(p,entrance)<3.5)s.interact='进入烬光圣堂'
   return
 }
 const o=fly.next()
 const here=summit(p.x,p.z)
 s.target=o
 s.questTitle=fly.stars===7?'鎏金羽翼':'云上星图　'+fly.count+' / 3'
 s.objective=fly.descending?'正在降落':fly.goal?'飞往'+o.name:o.type==='port'?'返回晨曦城':'点亮'+o.name+'的星盘'
 s.interact=!fly.flying&&here&&gap(p,here)<3.65&&!(fly.stars&1<<here.id)?'转动星盘':''
}
let airUI=false
function aerialControls(){
 if(fly.flying!==airUI){
   airUI=fly.flying
   $('ui').classList.toggle('airborne',airUI)
   $('altimeter').hidden=!airUI
   for(const [name,icon,title] of airUI?
     [['attack',PlaneLanding,'降落  V'],['skill',ChevronsDown,'下降  Q'],['jump',ChevronsUp,'爬升  空格'],['dodge',Wind,'冲刺  Shift']]:
     [['attack',WandSparkles,'光刃  K 或鼠标左键'],['skill',Sparkles,'星潮  Q'],['jump',ChevronsUp,'跳跃  空格'],['dodge',Wind,'闪避  Shift']]){
     const b=document.querySelector('[data-action='+name+']')
     b.firstChild.replaceWith(createElement(icon))
     b.title=title;b.setAttribute('aria-label',title)
   }
 }
 if(airUI){
   showText($('altimeter').querySelector('span'),Math.round(p.y)+' m')
   showText($('altimeter').querySelector('em'),Math.round(current?.active?current.speed:fly.speed)+' m/s')
   if(current?.active){
     $('rush').hidden=!current.canDash
     $('ui').classList.toggle('ready',current.canDash)
     showText($('distance'),current.distance?current.distance+' m':'')
   }
   const land=document.querySelector('[data-action=attack]')
   const title=current?.active?'退出追逐  V':'降落  V'
   if(land.title!==title){land.title=title;land.setAttribute('aria-label',title)}
 }
 document.querySelector('[data-action=dodge]').style.opacity=airUI&&fly.cooldown?.55:1
}
const action=$('action'),marker=$('marker'),enemy=$('enemy'),skill=document.querySelector('[data-action=skill] span')
function hud(){
 aerialControls()
 const hint=s.enemy?(lock?'解除锁定':'锁定敌人'):current?.active?'退出追逐  T':fly.goal?'停止飞行导航':fly.flying||fly.height?'追踪星图':'追踪目标  T'
 if($('trace').title!==hint){$('trace').title=hint;$('trace').setAttribute('aria-label',hint)}
 $('trace').classList.toggle('tracking',route.length>0||lock||!!fly.goal)
 showText($('area'),indoors?'烬光圣堂':summit(p.x,p.z)?.name||(fly.flying?'云上航道':names[zone(p.x,p.z)]))
 showText($('level'),'Lv. '+s.level)
 showText($('health'),Math.ceil(s.hp)+' / '+s.maxHp)
 $('hp').style.width=s.hp/s.maxHp*100+'%'
 $('xp').style.width=s.xp/s.nextXp*100+'%'
 $('unspent').hidden=!s.points;showText($('unspent'),String(s.points))
 showText($('quest'),s.questTitle);showText($('objective'),s.objective)
 showText(skill,!fly.flying&&!s.riposte&&s.skillCooldown>0?s.skillCooldown.toFixed(1):'')
 action.hidden=!s.interact;showText(action.querySelector('span'),s.interact)
 const boss=!!s.enemy?.boss&&!indoors
 const cast=s.cast
 if(duel){
   showText($('clock'),trialTime.toFixed(1)+' s')
   $('duelLock').classList.toggle('tracking',lock)
   $('duelLock').title=hint
   $('duelLock').setAttribute('aria-label',hint)
 }
 $('ui').classList.toggle('duskFight',boss)
 const opening=boss&&s.riposte>0
 $('ui').classList.toggle('perfect',opening)
 $('response').hidden=!opening
 if(opening){
   $('response').style.setProperty('--remaining',s.riposte/counterWindow)
   showText($('remaining'),(Math.ceil(s.riposte*10)/10).toFixed(1))
 }
 $('ui').classList.toggle('danger',boss&&cast?.timeLeft>0&&cast.timeLeft<=.30)
 $('ui').classList.toggle('leap',boss&&cast?.move==='nova'&&cast.timeLeft<.62)
 $('ui').classList.toggle('broken',boss&&cast?.breakTime>0)
 enemy.hidden=!s.enemy
 enemy.classList.toggle('dusk',boss)
 enemy.classList.toggle('rage',boss&&!!cast?.rage)
 $('guard').parentElement.hidden=!boss
 $('guard').style.width=(cast?.breakTime?100:(cast?.guard??0))+'%'
 const cue=boss&&cast?(s.riposte?'回响反击':cast.breakTime?'破防　'+cast.breakTime.toFixed(1):cast.warning?cast.warning+'　'+cast.timeLeft.toFixed(1):cast.rage?'暮色狂潮':''):''
 showText($('callout'),cue)
 if(s.enemy){
  showText(enemy.firstChild,s.enemy.name);enemy.querySelector('i').style.width=s.enemy.hp/s.enemy.maxHp*100+'%'
 }
 $('veil').style.setProperty('--damage',s.hurt?'rgba(210,22,35,'+(1-s.hurt)*.72+')':'transparent')
 let target=s.target
 marker.hidden=true
 if(target){
   let d=hypot(p.x-target.x,p.z-target.z,(fly.flying||fly.height)?p.y-target.y:0),meters=Math.round(d)+' m'
   showText($('distance'),meters)
   aim.set(target.x,target.y!==undefined?target.y+4.9:target.type==='lamp'?5.12:target.type==='shrine'?3.25:s.enemy?.boss?5.5:2.42,target.z).project(camera)
   if(aim.z<1&&aim.z>-1&&Math.abs(aim.x)<.95&&Math.abs(aim.y)<.7&&d>3.4){
     marker.hidden=false;marker.style.left=(aim.x+1)*50+'%';marker.style.top=(1-aim.y)*50+'%'
     showText(marker.lastChild,meters)
   }
 }
 if(indoors)drawHallMap($('mini'),p,yaw,s,hall.stage)
 else drawMap($('mini'),p,yaw,s,party.position)
}
let last=performance.now(),lastHud=0,lastSave=0,frameTime=0,frames=0
function frame(now){
 let delta=max(0,(now-last)/1000),dt=min(.1,delta)
 last=now
 input=pad.poll(cut?.song?'song':cut?'story':panel,indoors,now)
 if(!panel&&!cut){
   if(duel&&loaded&&!document.hidden)trialTime+=delta
   if(slowTime>0){slowTime=max(0,slowTime-dt);dt*=.34}
 }
 if(!panel&&hitPause>0&&!cut){
   const heldTime=min(dt,hitPause);dt-=heldTime;hitPause-=heldTime
 }
 if(!panel){
   if(cut?.ending&&$('storySound').getAttribute('aria-pressed')!==String(options.sound&&sound.running))refreshStorySound()
   if(cut?.replay)cut.clock+=dt
   else elapsed+=dt
   if(cut&&(options.autoStory||cut.replay||cut.finale||cut.ending)&&storyTime()>=cut.until&&(!narration.active||storyTime()>=cut.until+6))next()
   if(p.z>35||cut?.shore||cut?.title==='沉钟殿')south(storyTime(),terrain.night)
   if(cut?.replay){
     if(cut.prologue||cut.ending){
       game.act(cut,cut.clock,dt,player)
       sanctuaries(cut.clock,terrain.night,null)
     }
     cameraFrame(dt)
     sound.update(dt,2,false,0,0)
     terrain.update(cut.ending?cut.clock:elapsed,p,camera,period(),platform(p.x,p.z),0,'clear',cut.prologue||cut.ending?look:p,cut.ending&&cut.index===1?cut.clock-cut.focus:null)
   }else{
     if(!cut&&!panel)simulate(dt)
     else if(!indoors&&!panel)game.act(cut,elapsed,dt,player)
     hero.update(elapsed,dt,cut?{}:anim)
     if(!cut||cut.temple||cut.song)player.visible=!cut
     cameraFrame(dt)
     if(indoors)hall.animate(dt,elapsed,cut,camera,p)
     else{
       populate()
       market.update(elapsed,terrain.night)
       citizens.update(elapsed,dt,terrain.night,p,cut)
       if(gap(p,arch)<36||chimeScene)music().update(elapsed,p)
       city.update(elapsed,dt,terrain.night)
       const dark=!!s.cast?.rage
       if(dark&&!raging)play('omen')
       raging=dark
       eclipse=clamp(eclipse+(dark?dt*.88:-dt*.61),0,1)
       terrain.update(elapsed,p,camera,period(),platform(p.x,p.z),eclipse,weather(),cut?.prologue||cut?.ending?look:p,cut?.ending&&cut.index===1?elapsed-cut.focus:null)
       landscape??=highlands(scene,islands)
       landscape(elapsed,fly.stars,p)
       sanctuaries(elapsed,terrain.night,cut?.title?.includes('弥拉')?null:p)
       lanterns.update(elapsed,terrain.night,p,s,!!cut)
       skyGuide()
     }
     if(!cut&&!panel&&now-lastHud>48){hud();lastHud=now}
     sound.update(dt,indoors?8:fly.flying?7:fly.height?4+summit(p.x,p.z).id:zone(p.x,p.z),!!s.enemy,fly.glide,min(1,(current?.active?current.speed:fly.speed)/29),indoors?0:terrain.weather.rain)
     if(elapsed-lastSave>4){save();lastSave=elapsed}
   }
 }
 if(!panel){
   if(!passage&&(cut?.prologue||(!duel&&!indoors&&Math.abs(p.x)<56&&p.z>-35&&p.z<72&&elapsed%74<9.18)))passage=createPassage(scene,play)
   passage?.(storyTime(),cut,p,!indoors&&!current?.active)
 }
 party.update(dt,elapsed,indoors?gatePresence:player,indoors?{}:anim,{indoors,paused:!!panel||document.hidden,busy:!!cut||!!s.enemy||!!s.raceTime||!!current?.active})
 if(!loaded)performance.mark('first-submit')
 const memory=cinema?.memory
 const inside=indoors&&!cut?.replay
 if(!inside&&!memory)terrain.weather.reflect(renderer,camera,options.quality,!!s.enemy||!!cut?.replay)
 renderFrame(options.quality,memory?.23:inside?.51:terrain.night,cut?camera.position.distanceTo(look):0,memory||(inside?hall.scene:scene),!cut&&s.enemy?.boss?echoLight:null)
 if(!loaded){
   loaded=true;$('intro').hidden=true;$('ui').hidden=false;hud()
   performance.mark('world-rendered')
   readLink()
   requestAnimationFrame(()=>performance.mark('world-interactive'))
 }
 if(options.quality==='auto'&&!document.hidden&&!panel&&delta<.5){
   frameTime+=delta;frames++
   if(frameTime>3){
     const hz=frames/frameTime
     const next=clamp(ratio+(hz<33?-.2:hz>55?.1:0),.75,coarse?1.4:1.75)
     if(next!==ratio){ratio=next;resize()}
     frames=frameTime=0
   }
 }
 requestAnimationFrame(frame)
}
frame(last)
}
}
