const {app,screen,BrowserWindow,ipcMain,globalShortcut,powerMonitor}=require('electron')
const fs=require('fs'),path=require('path'),{spawn}=require('child_process')
const {World,defaults,category}=require('./world')
const lines=(p,fn)=>require('readline').createInterface({input:p.stdout}).on('line',fn)
module.exports=function(win,send,api){
 const file=path.join(app.getPath('userData'),'habitat.json')
 let o={...defaults}
 try{Object.assign(o,JSON.parse(fs.readFileSync(file)))}catch{}
 const w=new World(api.pos(),o)
 let env={},settings,sensor,clicks,hidden=false,quiet=false,drag,last=Date.now(),lastIdle=0,prev='',lastState='',lastMap=0,activity=0,lastActive='',nextEvent=0,muted=false
 const child=(name,args=[])=>{
   const p=spawn(path.join(__dirname,name),args,{windowsHide:true,stdio:['pipe','pipe','ignore']})
   p.on('error',()=>{});return p
 }
 const rect=([x,y,r,b])=>screen.screenToDipRect(null,{x,y,width:r-x,height:b-y})
 const exclusions=()=>o.exclude.split(/[,;\n]/).map(n=>n.trim().replace(/\.exe$/i,'')).filter(Boolean)
 function ingest(j){
   if(j.kind==='windows'){
     let old=env.windows
     env.windows=j.windows.map(b=>({...b,...rect(b.rect)}))
     env.task=j.task.map(rect);env.block=j.block;env.active=j.active
     if(old&&o.contexts&&w.time>nextEvent&&env.windows.some(b=>!old.some(q=>q.app===b.app))){
       w.react('wave',1.8);nextEvent=w.time+8
     }
     if(j.active!==lastActive){lastActive=j.active;activity=Date.now()}
   }
   if(j.kind==='icons'){
     if(env.icons&&j.icons.length>env.icons.length)w.react('inspect')
     env.icons=j.icons.map(rect)
   }
   if(j.kind==='buttons'){env.buttons=j.buttons.map(rect);env.start=j.start&&rect(j.start)}
   if(j.kind==='folder')w.react('folder');if(j.kind==='empty')w.react('cheer')
   if(j.kind==='selection'&&env.windows?.some(b=>b.active&&b.id===j.id)){
     const b=j.selection&&rect(j.selection)
     if(b&&JSON.stringify(b)!==JSON.stringify(env.selected)){
       w.dir=b.x>w.x?1:-1;w.point=Math.atan2(b.y-w.y+235,Math.abs(b.x-w.x)||1);w.react('point')
     }else if(j.visit)w.react('folder')
     env.selected=b
   }
   if(j.kind==='progress'){env.progress=j.value;env.progressAt=Date.now();w.react('progress',2)}
   if(j.kind==='audio'){env.level=j.level;if(j.level>.24&&Date.now()-(env.sound||0)>16000){env.sound=Date.now();w.react('listen',1.3)}}
 }
 function stop(){w.platforms=[];sensor?.kill();clicks?.kill();sensor=clicks=null;env={}}
 function setup(){
   stop()
   if(o.pause||hidden)return
   if(!o.privacy){
     const p=sensor=child('Surfaces.exe',[+o.icons,+o.task,+o.explorer,+o.audio,...exclusions()].map(String))
     lines(p,l=>{if(sensor===p)try{ingest(JSON.parse(l))}catch{}})
     listen()
   }
 }
 function listen(){
   if(clicks||o.privacy||o.pause||hidden||(!o.clicks&&!o.hat))return
   const p=clicks=child('ScoutClicks.exe')
   lines(p,l=>{
     if(p!==clicks||quiet)return
     if(l==='up'){api.up();return}
     if(o.clicks&&l!=='ready'){let [x,y]=l.split(' ').map(Number);if(Number.isFinite(x+y))api.look(screen.screenToDipPoint({x,y}),true)}
   })
 }
 function push(){send('config',o);settings?.webContents.send('desk','config',o)}
 function reset(){
   const a=screen.getPrimaryDisplay().workArea
   api.cancel();drag=null;w.reset({x:a.x+a.width-320,y:a.y+a.height-343});place();api.save()
 }
 function hide(v){
   hidden=v;api.cancel();setup();visible()
 }
 function visible(){
   const off=hidden||quiet
   if(off&&win.isVisible())win.hide()
   if(!off&&!win.isVisible())win.showInactive()
   if(muted!==off){muted=off;send('suspend',off)}
 }
 function controls(){
   if(settings){settings.show();return}
   settings=new BrowserWindow({width:792,height:745,minWidth:680,minHeight:560,title:'Scout • Desktop life',backgroundColor:'#101d24',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js')}})
   settings.on('closed',()=>settings=null)
   settings.webContents.setWindowOpenHandler(()=>({action:'deny'}));settings.webContents.on('will-navigate',e=>e.preventDefault())
   settings.loadFile('life.html');settings.webContents.on('did-finish-load',push)
 }
 function place(){
   const p={x:Math.round(w.x-150),y:Math.round(w.y-343-(w.jump||0))}
   if(p.x!==api.pos().x||p.y!==api.pos().y)api.place(p)
 }
 function tick(){
   if(win.isDestroyed())return
   const now=Date.now(),dt=Math.min(.07,(now-last)/1000);last=now
   const a=screen.getDisplayNearestPoint({x:Math.round(w.x),y:Math.round(w.y-110)})
   const work={...a.workArea},b=a.bounds
   for(const bar of env.task||[]){
     if(bar.width>b.width*.5&&Math.abs(bar.x-b.x)<10&&bar.y>b.y+b.height*.75&&bar.y<b.y+b.height-5)
       work.height=Math.min(work.height,bar.y-work.y)
   }
   const windows=env.windows||[],active=windows.find(x=>x.active)
   quiet=!api.busy()&&!drag&&!o.pause&&(env.block||o.fullscreen==='Hide'&&active&&!active.max&&active.x<=b.x+1&&active.y<=b.y+1&&active.x+active.width>=b.x+b.width-1&&active.y+active.height>=b.y+b.height-1)||false
   if(quiet&&clicks){clicks.kill();clicks=null}else if(!quiet&&!clicks)listen()
   visible()
   const local=r=>r.x>=work.x&&r.x<work.x+work.width&&r.y>=b.y&&r.y<b.y+b.height
   const icons=(env.icons||[]).filter(r=>local(r)&&!windows.some(v=>v.x<r.x+r.width&&v.x+v.width>r.x&&v.y<r.y+r.height&&v.y+v.height>r.y))
   const cursor=o.privacy||hidden||o.pause||!o.mouse?{x:-50000,y:-50000}:screen.getCursorScreenPoint()
   const idle=o.privacy||hidden||o.pause?0:powerMonitor.getSystemIdleTime()
   const c={area:work,windows,icons,buttons:(env.buttons||[]).filter(local),start:env.start,active:env.active||'',cursor,idle}
   if(settings&&now-lastMap>260){
     lastMap=now
     settings.webContents.send('desk','map',{area:work,platforms:w.platforms||[],icons,windows,buttons:c.buttons,task:env.task||[],x:w.x,y:w.y,goal:w.goal||w.air,mode:w.mode,active:c.active,energy:w.energy,mood:w.mood,monitors:screen.getAllDisplays().length,quiet,hidden})
   }
   if(hidden||quiet||api.busy()||o.pause)return
   if(instantReturn(lastIdle,idle)&&o.rest){w.goal=null;w.set('idle',2.5);send('greet')}
   lastIdle=idle
   if(drag){
     const p=api.pos(),dx=p.x+150-w.x,dy=p.y+343-w.y
     w.vx=.6*w.vx+.4*dx/dt;w.vy=.6*w.vy+.4*dy/dt;w.x=p.x+150;w.y=p.y+343
     if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true
     if(drag.moved)w.mode=Math.hypot(w.vx,w.vy)>380?'struggle':'dangle'
   }else{
     if(o.auto&&o.contexts&&category(c.active)==='game'&&!w.goal&&!w.air&&w.support&&Math.abs(w.x-work.x-work.width/2)<work.width*.32)
       w.plan(w.platforms?.at(-1),work.x+work.width-130,'cheer')
     if(o.mouse&&o.auto&&o.chase&&!w.goal&&!w.air&&w.support&&Math.abs(cursor.x-w.x)<64&&Math.abs(cursor.y-w.y+159)<90){
       if(!w.hover)w.hover=now
       if(now-w.hover>3600){w.plan(w.support,w.x+(cursor.x>w.x?-170:170),'watch');w.hover=0}
     }else w.hover=0
     w.jump=0;w.step(dt,c);place()
   }
   const mask=w.mode==='hide'?icons.find(b=>Math.abs(b.x+b.width/2-w.x)<60&&Math.abs(b.y+b.height-w.y)<210):null
   const data={mask:mask?{x:mask.x-api.pos().x,y:mask.y-api.pos().y,width:mask.width,height:mask.height}:null,grip:w.grip||0,ledge:!!w.support?.id,mode:w.mode,dir:w.dir,phase:w.phase,point:w.point||0,level:env.level||0,progress:env.progress||0,night:new Date().getHours()<6||new Date().getHours()>21}
   const hash=JSON.stringify(data)
   if(hash!==lastState){send('motion',data);lastState=hash}
 }
 function instantReturn(a,b){return a>60&&b<2}
 function set(k,v){
   if(!(k in defaults)||typeof defaults[k]!==typeof v)return
   o[k]=v;fs.writeFileSync(file,JSON.stringify(o))
   if(['privacy','pause','icons','task','explorer','audio','exclude','clicks','hat'].includes(k))setup()
   if(k==='pause'||k==='privacy'||k==='auto'||k==='gravity'){api.cancel();drag=null;w.reset(api.pos());lastState='';send('motion',{mode:'idle',dir:1,phase:0})}
   push()
 }
 ipcMain.on('desk',(e,k,v)=>{
   if(k==='life')controls()
   if(k==='reset'){if(hidden)hide(false);reset()}
   if(k==='toggle')hide(!hidden)
   if(k==='set'&&e.sender===settings?.webContents)set(v[0],v[1])
   if(k==='pat'&&o.pat&&!o.pause&&!w.air){w.goal=null;w.route=[];w.set('pat',1.4);w.mood=Math.min(1,w.mood+.15)}
   if(k==='hover'&&o.pat&&w.mode==='idle')w.react('watch',1)
   if(k==='demo'&&!api.busy()&&!o.pause){
     w.route=[];w.after=null;w.next=w.time+7
     if(v==='walk'||v==='run'||v==='crawl'){
       const s=w.support;if(s){const dir=w.x<(s.l+s.r)/2?1:-1;w.go(s,w.x+dir*(v==='walk'?185:450),'watch');w.goal.crawl=v==='crawl'}return
     }
     if(v==='visit'){const s=w.platforms?.find(p=>p.id);if(s)w.plan(s,s.l+55,'sit')}
     else if(v==='floor'&&w.platforms)w.plan(w.platforms.at(-1),w.x,'sit')
     else if(typeof v==='string'){w.goal=null;w.set(v,5)}
   }
 })
 win.webContents.on('did-finish-load',()=>{push();lastState=''})
 const timer=setInterval(()=>{if((hidden||o.pause||quiet)&&Date.now()-last<300)return;tick()},33)
 for(const [key,fn] of Object.entries({H:()=>hide(!hidden),R:()=>{hide(false);reset()},P:()=>set('pause',!o.pause),L:controls}))
   globalShortcut.register('Control+Alt+Shift+'+key,fn)
 app.on('before-quit',()=>{clearInterval(timer);stop();globalShortcut.unregisterAll()})
 setup()
 return {o,blocked:()=>hidden||quiet||o.pause||o.privacy,resetAt:()=>w.reset(api.pos()),grab(v){
   if(v)drag={moved:false}
   else if(drag){
     if(drag.moved){
       const vx=w.vx,vy=w.vy;w.reset(api.pos());w.vx=Math.max(-450,Math.min(450,vx));w.vy=Math.max(-450,Math.min(450,vy))
     }
     drag=null
   }
 }}
}
