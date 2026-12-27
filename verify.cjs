const {World,defaults,surfaces}=require('./world'),assert=require('assert')
for(const area of [{x:0,y:0,width:1600,height:900},{x:-1280,y:-200,width:1280,height:760},{x:1920,y:100,width:1024,height:720}]){
 const w=new World({x:area.x+290,y:area.y+5},{...defaults,auto:0})
 const b={x:area.x+185,y:area.y+400,width:610,height:226,id:42}
 const c={area,windows:[b],icons:[],buttons:[],idle:0,cursor:{x:330,y:360}}
 function tick(n){for(let i=0;i<n;i++)w.step(.033,c)}
 tick(35);assert.equal(w.support.id,42)
 b.x+=26;b.y+=17;tick(2);assert.equal(w.x,area.x+466);assert.equal(w.y,b.y)
 b.width=160;tick(5);assert(w.x<=b.x+b.width)
 c.windows=[];tick(60);assert.equal(w.support.id,0)
 c.windows=[b];w.plan(w.platforms.at(-1),w.x,'idle');tick(6)
 w.plan(w.platforms[0],b.x+40,'sit');tick(160);assert.equal(w.support.id,42)
 assert(!surfaces([{...b,id:44,y:b.y-10},b],area).some(s=>s.id===42))
 c.windows=[];tick(55);area.height+=43;tick(5);assert.equal(w.y,area.y+area.height)
 w.o.auto=100
 for(let i=0;i<8000;i++){if(i%310===0)c.windows=c.windows.length?[]:[b];tick(1);assert(Number.isFinite(w.x+w.y));assert(w.x>=area.x&&w.x<=area.x+area.width)}
}
console.log('Simulated layouts, landing, ride, resize, fall, climb, occlusion, taskbar resize and 24k ticks passed')

