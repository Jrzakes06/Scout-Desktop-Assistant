import * as T from 'three'
const V=T.Vector3,Q=T.Quaternion, sin=Math.sin
export function poses(model){
 const names=['head','spine','chest','upper_armL','upper_armR','forearmL','forearmR','thighL','thighR','shinL','shinR','eyeL','eyeR']
 const bones=names.map(n=>model.getObjectByName(n)),base=bones.map(()=>new Q()),blends=bones.map(()=>new Q())
 let applied=false,clock=0,age=0,last='',height=0,turn=0,roll=0,beat=0
 const props={}
 function box(parent,color,w,h,d,x,y,z){
   const obj=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}))
   obj.position.set(x,y,z);parent.add(obj);return obj
 }
 for(const n of ['folder','laptop','popcorn','progress','dust','lift','heart']){
   const g=props[n]=new T.Group();model.add(g);g.visible=false
   if(n==='laptop'){
     box(g,0xa0abbf,.58,.024,.33,0,0,0);box(g,0x30405a,.58,.34,.025,0,.17,.15).rotation.x=.13
     box(g,0x80eed0,.09,.07,.018,0,.18,.187)
   }else if(n==='popcorn'){
     box(g,0xffeee0,.29,.3,.21,0,0,0)
     for(let i=-2;i<=2;i++)box(g,0xe45156,.032,.3,.22,i*.06,0,0)
     for(let i=0;i<14;i++)box(g,0xffdf90,.064,.07,.076,(i%5-2)*.055,.17+.025*sin(i),.07-Math.floor(i/5)*.07).rotation.z=i
   }else if(n==='heart'){
     for(let [i,line] of ['0110110','1111111','1111111','0111110','0011100','0001000'].entries())
       for(let j=0;j<7;j++)if(line[j]==='1')box(g,0xff5879,.031,.031,.025,j*.03,-i*.03,0)
   }else if(n==='progress'){
     box(g,0x132839,.64,.11,.045,0,0,0);box(g,0x75f5d0,.6,.06,.02,0,0,.03)
   }else{
     box(g,0xd99027,.46,.28,.04,0,0,0)
     box(g,0xffce51,.48,.23,.025,0,-.03,.04).rotation.x=.18
     box(g,0xffba38,.19,.05,.04,-.135,.15,0)
   }
 }
 const eyes=['Halo','Halo001'].map(n=>model.getObjectByName(n)).filter(Boolean)
 const lids=eyes.map(eye=>{
   
   // Scale around the ring centre, in face coordinates rather than the eye control axes.
   return {eye,position:eye.position.clone()}
 })
 const smile=new T.Group();bones[0].add(smile)
 for(let n=-3;n<=3;n++){
   const dot=box(smile,0x63fffa,.012,.009,.006,n*.011,.075+n*n*.0016,.157)
   dot.material.emissive.setHex(0x1cd1ce)
 }
 smile.visible=false
 const ik=(i,grip)=>{
   const arm=bones[3+i],fore=bones[5+i],hand=model.getObjectByName(i?'handR':'handL')
   const shoulder=arm.getWorldPosition(new V())
   const end=shoulder.clone().add(new V((i?1:-1)*.157,(grip-202)/170,.025))
   const adjust=(joint,goal)=>{
     const a=joint.getWorldPosition(new V()),e=hand.getWorldPosition(new V()).sub(a)
     const q=new Q().setFromUnitVectors(e.normalize(),goal.clone().sub(a).normalize())
     const parent=joint.parent.getWorldQuaternion(new Q())
     joint.quaternion.premultiply(new Q().slerp(q.multiply(parent).premultiply(parent.invert()),.6))
   }
   for(let n=0;n<3;n++){adjust(fore,end);adjust(arm,end)}
 }
 function restore(){
   if(!applied)return
   bones.forEach((b,i)=>b.quaternion.copy(base[i]))
   model.position.set(0,0,0);model.rotation.set(0,0,0)
   for(const p of Object.values(props))p.visible=false
   smile.visible=false
   for(const {eye,position} of lids){eye.scale.y=1;eye.position.copy(position)}
   applied=false
 }
 function apply(dt,state){
   const {mode:m,dir:k=1,phase=0,level=0,point=0}=state
   if(m!==last){age=0;last=m}
   clock+=dt;age+=dt;applied=true
   bones.forEach((b,i)=>base[i].copy(b.quaternion))
   const t=clock,s=sin(t*3),stride=sin(phase),walking=['walk','run','crawl'].includes(m)
   const sit=['sit','laptop','popcorn','watch','sleep','clock','rest','progress'].includes(m)
   const run=m==='run',climb=['climb','pull','hang'].includes(m),dangle=['struggle','dangle','fall'].includes(m)
   const swing=m==='struggle'?sin(t*15):sin(t*5)
   const crouch=m==='hard'?1:m==='land'?.55:0
   const compression=crouch*Math.max(0,sin(Math.min(1,age/.38)*Math.PI))
   const nod=m==='pat'?.18*sin(age*10):m==='inspect'?.45:m==='clock'?-.24:m==='sleep'?.46:m==='yawn'?-.28:0
   let y=sit?(state.ledge?-.69:-.355):m==='crawl'?-.37:m==='peek'||m==='hide'?-.81:0
   if(m==='jump')y=.06;if(m==='dance')y=.05+.05*sin(t*10)+level*.17
   if(m==='cheer')y=Math.max(0,sin(t*9))*.2
   if(walking)y+=Math.abs(stride)*.046
   const f=1-Math.exp(-dt*(walking||crouch?19:10))
   height=T.MathUtils.lerp(height,y-compression*.31,f)
   turn=T.MathUtils.lerp(turn,walking?k*1.2:climb?2.92:m==='lean'?.55*k:0,f)
   roll=T.MathUtils.lerp(roll,m==='balance'?sin(t*6)*.18:m==='lean'?.24*k:m==='dance'?.16*s:dangle?.11*swing:0,f)
   const angles=bones.map(()=>[0,0,0])
   angles[0]=[nod,m==='clock'?k*.49:m==='watch'?s*.18:0,m==='pat'?.17:m==='listen'?.33:0]
   angles[1]=[run?.23:m==='crawl'?1.12:m==='inspect'?.6:m==='sleep'?.31:m==='lift'?.33+.16*s:compression*.45,0,0]
   if(m==='crawl')angles[0][0]=-.77
   for(let i=0;i<2;i++){
     const sign=i?-1:1,side=k===sign,step=sign*stride
     let arm=0,out=0,fore=0,leg=0,knee=0
     if(walking){arm=step*.7;fore=run?-.9:-.26;out=-.47;leg=-step*(run?.85:.61);knee=Math.max(0,step)*.84}
     if(m==='crawl'){arm=-.95+step*.36;leg=-1+step*.48;knee=1.45}
     if(sit){leg=-1.51;knee=(state.ledge?1.48:1.94)+.22*sign*sin(t*3);out=-.5;arm=-.68;fore=-.27}
     if(m==='jump'||dangle||m==='slide'){leg=(m==='jump'?-.48:.32*sign*swing);knee=.44;out=m==='jump'?1.25:.5+sign*.3*swing}
     if(climb){arm=-.62;out=1.99+(m==='climb'?sign*.35*sin(t*10):0);leg=-.57+sign*.44*sin(t*10);knee=.83}
     if(['stretch','cheer','yawn'].includes(m))out=1.74+.2*s
     if(m==='reach'&&side)fore=-.36+.32*sin(t*8)
     if(m==='balance')out=.86-sign*.19*s
     if(m==='dance'){out=.8+sign*.69*s+level*.7;fore=-.76}
     if(m==='wave'&&i===0){out=1.82+.2*sin(t*14);fore=-.44}
     if(m==='push'){arm=-1.41;out=-.31}
     if((m==='point'||m==='reach')&&side){out=.94-(m==='point'?point:0);arm=-.2}
     if(['folder','laptop','popcorn','lift','progress','dust'].includes(m)){out=-.67;arm=-.69;fore=-.94+(m==='laptop'?.16*sign*sin(t*16):0)}
     if(m==='dust'&&side)arm+=.37*sin(t*12)
     if(m==='pat'){arm=-.95;fore=-.63;out=-.41}
     angles[3+i]=[arm,0,out*sign];angles[5+i]=[fore,0,0]
     angles[7+i]=[leg-compression*.84,0,0];angles[9+i]=[knee+compression*1.52,0,0]
     angles[11+i]=[0,0,0]
   }
   for(let i=0;i<bones.length;i++){
     const b=bones[i],p=b.parent.getWorldQuaternion(new Q())
     const q=new Q().setFromEuler(new T.Euler(...angles[i],'YXZ'))
     blends[i].slerp(q,f)
     b.quaternion.premultiply(blends[i].clone().multiply(p).premultiply(p.invert()))
   }
   model.position.y=height;model.rotation.set(0,turn,roll)
   if(m==='hang'||m==='pull'&&state.grip>194){ik(0,state.grip||263);ik(1,state.grip||263)}
   smile.visible=['pat','wave','cheer','dance'].includes(m)
   const blink=m==='sleep'?1:Math.max(0,1-Math.abs((t%4.73)-2.3)/.11)
   for(const {eye,position} of lids){
     eye.scale.y=1-.89*blink
     eye.position.copy(position).add(new V(0,1.444*(1-eye.scale.y),0).applyQuaternion(eye.quaternion))
   }
   const prop=props[m==='pat'?'heart':m]
   if(prop){
     prop.visible=true;prop.position.set(0,.86,.53)
     if(m==='pat')prop.position.set(.31,1.58+.15*age,.18)
     if(m==='lift')prop.position.y=.59+.13*s
     if(m==='progress'){const bar=prop.children[1];bar.scale.x=Math.max(.01,state.progress);bar.position.x=(bar.scale.x-1)*.3}
   }
 }
 return {restore,apply}
}
