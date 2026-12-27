import * as T from 'three'
const {clamp,lerp,smoothstep}=T.MathUtils, V=T.Vector3, Q=T.Quaternion
const ease=t=>smoothstep(t,0,1)
export function hatGame(model,scene,cam,renderer,send){
 const head=model.getObjectByName('head'),cap=new T.Group(),ray=new T.Raycaster()
 const anchor=new V(0,.28,.015)
 head.add(cap);cap.position.copy(anchor)
 for(const child of [...head.children])if(/^(Bill|Button|Crown|Patch|Inset)/.test(child.name))cap.attach(child)
 const ratio=renderer.getPixelRatio()
 const right=new V(1,0,0).applyQuaternion(cam.quaternion),up=new V(0,1,0).applyQuaternion(cam.quaternion)
 const joints=['head','spine','upper_armL','upper_armR','forearmL','forearmR','thighL','thighR','shinL','shinR'].map(n=>model.getObjectByName(n))
 const saved=joints.map(()=>new Q())
 let airborne=0,state='',area,x,y,hx,hy,vx,vy,spin,angle,time,phase,floor,homeX,homeY,released,offset,px,py,stamp,posed=false,dir=1
 function hit(x,y){
   if(state)return false
   cam.updateMatrixWorld();model.updateMatrixWorld(true)
   ray.setFromCamera({x:x/150-1,y:1-y/(renderer.domElement.clientHeight/2)},cam)
   return ray.intersectObject(cap,true).length>0
 }
 function start(e){
   const p=cap.getWorldPosition(new V()).project(cam)
   offset=[150*(1+p.x)-e.clientX,190*(1-p.y)-e.clientY]
   x=undefined;state='waiting';released=false;send('take')
 }
 function begin(a){
   if(state!=='waiting')return
   area=a;homeX=x=a.left+150;homeY=y=a.top+190;floor=Math.min(a.h-20,y+147)
   renderer.setPixelRatio(Math.min(1,Math.sqrt(1500000/(a.w*a.h))));renderer.setSize(a.w,a.h)
   cam.setViewOffset(300,380,-a.left,-a.top,a.w,a.h)
   scene.attach(cap)
   state='held';airborne=time=phase=angle=vx=vy=0
   stamp=performance.now();px=hx=x;py=hy=y-117
   move(a.mx,a.my)
   if(released)release()
 }
 function move(mx,my){
   if(state!=='held')return
   hx=clamp(mx+offset[0],39,area.w-39);hy=clamp(my+offset[1],20,area.h-20)
   const now=performance.now(),dt=(now-stamp)/1000
   if(dt>.012){
     const f=1-Math.exp(-dt*21)
     vx=lerp(vx,clamp((hx-px)/dt,-1800,1800),f)
     vy=lerp(vy,clamp((hy-py)/dt,-1200,1200),f)
     px=hx;py=hy;stamp=now
   }
 }
 function release(){
   if(state==='waiting'){released=true;return}
   if(state!=='held')return
   state='flight';send('toss');time=0
   const fade=Math.exp(-Math.max(0,performance.now()-stamp-30)/65)
   vx*=fade*.85;vy=vy*fade*.8-115;spin=vx*.004
   if(hy>floor)hy=floor
 }
 function restore(){
   if(!posed)return
   joints.forEach((b,i)=>b.quaternion.copy(saved[i]))
   model.position.set(0,0,0);model.rotation.set(0,0,0);posed=false
 }
 function end(cancel=false){
   restore()
   if(!state)return
   head.add(cap);cap.position.copy(anchor);cap.quaternion.identity()
   cam.clearViewOffset();renderer.setPixelRatio(ratio);renderer.setSize(300,380)
   state=''
   if(!cancel&&Number.isFinite(x))send('home',Math.round(x-150))
 }
 function pose(i,rx,ry,rz){
   const b=joints[i],p=b.parent.getWorldQuaternion(new Q())
   const q=new Q().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
   b.quaternion.premultiply(q.multiply(p).premultiply(p.invert()))
 }
 function update(dt){
   if(!state||state==='waiting')return
   joints.forEach((b,i)=>saved[i].copy(b.quaternion));posed=true
   time+=dt
   let jump=0,reach=0,run=0,bend=0,lift=0,face=0
   if(state==='held'){
     const t=(time%.87)/.87
     jump=Math.max(0,4*(t-.12)*(.92-t)/.64)
     airborne=jump;reach=ease(jump*1.8)
     angle=T.MathUtils.damp(angle,clamp(-vx*.00028,-.52,.52),10,dt)
     dir=hx>=x?1:-1
   }else if(state==='flight'||state==='chase'){
     jump=airborne*(1-ease(time/.24));reach=ease(jump*1.8)
     if(state==='flight'){
       vy+=1500*dt;hx+=vx*dt;hy+=vy*dt;angle+=spin*dt
       if(hx<39||hx>area.w-39){hx=clamp(hx,39,area.w-39);vx*=-.53;spin*=-.6}
       if(hy<20){hy=20;vy=Math.abs(vy)*.4}
       if(hy>=floor){
         hy=floor;vy*=-.31;vx*=.58;spin*=.5
         if(Math.abs(vy)<94){state='chase';angle%=2*Math.PI;if(angle>Math.PI)angle-=2*Math.PI;if(angle< -Math.PI)angle+=2*Math.PI}
       }
     }else angle=T.MathUtils.damp(angle,0,11,dt)
     const goal=clamp(hx,150,area.w-150),dist=goal-x
     if(Math.abs(dist)>4)dir=Math.sign(dist)
     const step=Math.min(Math.abs(dist),dt*510*ease((time-airborne*.15)/.22))
     x+=Math.sign(dist)*step;phase+=step*.042
     run=ease(step/(dt*360+.001));face=dir*run
     if(state==='chase'&&Math.abs(goal-x)<1){state='pickup';time=0;dir=hx>=x?1:-1}
   }else{
     hx=T.MathUtils.damp(hx,x,10,dt);bend=ease(time/.35)*(1-ease((time-.4)/.45))
     lift=ease((time-.35)/.74)
     reach=Math.sin(lift*Math.PI)
     if(time>1.14){end();return}
   }
   const stride=Math.sin(phase)*run
   const height=jump*Math.min(91,Math.max(12,y-145))+Math.abs(stride)*12-bend*94
   model.position.copy(right).multiplyScalar((x-homeX)*1.76/300).addScaledVector(up,height*2.23/380)
   model.rotation.y=0
   pose(1,.27*run+1.06*bend,0,0)
   pose(0,state==='held'?clamp((hy-y+95)*.003,-.45,.26):.21*bend,clamp((hx-x)*.002,-.6,.6)*(1-run),0)
   for(let i=0;i<2;i++){
     const k=i?-1:1,s=k*stride
     pose(6+i,-s*.85-1.09*bend-.38*jump,0,0)
     pose(8+i,Math.max(0,s)*1.03+2.15*bend+.76*jump,0,0)
     pose(2+i,s*.79-.46*reach-.34*bend,0,k*(1.95*reach-.46*run-.28*bend))
     pose(4+i,-.74*run-.24*reach,0,k*.19*reach)
   }
   model.rotation.y=face*1.18
   const dest=head.localToWorld(anchor.clone()),point=new V(2*hx/area.w-1,1-2*hy/area.h,.5)
   point.z=dest.clone().project(cam).z
   cap.position.copy(point.unproject(cam)).lerp(dest,lift)
   cap.position.y+=Math.sin(Math.PI*lift)*.37
   cap.position.addScaledVector(new V(0,0,1).applyQuaternion(cam.quaternion),.38*(1-lift))
   cap.rotation.set(0,0,angle*(1-lift))
   cap.quaternion.slerp(head.getWorldQuaternion(new Q()),lift)
   if(state==='pickup'){
     const weight=ease(time/.3)*(1-ease((time-.89)/.25))
     for(let i=0;i<2;i++){
       const arm=joints[2+i],hand=model.getObjectByName(i?'handR':'handL')
       const from=arm.getWorldPosition(new V())
       const target=cap.position.clone().addScaledVector(right,i?-.14:.14).sub(from)
       const axis=hand.getWorldPosition(new V()).sub(from).normalize()
       const delta=new Q().setFromUnitVectors(axis,target.normalize())
       const p=arm.parent.getWorldQuaternion(new Q())
       arm.quaternion.premultiply(new Q().slerp(delta.multiply(p).premultiply(p.invert()),weight))
     }
   }
 }
 return {hit,start,begin,move,release,restore,update,end,get active(){return !!state},get state(){return state},cap}
}

