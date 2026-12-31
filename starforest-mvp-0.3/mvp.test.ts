import {Battle,Carry} from './battle'
let n=0
function ok(v:boolean,msg:string){if(!v)throw new Error(msg)}
function test(name:string,f:()=>void){f();console.log('PASS',name);n++}
function frames(b:Battle,n:number){for(let i=0;i<n;i++)b.update(1/60)}
function target(b:Battle){
 const e=b.enemies[0]
 b.enemies=[e];e.x=1400;e.y=715;e.state='stun';e.timer=1000;e.cd=1000;e.hp=e.max=5000
 return e
}
test('three team members, manual selection and forced survival',()=>{
 const b=new Battle(undefined,{room:0})
 ok(b.hp.length===3&&b.switchTo(2)&&b.hero===2,'wind unavailable')
 frames(b,9);b.take(100);ok(b.hero===0&&b.hp[0]===100,'failed to rescue to next living archer')
 ok(b.swaps===1&&b.recalls===0,'forced recall')
})
test('two taps and a charged poison shot stack five, recall detonates once',()=>{
 const b=new Battle(undefined,{room:0,equipment:[['poison'],[],[]]})
 const e=target(b)
 for(let i=0;i<2;i++){b.startDraw();b.shoot();frames(b,31)}
 b.startDraw();frames(b,48);b.shoot();frames(b,47)
 ok(e.poison===5&&b.poisonBursts===0,'five stacks not held')
 b.switchTo(1);frames(b,60)
 ok(b.poisonBursts===1&&e.poison===0,'missing or repeated poison burst')
})
test('split children do not become recoverable main arrows',()=>{
 const b=new Battle(undefined,{room:0,equipment:[['split','seek'],[],[]]})
 target(b);b.startDraw();b.shoot();frames(b,28)
 ok(b.arrows.some(a=>a.child&&a.seek),'split seeking branches absent')
 frames(b,90);ok(b.floor.length===1,'secondary arrows incorrectly retained')
 b.switchTo(1);frames(b,80);ok(b.recalls===1,'children counted in recovery')
})
test('gem sequence determines which arrows steer',()=>{
 for(const gear of [['split','seek'],['seek','split']]){
  const b=new Battle(undefined,{room:0,equipment:[gear,[],[]]});target(b)
  b.startDraw();b.shoot();frames(b,28)
  const main=b.arrows.find(a=>!a.child),children=b.arrows.filter(a=>a.child)
  ok(!!main&&main.seek===(gear[0]==='seek'),'main steering wrong')
  ok(children.length===2&&children.every(a=>a.seek===(gear[0]==='split')),'branch steering wrong')
 }
})
test('skill cooldown, burst energy, and contracted summon are independent',()=>{
 const b=new Battle(undefined,{room:0});target(b)
 ok(b.castSkill()&&!b.castSkill(),'skill cooldown ignored')
 ok(!b.castBurst(),'burst with no energy')
 b.energy[0]=100;ok(b.castBurst()&&b.energy[0]===0,'burst did not consume personal energy')
 b.soul=100;ok(!b.summon(),'unearned summon')
 b.core=true;ok(b.summon()&&b.soul===0&&!b.summon(),'summon not consumed')
})
test('room carry survives JSON, clears arrows, spring restores partially without new rescues',()=>{
 const b=new Battle(undefined,{room:1})
 b.hp=[29,0,48];b.used=[false,true,false];b.meter=23;b.energy=[40,18,31];b.addBlessing('recall');b.startDraw();b.shoot()
 const carry=JSON.parse(JSON.stringify(b.exportCarry())) as Carry
 const hunt=new Battle(undefined,{room:2,route:'hunt',carry})
 ok(hunt.hp[0]===29&&hunt.hp[1]===0&&hunt.meter===23&&hunt.arrows.length===0&&hunt.blessings.includes('recall'),'carry was lost')
 const spring=new Battle(undefined,{room:2,route:'spring',carry})
 ok(spring.result==='room'&&spring.hp.join(',')==='69,30,88'&&spring.used[1],'spring failed or reset rescue allowance')
})
test('forest deer uses second phase roots and opens its weak point after charging',()=>{
 const b=new Battle(undefined,{room:4});const e=b.enemies[0]
 ok(e.kind==='deer','wrong boss')
 e.hp=e.max*.45;e.cd=0;e.turns=1;b.p={x:1560,y:700};b.camera={x:1510,y:720}
 frames(b,1);ok(e.state==='roots'&&b.hazards.length===3,'no second-phase roots')
 for(let i=0;i<240&&e.state!=='stun';i++)b.update(1/60)
 ok(e.weak>0&&e.state==='stun','no vulnerability after charge')
})
test('both routes can complete all five campaign rooms using normal combat actions',()=>{
 for(const route of ['spring','hunt'] as const){
  let carry:Carry|undefined
  for(let room=0;room<5;room++){
   const equipment=room>=2?[['poison','pierce','split'],['poison','split','seek'],['poison','pierce','bounce']]:[['pierce','bounce'],['pierce','bounce'],['pierce','bounce']]
   const b=new Battle(undefined,{room,route,carry,equipment})
   for(let f=0;!b.result&&f<300*60;f++){
    b.moveX=Math.sin(b.elapsed*.82);b.moveY=Math.cos(b.elapsed*.82)
    if(f%240===0&&b.floor.length)b.switchTo()
    if(f%55===0)b.startDraw()
    if(f%55===49)b.shoot()
    if(f%17===0)b.castSkill()
    if(f%37===0)b.castBurst()
    if(b.living.some(e=>e.state==='charge'&&Math.hypot(e.x-b.p.x,e.y-b.p.y)<190))b.dodge()
    b.update(1/60)
   }
   console.log('  room',route,room,b.result,'time',Math.round(b.elapsed),'hp',b.hp,'kills',b.kills,'poison',b.poisonBursts)
   ok(b.result===(room===4?'win':'room'),'room cannot complete with combat actions '+room+' '+route)
   if(room===0)b.addBlessing('extra')
   if(room===3)b.addBlessing('recall')
   carry=b.exportCarry()
  }
 }
})
console.log(n+' MVP scenarios passed')
