// Screen-space simulation. All coordinates are Windows logical pixels at the soles.
const clip=(x,a,b)=>Math.max(a,Math.min(x,b)),rand=a=>a[Math.floor(Math.random()*a.length)]
const defaults={privacy:false,pause:false,auto:55,speed:105,frequency:48,affection:65,personality:'Curious',fullscreen:'Hide',exclude:'',debug:false,windows:true,icons:true,task:true,explorer:true,mouse:true,clicks:true,pat:true,drag:true,hat:true,chase:true,rest:true,contexts:true,audio:false,gravity:true}
function category(name){
 if(/chrome|firefox|msedge|opera|brave|vivaldi/i.test(name))return 'browser'
 if(/spotify|music|foobar|winamp/i.test(name))return 'music'
 if(/vlc|mpv|video|potplayer/i.test(name))return 'video'
 if(/game|minecraft|fortnite|valorant|roblox|unreal|steam|unity|dota|overwatch/i.test(name))return 'game'
 if(/excel|winword|code|notepad|powerpnt|blender|outlook|studio|writer|obsidian/i.test(name))return 'work'
 return 'other'
}
function surfaces(windows,a,enabled=true){
 const out=[],bottom=a.y+a.height
 if(enabled)for(let i=0;i<windows.length;i++){
   const w=windows[i],y=w.y
   if(y<a.y+302||y>bottom-8||w.max)continue
   let segments=[[Math.max(a.x+94,w.x+26),Math.min(a.x+a.width-94,w.x+w.width-26)]]
   for(const v of windows.slice(0,i)){
     if(v.y>y+2||v.y+v.height<y-28)continue
     segments=segments.flatMap(([l,r])=>[[l,Math.min(r,v.x-30)],[Math.max(l,v.x+v.width+30),r]]).filter(([l,r])=>r-l>5)
   }
   for(const [l,r] of segments)if(r>l)out.push({id:w.id,l,r,y,w:{...w}})
 }
 out.push({id:0,l:a.x+105,r:a.x+a.width-105,y:bottom})
 return out
}
class World {
 constructor(p,opts){
   this.o=opts;this.history=[];this.energy=.8;this.curiosity=.7;this.mood=.7;this.time=0;this.dir=1;this.reset(p)
 }
 reset(p){
   this.x=p.x+150;this.y=p.y+343;this.vx=this.vy=0;this.support=null;this.goal=null;this.route=[];this.mode='idle';this.until=0;this.next=this.time+6;this.air=null;this.after=null;this.home={x:this.x,y:this.y};this.jump=0;this.phase=0
 }
 set(mode,duration=2){this.mode=mode;this.until=this.time+duration;this.history=[mode,...this.history].slice(0,5)}
 react(mode,duration=2){
   if(this.air||this.goal||this.time<this.until||this.o.pause)return
   this.set(mode,duration)
 }
 ride(s){this.support=s;this.y=s.y;this.vy=0}
 go(s,x,end='sit'){
   if(!s)return
   this.goal={id:s.id,x:clip(x,s.l,s.r),end,started:this.time}
   this.until=0
 }
 plan(s,x,end){
   if(!s)return
   this.route=[]
   // Shortest chain of reachable ledges, with climbing as the high-cost fallback.
   const start=this.support
   if(!start||s.id===start.id)return this.go(s,x,end)
   const q=[start],prev=new Map([[start,null]])
   while(q.length){
     const u=q.shift()
     for(const v of this.platforms){
       if(prev.has(v)||Math.max(v.l-u.r,u.l-v.r)>212||u.y-v.y>205)continue
       prev.set(v,u);q.push(v)
     }
   }
   if(prev.has(s)){
     for(let v=s;v!==start;v=prev.get(v))this.route.unshift({s:v,x:v===s?x:clip(x,v.l,v.r),end:v===s?end:'idle'})
     const g=this.route.shift();this.go(g.s,g.x,g.end)
   }else this.go(s,x,end)
 }
 choose(c){
   const o=this.o,h=new Date().getHours(),night=h>=22||h<6,kind=category(c.active)
   const floor=this.platforms.at(-1),ledges=this.platforms.filter(s=>s.id),s=this.support||floor
   const options=[]
   const add=(name,w,fn)=>{if(w>0)options.push({name,w:w*(this.history.includes(name)?.23:1),fn:fn||(()=>this.set(name,3+Math.random()*4))})}
   add('walk',3,()=>this.plan(s,lerp(s.l,s.r,Math.random()),'watch'))
   add('sit',2);add('stretch',1)
   if(o.rest){add('sleep',night?3:Math.max(0,1-this.energy),()=>this.set('sleep',18));add('yawn',night?2:.4)}
   if(ledges.length){
     const v=ledges.find(t=>t.w.active)||rand(ledges)
     add('visit',5*this.curiosity+(o.personality==='Curious'?2:0),()=>this.plan(v,v.l+(v.r-v.l)*.35,v.w.folder&&o.explorer?rand(['folder','sit','peek']):'sit'))
   }
   if(o.task){
     const b=rand(c.buttons)
     add('balance',1.8,()=>this.plan(floor,b?b.x+b.width/2:floor.r-20,b?'balance':'clock'))
     add('start',1,()=>this.plan(floor,c.start?c.start.x+12:floor.l,'sit'))
     if(!s.id){add('crawl',1,()=>{this.go(s,this.x+this.dir*160,'sit');this.goal.crawl=true});add('peek',1)}
     if(b&&!s.id&&Math.abs(b.x-this.x)<350)add('hop',2,()=>this.launch(floor,clip(b.x+b.width/2,floor.l,floor.r),'balance'))
   }
   if(c.icons.length&&o.icons&&!s.id){
     const b=rand(c.icons.filter(b=>Math.abs(b.y+b.height-this.y)<290))
     if(b)add('inspect',3,()=>this.plan(floor,b.x+b.width/2,rand(['dust','lift','lean','inspect','hide'])))
   }
   if(o.chase&&o.mouse&&Math.abs(c.cursor.x-this.x)<520&&Math.abs(c.cursor.y-this.y)<330)
     add('reach',o.affection/35,()=>this.plan(s,c.cursor.x-65*this.dir,'reach'))
   if(o.contexts){
     const contextual={music:'dance',browser:'watch',video:'popcorn',work:'laptop',game:'cheer'}[kind]
     if(contextual)add(contextual,5)
   }
   add('wave',o.affection/38*(.45+this.mood)+(o.personality==='Playful'?1.5:0))
   add('home',1,()=>{const home=this.platforms.find(p=>this.home.x>=p.l&&this.home.x<=p.r&&Math.abs(p.y-this.home.y)<35);this.plan(home||floor,this.home.x,'rest')})
   let pick=Math.random()*options.reduce((a,b)=>a+b.w,0)
   for(const option of options)if((pick-=option.w)<=0){option.fn();break}
   this.next=this.time+(o.personality==='Quiet'?12:0)+(3+(100-o.frequency)*.25)*(.7+Math.random()*.7)*55/Math.max(10,o.auto)
 }
 launch(s,x,end){
   const dy=s.y-this.y,d=Math.abs(x-this.x)
   const climb=dy< -245,slide=dy>230&&this.support?.id
   const duration=climb||slide?.9+Math.abs(dy)/390:Math.max(.55,Math.sqrt(Math.abs(dy)/560),d/470)
   this.air={id:s.id,x,end,t:0,duration,fromX:this.x,fromY:this.y,climb,slide}
   this.goal=null;this.support=null;this.vx=0
 }
 step(dt,c){
   const o=this.o,a=c.area;this.time+=dt
   this.platforms=surfaces(c.windows,a,o.windows)
   const floor=this.platforms.at(-1),now=this.time
   this.x=clip(this.x,floor.l-15,floor.r+15);this.y=clip(this.y,a.y+297,floor.y)
   const find=(id,x)=>this.platforms.filter(s=>s.id===id).sort((a,b)=>Math.abs(clip(x,a.l,a.r)-x)-Math.abs(clip(x,b.l,b.r)-x))[0]
   if(this.support){
     const old=this.support,s=find(old.id,this.x)
     if(!s||old.id&&Math.abs(this.x-clip(this.x,s.l,s.r))>150){this.support=this.goal=null;this.until=0;this.route=[]}
     else{
       const dx=old.id?s.w.x-old.w.x:0,dy=s.y-old.y
       if(Math.abs(dx)+Math.abs(dy)>105){this.set('balance',1.2);this.vx=clip(dx*2,-190,190)}
       else if(dx||dy)this.set('push',.45)
       if(old.id&&(Math.abs(dx)>250||Math.abs(dy)>180)){this.support=null;this.goal=null;this.route=[];this.mode='fall';return}
       this.x=clip(this.x+dx,s.l,s.r);this.ride(s)
       if(this.goal?.id===s.id)this.goal.x+=dx
     }
   }
   if(this.air){
     const j=this.air,s=find(j.id,j.x)
     if(!s){this.air=null;this.route=[];this.vy=0;return}
     const t=clip((j.t+=dt)/j.duration,0,1),tx=clip(j.x,s.l,s.r)
     this.dir=Math.sign(tx-j.fromX)||this.dir
     this.x=lerp(j.fromX,tx,t)
     if(j.climb||j.slide){
       this.mode=j.slide?'slide':t<.44?'climb':t<.62?'hang':'pull'
       const grip=s.y+Math.min(263,j.fromY-s.y)
       const u=j.slide?t:t<.44?t/.44:Math.max(0,(t-.62)/.38)
       this.y=j.slide?lerp(j.fromY,s.y,u*u*(3-2*u)):t<.44?lerp(j.fromY,grip,u):lerp(grip,s.y,u*u*(3-2*u))
       this.grip=this.y-s.y
     }else{
       this.mode='jump'
       const peak=Math.min(175,Math.max(0,Math.min(s.y,j.fromY)-a.y-300),.125*1450*j.duration**2)
       this.y=lerp(j.fromY,s.y,t)-4*t*(1-t)*peak
     }
     if(t===1){this.air=null;this.ride(s);this.set('land',.32);this.after=j.end}
     return
   }
   if(!this.support){
     if(!o.gravity){this.mode='idle';this.goal=null;return}
     const old=this.y;this.vy+=1530*dt;this.y+=this.vy*dt;this.mode='fall'
     this.x=clip(this.x+this.vx*dt,floor.l,floor.r);this.vx*=Math.exp(-3*dt)
     const s=this.platforms.filter(p=>this.x>=p.l&&this.x<=p.r&&old<=p.y+1&&this.y>=p.y).sort((a,b)=>a.y-b.y)[0]
     if(s||this.y>=floor.y){this.set(this.vy>630?'hard':this.vy>120?'land':'idle',.43);this.ride(s||floor);this.vx=0}
     return
   }
   this.energy=clip(this.energy+dt*(this.mode==='sleep'?.024:-.001),0,1)
   this.curiosity=clip(this.curiosity+dt*(this.goal?-.05:.009),.1,1)
   this.mood=clip(this.mood+dt*(this.mode==='pat'?.2:-.0008),0,1)
   if(!this.goal&&now>=this.until){
     if(this.route.length){const g=this.route.shift();this.go(g.s,g.x,g.end)}
     else if(this.after){this.set(this.after,4);this.after=null}
     else this.mode='idle'
   }
   if(!this.goal&&this.mode==='idle'&&o.auto){
     if(o.rest&&c.idle>240)this.set('sleep',15)
     else if(o.rest&&c.idle>105&&now>this.next){this.set('yawn',4);this.next=now+35}
     else if(now>this.next)this.choose(c)
   }
   if(this.goal&&now-this.goal.started>26){this.goal=null;this.route=[];this.set('balance',1)}
   if(!this.goal){this.vx=0;return}
   const g=this.goal,s=find(g.id,g.x),u=this.support
   if(!s){this.goal=null;this.route=[];return}
   g.x=clip(g.x,s.l,s.r)
   const target=s.id===u.id?g.x:clip(s.y<this.y?(Math.abs(s.l-this.x)<Math.abs(s.r-this.x)?s.l:s.r):g.x,u.l,u.r)
   const dx=target-this.x
   if(Math.abs(dx)<4){
     if(s.id!==u.id){
       const near=clip(this.x,s.l,s.r)
       if(Math.abs(near-g.x)>45)this.route.unshift({s,x:g.x,end:g.end})
       this.launch(s,near,g.end)
     }else{this.goal=null;this.vx=0;this.set(g.end,4)}
     return
   }
   this.dir=Math.sign(dx)
   const limit=(g.crawl?62:Math.abs(dx)>220?285:137)*o.speed/100
   const speed=this.dir*Math.min(limit,Math.sqrt(2*950*Math.abs(dx)))
   this.vx+=clip(speed-this.vx,-dt*1100,dt*1100)
   const step=Math.sign(this.vx)*Math.min(Math.abs(dx),Math.abs(this.vx*dt))
   this.x=clip(this.x+step,u.l,u.r);this.phase+=Math.abs(step)*.048
   this.mode=g.crawl?'crawl':Math.abs(this.vx)>175?'run':'walk'
   const obs=c.icons.find(b=>Math.abs(b.x+b.width/2-this.x)<42&&Math.abs(b.y+b.height-this.y)<90)
   this.jump=obs?Math.cos((obs.x+obs.width/2-this.x)/42*1.57)*48:0
 }
}
const lerp=(a,b,t)=>a+(b-a)*t
module.exports={World,defaults,category,surfaces}

