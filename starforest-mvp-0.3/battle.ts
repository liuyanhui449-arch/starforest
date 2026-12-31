// The simulation uses logical map coordinates. No DOM, engine or renderer dependency.
export type Point = {x:number,y:number}
export type Kind = 'bud'|'mage'|'chief'|'shield'|'deer'
export const W=1280,H=720,MW=2880,MH=1440,CHARGE=.8
export const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
export const vec=(x:number,y:number)=>({x,y})
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export const toward=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)
export const step=(a:Point,r:number,d:number)=>vec(a.x+Math.cos(r)*d,a.y+Math.sin(r)*d)
export const hues=['#48e9ff','#ce95ff','#91f3b7'], names=['澜歌','莉缇娅','艾洛']
export const boxes=[
  [550,307,603,456],[552,401,887,463],[1963,977,2301,1036],[2255,882,2305,1036],
  [1950,355,2140,452],[1928,381,2161,435],[647,958,873,1052],[629,981,895,1033],
  [0,0,272,247]
]
const left=170, right=2710, top=166, bottom=1264
export function valid(p:Point,r=0){
 return p.x>=left+r&&p.x<=right-r&&p.y>=top+r&&p.y<=bottom-r&&!boxes.some(([x,y,u,v])=>p.x>x-r&&p.x<u+r&&p.y>y-r&&p.y<v+r)
}
function move(p:Point,dx:number,dy:number,r:number){
 const x=p.x,y=p.y
 if(valid(vec(x+dx,y),r))p.x+=dx
 if(valid(vec(p.x,y+dy),r))p.y+=dy
 return Math.hypot(p.x-x,p.y-y)
}
// Visibility graph for getting around the two low walls, fountain and planter.
const corners:Point[]=[]
for(const [x,y,u,v] of boxes) for(const i of [x-38,u+38]) for(const j of [y-38,v+38]){
 const p=vec(i,j); if(valid(p,29))corners.push(p)
}
function clear(a:Point,b:Point){
 const d=dist(a,b),ang=toward(a,b)
 for(let t=12;t<d-5;t+=16)if(!valid(step(a,ang,t),24))return false
 return true
}
const adj=corners.map(a=>corners.map(b=>clear(a,b)?dist(a,b):Infinity))
function waypoint(a:Point,b:Point){
 if(clear(a,b))return b
 const costs=corners.map(c=>clear(a,c)?dist(a,c):Infinity),first=corners.map((_,i)=>i),seen=new Set<number>()
 for(let k=0;k<corners.length;k++){
  let m=-1,best=Infinity
  for(let i=0;i<corners.length;i++)if(!seen.has(i)&&costs[i]<best){best=costs[i];m=i}
  if(m<0)break
  seen.add(m)
  for(let j=0;j<corners.length;j++) if(costs[j]>best+adj[m][j]){costs[j]=best+adj[m][j];first[j]=first[m]}
 }
 let best=Infinity,result=b
 corners.forEach((p,i)=>{const d=costs[i]+dist(p,b);if(d<best&&clear(p,b)){result=corners[first[i]];best=d}})
 return result
}
function swept(a:Point,b:Point,c:Point){
 const dx=b.x-a.x,dy=b.y-a.y
 const s=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1)
 return Math.hypot(a.x+dx*s-c.x,a.y+dy*s-c.y)
}
export interface Enemy extends Point {
 id:number;kind:Kind;hp:number;max:number;state:string;timer:number;cd:number;wet:number;flash:number;
 dir:number;aim:Point;hit:boolean;second:boolean;walk:number;repath:number;goal:Point;r:number;
 poison:number;poisonTime:number;poisonTick:number;shock:number;guard:number;weak:number;turns:number;breaks:number
}
type Arrow=Point&{dir:number,phase:'out'|'floor'|'back',type:number,power:boolean,distance:number,
 seen:Set<number>,batch:number,child:boolean,poisoned:Set<number>,gear:string[],splitDone:boolean,
 seek:boolean,bounces:number,serial:number}
export type Effect=Point&{kind:string,color:string,t:number,dur:number,to?:Point,text?:string,size:number}
type Spawn=[Kind,number,number]
const waves:Spawn[][]=[
 [['bud',1430,708],['bud',1575,730],['bud',1710,690]],
 [['mage',1440,222],['mage',1440,1202],['bud',2520,638],['bud',2470,734],['bud',2600,790]],
 [['chief',246,715],['mage',1440,226],['bud',2550,687],['bud',2430,770]]
]
export type Carry = {hp:number[],energy:number[],meter:number,soul:number,core:boolean,blessings:string[],
 elapsed:number,kills:number,shots:number,recalls:number,swaps:number,reactions:number,ults:number,used:boolean[]}
export type TutorialStep='off'|'water'|'recall'|'skill'|'burst'|'ready'|'done'
export type BattleOptions={room?:number,route?:'spring'|'hunt',carry?:Carry,equipment?:string[][],core?:boolean,weapons?:number[],tutorial?:boolean}
export const roomNames=['林门石廊','苔光回廊','岔路','古树庭院','森鹿祭坛']
function encounters(room:number,route:string):Spawn[][]{
 const b=(x:number,y:number):Spawn=>['bud',x,y],m=(x:number,y:number):Spawn=>['mage',x,y],s=(x:number,y:number):Spawn=>['shield',x,y]
 if(room===0)return [[b(1460,710),b(1610,680),b(1750,750)],[m(1600,325),b(2120,740),b(1850,800)]]
 if(room===1)return [
  [b(235,540),b(285,685),b(2470,590),b(2520,810)],
  [m(1440,220),m(1450,1202),b(2300,720),b(450,760)],
  [s(1970,725),b(2230,635),b(2250,805),m(1180,1170)]]
 if(room===2)return route==='spring'?[]:[
  [s(1850,675),s(1960,785),b(2340,500),m(1440,230)],
  [['chief',410,720],m(1550,230),m(1450,1200),s(2350,740)]]
 if(room===3)return [
  [b(2300,500),b(2530,590),b(2440,795),b(2580,850)],
  [m(1350,250),m(1550,1200),s(1830,650),b(450,840),b(2250,750)],
  [s(350,625),s(430,860),b(650,710),b(1650,220),b(1810,320)],
  [['chief',2250,725],m(1200,230),m(1520,1200),s(1800,800),b(420,720)]]
 return [[['deer',1810,710]]]
}
export class Battle {
 p=vec(1090,715); camera=vec(1200,715);hp=[100,100]; hero=0; angle=0;walk=0; face=1
 moveX=0;moveY=0; mouse:Point|null=null; autoAim=true
 roll=0;rollDir=0;rollCD=0;immune=0;hurt=0;cool=0;swapCD=0;release=0
 draw=-1; elapsed=0;wave=0;intermission=0;result='';kills=0;shots=0;recalls=0;swaps=0;reactions=0
 meter=0; pending=false; ult=-1; ults=0; nextBurst=0; ghost=-1;rescue=0;need=0; used=[false,false]
 enemies:Enemy[]=[]; arrows:Arrow[]=[]; fx:Effect[]=[]; spawn:Spawn[]=[]
 banner=''; bannerTime=0;note='';noteTime=0; flash=0; seq=0; tipTime=0
 sound:(key:string)=>void
 room=-1;roomName='蒲公英风庭';waveMax=3;route='spring';gear:string[][]=[[],[],[]];weapons=[0,0,0]
 energy=[0,0,0];skillCD=[0,0,0];soul=0;core=false;blessings:string[]=[];pack:Spawn[][]=waves
 shotSerial=0;petClock=0;hazards:{x:number,y:number,r:number,t:number,life:number,kind:string,hit:boolean}[]=[]
 rescueDamage=0;poisonBursts=0
 tutorial:TutorialStep='off'
 get tutorialActive(){return !['off','done'].includes(this.tutorial)}
 constructor(sound=(key:string)=>{},options:BattleOptions={}){
  this.sound=sound;this.room=options.room===undefined?-1:options.room;this.route=options.route||'spring'
  this.gear=options.equipment?.map(s=>s.slice(0,3))||[[],[],[]];this.weapons=options.weapons?.slice()||[0,0,0]
  this.core=!!options.core
  if(this.room>=0){
   this.hp=[100,100,100];this.used=[false,false,false]
   this.roomName=this.room===2?(this.route==='spring'?'治愈泉室':'精英猎场'):roomNames[this.room]
   this.pack=encounters(this.room,this.route);this.waveMax=this.pack.length
   const c=options.carry
   if(c){
    this.hp=c.hp.slice();this.energy=c.energy.slice();this.meter=c.meter;this.soul=c.soul;this.core=!!c.core||this.core
    this.blessings=c.blessings.slice();this.used=c.used.slice()
    for(const key of ['elapsed','kills','shots','recalls','swaps','reactions','ults'] as const)this[key]=c[key]
    this.hero=Math.max(0,this.hp.findIndex(v=>v>0))
   }
   if(this.room===2&&this.route==='spring'){
    this.hp=this.hp.map(v=>v>0?Math.min(100,v+40):30);this.result='room';this.title('清泉回应了弓弦');return
   }
  }
  if(options.tutorial&&this.room===0){this.tutorial='water';this.restartTutorial()}
  else{this.spawn=this.pack[0];this.newWave()}
 }
 resetLesson(){
  this.p=vec(1090,715);this.camera=vec(1200,715);this.hp=[100,100,100];this.hero=0;this.angle=0;this.face=1
  this.resetInput();this.cool=this.swapCD=this.roll=this.rollCD=this.immune=this.hurt=this.release=0
  this.energy=[0,0,0];this.skillCD=[0,0,0];this.soul=this.meter=0;this.pending=false;this.ult=-1;this.nextBurst=0
  this.ghost=-1;this.rescue=this.need=this.rescueDamage=0;this.used=[false,false,false]
  this.elapsed=this.kills=this.shots=this.recalls=this.swaps=this.reactions=this.ults=this.poisonBursts=0
  this.petClock=this.shotSerial=this.walk=0;this.result='';this.intermission=0;this.wave=0
  this.arrows=[];this.enemies=[];this.hazards=[];this.fx=[];this.noteTime=this.bannerTime=this.flash=0
 }
 restartTutorial(){
  if(!this.tutorialActive)return false
  this.resetLesson();this.tutorial='water';this.spawn=[['bud',1490,715]];this.newWave()
  this.enemies[0].hp=this.enemies[0].max=1000;this.title('弓手入门 · 安全练习',2)
  return true
 }
 finishTutorial(){
  if(!this.tutorialActive)return false
  this.resetLesson();this.tutorial='done';this.spawn=this.pack[0];this.newWave()
  this.message('进入实战 · 三人生命独立，受伤不会因换人恢复',3)
  return true
 }
 exportCarry():Carry{
  return {hp:this.hp.slice(),energy:this.energy.slice(),meter:this.meter,soul:this.soul,core:this.core,blessings:this.blessings.slice(),
   elapsed:this.elapsed,kills:this.kills,shots:this.shots,recalls:this.recalls,swaps:this.swaps,reactions:this.reactions,ults:this.ults,used:this.used.slice()}
 }
 addBlessing(id:string){if(!this.blessings.includes(id))this.blessings.push(id)}
 nextHero(){for(let i=1;i<this.hp.length;i++){const n=(this.hero+i)%this.hp.length;if(this.hp[n]>0)return n}return this.hero}
 gain(n:number){for(let i=0;i<this.hp.length;i++)this.energy[i]=Math.min(100,this.energy[i]+n*(this.hero===i?1:.4));if(this.core)this.soul=Math.min(100,this.soul+n*.75)}
 get floor(){return this.arrows.filter(a=>a.phase==='floor')}
 get living(){return this.enemies.filter(e=>e.hp>0)}
 get inView(){return this.living.filter(e=>this.visible(e))}
 visible(p:Point){return Math.abs(p.x-this.camera.x)<W/2-26&&Math.abs(p.y-this.camera.y)<H/2-24}
 message(t:string,dur=1.3){this.note=t;this.noteTime=dur}
 title(t:string,dur=1.6){this.banner=t;this.bannerTime=dur}
 effect(kind:string,p:Point,color:string,dur=.4,size=1,to?:Point,text?:string){
  this.fx.push({kind,x:p.x,y:p.y,t:0,color,dur,size,to:to&&vec(to.x,to.y),text})
 }
 newWave(){
  this.wave++;this.enemies=[]
  this.spawn.forEach(([kind,x,y],i)=>{
   const base=kind==='deer'?8200:kind==='shield'?240:kind==='chief'?590:kind==='mage'?156:119+29*(this.wave-1)
   const hp=this.room>=0&&kind!=='deer'?Math.round(base*(2.1+this.room*.3)):base
   this.enemies.push({id:++this.seq,kind,x,y,hp,max:hp,state:'walk',timer:0,cd:.95+i*.38,wet:0,flash:0,
    dir:toward(vec(x,y),this.p),aim:vec(x,y),hit:false,second:false,walk:0,repath:0,goal:this.p,
    r:kind==='deer'?70:kind==='chief'?37:kind==='mage'?29:26,
    poison:0,poisonTime:0,poisonTick:0,shock:0,guard:0,weak:0,turns:0,breaks:0})
   this.effect('ring',vec(x,y),'#fff4b1',.6,58)
  })
  this.spawn=[];this.sound('wave');this.title(this.room>=0?this.room===4?'森之灵鹿 · 黑藤之缚':this.roomName+' · 第'+this.wave+'波':['初遇角芽团','两翼伏击','叶冠领队'][this.wave-1])
 }
 nextWave(){
  if(this.ghost>=0&&this.room<0)this.revive()
  if(this.wave>=this.waveMax){this.result=this.room>=0&&this.room<4?'room':'win';this.cancel();this.sound('win');return}
  this.intermission=2; this.message('下一波即将抵达 · 留箭会保留',1.85)
  const reserved:Point[]=[]
  this.spawn=this.pack[this.wave].map(([k,x,y])=>{
   const options=[vec(x,y),vec(x+470,y),vec(x-470,y),vec(MW-x,MH-y)]
   const safe=options.filter(p=>valid(p,29)&&reserved.every(q=>dist(p,q)>110))
   const chosen=safe.find(p=>dist(this.p,p)>=330)||safe.sort((a,b)=>dist(b,this.p)-dist(a,this.p))[0]||vec(x,y)
   reserved.push(chosen)
   return [k,chosen.x,chosen.y] as Spawn
  })
 }
 nearest(p:Point,list=this.living){
  let nearest:Enemy|undefined, d=Infinity
  for(const e of list) if(dist(e,p)<d){d=dist(e,p);nearest=e}
  return nearest
 }
 aim(){
  if(this.mouse){this.angle=toward(this.p,vec(this.camera.x+this.mouse.x-W/2,this.camera.y+this.mouse.y-H/2))}
  else if(this.autoAim){const e=this.nearest(this.p,this.inView)||this.nearest(this.p);if(e)this.angle=toward(this.p,e)}
  if(Math.abs(Math.cos(this.angle))>.05)this.face=Math.sign(Math.cos(this.angle))
 }
 startDraw(){if(this.draw<0&&this.roll<=0&&!this.result){this.aim();this.draw=0;this.release=0}}
 cancel(){this.draw=-1}
 resetInput(){this.cancel();this.moveX=this.moveY=0}
 shoot(){
  if(this.draw<0||this.result)return
  const power=this.draw>=CHARGE
  this.cancel();if(this.cool>0||this.roll>0)return
  this.aim()
  this.cool=[.4,.25,.8][this.hero];this.release=.16;this.shots++
  const count=(this.hero===2?3:1)+(this.blessings.includes('extra')?1:0)
  const gear=this.gear[this.hero]||[],split=gear.indexOf('split'),seek=gear.indexOf('seek'),poisoned=new Set<number>(),serial=++this.shotSerial
  for(let i=0;i<count;i++)this.arrows.push({...this.p,dir:this.angle+(i-(count-1)/2)*(power?.095:.18),type:this.hero,phase:'out',power,distance:0,seen:new Set(),batch:0,
   child:false,poisoned,gear:gear.slice(),splitDone:false,seek:seek>=0&&(split<0||seek<split),bounces:gear.includes('bounce')?2:0,serial})
  this.effect('ring',step(this.p,this.angle,28),hues[this.hero],.18,power?43:19)
  this.sound(power?'release':this.hero?'volt':'water')
 }
 dodge(){
  if(this.rollCD>0||this.result)return
  this.cancel();this.roll=.215;this.rollCD=1.25;this.immune=Math.max(this.immune,.34)
  this.rollDir=this.moveX||this.moveY?Math.atan2(this.moveY,this.moveX):this.angle
  if(this.blessings.includes('dodge')&&this.living.some(e=>e.state==='charge'&&dist(e,this.p)<155||e.state==='warn'&&dist(e.aim,this.p)<110)){
   this.swapCD=0;this.gain(12);this.message('完美闪避 · 换人已就绪')
  }
  this.sound('dash')
 }
 castSkill(){
  if(this.room<0||this.result||this.skillCD[this.hero]>0||this.roll>0)return false
  this.cancel();this.aim();this.skillCD[this.hero]=[6,6,7][this.hero];this.release=.25
  const p=step(this.p,this.angle,280)
  if(this.hero===0){
   const end=step(this.p,this.angle,590);this.effect('tide',this.p,hues[0],.65,1,end)
   for(const e of this.living)if(swept(this.p,end,e)<82+e.r){e.wet=6;this.damage(e,52,hues[0]);this.gain(4)}
  }else if(this.hero===1){
   let prev:Point=this.p
   const list=this.living.filter(e=>dist(e,this.p)<610).sort((a,b)=>Number(b.wet>0)-Number(a.wet>0)||dist(a,this.p)-dist(b,this.p))
   for(const e of list.slice(0,4)){this.effect('bolt',prev,hues[1],.65,3,e);this.damage(e,e.wet>0?95:62,hues[1]);this.gain(5);prev=e}
  }else{
   this.hazards.push({...p,r:this.blessings.includes('wind')?290:215,t:0,life:3.2,kind:'wind',hit:false})
   this.effect('ring',p,hues[2],.6,215)
  }
  if(this.tutorial==='skill'&&this.hero===1&&this.living.some(e=>dist(e,this.p)<610)){
   this.tutorial='burst';this.energy[1]=100;this.message('战技命中！本次练习已补满爆发能量',2.4)
  }
  this.sound(this.hero===1?'spark':'water');return true
 }
 castBurst(){
  if(this.room<0||this.result||this.energy[this.hero]<100)return false
  if(this.tutorial==='burst'&&this.hero===1&&!this.inView.length){this.message('让练习目标回到视野内，再释放爆发');return false}
  this.energy[this.hero]=0;this.cancel();this.immune=Math.max(this.immune,.7)
  this.title(['潮汐归航','轰雷盛放','流风回响'][this.hero],1.05);this.sound('ultimate')
  if(this.hero===0){
   this.hp=this.hp.map(v=>v>0?Math.min(100,v+14):v)
   this.effect('ring',this.p,hues[0],.8,570)
   for(const e of this.living)if(dist(e,this.p)<570){e.wet=8;this.damage(e,115,hues[0])}
  }else if(this.hero===1){
   for(const e of this.inView){this.effect('bolt',vec(e.x+50,e.y-280),hues[1],.7,5,e);this.damage(e,e.wet>0?255:170,hues[1])}
  }else{
   const p=step(this.p,this.angle,190)
   this.hazards.push({...p,r:this.blessings.includes('wind')?390:310,t:0,life:5,kind:'wind',hit:false})
   for(const e of this.living)if(dist(e,p)<320)this.damage(e,85,hues[2])
  }
  if(this.tutorial==='burst'&&this.hero===1&&this.inView.length)this.tutorial='ready'
  return true
 }
 summon(){
  if(!this.core||this.soul<100||this.result)return false
  this.soul=0;this.sound('ultimate');this.title('森鹿之契',1.2)
  this.effect('deersoul',this.p,'#d2ffb1',1.6,1)
  for(const e of this.inView){
   e.state='stun';e.timer=e.kind==='deer'?1.8:3;e.weak=1.8
   this.damage(e,120,'#c8f8a7')
  }
  this.hp=this.hp.map(v=>v>0?Math.min(100,v+12):v)
  return true
 }
 switchTo(target=this.nextHero()){
  if(target===this.hero||this.result||this.hp[target]<=0||this.swapCD>0)return false
  this.cancel();this.hero=target;this.swaps++;this.swapCD=2;this.release=0
  const group=this.floor
  for(const a of group){a.type=target;a.phase='back';a.seen.clear();a.batch=group.length;a.dir=toward(a,this.p)}
  this.effect('ring',this.p,hues[target],.44,90);this.effect('spark',this.p,hues[target],.48,64)
  if(group.length)this.message('归弦  × '+group.length,.95)
  this.sound('recall')
  if(this.room>=0){
   if(target===0)for(const e of this.living)if(dist(e,this.p)<170)e.wet=6
   if(target===2)this.immune=Math.max(this.immune,.12)
  }
  if(this.pending&&this.living.length)this.ultimate()
  return true
 }
 damage(e:Enemy,amount:number,color:string,word=''){
  if(e.hp<=0)return
  amount=Math.round(amount*(1+(this.weapons[this.hero]||0)*.08)*(e.kind==='deer'&&e.weak>0?1.5:1))
  if(this.tutorialActive)amount=Math.min(amount,Math.max(0,e.hp-1))
  e.hp-=amount;e.flash=.12
  this.effect('num',vec(e.x-15+Math.random()*30,e.y-e.r-8),color,.62,word?23:20,undefined,word||String(amount))
  this.effect('spark',e,color,.24,26)
  if(e.hp<=0){
   this.kills++;this.sound('kill');this.effect('spark',e,'#fff2ac',.5,60);this.effect('ring',e,'#fff4c8',.39,56)
   if(this.ghost>=0&&--this.need<=0)this.revive()
  }
  if(this.ghost>=0&&(e.kind==='deer'||e.kind==='chief')){
   this.rescueDamage+=amount
   if(this.rescueDamage>=e.max*(this.room>=0?.1:.05))this.revive()
  }
 }
 hit(e:Enemy,a:Arrow){
  if(a.seen.has(e.id)||e.hp<=0)return
  a.seen.add(e.id)
  const back=a.phase==='back',thunder=a.type===1,react=thunder&&e.wet>0
  const wind=a.type===2
  let amount=back?(a.batch>=5?29:24):a.power?(wind?24:thunder?34:44):(wind?10:thunder?13:17)
  if(a.child)amount*=.5
  if(back&&this.blessings.includes('recall'))amount*=1.3
  if(e.kind==='shield'&&e.guard<=0){
   if(Math.cos(a.dir-e.dir)<-.25)amount*=.4
   else{e.guard=4;this.effect('num',vec(e.x,e.y-60),'#ffdf99',.6,19,undefined,'破盾')}
  }
  if(a.type===0){e.wet=6;if(this.tutorial==='water'&&!back&&!a.child)this.tutorial='recall'}
  if(!back&&a.gear.includes('poison')&&!a.poisoned.has(e.id)){
   a.poisoned.add(e.id);e.poison=Math.min(5,e.poison+(a.power?3:1));e.poisonTime=6
  }
  if(back&&e.poison>=5){
   e.poison=0;e.poisonTime=0;this.poisonBursts++
   this.effect('ring',e,'#dc8aff',.6,180);this.effect('num',vec(e.x,e.y-80),'#e6baff',.9,24,undefined,'毒爆')
   for(const n of this.living)if(dist(e,n)<180)this.damage(n,75,'#e4a5ff')
   if(this.blessings.includes('toxin'))this.hazards.push({...e,r:170,t:0,life:3,kind:'poison',hit:false})
  }
  if(react){
   if(this.tutorial==='recall'&&back&&!a.child)this.tutorial='skill'
   this.reactions++;amount+=26;e.wet=0;this.sound('spark')
   this.effect('num',vec(e.x,e.y-64),'#98faff',.84,23,undefined,'感电')
   this.effect('bolt',vec(e.x+14,e.y-115),'#d9a5ff',.27,3,e)
  }
  this.damage(e,amount,thunder?'#efd6ff':'#a7f7ff')
  this.gain(back?2.2:a.child?.5:a.power?2.5:1.2)
  if(wind){
   if(e.kind==='deer'){
    e.breaks+=a.power?24:9
    if(e.breaks>=135){e.breaks=0;e.state='stun';e.timer=2;e.weak=2;this.message('破韧 · 藤结暴露')}
   }else if(a.power&&!back){
    const center=step(this.p,this.angle,Math.min(400,dist(e,this.p))),d=toward(e,center)
    move(e,Math.cos(d)*35,Math.sin(d)*35,22)
   }
   if(e.wet>0||e.shock>0){
    this.effect('ring',e,hues[2],.4,170)
    for(const n of this.living)if(n!==e&&dist(n,e)<(this.blessings.includes('wind')?260:170)){
     if(e.wet>0)n.wet=5
     this.damage(n,e.shock>0?13:7,hues[2])
    }
   }
  }
  if(thunder)e.shock=5
  if(thunder&&(react||a.power&&!back)){
   const close=this.living.filter(n=>n!==e&&dist(n,e)<300&&(n.wet>0||a.power&&!back)).sort((u,v)=>Number(v.wet>0)-Number(u.wet>0)||dist(e,u)-dist(e,v))
   for(const n of close.slice(0,this.blessings.includes('chain')?3:2)){
    this.effect('bolt',e,'#ba8dff',.32,3,n)
    this.damage(n,n.wet>0?21:12,'#e8bdff')
   }
  }
  if(back&&a.batch>=20)for(const n of this.living)if(n!==e&&dist(e,n)<100)this.damage(n,8,hues[this.hero])
 }
 ultimate(){
  this.ults++;this.pending=false;this.ult=0;this.nextBurst=0;this.flash=.17;this.title('万箭归宗',1.5)
  this.sound('ultimate');this.effect('ring',this.p,'#ffeb8b',.95,235);this.effect('spark',this.p,'#fffad0',.72,175)
 }
 recovered(a:Arrow){
  this.recalls++;this.meter++
  if(this.meter>=30){
   this.meter-=30
   if(this.living.length)this.ultimate()
   else this.pending=true
  }
  if(a.batch>=10&&!this.arrows.some(o=>o!==a&&o.phase==='back'&&o.batch===a.batch)){
   this.effect('ring',this.p,hues[this.hero],.4,167)
   for(const e of this.living)if(dist(e,this.p)<167)this.damage(e,23,hues[this.hero])
  }
 }
 tickArrows(dt:number){
  const gone=new Set<Arrow>()
  for(const a of this.arrows){
   if(a.phase==='floor')continue
   const back=a.phase==='back'
   if(back)a.dir=toward(a,this.p)
   else if(a.seek){
    const e=this.nearest(a,this.living.filter(e=>!a.seen.has(e.id)))
    if(e&&dist(a,e)<460){const angle=toward(a,e),diff=Math.atan2(Math.sin(angle-a.dir),Math.cos(angle-a.dir));a.dir+=clamp(diff,-dt*4,dt*4)}
   }
   const delta=dt*(back?1530:a.power?1260:955),len=back?Math.min(delta,dist(a,this.p)):delta
   let next=step(a,a.dir,len)
   let land=false
   if(!back){
    a.distance+=len
    if(!valid(next)){
     if(a.bounces>0){
      a.bounces--
      if(!valid(vec(next.x,a.y)))a.dir=Math.PI-a.dir;else a.dir=-a.dir
      next=step(a,a.dir,len);if(!valid(next))next=vec(a.x,a.y)
      this.effect('spark',a,hues[a.type],.2,20)
     }else{next=vec(a.x,a.y);land=true}
    }
    if(a.distance>=(a.power?860:675))land=true
   }
   for(const e of this.living){
    if(swept(a,next,e)<=e.r+(a.power?21:9)){
     this.hit(e,a)
     if(!back&&!a.splitDone&&a.gear.includes('split')){
      a.splitDone=true
      const seeks=a.gear.indexOf('seek')>a.gear.indexOf('split')
      for(const off of [-.5,.5])this.arrows.push({...next,dir:a.dir+off,type:a.type,phase:'out',power:a.power,distance:260,seen:new Set([e.id]),batch:0,
       child:true,poisoned:a.poisoned,gear:a.gear.slice(),splitDone:true,seek:seeks,bounces:a.bounces,serial:a.serial})
     }
     if(!back&&a.type!==0&&!a.gear.includes('pierce')){land=true;break}
    }
   }
   a.x=next.x;a.y=next.y
   if(back&&dist(a,this.p)<7){
    a.batch=Math.max(0,a.batch)
    this.recovered(a);gone.add(a);a.phase='out'
   } else if(land&&a.child){gone.add(a)}
   else if(land){
    a.phase='floor';this.effect('spark',a,hues[a.type],.26,18)
    if(this.floor.length>30){const first=this.floor[0];gone.add(first);first.phase='out'}
   }
  }
  this.arrows=this.arrows.filter(a=>!gone.has(a))
 }
 revive(){
  if(this.ghost<0)return
  this.hp[this.ghost]=30;this.ghost=-1;this.message('救援成功 · 队友归队',1.8)
 }
 take(n:number){
  if(this.immune>0||this.result||this.tutorialActive)return
  this.immune=.72;this.hurt=.27;this.hp[this.hero]=Math.max(0,this.hp[this.hero]-n)
  this.effect('num',this.p,'#ffbbb0',.68,23,undefined,'−'+n);this.sound('hurt')
  if(!this.hp[this.hero]){
   this.cancel()
   const next=this.nextHero()
   if(next===this.hero){this.result='loss';this.sound('loss');return}
   if(!this.used[this.hero]){
    this.ghost=this.hero;this.used[this.hero]=true;this.need=this.room>=0?3:Math.min(3,this.living.length);this.rescue=15;this.rescueDamage=0
   }
   this.hero=next;this.immune=1.45;this.message('紧急换人',1.1)
  }
 }
 enemyHit(n:number){this.take(Math.round(n*(this.room<0?1:[1.15,1.45,1.6,1.75,1.5][this.room]||1)))}
 tickEnemy(e:Enemy,dt:number){
  if(this.tutorialActive){e.flash-=dt;if(this.tutorial==='recall')e.wet=Math.max(e.wet,6);return}
  e.poisonTime-=dt;e.poisonTick-=dt;e.shock-=dt;e.guard-=dt;e.weak-=dt
  if(e.poisonTime<=0)e.poison=0
  if(e.poison>0&&e.poisonTick<=0){e.poisonTick=1;this.damage(e,e.poison*2,'#dda2fa')}
  if(e.hp<=0)return
  if(e.kind==='deer'){this.tickDeer(e,dt);return}
  const chief=e.kind==='chief',mage=e.kind==='mage',d=dist(e,this.p)
  e.wet-=dt;e.flash-=dt;e.timer-=dt;e.cd-=dt
  if(e.state==='walk'){
   if(e.cd<=0&&this.visible(e)&&d<(mage?475:chief?435:335)&&(mage||clear(e,this.p))){
    e.state='warn';e.dir=toward(e,this.p);e.aim={...this.p};e.timer=mage?(this.room>=0?1:1.12):chief?.72:.86;e.hit=false
   } else if(d>(mage&&this.living.length>1?298:65)||!this.visible(e)){
    e.repath-=dt
    if(e.repath<=0||dist(e,e.goal)<10){e.goal=waypoint(e,this.p);e.repath=.24}
    const a=toward(e,e.goal),spd=(chief?142:mage?88:108)+(this.room>=0?32+Math.max(0,this.room)*5:0)+(this.visible(e)?0:58)
    e.dir=a;e.walk+=dt
    move(e,Math.cos(a)*spd*dt,Math.sin(a)*spd*dt,22)
   }
   for(const o of this.living)if(o!==e&&dist(e,o)<e.r+o.r+8){
    const a=toward(o,e);move(e,Math.cos(a)*dt*73,Math.sin(a)*dt*73,22)
   }
  }else if(e.state==='warn'&&e.timer<=0){
   if(mage){
    this.effect('ring',e.aim,'#ffb069',.39,94);this.effect('spark',e.aim,'#ff8159',.38,76)
    if(dist(e.aim,this.p)<89)this.enemyHit(13)
    if(this.room>=1)this.hazards.push({...e.aim,r:94,t:0,life:2.4,kind:'ember',hit:false})
    e.state='rest';e.timer=.67;e.cd=this.room>=0?1.95:2.42
   }else{e.state='charge';e.timer=chief?.57:.5}
  }else if(e.state==='charge'){
   const ds=(chief?825:696)*dt
   const blocked=move(e,Math.cos(e.dir)*ds,Math.sin(e.dir)*ds,22)<ds*.75
   if(!e.hit&&dist(e,this.p)<e.r+19){this.enemyHit(chief?22:11);e.hit=true}
   if(e.timer<=0||blocked){
    if(chief&&!e.second&&!blocked&&this.visible(e)){
     e.state='warn';e.second=true;e.dir=toward(e,this.p);e.timer=.56;e.hit=false
    }else{
     e.state=blocked?'stun':'rest';e.timer=blocked?2:.85;e.cd=e.timer+(this.room>=0?.48:.78);e.second=false;e.repath=0
     if(blocked)this.effect('spark',e,'#ffe792',.44,33)
    }
   }
  }else if((e.state==='rest'||e.state==='stun')&&e.timer<=0)e.state='walk'
 }
 tickDeer(e:Enemy,dt:number){
  e.wet-=dt;e.flash-=dt;e.timer-=dt;e.cd-=dt
  if(e.state==='walk'){
   if(this.visible(e)&&e.cd<=0&&dist(e,this.p)<650){
    e.turns++;e.dir=toward(e,this.p);e.aim={...this.p};e.hit=false
    if(e.hp<e.max*.5&&e.turns%2===0){
     e.state='roots';e.timer=1.45
     for(const off of [-1,0,1])this.hazards.push({x:this.p.x+off*155,y:this.p.y+off*60,r:82,t:0,life:1.7,kind:'root',hit:false})
    }else if(e.turns%3===0){e.state='fan';e.timer=1.08}
    else{e.state='warn';e.timer=1}
   }else if(dist(e,this.p)>360||!this.visible(e)){
    e.repath-=dt
    if(e.repath<=0||dist(e,e.goal)<10){e.goal=waypoint(e,this.p);e.repath=.25}
    e.dir=toward(e,e.goal);e.walk+=dt
    move(e,Math.cos(e.dir)*110*dt,Math.sin(e.dir)*110*dt,32)
   }
  }else if(e.state==='fan'&&e.timer<=0){
   for(let i=-2;i<=2;i++)this.effect('spike',e,'#ffc981',.4,1,step(e,e.dir+i*.24,445))
   const a=toward(e,this.p),diff=Math.atan2(Math.sin(a-e.dir),Math.cos(a-e.dir))
   if(dist(e,this.p)<465&&Math.abs(diff)<.62)this.enemyHit(20)
   e.state='rest';e.timer=.8;e.cd=1.4
  }else if(e.state==='roots'&&e.timer<=0){
   e.state='warn';e.dir=toward(e,this.p);e.timer=.85;e.hit=false
  }else if(e.state==='warn'&&e.timer<=0){e.state='charge';e.timer=.7}
  else if(e.state==='charge'){
   const amount=790*dt,blocked=move(e,Math.cos(e.dir)*amount,Math.sin(e.dir)*amount,32)<amount*.7
   if(!e.hit&&dist(e,this.p)<e.r+15){this.enemyHit(25);e.hit=true}
   if(blocked||e.timer<=0){
    e.state='stun';e.timer=e.hp<e.max*.5?1.5:2;e.weak=e.timer;e.cd=e.timer+.65
    this.effect('num',vec(e.x,e.y-105),'#fff3ac',1,22,undefined,'藤结暴露')
   }
  }else if((e.state==='stun'||e.state==='rest')&&e.timer<=0)e.state='walk'
 }
 update(dt:number){
  if(this.result)return
  this.elapsed+=dt;this.noteTime-=dt;this.bannerTime-=dt;this.flash-=dt
  const expire=(value:number)=>value-dt<1e-8?0:value-dt
  this.cool=expire(this.cool);this.swapCD=expire(this.swapCD);this.release-=dt
  this.rollCD=expire(this.rollCD);this.hurt-=dt;this.immune-=dt
  this.fx=this.fx.filter(f=>(f.t+=dt)<f.dur)
  this.skillCD=this.skillCD.map(expire)
  for(const h of this.hazards){
   const before=h.t;h.t+=dt
   if(h.kind==='root'&&h.t>=1.15&&!h.hit){h.hit=true;if(dist(h,this.p)<h.r+14)this.enemyHit(18)}
   if(h.kind==='ember'&&Math.floor(before/.8)!==Math.floor(h.t/.8)&&dist(h,this.p)<h.r+14)this.enemyHit(8)
   if(h.kind==='wind'){
    for(const e of this.living)if(dist(h,e)<h.r){
     if(e.kind!=='deer'){
      const a=toward(e,h);move(e,Math.cos(a)*dt*130,Math.sin(a)*dt*130,22)
     }
     if(Math.floor(before*2)!==Math.floor(h.t*2)){this.damage(e,11,hues[2]);this.gain(.8)}
    }
   }
   if(h.kind==='poison'&&Math.floor(before*2)!==Math.floor(h.t*2))for(const e of this.living)if(dist(h,e)<h.r)this.damage(e,9,'#d798fa')
  }
  this.hazards=this.hazards.filter(h=>h.t<h.life)
  if(this.room>=0&&!this.tutorialActive&&(this.petClock+=dt)>5){
   this.petClock=0
   if(this.hero===0)this.hp[0]=Math.min(100,this.hp[0]+2)
   else{
    const e=this.nearest(this.p,this.inView)
    if(e){this.effect('bolt',step(this.p,-2.5,62),hues[this.hero],.25,1,e);this.damage(e,this.hero===1?10:7,hues[this.hero])}
   }
  }
  if(this.ghost>=0&&(this.rescue-=dt)<=0)this.ghost=-1
  if(this.draw>=0){const old=this.draw;this.draw+=dt;if(old<CHARGE&&this.draw>=CHARGE-1e-8){this.draw=Math.max(this.draw,CHARGE);this.sound('full');this.effect('ring',this.p,hues[this.hero],.31,56)}}
  if(this.roll>0){
   this.roll-=dt;move(this.p,Math.cos(this.rollDir)*770*dt,Math.sin(this.rollDir)*770*dt,18)
  }else{
   const mag=Math.hypot(this.moveX,this.moveY),v=(this.draw>=0?216:286)*dt/Math.max(1,mag)
   move(this.p,this.moveX*v,this.moveY*v,18);this.walk+=mag>0?dt:0
  }
  const speed=1-Math.exp(-dt*6.8)
  this.camera.x+=speed*(clamp(this.p.x+this.face*40,W/2,MW-W/2)-this.camera.x)
  this.camera.y+=speed*(clamp(this.p.y,H/2,MH-H/2)-this.camera.y)
  this.aim()
  for(const e of this.living)this.tickEnemy(e,dt)
  if(this.result)return
  this.tickArrows(dt)
  if(this.ult>=0){
   this.ult+=dt
   if(this.nextBurst<3&&this.ult>.42+.22*this.nextBurst){
    this.nextBurst++
    const targets=this.living
    if(targets.length){
     for(let i=0;i<10;i++){
      const u=targets[i%targets.length]
      this.effect('gold',step(this.p,Math.PI*1.5+(i-4.5)*.24,124),'#ffe896',.29,1,u)
     }
     for(const e of targets)this.damage(e,42,'#ffe484')
    }
   }
   if(this.ult>=1.2)this.ult=-1
  }
  if(this.intermission>0){this.intermission=expire(this.intermission);if(this.intermission===0)this.newWave()}
  else if(!this.tutorialActive&&!this.living.length&&this.ult<0)this.nextWave()
 }
}
