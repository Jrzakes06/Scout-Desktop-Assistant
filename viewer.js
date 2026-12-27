import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const $=id=>document.getElementById(id),send=desk.send,loader=new GLTFLoader()
const show=m=>$('status').textContent=m
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio*1.5))
renderer.setSize(300,380)
const canvas=renderer.domElement
document.body.prepend(canvas)
const scene=new T.Scene(),cam=new T.OrthographicCamera(-.88,.88,1.115,-1.115,.01,30)
cam.position.set(.85,1.35,6);cam.lookAt(0,.9,0)
scene.add(new T.HemisphereLight(0xffffff,0xbcd4eb,1.65))
for(let [x,y,z,c,p] of [[3,5,4,0xfff1de,2],[-3,3,-2,0xabfff1,3]]){
let l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)}
let panel=false,down,library={},prefs=JSON.parse(localStorage.prefs||'{"Idle loop":"Breathe","Greeting":"Hello","Mouse click":"Bounce"}')
import {attention} from './attention.js'
import {hatGame} from './hat.js'
import {poses} from './poses.js'
let extended=false,layer,config={},motion={mode:'idle'},suspend=false,mouseAt,patTime=0,game,gaze,pending
$('life').onclick=()=>send('life')

let mixer,model,action,ref,rig
const read=name=>fetch(name+'.glb').then(r=>r.arrayBuffer())
function validate(j){
const parent=(g,i)=>g.nodes.find(n=>n.children?.includes(i))?.name
const finger=n=>/^(index|middle|ring|pinky|thumb)\./.test(n)
const full=j.nodes.some(n=>finger(n.name))
const required=full?rig:rig.filter(n=>!finger(n))
for(let name of required){
let i=j.nodes.findIndex(n=>n.name===name),k=ref.nodes.findIndex(n=>n.name===name)
if(i<0||j.nodes.filter(n=>n.name===name).length!==1)throw Error('Missing or duplicate bone · '+name)
if(parent(j,i)!==parent(ref,k))throw Error('Different parent · '+name)
for(let [key,f] of Object.entries({translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]})){
let a=j.nodes[i][key]||f,b=ref.nodes[k][key]||f
if(j.nodes[i].matrix||!a.every((x,h)=>Math.abs(x-b[h])<.002)&&!(key==='rotation'&&a.every((x,h)=>Math.abs(x+b[h])<.002)))throw Error('Different rest pose · '+name)
}}
}
async function decode(data){
const view=new DataView(data)
if(view.getUint32(0,true)!==0x46546c67)throw Error('Choose a binary GLB file.')
let j=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,view.getUint32(12,true))))
validate(j)
if(!j.animations?.length)throw Error('No animation found. Export an active action.')
if(j.buffers.some(b=>b.uri)||j.images?.some(b=>b.uri))throw Error('Use a self-contained GLB.')
let gl=await loader.parseAsync(data,'')
let clips=gl.animations.map((c,i)=>{
let tracks=c.tracks.filter((t,h)=>rig.includes(j.nodes[j.animations[i].channels[h]?.target.node]?.name)&&/\.(position|quaternion|scale)$/.test(t.name))
if(!tracks.length||!(c.duration>0)||!tracks.every(t=>t.validate()&&t.values.every(Number.isFinite)&&model.getObjectByName(t.name.split('.')[0])))throw Error('Invalid or empty bone animation.')
return new T.AnimationClip(c.name,c.duration,tracks)
})
return clips
}
function play(n,loop=false){
if(!library[n])return
let next=mixer.clipAction(library[n])
if(action&&action!==next)action.fadeOut(.18)
next.reset().setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1)
next.clampWhenFinished=true
if(next!==action)next.fadeIn(.18);next.play();action=next
}
function ui(){
$('list').replaceChildren();$('slots').replaceChildren()
for(let [name,c] of Object.entries(library)){
let b=document.createElement('button'),i=document.createElement('i')
i.textContent=c.duration.toFixed(2)+' s    ▶'
if(!['Hello','Bounce','Breathe','Finger Curl'].includes(name)){
let remove=document.createElement('i');remove.textContent=' ×';remove.title='Remove clip';remove.style.marginLeft='16px'
remove.onclick=e=>{e.stopPropagation()
if(Object.values(prefs).includes(name)){show('Assign another clip before removing this one.');return}
if(remove.textContent!=='Delete?'){remove.textContent='Delete?';return}
let saved=JSON.parse(localStorage.clips);delete saved[name];localStorage.clips=JSON.stringify(saved)
play(prefs['Idle loop'],true);mixer.uncacheClip(library[name]);delete library[name];ui();show('Removed '+name)}
b.append(remove)}
b.append(i,name);b.onclick=()=>{play(name,true);for(let x of $('list').children)x.classList.toggle('active',x===b);show('Looping preview · '+name)}
$('list').append(b)}
for(let key in prefs){
let l=document.createElement('label'),s=document.createElement('select')
for(let n in library)s.add(new Option(n,n))
s.value=prefs[key]
s.onchange=()=>{prefs[key]=s.value;localStorage.prefs=JSON.stringify(prefs);play(s.value,true);show('Saved · '+key+' → '+s.value);for(let b of $('list').children)b.classList.remove('active')}
l.append(key.toUpperCase(),s);$('slots').append(l)}
}
async function add(data,name){
let clips=await decode(data),newItems={}
for(let c of clips){
let base=name.slice(0,28)+(clips.length>1?' / '+c.name.slice(0,18):''),n=base,h=2
while(n in library||n in newItems)n=base+' '+h++
newItems[n]=c}
let saved=JSON.parse(localStorage.clips||'{}')
for(let n in newItems)saved[n]=T.AnimationClip.toJSON(newItems[n])
localStorage.clips=JSON.stringify(saved)
Object.assign(library,newItems);ui();$('list').lastChild.click();$('list').scrollTop=$('list').scrollHeight
show('Scout rig verified · Added '+clips.length+' clip(s)')
}
$('pick').onchange=async e=>{
let f=e.target.files[0];if(!f)return
try{if(f.size>32000000)throw Error('Export the armature only (32 MB maximum).')
await add(await f.arrayBuffer(),f.name.replace(/\.glb$/i,''))}catch(err){show('Import failed · '+err.message.slice(0,95))}
e.target.value=''}
$('add').onclick=()=>$('pick').click()
for(let k of ['quit','template'])$(k).onclick=()=>send(k)
$('gear').onclick=()=>send('panel',true)
$('done').onclick=()=>send('panel',false)
desk.receive((k,on)=>{
if(k==='hit'){mouseAt=on;return}
if(k==='away'){pass=true;mouseAt=null;return}
if(k==='config'){config=on;if(on.privacy||!on.mouse)gaze?.input(null);return}
if(k==='motion'){motion=on;return}
if(k==='suspend'){suspend=on;return}
if(k==='greet'){play(prefs.Greeting);return}
if(k==='begin'){if(extended){extended=false;cam.clearViewOffset();renderer.setSize(300,380)}layer?.restore();gaze.restore();mixer.stopAllAction();action=null;game.begin(on);return}
if(k==='up'){game.release();return}
if(k==='aim'){game.move(...on);return}
if(k==='look'){if(config.mouse===false&&!on.click)return;pending=on;gaze?.input(on);return}
if(extended){extended=false;cam.clearViewOffset();renderer.setSize(300,380)}game?.end(true);$('gear').hidden=false;pass=false;panel=on;document.body.classList.toggle('open',on);canvas.style.top=on?'70px':'0'
if(!on)play(prefs['Idle loop'],true)
else show('Select a clip to preview it on Scout.')})
canvas.oncontextmenu=e=>{e.preventDefault();send('panel',true)}
canvas.onpointerdown=e=>{if(e.button||panel||game?.active)return;
if(!config.pause&&config.hat!==false&&game?.hit(e.clientX,e.clientY)){
 canvas.setPointerCapture(e.pointerId);$('gear').hidden=true;pass=false;game.start(e);return
}
down=e;canvas.setPointerCapture(e.pointerId);if(config.drag!==false&&!config.pause)send('drag',true)}
canvas.onlostpointercapture=canvas.onpointerup=e=>{if(game?.active){if(e.type==='pointerup'&&e.button===0)game.release();return}if(!down)return;if(config.drag!==false&&!config.pause)send('drag',false);if(Math.hypot(e.screenX-down.screenX,e.screenY-down.screenY)<5){if(e.clientY<130&&config.pat)send('pat');if(config.clicks!==false)gaze?.input({x:e.clientX,y:e.clientY,click:true});play(prefs['Mouse click'])};down=null}
let pass=false
window.onmousemove=e=>{
if(panel||down||game?.active)return
mouseAt={x:e.clientX,y:e.clientY}
if(!pass&&performance.now()-patTime>1800){
 if(e.clientY<116&&Math.abs(e.movementX)>2){send('pat');patTime=performance.now()}
 else if(e.clientY>140){send('hover');patTime=performance.now()}
}
}
async function run(){
let gl=await loader.parseAsync(await read('Scout'),'')
ref=gl.parser.json;rig=ref.skins[0].joints.map(i=>ref.nodes[i].name)
console.log('rig '+rig.length)
model=gl.scene;scene.add(model)
model.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
game=hatGame(model,scene,cam,renderer,(k,v)=>{if(k==='home'){$('gear').hidden=false;play(prefs['Idle loop'],true)}send(k,v)})
window.addEventListener('pointerup',e=>{if(e.button===0)game.release()})
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&game.active)game.end()})
layer=poses(model);gaze=attention(model,cam)
if(pending)gaze.input(pending)
mixer=new T.AnimationMixer(model)
mixer.addEventListener('finished',e=>{if(e.action===action)play(prefs['Idle loop'],true)})
for(let n of ['Breathe','Hello','Bounce','Finger Curl'])library[n]=(await decode(await read(n)))[0]
for(let [n,c] of Object.entries(JSON.parse(localStorage.clips||'{}')))library[n]=T.AnimationClip.parse(c)
ui();play(prefs.Greeting)
let last=performance.now()
const pixel=new Uint8Array(4),glctx=renderer.getContext()
function frame(){
 const t=performance.now(),dt=Math.min(.12,(t-last)/1000);last=t
 setTimeout(frame,suspend?400:config.pause&&!panel?150:motion.mode==='sleep'&&!game.active&&!panel?80:32)
 if(suspend)return
 game.restore();layer.restore();gaze.restore()
 const more=!!(motion.ledge&&!panel&&!game.active&&['sit','laptop','popcorn','watch','sleep','clock','rest','progress'].includes(motion.mode))
 if(more!==extended){
   extended=more;renderer.setSize(300,more?500:380)
   if(more)cam.setViewOffset(300,380,0,0,300,500);else cam.clearViewOffset()
   send('extend',more)
 }
 if(!config.pause||panel)mixer.update(dt)
 gaze.update(dt,panel||!!down||game.active||config.pause)
 if(!game.active&&!panel&&!config.pause&&!location.search.includes('test=1'))layer.apply(dt,motion)
 game.update(dt);renderer.render(scene,cam)
 if(motion.mask&&!panel&&!game.active&&!config.pause){
   const b=motion.mask
   renderer.setScissor(b.x,380-b.y-b.height,b.width,b.height)
   renderer.setScissorTest(true);renderer.clear();renderer.setScissorTest(false)
 }
 if(mouseAt&&!panel&&!game.active&&!down){
   const {x,y}=mouseAt,r=renderer.getPixelRatio()
   let v=x<0||y<0||x>=300||y>=(extended?500:380)
   if(!v){
     glctx.readPixels(Math.floor(x*r),canvas.height-1-Math.floor(y*r),1,1,glctx.RGBA,glctx.UNSIGNED_BYTE,pixel)
     v=pixel[3]<15&&!(x>248&&x<292&&y>7&&y<48)
   }
   if(v!==pass){pass=v;send('pass',v)}
 }
}
frame()
if(location.search.includes('test=1')){
for(const mode of ['walk','run','sit','crawl','sleep','laptop','pat','point','progress','hang','slide','jump','dangle','dust','cheer']){
 layer.apply(.04,{mode,phase:1,dir:1,grip:260,progress:.6});renderer.render(scene,cam)
 model.traverse(b=>{if(!b.matrixWorld.elements.every(Number.isFinite))throw Error('Pose failed '+mode+' '+b.name)})
 layer.restore()
}
console.log('Layer checks passed')
console.log('Cap pieces '+game.cap.children.length)
if(!game.hit(150,70)||game.hit(150,190))throw Error('Hat hit test failed')
await new Promise(r=>setTimeout(r,380));send('mouse',true)
await new Promise(r=>setTimeout(r,350))
console.log('Grab '+game.state)
if(game.state!=='held')throw Error('No grab')
game.move(innerWidth*.5,150);await new Promise(r=>setTimeout(r,80));game.move(innerWidth*.5+85,130)
game.restore();game.update(.04);renderer.render(scene,cam)
send('mouse',false);await new Promise(r=>setTimeout(r,180))
if(game.state!=='flight')throw Error('No throw')
let stages=new Set()
for(let i=0;i<600&&game.active;i++){stages.add(game.state);game.restore();game.update(.016)}
console.log('Throw '+[...stages]+' restored '+game.cap.parent.name)
if(game.active||game.cap.parent.name!=='head'||!stages.has('pickup'))throw Error('Retrieval failed')
gaze.restore();gaze.update(.03,true);mixer.stopAllAction();action=null
const head=model.getObjectByName('head'),q=head.quaternion.clone()
function probe(x,y,click=false){
gaze.input({x,y,click})
for(let i=0;i<30;i++){gaze.restore();gaze.update(.033,false)}
let result=head.quaternion.clone()
gaze.restore()
if(q.angleTo(head.quaternion)>.001)throw Error('Pose drift')
return new T.Euler().setFromQuaternion(result.multiply(q.clone().invert()),'YXZ')
}
const left=probe(0,40),right=probe(295,145),far=probe(-1200,400),clicked=probe(-1200,820,true)
console.log('Tracking yaw left/right/far/click, click pitch '+[left.y,right.y,far.y,clicked.y,clicked.x])
if(!(left.y<-.2&&right.y>.3&&Math.abs(far.y)<.01&&clicked.y<-.18&&clicked.x>.04))throw Error('Look failed')
gaze.update(.03,true)
send('panel',true)
const fingers=[]
model.traverse(o=>{if(o.isSkinnedMesh&&/^(Digit|Thumb)/.test(o.name)) fingers.push(o)})
function sample(){
model.updateMatrixWorld(true)
return fingers.map(o=>Array.from({length:o.geometry.attributes.position.count},(_,i)=>o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld)))
}
mixer.stopAllAction();action=null
let rest=sample()
await add(await read('Finger Curl'),'Finger test')
mixer.update(1.45)
let moved=sample().map((vs,i)=>Math.max(...vs.map((v,h)=>v.distanceTo(rest[i][h]))))
console.log('Moving digit meshes '+moved.filter(x=>x>.002).length+' min displacement '+Math.min(...moved))
if(moved.length!==18||Math.min(...moved)<.002)throw Error('Finger skin failed')
let broken=structuredClone(ref)
broken.nodes.find(n=>n.name==='index.01.L').name='Missing'
let bad=false;try{validate(broken)}catch{bad=true}
if(!bad)throw Error('Partial rig accepted')
console.log('Partial hand rejected')
await add(await read('Hello'),'Round trip')
let s=$('slots').lastChild.lastChild;s.value='Round trip';s.onchange()
let j=structuredClone(ref);j.nodes[ref.skins[0].joints[0]].name='Other'
let rejected=false;try{validate(j)}catch{rejected=true}
setTimeout(()=>send('result',JSON.stringify({hand:model.getObjectByName("handL").getWorldPosition(new T.Vector3()),rejected,prefs,clips:Object.keys(library),time:action.time,draws:renderer.info.render.calls})),1450)
}}
run().catch(e=>{console.error(e.stack);send('panel',true);setTimeout(()=>show(e.message),300)})






