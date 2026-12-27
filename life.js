const $=id=>document.getElementById(id),send=desk.send
let cfg={}
for(let [id,name] of Object.entries({auto:'Autonomy',frequency:'Frequency',speed:'Speed',affection:'Affection',windows:'Window platforms',task:'Taskbar play',icons:'Desktop icons',explorer:'Explorer reactions',gravity:'Gravity',rest:'Rest & wake',contexts:'App reactions',audio:'Output meter',mouse:'Pointer tracking',clicks:'Click glance',pat:'Pats & hovering',drag:'Pick up',hat:'Cap chase',chase:'Chase pointer',debug:'Show collision map'})){
 const l=document.createElement('label'),control=document.createElement('input'),range=['auto','frequency','speed','affection'].includes(id)
 control.id=id;control.type=range?'range':'checkbox';l.append(name)
 if(range){control.min=id==='speed'?40:0;control.max=id==='speed'?180:100;const out=document.createElement('output');out.id=id+'Out';l.append(out);control.oninput=()=>out.value=control.value}
 l.append(control);$(range?'ranges':'toggles').append(l)
}
for(const el of document.querySelectorAll('input,select'))el.onchange=()=>send('set',[el.id,el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value])
for(const k of ['privacy','pause'])$(k).onclick=()=>send('set',[k,!cfg[k]])
for(const k of ['toggle','reset'])$(k).onclick=()=>send(k)
for(const [v,name] of Object.entries({walk:'Walk',run:'Run',crawl:'Crawl',visit:'Visit ledge',floor:'Taskbar',wave:'Wave',peek:'Peek',lift:'Lift',stretch:'Stretch',sit:'Sit',folder:'Folder',laptop:'Laptop',popcorn:'Popcorn',dance:'Dance',dust:'Dust',balance:'Balance',sleep:'Sleep'})){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>send('demo',v);$('demos').append(b)
}
desk.receive((k,d)=>{
 if(k==='config'){
   cfg=d
   for(let [id,v] of Object.entries(d)){
     const e=$(id);if(!e)continue
     if(e.type==='checkbox')e.checked=v
     else if(e.tagName==='BUTTON')e.classList.toggle('on',v)
     else{e.value=v;if($(id+'Out'))$(id+'Out').value=v}
   }
   $('map').hidden=!d.debug
   $('pause').textContent=d.pause?'Resume':'Pause'
   return
 }
 if(k!=='map')return
 $('toggle').textContent=d.hidden?'Show':'Hide'
 $('status').textContent=(d.quiet?'Excluded or fullscreen':d.hidden?'Hidden':cfg.pause?'Paused':d.mode)+'   ·   '+d.windows.length+' windows   ·   '+d.monitors+(d.monitors===1?' display':' displays')
 $('detail').textContent='Energy '+Math.round(d.energy*100)+'%   •   Mood '+Math.round(d.mood*100)+'%   •   '+d.icons.length+' exposed icons   •   '+d.buttons.length+' accessible buttons'
 if(!cfg.debug)return
 const g=$('map').getContext('2d'),a=d.area,z=Math.min(1060/a.width,430/a.height)
 g.resetTransform();g.clearRect(0,0,1100,470);g.translate(20,20);g.scale(z,z);g.translate(-a.x,-a.y);g.lineWidth=3/z
 for(const [rects,color] of [[[a],'#647f87'],[d.windows,'#3c6374'],[d.icons,'#f7c078'],[d.task,'#9097ff'],[d.buttons,'#ffe893']]){
   g.strokeStyle=color;for(const b of rects)g.strokeRect(b.x,b.y,b.width,b.height)
 }
 for(const s of d.platforms){g.fillStyle='#80eed0';g.fillRect(s.l,s.y,s.r-s.l,5/z)}
 g.fillStyle='#ff7691';g.fillRect(d.x-10/z,d.y-10/z,20/z,20/z);g.fillRect(d.x-3,d.y-246,6,246)
 if(d.goal){g.strokeStyle='#ff7691';g.beginPath();g.moveTo(d.x,d.y);g.lineTo(d.goal.x,d.platforms.find(s=>s.id===d.goal.id)?.y||d.y);g.stroke()}
})
