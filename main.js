const {app,BrowserWindow,ipcMain,screen,shell,Menu}=require('electron'),fs=require('fs'),path=require('path')
const test=process.argv.includes('--check')
app.setPath('userData',path.join(app.getPath('appData'),test?'ScoutDesktopTest':'ScoutDesktop'))
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(()=>{
let life,extended=false;let area=screen.getPrimaryDisplay().workArea
let pos={x:area.x+area.width-315,y:area.y+area.height-395}
const file=path.join(app.getPath('userData'),'position.json')
try{let p=JSON.parse(fs.readFileSync(file));if(screen.getAllDisplays().some(({workArea:a})=>p.x>=a.x&&p.y>=a.y&&p.x+220<=a.x+a.width&&p.y+343<=a.y+a.height))pos=p}catch{}
let win=new BrowserWindow({...pos,width:300,height:380,frame:false,transparent:true,alwaysOnTop:true,resizable:false,hasShadow:false,show:true,webPreferences:{backgroundThrottling:false,preload:path.join(__dirname,'preload.js')}})
let send=(...a)=>win.webContents.send('desk',...a),open=false,drag,ignored=false
function stopTestListener(){if(helper)helper.kill()};const helper=test&&require('child_process').spawn(path.join(__dirname,'ScoutClicks.exe'),[],{windowsHide:true,stdio:['pipe','pipe','ignore']})
if(test)helper.on('error',e=>console.warn(e.message))
app.on('before-quit',()=>ifHelper())
let field,held=false,deadline
function finish(dx){
 if(!field)return
 if(Number.isFinite(dx)){
   pos.x=field.x+Math.max(0,Math.min(field.width-300,dx))
   fs.writeFileSync(file,JSON.stringify(pos))
 }
 clearTimeout(deadline);field=null;life?.resetAt();held=false;ignored=false;previous=''
 win.setIgnoreMouseEvents(false);win.setBounds({...pos,width:300,height:380})
}
let previous=''
function point({x,y},click=false){
  if(life?.blocked()||field||open||drag||win.isDestroyed())return
  const [left,top]=win.getPosition()
  x-=left;y-=top
  const key=x+','+y
  if(click||key!==previous)send('look',{x,y,click})
  if(!click)previous=key
}
if(test)require('readline').createInterface({input:helper.stdout}).on('line',line=>{
  if(line==='up'){if(!test&&held)send('up');return}
  if(line==='ready'){if(test)console.log('Click listener ready');return}
  const [x,y]=line.split(' ').map(Number)
  if(Number.isFinite(x)&&Number.isFinite(y))point(screen.screenToDipPoint({x,y}),true)
})
win.webContents.on('did-finish-load',()=>{previous=''})
const watch=setInterval(()=>{if(!open&&!drag&&!field&&win.isVisible()&&!life?.blocked()){
 const p=screen.getCursorScreenPoint()
 if(!life?.blocked())point(p)
 if(!test&&!life.o.privacy&&!life.o.pause){
   const x=p.x-pos.x,y=p.y-pos.y
   if(x>=0&&x<300&&y>=0&&y<500)send('hit',{x,y})
   else if(!ignored){ignored=true;win.setIgnoreMouseEvents(true,{forward:true});send('away')}
 }
}},33)
win.on('closed',()=>{clearInterval(watch);ifHelper()})
if(!test)life=require('./habitat')(win,send,{
 pos:()=>pos,place:p=>{pos=p;if(!open&&!field)win.setPosition(p.x,p.y)},
 busy:()=>open||!!field,save:()=>fs.writeFileSync(file,JSON.stringify(pos)),
 up:()=>{if(held)send('up')},look:point,
 cancel:()=>{drag=null;if(field){finish();send('panel',false)}}
})
function panel(on){
finish()
previous=''
open=on;extended=false
let a=screen.getDisplayMatching(pos.width?pos:{...pos,width:300,height:380}).workArea
win.setIgnoreMouseEvents(false);ignored=false
win.setBounds(on?{x:a.x+Math.round((a.width-780)/2),y:a.y+Math.round((a.height-530)/2),width:780,height:530}:{...pos,width:300,height:380})
send('panel',on)
}
app.on('second-instance',()=>{win.show();panel(true)})
win.on('closed',()=>app.quit())
win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
win.webContents.on('will-navigate',e=>e.preventDefault())
ipcMain.on('desk',async(e,k,v)=>{
if(test&&k==='mouse'){
win.focus()
win.webContents.sendInputEvent({type:v?'mouseDown':'mouseUp',x:150,y:70,button:'left',clickCount:1})
}
if(k==='take'&&!open&&!field){
 const a=screen.getDisplayMatching(win.getBounds()).workArea
 extended=false;field=a;held=true;deadline=setTimeout(()=>{if(held)send('up')},90000);if(!test&&!life.o.privacy)win.setIgnoreMouseEvents(true,{forward:true})
 const p=screen.getCursorScreenPoint()
 win.setBounds(a)
 send('begin',{left:pos.x-a.x,top:pos.y-a.y,w:a.width,h:a.height,mx:test?pos.x-a.x+150:p.x-a.x,my:test?pos.y-a.y+70:p.y-a.y})
}
if(k==='toss'&&field){held=false;win.setIgnoreMouseEvents(true,{forward:true})}
if(k==='home')finish(v)
if(k==='extend'&&!field&&!open&&extended!==v){
 extended=v;win.setBounds({...pos,width:300,height:v?500:380})
}
if(k==='life'&&open)panel(false)
if(k==='panel')panel(v)
if(k==='quit')app.quit()
if(k==='template')shell.showItemInFolder(path.join(__dirname,'Scout.blend'))
if(k==='drag'&&!open){
life?.grab(v);if(v){previous='';drag={...screen.getCursorScreenPoint(),p:pos}}
else{drag=null;fs.writeFileSync(file,JSON.stringify(pos))}
}
if(!field&&k==='pass'&&!open&&!drag&&ignored!==v){ignored=v;win.setIgnoreMouseEvents(v,{forward:true})}
if(test&&k==='result'){
console.log(v)
fs.writeFileSync(path.join(process.cwd(),'check.png'),(await win.webContents.capturePage()).toPNG())
app.exit(0)
}
})
setInterval(()=>{if(!test&&held&&field){const p=screen.getCursorScreenPoint();send('aim',[p.x-field.x,p.y-field.y])}if(drag&&!open){let {x,y}=screen.getCursorScreenPoint();pos={x:drag.p.x+x-drag.x,y:drag.p.y+y-drag.y};win.setPosition(pos.x,pos.y)}},16)
win.webContents.on('console-message',e=>{if(test)console.log(e.message)})
win.loadFile('index.html',{query:{test:test?'1':'0'}})
win.webContents.on('render-process-gone',()=>{finish();app.quit()})
if(test)setTimeout(()=>app.exit(2),20000)
})



