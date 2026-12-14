import * as T from 'three'

const {sin,cos,atan2,hypot,PI,min,max,abs}=Math
const arc=PI*.62, width=1.65, length=16, reach=7.35, wave=10.4
const moves=['sweep','lance','nova','lance','sweep','nova']
const labels={sweep:'扇斩',lance:'断潮',nova:'震地'}
export function command(step,distance,rage){
  const move=distance>7?'lance':moves[step%moves.length]
  return {move,duration:(move==='nova'?1.46:move==='lance'?1.19:1.31)*(rage?.78:1)}
}

export function inside(move,origin,angle,p){
  const x=p.x-origin.x,z=p.z-origin.z
  const ahead=sin(angle)*x+cos(angle)*z
  if(move==='lance')return ahead>=-.5&&ahead<=length&&abs(cos(angle)*x-sin(angle)*z)<=width
  const r=hypot(x,z)
  if(move==='nova')return r<=wave&&p.y<.83
  return move==='sweep'&&r<=reach&&ahead>=cos(arc)*r
}

// Local +Z faces along the cast locked at its first frame. Keep the hit
// boundary and the painted footprint together, including the rear half-step.
function field(move){
  const group=new T.Group()
  const strip=move==='lance',circle=move==='nova'
  const a=circle?PI:arc,r=circle?wave:reach
  const shader=new T.ShaderMaterial({
    uniforms:{u:{value:0},impact:{value:0},time:{value:0}},
    transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 plane;
      void main(){
        plane=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 plane;
      uniform float u,impact,time;
      void main(){
        vec2 v=plane;
        float d=length(v);
        float q=atan(v.x,v.y);
        float phase,edge,detail;
        ${strip?`
          phase=(v.y+.5)/${length+.5};
          edge=min(min(v.y+.5,${length.toFixed(1)}-v.y),${width}-abs(v.x));
          detail=abs(fract(.39*(v.y+.8*abs(v.x))-time*1.77)-.5);
        `:`
          phase=d/${r};
          edge=${r}-d;
          ${circle?'':'edge=min(edge,d*('+a+'-abs(q)));'}
          detail=abs(fract(q*9.5492966+.5)-.5);
        `}
        float sigil=(1.-smoothstep(.018,.07,abs(edge-.33)))+.9*step(.22,edge)*step(edge,.71)*step(detail,.07);
        float rim=1.-smoothstep(.055,.12,edge);
        float flash=1.-smoothstep(.0,.055,abs(phase-u));
        float fill=smoothstep(phase-.03,phase+.03,u);
        float power=max(rim,flash)+sigil*.66;
        vec3 color=mix(vec3(.72,.013,.047),vec3(1.5,.16,.024),u);
        color+=power*vec3(1.5,.78,.33);
        color+=vec3(1.5,.88,.21)*impact;
        float opacity=(.25+.25*fill+.66*power+.15*step(.83,u)*sin(24.*time));
        gl_FragColor=vec4(color,clamp(opacity,0.,1.));
        #include <colorspace_fragment>
      }`
  })
  const geo=strip?new T.PlaneGeometry(2*width,length+.5):new T.CircleGeometry(r,108,PI*1.5-a,a*2)
  geo.rotateX(-PI/2)
  if(strip)geo.translate(0,0,(length-.5)/2)
  const floor=new T.Mesh(geo,shader)
  floor.position.y=.107
  floor.renderOrder=2
  group.add(floor)
  const burst=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({
    color:0xffb65e,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),88)
  burst.frustumCulled=false
  const wall=new T.Mesh(new T.PlaneGeometry(1,1,90,1),new T.MeshBasicMaterial({
    color:0xff7138,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
  wall.frustumCulled=false
  group.add(wall,burst)
  const obj=new T.Object3D()
  function update(now,progress,impact){
    shader.uniforms.time.value=now
    shader.uniforms.u.value=progress
    shader.uniforms.impact.value=impact
    floor.visible=impact===0||impact>.72
    burst.visible=true
    wall.visible=impact>0||progress>.65
    wall.material.opacity=impact?.67*impact:.19*progress
    const v=wall.geometry.attributes.position
    const points=91
    for(let i=0;i<points;i++){
      const f=i/(points-1),ang=(f*2-1)*a
      const radius=r*(impact?1-.44*impact**3:1)
      const x=strip?width*(f*2-1):radius*sin(ang)
      const z=strip?(impact?length*(1-impact**3):length*progress):radius*cos(ang)
      const h=.21+impact*(.9+.62*sin(ang*23)**4)
      v.setXYZ(i,x,h,z)
      v.setXYZ(i+points,x,.07,z)
    }
    v.needsUpdate=true
    for(let i=0;i<88;i++){
      const u=(now*(.48+.072*(i%5))+i*.613)%1,f=(i*.618034)%1
      const ang=(f*2-1)*a, k=impact?.48+.52*f:progress
      const x=strip?(i%2?1:-1)*width*(impact?f:1):k*r*sin(ang)
      const z=strip?length*f:k*r*cos(ang)
      const y=.13+u*(impact?2.47:progress*.79)
      obj.position.set(x,y,z)
      const size=.014+.029*(impact||progress)*sin(u*PI)
      obj.scale.set(size,size*(impact?8:3.2),size)
      obj.rotation.set(impact*cos(ang)*.96,i,impact*-sin(ang))
      obj.updateMatrix()
      burst.setMatrixAt(i,obj.matrix)
    }
    burst.instanceMatrix.needsUpdate=true
  }
  return {group,update}
}

export function createPattern(scene){
  const layers=new Map()
  let live=null
  return {
    clear(){if(live)live.group.visible=false;live=null},
    paint(f,t){
      if(!f.cast&&!f.flare)return this.clear()
      const move=f.move
      let view=layers.get(move)
      if(!view){
        view=field(move)
        layers.set(move,view)
        scene.add(view.group)
      }
      if(live!==view){this.clear();live=view}
      view.group.visible=true
      view.group.position.copy(f.origin)
      view.group.rotation.y=f.angle
      view.update(t,f.cast?1-f.cast/f.duration:1,f.flare)
    }
  }
}

export function clockwork(f,dt,t,p,context){
  const {sound,harm,field,duel}=context
  const rage=f.hp<=f.maxHp*.46
  const d=hypot(f.pos.x-p.x,f.pos.z-p.z)
  const yaw=atan2(p.x-f.pos.x,p.z-f.pos.z)
  f.flare=max(0,f.flare-dt*2.87)
  f.breakTime=max(0,f.breakTime-dt)
  if(f.breakTime){
    f.body.position.y=1.66+.06*sin(t*8)
    f.body.rotation.x=.41
  }else if(f.cast){
    f.cast=max(0,f.cast-dt)
    if(!f.cast){
      sound(f.move==='nova'?'sunburst':'crash')
      f.timer=(rage?.67:1.09)+(duel?0:.27)
      f.flare=1
      const danger=inside(f.move,f.origin,f.angle,p)
      const evaded=f.evade&&t-f.evade<.295
      if(evaded||danger)harm(p,duel?(rage?32:26):20,!!evaded)
      if(!f.hp)return field.clear()
    }
  }else if(!f.flare){
    f.root.rotation.y=yaw
    const speed=min(max(0,d-3.86),dt*(rage?6.1:4.6))
    f.pos.x+=sin(yaw)*speed
    f.pos.z+=cos(yaw)*speed
    f.timer-=dt
    if(f.timer<=0&&d<=14.7){
      const attack=command(f.phase++,d,rage)
      f.cast=f.duration=attack.duration
      f.angle=yaw
      f.origin.copy(f.pos)
      f.move=attack.move
      f.evade=0
      sound(f.move==='nova'?'omen':'tell')
    }
  }
  field.paint(f,t)
}

export function measure(f){
  return {
    move:f.cast?f.move:'',
    warning:f.cast?labels[f.move]:'',
    timeLeft:f.cast,
    windup:f.cast?1-f.cast/f.duration:0,
    rage:f.hp<=f.maxHp*.46,
    impact:f.flare,
    guard:f.guard,
    breakTime:f.breakTime
  }
}
