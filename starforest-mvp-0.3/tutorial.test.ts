import {Battle,Carry} from './battle'
let count=0
function ok(v:boolean,m:string){if(!v)throw Error(m)}
function test(name:string,f:()=>void){f();count++;console.log('PASS',name)}
function frames(b:Battle,n:number){for(let i=0;i<n;i++)b.update(1/60)}
function lesson(){return new Battle(undefined,{room:0,tutorial:true})}
function toSkill(b:Battle){
 b.startDraw();b.shoot();frames(b,55)
 ok(b.tutorial==='recall'&&b.floor.length===1,'water did not land behind target')
 ok(b.switchTo(1),'switch rejected');frames(b,40)
 ok(b.tutorial==='skill'&&b.reactions>0,'actual returning arrow did not conduct')
}
test('complete tutorial requires real water hit, returning lightning, skill hit and burst',()=>{
 const b=lesson();toSkill(b)
 ok(b.castSkill()&&b.tutorial==='burst'&&b.energy[1]===100,'skill lesson failed')
 ok(b.castBurst()&&b.tutorial==='ready','burst lesson failed')
 ok(b.finishTutorial()&&!b.tutorialActive&&b.wave===1&&b.living.length===3,'first combat wave did not start')
 ok(b.shots===0&&b.recalls===0&&b.meter===0&&b.energy.every(v=>v===0)&&b.immune===0&&b.skillCD.every(v=>v===0),'practice bonuses escaped into combat')
 b.take(20);ok(b.hp[0]===80,'practice immunity escaped')
})
test('idle tutorial cannot kill the party or skip the lesson',()=>{
 const b=lesson();frames(b,3600)
 ok(b.tutorial==='water'&&!b.result&&b.hp.every(v=>v===100),'idle lesson attacked player')
})
test('missed shots, cancelled draws, early swaps and wrong skills do not pass water lesson',()=>{
 const b=lesson();b.autoAim=false;b.angle=Math.PI
 b.startDraw();b.shoot();frames(b,70);ok(b.tutorial==='water','miss counted')
 b.startDraw();frames(b,50);b.cancel();b.shoot();ok(b.shots===1,'cancel fired')
 b.switchTo(1);b.castSkill();frames(b,60);ok(b.tutorial==='water','skill or switch counted as water arrow')
 b.restartTutorial();ok(b.tutorial==='water'&&b.hero===0&&b.floor.length===0,'retry not clean')
})
test('switching before the water arrow lands does not falsely teach recall',()=>{
 const b=lesson();b.startDraw();b.shoot();frames(b,28)
 ok(b.tutorial==='recall'&&b.floor.length===0,'test did not reach in-flight hit')
 b.switchTo(1);frames(b,70)
 ok(b.tutorial==='recall'&&b.reactions===0,'early switch counted')
 b.restartTutorial();toSkill(b)
})
test('out-of-range skill and burst do not complete the lesson or strand burst energy',()=>{
 const b=lesson();toSkill(b)
 b.moveX=-1;frames(b,150);b.moveX=0
 b.castSkill();ok(b.tutorial==='skill','empty skill passed')
 b.moveX=1;frames(b,150);b.moveX=0;frames(b,220)
 ok(b.castSkill()&&b.tutorial==='burst','could not retry skill')
 b.moveX=-1;frames(b,150);b.moveX=0
 ok(!b.castBurst()&&b.tutorial==='burst'&&b.energy[1]===100,'off-screen burst consumed practice energy')
 b.moveX=1;frames(b,150);b.moveX=0
 ok(b.castBurst()&&b.tutorial==='ready','could not retry burst')
})
test('skip is safe at every lesson step and restarting clears the pending input',()=>{
 for(const advance of [0,1,2,3]){
  const b=lesson()
  if(advance>0)toSkill(b)
  if(advance>1)b.castSkill()
  if(advance>2)b.castBurst()
  b.startDraw();b.finishTutorial();b.shoot()
  ok(b.shots===0&&b.hp.every(v=>v===100)&&b.energy.every(v=>v===0)&&!b.tutorialActive,'skip leaked input or energy')
 }
 const b=lesson();toSkill(b);b.startDraw();b.restartTutorial();b.shoot()
 ok(b.tutorial==='water'&&b.shots===0,'retry leaked shot')
})
test('tutorial option never changes other rooms or the dual trial',()=>{
 for(const room of [-1,1,2,3,4]){
  const b=new Battle(undefined,{room,tutorial:true})
  ok(!b.tutorialActive&&!b.restartTutorial()&&!b.finishTutorial(),'tutorial activated outside first room')
 }
})
test('a fully equipped stationary squad cannot coast through either campaign route',()=>{
 for(const route of ['spring','hunt'] as const){
  let carry:Carry|undefined,loss=false
  for(let room=0;room<5;room++){
   const equipment=room>=2?[['poison','pierce','split'],['poison','split','seek'],['poison','pierce','bounce']]:[['pierce','bounce'],['pierce','bounce'],['pierce','bounce']]
   const b=new Battle(undefined,{room,route,carry,equipment})
   for(let f=0;!b.result&&f<300*60;f++){
    if(f%240===0&&b.floor.length)b.switchTo()
    if(f%55===0)b.startDraw();if(f%55===49)b.shoot()
    if(f%17===0)b.castSkill();if(f%37===0)b.castBurst()
    b.update(1/60)
   }
   if(b.result==='loss'){loss=true;break}
   ok(b.result==='room'||b.result==='win','stationary bot timed out')
   if(room===0)b.addBlessing('extra');if(room===3)b.addBlessing('recall')
   carry=b.exportCarry()
  }
  ok(loss,'stationary squad still clears '+route)
 }
})
console.log(count+' tutorial and difficulty scenarios passed')
