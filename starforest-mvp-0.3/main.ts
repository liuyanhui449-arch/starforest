import {Battle,W,H,MW,MH,CHARGE,clamp,hues,names} from './battle'
import {images,makeStage,makePortraits} from './scene'
import {fxLayer,drawMini} from './effects'
import {unlockSound,enableSound,playSound} from './sfx'

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const stage=$('stage'),home=$('home'),hud=$('hud'),modal=$('modal')
const world=$<HTMLCanvasElement>('world'),fx=$<HTMLCanvasElement>('fx'),mini=$<HTMLCanvasElement>('mini')
const pauseButton=$<HTMLButtonElement>('pause'),resume=$<HTMLButtonElement>('resume')
const restart=$<HTMLButtonElement>('restart'),homeButton=$<HTMLButtonElement>('homeBtn')
const shoot=$<HTMLButtonElement>('shoot'),dash=$<HTMLButtonElement>('dash'),change=$<HTMLButtonElement>('change')
const skill=$<HTMLButtonElement>('skill'),burst=$<HTMLButtonElement>('burst'),summon=$<HTMLButtonElement>('summon')
const stick=$('stick'),stickKnob=stick.firstElementChild as HTMLElement
const members=[0,1,2].map(i=>$<HTMLButtonElement>('h'+i))
const hpBars=members.map(m=>m.querySelector('.hp i') as HTMLElement)
const meter=$('meter'),energy=$('energy'),meterFill=meter.querySelector('.bar div') as HTMLElement
const banner=$('banner'),note=$('note'),hint=$('hint'),count=$('count')
const tutorialCard=$('tutorialCard'),tutorialTitle=$('tutorialTitle'),tutorialAction=$('tutorialAction'),tutorialReason=$('tutorialReason')
const tutorialSteps=Array.from($('tutorialSteps').children) as HTMLElement[]
const tutorialNext=$<HTMLButtonElement>('tutorialNext'),tutorialSkip=$<HTMLButtonElement>('tutorialSkip')
const guides=$('guideBody'),results=$('results'),flow=$('flow'),panel=modal.querySelector('.panel') as HTMLElement
const GEM:Record<string,{name:string,color:string,info:string}>={
 none:{name:'空槽',color:'#9dafab',info:'暂不镶嵌'},
 pierce:{name:'穿透石',color:'#9be6ff',info:'箭矢能够贯穿更多目标'},
 split:{name:'分裂石',color:'#f9d49c',info:'命中后射出次生小箭'},
 seek:{name:'追踪石',color:'#aae7ab',info:'箭矢转向附近敌人'},
 poison:{name:'施毒石',color:'#d3a4ed',info:'普攻一层，满蓄三层，最多五层'},
 bounce:{name:'弹射石',color:'#eec38e',info:'箭矢碰墙后改变飞行方向'}
}
const BLESSINGS=[
 {id:'extra',name:'流羽',info:'每轮普通射击多一支主箭',icon:'arrow'},
 {id:'recall',name:'归弦之力',info:'回收箭矢伤害提高 30%',icon:'bow'},
 {id:'wind',name:'长风',info:'扩大风场，牵引更多敌人',icon:'leaf'},
 {id:'chain',name:'雷鸣',info:'感电向额外一个目标跳跃',icon:'star'},
 {id:'toxin',name:'幽花',info:'满层毒爆后留下短暂毒雾',icon:'leaf'},
 {id:'dodge',name:'踏风',info:'完美闪避缩短换人等待',icon:'roll'}
]
const HERO=['澜歌','莉缇娅','艾洛'],ELEMENT=['水','雷','风'],BOW=['潮汐弓','鸣雷弓','风羽弓']
type Carry=ReturnType<Battle['exportCarry']>
type Checkpoint={carry:Carry,route:'spring'|'hunt'}
type Saved={version:2,unlocked:boolean,core:boolean,wins:number,weapons:number[],gear:string[][],checkpoint:Checkpoint|null,tutorialDone:boolean}
const SAVE='starforest-mvp-v2'
function defaults():Saved{return {version:2,unlocked:false,core:false,wins:0,weapons:[0,0,0],gear:[['pierce','bounce','none'],['bounce','pierce','none'],['pierce','bounce','none']],checkpoint:null,tutorialDone:false}}
const copy=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
function numeric(n:unknown,min:number,max:number):n is number{return typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max}
function validCheckpoint(value:any):value is Checkpoint{
 if(!value||!['spring','hunt'].includes(value.route)||!value.carry||typeof value.carry!=='object')return false
 const c=value.carry
 if(!Array.isArray(c.hp)||c.hp.length!==3||!c.hp.every((n:any)=>numeric(n,0,100))||!c.hp.some((n:number)=>n>0))return false
 if(!Array.isArray(c.energy)||c.energy.length!==3||!c.energy.every((n:any)=>numeric(n,0,100)))return false
 if(!Array.isArray(c.used)||c.used.length!==3||!c.used.every((n:any)=>typeof n==='boolean'))return false
 if(!numeric(c.soul,0,100)||typeof c.core!=='boolean')return false
 if(!Array.isArray(c.blessings)||!c.blessings.every((n:any)=>BLESSINGS.some(b=>b.id===n)))return false
 if(!numeric(c.meter,0,29))return false
 for(const key of ['elapsed','kills','shots','recalls','swaps','reactions','ults'])if(!numeric(c[key],0,1e8))return false
 return true
}
function load():Saved{
 try{
  const raw=localStorage.getItem(SAVE)
  if(!raw)return defaults()
  const v=JSON.parse(raw)
  if(v?.version!==2)return defaults()
  const s=defaults()
  s.unlocked=v.unlocked===true;s.core=v.core===true;s.wins=numeric(v.wins,0,1e6)?Math.floor(v.wins):0
  s.tutorialDone=v.tutorialDone===true
  if(Array.isArray(v.weapons)&&v.weapons.length===3)s.weapons=v.weapons.map((n:any)=>numeric(n,0,50)?Math.floor(n):0)
  if(Array.isArray(v.gear)&&v.gear.length===3)s.gear=v.gear.map((row:any)=>{
   const used=new Set<string>()
   return Array.from({length:3},(_,i)=>{
    const k=Array.isArray(row)?row[i]:'none'
    if(!GEM[k]||!s.unlocked&&!['none','pierce','bounce'].includes(k)||k!=='none'&&used.has(k))return 'none'
    used.add(k);return k
   })
  })
  if(validCheckpoint(v.checkpoint))s.checkpoint=copy(v.checkpoint)
  return s
 }catch{return defaults()}
}
let saved=load(),route:'spring'|'hunt'='spring',savingFailed=false
let battle:Battle,ready=false,playing=false,paused=false,modalMode='',resultShown=false
let tutorialOnly=false
let soundOn=true,touch=matchMedia('(pointer:coarse)').matches,scale=1
let shootPointer:number|null=null,stickPointer:number|null=null,mousePointer:number|null=null
let stickOrigin={x:0,y:0},shootOrigin={x:0,y:0},stickMove={x:0,y:0}
const keys=new Set<string>()
let lastFrame=0,accumulator=0,lastHUD=0
let paint:(b:Battle)=>void,paintFX:(b:Battle)=>void,primaryAction=()=>{}
const miniCtx=mini.getContext('2d')!
let drawMap=()=>{}
Object.defineProperty(window,'__game',{get:()=>battle})
;(window as any).__ready=false

function persist(){
 try{localStorage.setItem(SAVE,JSON.stringify(saved));savingFailed=false}
 catch{savingFailed=true}
 $('saveStatus').textContent=savingFailed?'本机存档失败 · 请保持页面打开':'进度已保存在本机'
 $('saveStatus').classList.toggle('failed',savingFailed)
 $('continue').hidden=!saved.checkpoint
}
function setTouch(value:boolean){
 touch=value;stage.classList.toggle('touch',touch)
 $('guideMove').textContent=touch?'左侧摇杆移动。轻点闪避键翻滚，翻滚会收起正在拉开的弓。':'WASD 或方向键移动，空格翻滚。翻滚会取消当前蓄力。'
 $('guideDraw').textContent=touch?'轻点射击键发一轮。长按并拖动瞄准，满蓄后抬指放箭。':'点击鼠标左键发一轮。按住左键拉弓，移动鼠标瞄准，松手才放箭。'
 $('guideSwap').textContent=touch?'轻点换人键或队友头像。切换间隔 2 秒，成功换人时收回落地箭。':'按 Q 循环换人，或按数字 1、2、3 选择。成功换人时收回落地箭。'
 $('guideAbility').textContent=touch?'轻点战技键使用当前角色能力。能量充满后可释放爆发，通关第一章后可携带灵鹿核心。':'E 施放战技，F 释放满能量元素爆发。通关第一章后，R 可召唤灵鹿。'
}
function fit(){
 scale=Math.min(innerWidth/W,innerHeight/H)
 stage.style.left='50%';stage.style.top='50%'
 stage.style.transform='translate(-50%,-50%) scale('+scale+')'
}
function pos(e:{clientX:number,clientY:number}){
 const r=stage.getBoundingClientRect()
 return {x:(e.clientX-r.left)/scale,y:(e.clientY-r.top)/scale}
}
function active(){return ready&&playing&&!paused&&!battle.result}
function inputSound(){unlockSound()}
function resetInput(){
 keys.clear();stickMove={x:0,y:0}
 shootPointer=stickPointer=mousePointer=null
 stickKnob.style.transform='translate(0px,0px)'
 shoot.classList.remove('pressed');stick.classList.remove('pressed')
 if(battle)battle.resetInput()
}
function showModal(mode:string,title:string,html='',action=()=>closeModal(),button='继续'){
 paused=true;resetInput();modalMode=mode;modal.hidden=false;stage.classList.add('paused')
 panel.classList.toggle('wide',mode==='camp'||mode==='equip'||mode==='blessing'||mode==='reward')
 $('modalTitle').textContent=title
 guides.hidden=mode!=='guide'&&mode!=='pause';results.hidden=true;flow.hidden=!html;flow.innerHTML=html
 restart.hidden=true;homeButton.hidden=true;resume.hidden=false;resume.textContent=button;primaryAction=action
 lastFrame=0;accumulator=0
}
function closeModal(){
 modal.hidden=true;modalMode='';stage.classList.remove('paused');lastFrame=0;accumulator=0
 if(playing&&!battle.result)paused=false
}
function pause(){
 if(!active())return
 showModal('pause','稍作休息')
 resume.textContent='继续冒险';restart.hidden=false;restart.textContent=battle.room<0?'重新挑战':'重新开始本章'
 homeButton.hidden=false
}
function begin(b:Battle){
 resetInput();battle=b;battle.mouse=null;battle.autoAim=true
 playing=true;paused=false;resultShown=false
 stage.classList.add('playing');stage.classList.remove('victory','paused')
 home.hidden=true;hud.hidden=false;pauseButton.hidden=false;modal.hidden=true;modalMode=''
 lastFrame=0;accumulator=0;lastHUD=0;updateHUD()
}
function startTrial(){if(ready){inputSound();tutorialOnly=false;begin(new Battle(playSound))}}
function startRoom(room:number,carry?:Carry){
 inputSound();tutorialOnly=false
 begin(new Battle(playSound,{room,route,carry:carry&&copy(carry),equipment:copy(saved.gear),core:saved.core,weapons:[...saved.weapons],tutorial:room===0&&!saved.tutorialDone}))
}
function replayTutorial(){
 if(!ready)return
 inputSound();tutorialOnly=true
 begin(new Battle(playSound,{room:0,equipment:copy(saved.gear),core:saved.core,weapons:[...saved.weapons],tutorial:true}))
}
function finishLesson(){
 if(!active()||!battle.tutorialActive)return
 inputSound();resetInput()
 if(battle.tutorial==='ready'){saved.tutorialDone=true;persist()}
 battle.finishTutorial()
 if(tutorialOnly)returnHome();else updateHUD()
}
function newAdventure(){
 if(!ready)return
 inputSound();resetInput();playing=false;hud.hidden=true;pauseButton.hidden=true;home.hidden=false
 route='spring'
 showModal('story','第三十七个面包','<div class="letter"><p class="eyebrow">来自消失的铃谷村</p><blockquote>“面包伯伯，明天请送三十七个。<br>守门的鹿也要一个。”</blockquote><p class="signature">—— 小满</p><p>面包师每天都会多烤三十六个面包，却想不起是谁订的。<br>今天，封了三年的邮筒里飞出这封信。</p><p>三位弓手背上邮袋，循着红羽箭走进森林。</p></div>',()=>{saved.checkpoint=null;persist();startRoom(0)},'出发，循箭入林')
 homeButton.hidden=false
}
function returnHome(){
 resetInput();playing=false;paused=false;resultShown=false
 home.hidden=false;hud.hidden=true;pauseButton.hidden=true;modal.hidden=true;modalMode=''
 stage.classList.remove('playing','paused','victory','teaching')
 tutorialOnly=false
 $('continue').hidden=!saved.checkpoint
 lastFrame=0;accumulator=0
}
function continueBoss(){
 const point=saved.checkpoint
 if(!point)return
 route=point.route;startRoom(4,point.carry)
}
function swap(target=battle.nextHero()){
 if(!active())return
 inputSound()
 if(!battle.switchTo(target)&&target!==battle.hero){
  if(battle.hp[target]<=0)battle.message('同伴正在等待救援')
  else if(battle.swapCD>0)battle.message('换人准备中 · '+battle.swapCD.toFixed(1)+' 秒',.65)
 }
}
function cast(action:'skill'|'burst'|'summon'){
 if(!active()||battle.room<0)return
 inputSound()
 if(action==='skill')battle.castSkill()
 if(action==='burst')battle.castBurst()
 if(action==='summon')battle.summon()
}
function gemOptions(selected:string){
 return Object.entries(GEM).filter(([k])=>saved.unlocked||['none','pierce','bounce'].includes(k))
  .map(([k,v])=>'<option value="'+k+'"'+(selected===k?' selected':'')+'>'+v.name+'</option>').join('')
}
function gemEditor(){
 return '<div class="gearGrid">'+HERO.map((name,i)=>
  '<article class="gearCard" style="--hero:'+hues[i]+'"><canvas data-portrait="'+i+'"></canvas><h3>'+name+'<small>'+ELEMENT[i]+'</small></h3>'+
  '<p>'+BOW[i]+' <b>+'+saved.weapons[i]+'</b><span>伤害加成 '+saved.weapons[i]*8+'%</span></p>'+
  '<div class="slots">'+saved.gear[i].map((g,j)=>'<label><span>'+['①','②','③'][j]+'</span><select data-hero="'+i+'" data-slot="'+j+'" aria-label="'+name+'第'+(j+1)+'孔">'+gemOptions(g)+'</select></label>').join('')+'</div>'+
  '<div class="gemDesc" data-hero-desc="'+i+'"></div></article>').join('')+'</div>'+
  '<p class="orderHint">宝石从左到右生效。分裂 → 追踪，让小箭分别寻敌。追踪 → 分裂，让主箭先寻敌。</p>'
}
function bindGemEditor(){
 flow.querySelectorAll<HTMLCanvasElement>('canvas[data-portrait]').forEach(c=>{
  c.width=c.height=152;const source=$<HTMLCanvasElement>('face'+c.dataset.portrait)
  c.getContext('2d')!.drawImage(source,0,0,152,152)
 })
 function descriptions(){
  flow.querySelectorAll<HTMLElement>('[data-hero-desc]').forEach(el=>{
   const row=saved.gear[Number(el.dataset.heroDesc)]
   el.textContent=row.filter(k=>k!=='none').map(k=>GEM[k].name).join(' → ')||'尚未镶嵌宝石'
  })
 }
 flow.querySelectorAll<HTMLSelectElement>('select[data-hero]').forEach(select=>select.onchange=()=>{
  const i=Number(select.dataset.hero),j=Number(select.dataset.slot),next=select.value,previous=saved.gear[i][j]
  const duplicate=saved.gear[i].findIndex((v,n)=>n!==j&&v===next&&v!=='none')
  if(duplicate>=0)saved.gear[i][duplicate]=previous
  saved.gear[i][j]=next
  flow.querySelectorAll<HTMLSelectElement>('select[data-hero="'+i+'"]').forEach(s=>s.value=saved.gear[i][Number(s.dataset.slot)])
  if(playing&&battle.room>=0)battle.gear=copy(saved.gear)
  descriptions();persist();playSound('tap')
 })
 descriptions()
}
function camp(){
 inputSound()
 showModal('camp','风车镇 · 营地整备','<p class="flowIntro">'+(saved.core?'灵鹿已经与你结契。下一次冒险可积攒灵魂能量并召唤它。':'弓手已经就绪。每人独立配装，宝石顺序会改变箭的行为。')+'</p>'+gemEditor()+
 '<p class="campFoot">主线通关 '+saved.wins+' 次　'+(saved.unlocked?'五种宝石已解锁':'穿透石、弹射石可用。通关苔光回廊后解锁其他宝石。')+'</p>',()=>closeModal(),'整备完成')
 bindGemEditor()
}
function chooseBlessing(after:()=>void){
 const candidates=BLESSINGS.filter(b=>!battle.blessings.includes(b.id))
 for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]]}
 const choices=candidates.slice(0,3)
 showModal('blessing','林间祝福','<p class="flowIntro">选取一项，在本次冒险中生效。</p><div class="pickGrid">'+choices.map(b=>
  '<button class="pickCard" data-blessing="'+b.id+'"><svg><use href="#'+b.icon+'"/></svg><b>'+b.name+'</b><span>'+b.info+'</span><em>选择祝福</em></button>').join('')+'</div>')
 resume.hidden=true
 let chosen=false
 flow.querySelectorAll<HTMLButtonElement>('[data-blessing]').forEach(button=>button.onclick=()=>{
  if(chosen)return;chosen=true;inputSound();playSound('tap');battle.addBlessing(button.dataset.blessing!);after()
 })
}
function routeChoice(){
 showModal('route','鹿蹄印在这里分开','<p class="flowIntro">远处传来泉水声，另一条路上留着沉重的盾痕。</p><div class="pickGrid two">'+
 '<button class="pickCard" data-route="spring"><svg><use href="#leaf"/></svg><b>前往治愈泉室</b><span>存活队友恢复 40 生命，倒下者以 30 生命归队。<br>不会重置战斗救援次数。</span><em>休息路线</em></button>'+
 '<button class="pickCard" data-route="hunt"><svg><use href="#bow"/></svg><b>挑战精英猎场</b><span>连续迎战两波敌人。<br>胜利后选一把弓强化 +1。</span><em>奖励路线</em></button></div>')
 resume.hidden=true
 flow.querySelectorAll<HTMLButtonElement>('[data-route]').forEach(button=>button.onclick=()=>{
  route=button.dataset.route as 'spring'|'hunt';startRoom(2,battle.exportCarry())
 })
}
function equipReward(){
 if(!saved.unlocked){
  saved.unlocked=true
  saved.gear=saved.gear.map(row=>row.includes('poison')?row:row.map((k,i)=>i===2?'poison':k))
 }
 battle.gear=copy(saved.gear);persist()
 showModal('equip','苔光回廊 · 新宝石','<p class="flowIntro">你找到了施毒石、分裂石和追踪石。已为每位弓手的第三孔装上施毒石，可以自由调整。</p>'+gemEditor()+
 '<p class="campFoot">艾洛蹲下看着树皮。“鹿角是朝外顶的。它在挡着什么。”</p>',routeChoice,'选一条路继续')
 bindGemEditor()
}
function awardWeapon(after:()=>void,title='带回一把新弓'){
 showModal('reward',title,'<p class="flowIntro">给一位同伴换上强化弓，永久增加 8% 武器伤害。</p><div class="pickGrid">'+HERO.map((name,i)=>
  '<button class="pickCard" data-reward="'+i+'" style="--hero:'+hues[i]+'"><svg><use href="#bow"/></svg><b>'+BOW[i]+' +'+(saved.weapons[i]+1)+'</b><span>'+name+' · 伤害加成<br>'+saved.weapons[i]*8+'% → '+(saved.weapons[i]+1)*8+'%</span><em>交给'+name+'</em></button>').join('')+'</div>')
 resume.hidden=true
 let claimed=false
 flow.querySelectorAll<HTMLButtonElement>('[data-reward]').forEach(button=>button.onclick=()=>{
  if(claimed)return;claimed=true
  const i=Number(button.dataset.reward)
  saved.weapons[i]=Math.min(50,saved.weapons[i]+1);battle.weapons=[...saved.weapons]
  persist();playSound('tap');after()
 })
}
function bossIntro(){
 saved.checkpoint={carry:copy(battle.exportCarry()),route};persist()
 showModal('story','森鹿祭坛','<div class="letter"><p class="eyebrow">通往铃谷村的最后一道门</p><blockquote>灵鹿冲向小队，却突然侧身，<br>用鹿角顶住身后的裂口。</blockquote><p>“看它背上，藤在拉它！”莉缇娅喊道。</p><p>打断黑藤。等冲撞结束，瞄准背上的发光藤结。</p><p class="campFoot">首领前检查点已保存，失败后可从这里重新挑战。</p></div>',()=>startRoom(4,saved.checkpoint!.carry),'救下灵鹿')
}
function roomComplete(){
 if(battle.room===0)chooseBlessing(()=>startRoom(1,battle.exportCarry()))
 else if(battle.room===1)equipReward()
 else if(battle.room===2){
  if(route==='hunt')awardWeapon(()=>startRoom(3,battle.exportCarry()),'猎场战利品')
  else showModal('story','治愈泉室','<div class="letter"><blockquote>泉水映出三人的倒影。<br>背包里的面包还是温热的。</blockquote><p>存活队友恢复 40 生命，倒下的同伴以 30 生命归队。战斗救援次数不会重置。</p></div>',()=>startRoom(3,battle.exportCarry()),'前往古树庭院')
 }else if(battle.room===3)chooseBlessing(bossIntro)
}
function showResult(){
 const win=battle.result==='win',campaign=battle.room>=0
 showModal('result',win?(campaign?'第一章 · 请签收':'风庭试炼完成'):'暂别风庭')
 results.hidden=false;guides.hidden=true;flow.hidden=true
 stage.classList.toggle('victory',win)
 const seconds=Math.floor(battle.elapsed),time=String(Math.floor(seconds/60)).padStart(2,'0')+' : '+String(seconds%60).padStart(2,'0')
 results.innerHTML='<p class="summary">'+(win?(campaign?'灵鹿叼走了第三十七个面包。双鲤月庭的渡船铃，在远处响起。':'风与回箭，记住了你的身影。'):'调整站位，让回来的箭穿过敌人。')+'</p><div class="stats">'+
  [['用时',time],['击败敌人',String(battle.kills)],['收回箭矢',String(battle.recalls)],['感电次数',String(battle.reactions)],['万箭归宗',String(battle.ults)],['主动换人',String(battle.swaps)]].map(([label,value])=>'<div><strong>'+value+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
  (win&&campaign?'<small>已解锁灵鹿核心。第二次冒险可以携带它。</small>':'')
 homeButton.hidden=false
 if(!win&&campaign&&saved.checkpoint){resume.textContent='从祭坛前重试';primaryAction=continueBoss}
 else if(campaign){resume.textContent=win?'返回营地':'重新出发';primaryAction=win?()=>{returnHome();camp()}:newAdventure}
 else {resume.textContent='再挑战一次';primaryAction=startTrial}
}
function finished(){
 resetInput();paused=true;updateHUD()
 if(battle.result==='room'){roomComplete();return}
 if(battle.result==='win'&&battle.room>=0){
  showModal('story','第三十七个面包','<div class="letter"><p class="eyebrow">黑藤散开，灵鹿低下了头</p><blockquote>它叼走了那个多准备的面包，<br>又把一枚双鲤铜扣放在你的手心。</blockquote><p>灵鹿愿意与你缔结契约。<br>下次出发时，带上它赠予的核心。</p></div>',()=>awardWeapon(()=>{
   saved.core=true;saved.wins++;saved.checkpoint=null;persist();showResult()
  },'森鹿的谢礼'),'收下谢礼')
 }else showResult()
}
function updateTutorial(){
 const lesson=battle.tutorial,show=battle.tutorialActive
 tutorialCard.hidden=!show;stage.classList.toggle('teaching',show)
 const focused:HTMLElement[]=[]
 if(show){
  const index=['water','recall','skill','burst','ready'].indexOf(lesson)
  tutorialSteps.forEach((item,i)=>{item.classList.toggle('done',i<index);item.classList.toggle('current',i===index)})
  $('tutorialProgress').textContent=lesson==='ready'?'练习完成':(index+1)+' / 4'
  const wrongHero=battle.hero!==(lesson==='water'?0:1)
  if(lesson==='water'){
   tutorialTitle.textContent='先让水箭命中'
   tutorialAction.textContent=wrongHero?(touch?'轻点澜歌头像，切回水弓。':'按 1，切回水弓澜歌。'):(touch?'轻点右侧射击键，让水箭穿过前方目标。':'鼠标瞄准前方目标，点击左键放出水箭。')
   tutorialReason.textContent='水滴标记代表已挂水。箭会穿过目标，留在它身后。'
   focused.push(wrongHero?members[0]:shoot)
  }else if(lesson==='recall'){
   tutorialTitle.textContent='切雷回箭，触发感电'
   const returning=battle.arrows.some(a=>a.phase==='back')
   if(returning)tutorialAction.textContent='让回箭穿过带水滴的目标，等待感电命中。'
   else if(battle.hero===1){tutorialAction.textContent=touch?'先轻点澜歌头像再补一箭，再切雷收回。':'按 1 切回澜歌补一箭，再按 2 切雷收回。';focused.push(members[0])}
   else if(battle.floor.length===0){tutorialAction.textContent='等箭落在目标身后，再切换莉缇娅。';focused.push(shoot)}
   else{tutorialAction.textContent=touch?'轻点莉缇娅头像，水箭将化为雷箭返回。':'按 2 切换莉缇娅，水箭将化为雷箭返回。';focused.push(members[1],change)}
   tutorialReason.textContent='水 + 雷 = 感电。敌人要位于你和落箭之间；换人间隔 2 秒。'
  }else if(lesson==='skill'){
   tutorialTitle.textContent='用一次元素战技'
   tutorialAction.textContent=wrongHero?(touch?'轻点莉缇娅头像，再使用战技。':'按 2 切回莉缇娅，再按 E 使用战技。'):(touch?'靠近练习目标，轻点右侧「战技」。':'靠近练习目标，按 E 释放雷链战技。')
   tutorialReason.textContent='战技有独立冷却。雷链命中目标后，继续练习元素爆发。'
   focused.push(wrongHero?members[1]:skill)
  }else if(lesson==='burst'){
   tutorialTitle.textContent='释放元素爆发'
   tutorialAction.textContent=wrongHero?(touch?'轻点莉缇娅头像，切回雷弓。':'按 2，切回莉缇娅。'):(touch?'让目标留在视野中，轻点右侧「爆发」。':'让目标留在视野中，按 F 释放元素爆发。')
   tutorialReason.textContent='本次练习已补满能量。实战靠命中积攒；与万箭归宗计数分开。'
   focused.push(wrongHero?members[1]:burst)
  }else{
   tutorialTitle.textContent='配合已经学会了'
   tutorialAction.textContent='水箭铺场 → 切雷回收 → 战技衔接 → 满能量爆发'
   tutorialReason.textContent=tutorialOnly?'练习结束，可以回到主菜单。正式战斗别忘了移动和翻滚。':'实战即将开始。三人血量各自保留，注意走位，别用生命硬扛。'
   focused.push(tutorialNext)
  }
  tutorialNext.hidden=lesson!=='ready';tutorialNext.textContent=tutorialOnly?'完成练习':'开始实战'
  tutorialSkip.hidden=lesson==='ready';tutorialSkip.textContent=tutorialOnly?'退出练习':'跳过本次'
 }
 for(const el of [...members,shoot,change,skill,burst,tutorialNext])el.classList.toggle('tutorialFocus',focused.includes(el))
}
function updateHUD(){
 const campaign=battle.room>=0
 stage.classList.toggle('campaign',campaign)
 for(let i=0;i<3;i++){
  const member=members[i];member.hidden=i>=battle.hp.length
  if(member.hidden)continue
  const current=battle.hero===i,down=battle.hp[i]<=0
  member.classList.toggle('active',current);member.classList.toggle('down',down)
  member.classList.toggle('cooldown',!current&&battle.swapCD>0)
  member.dataset.cool=!current&&battle.swapCD>0?battle.swapCD.toFixed(1):''
  member.disabled=down||(!current&&battle.swapCD>0)
  hpBars[i].style.width=clamp(battle.hp[i],0,100)+'%'
  member.title=HERO[i]+' · '+Math.ceil(battle.hp[i])+'/100'+(current?' · 当前出场':'')
  const small=member.querySelector('small')!
  small.textContent=down?(battle.ghost===i?'救援 '+Math.ceil(battle.rescue)+'s':'倒下'):ELEMENT[i]
  const ep=member.querySelector<HTMLElement>('.ep i')
  if(ep)ep.style.width=(battle.energy?.[i]||0)+'%'
 }
 $('arrows').textContent=String(battle.floor.length)
 energy.textContent=battle.pending?'已就绪':battle.meter+' / 30'
 meterFill.style.width=(battle.pending?100:battle.meter/30*100)+'%'
 meter.classList.toggle('ready',battle.pending)
 $('chapter').textContent=battle.tutorialActive?'林门石廊 · 出发前练习':battle.roomName||'蒲公英风庭'
 count.innerHTML=battle.tutorialActive?'<b>弓手协作</b><small>练习目标不会攻击</small>':'<b>第 '+battle.wave+' 波</b><span> / '+(battle.waveMax||3)+'</span><small>'+(battle.intermission>0?'即将来袭 '+Math.ceil(battle.intermission)+'s':'剩余 '+battle.living.length+' 只')+'</small>'
 $('pathline').textContent=campaign?['林门石廊','苔光回廊',route==='spring'?'治愈泉室':'精英猎场','古树庭院','森鹿祭坛'].map((n,i)=>i===battle.room?'◆ '+n:i<battle.room?'✓':n).join('　·　'):''
 banner.hidden=battle.bannerTime<=0||battle.tutorialActive;banner.textContent=battle.banner
 banner.classList.toggle('ultimate',battle.banner==='万箭归宗')
 note.hidden=battle.noteTime<=0;note.textContent=battle.note
 let text=''
 if(battle.ghost>=0)text=battle.room>=0?'救援 '+Math.ceil(battle.rescue)+' 秒 · 再击败 '+battle.need+' 只 / 对精英造成 10% 生命伤害':'救援倒计时 '+Math.ceil(battle.rescue)+' 秒 · 击败敌人或攻击精英'
 else if(battle.elapsed<7)text=touch?'摇杆走位 · 点射 / 长按蓄力 · 抬指放箭':'WASD 走位 · 左键点射 / 按住蓄力 · 松手放箭'
 else if(battle.recalls===0&&battle.floor.length>0)text=touch?'走到怪群另一侧，再轻点队友头像收箭':'让敌人站在你和落箭之间，再按 Q 收箭'
 else if(battle.elapsed<20&&battle.reactions===0)text='先用水箭挂水，再切雷弓回收，触发感电'
 else if(battle.pending)text='箭阵已就绪 · 有敌人时主动换人释放'
 hint.textContent=text;hint.hidden=!text||battle.tutorialActive
 shoot.style.setProperty('--charge',String(clamp(battle.draw/CHARGE,0,1)))
 shoot.classList.toggle('charged',battle.draw>=CHARGE)
 shoot.style.setProperty('--element',hues[battle.hero])
 change.disabled=battle.swapCD>0||battle.nextHero()===battle.hero
 change.querySelector('span')!.textContent=battle.swapCD>0?battle.swapCD.toFixed(1):''
 dash.disabled=battle.rollCD>0;dash.querySelector('span')!.textContent=battle.rollCD>0?battle.rollCD.toFixed(1):''
 $('abilities').hidden=!campaign
 if(campaign){
  const cd=battle.skillCD[battle.hero],en=battle.energy[battle.hero]
  skill.disabled=cd>0;skill.querySelector('span')!.textContent=cd>0?cd.toFixed(1):''
  burst.disabled=en<100;burst.querySelector('span')!.textContent=en<100?Math.floor(en)+'%':''
  burst.classList.toggle('ready',en>=100)
  summon.disabled=!battle.core||battle.soul<100
  summon.querySelector('span')!.textContent=battle.core?(battle.soul<100?Math.floor(battle.soul)+'%':''):'未契约'
  summon.classList.toggle('ready',battle.core&&battle.soul>=100)
 }
 updateTutorial();drawMap()
}
function bind(){
 $('play').onclick=newAdventure
 $('trial').onclick=startTrial
 $('camp').onclick=camp
 $('continue').onclick=continueBoss
 $('tutorialReplay').onclick=replayTutorial
 tutorialNext.onclick=finishLesson
 tutorialSkip.onclick=finishLesson
 $('tutorialRestart').onclick=()=>{if(active()&&battle.tutorialActive){inputSound();resetInput();battle.restartTutorial();updateHUD()}}
 $('guide').onclick=()=>{inputSound();playSound('tap');showModal('guide','风庭行记','',closeModal,'明白了')}
 pauseButton.onclick=pause
 resume.onclick=()=>{inputSound();playSound('tap');primaryAction()}
 restart.onclick=()=>battle.room<0?startTrial():newAdventure()
 homeButton.onclick=()=>{inputSound();playSound('tap');returnHome()}
 members.forEach((m,i)=>{
  m.onclick=()=>swap(i)
  const ep=document.createElement('span');ep.className='ep';ep.innerHTML='<i></i>';m.querySelector('.info')!.append(ep)
 })
 $('audio').onclick=()=>{
  soundOn=!soundOn;enableSound(soundOn);if(soundOn){inputSound();playSound('tap')}
  $('audio').setAttribute('aria-label',soundOn?'关闭音效':'开启音效')
  $('audio').title=soundOn?'关闭音效':'开启音效'
  $('audio').querySelector('use')!.setAttribute('href',soundOn?'#volume':'#muted')
  $('audio').classList.toggle('off',!soundOn)
  try{localStorage.setItem('starforest-sound',soundOn?'on':'off')}catch{}
 }
 $('fullscreen').onclick=async()=>{
  inputSound()
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{if(playing)battle.message('请使用浏览器的全屏功能')}
  fit()
 }
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLSelectElement)return
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyQ','Digit1','Digit2','Digit3','KeyE','KeyF','KeyR','Escape','KeyP'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  inputSound()
  if(e.code==='Escape'||e.code==='KeyP'){
   if(['pause','guide','camp'].includes(modalMode))closeModal();else pause()
   return
  }
  if(!active())return
  keys.add(e.code)
  if(e.code==='Space')battle.dodge()
  if(e.code==='KeyQ')swap()
  if(['Digit1','Digit2','Digit3'].includes(e.code)){const i=Number(e.code.slice(-1))-1;if(i<battle.hp.length)swap(i)}
  if(e.code==='KeyE')cast('skill')
  if(e.code==='KeyF')cast('burst')
  if(e.code==='KeyR')cast('summon')
 })
 document.addEventListener('keyup',e=>keys.delete(e.code))
 stage.addEventListener('contextmenu',e=>e.preventDefault())
 stage.addEventListener('pointerdown',e=>{
  if(!active()||e.pointerType==='touch'||e.button!==0)return
  if(e.target!==world&&e.target!==fx)return
  e.preventDefault();setTouch(false);inputSound()
  battle.mouse=pos(e);battle.autoAim=false;mousePointer=e.pointerId
  stage.setPointerCapture(e.pointerId);battle.startDraw()
 })
 stage.addEventListener('pointermove',e=>{
  if(!active()||e.pointerType==='touch')return
  battle.mouse=pos(e);battle.autoAim=false
 })
 stage.addEventListener('pointerup',e=>{
  if(e.pointerId!==mousePointer)return
  e.preventDefault();mousePointer=null
  if(active()){battle.mouse=pos(e);battle.shoot()}else battle.cancel()
  if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId)
 })
 for(const event of ['pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{
  if((e as PointerEvent).pointerId!==mousePointer)return
  mousePointer=null;battle.cancel()
 })
 stick.addEventListener('pointerdown',e=>{
  if(!active()||stickPointer!==null)return
  e.preventDefault();e.stopPropagation();inputSound();setTouch(true)
  stickPointer=e.pointerId;stickOrigin=pos(e);stickMove={x:0,y:0}
  stick.setPointerCapture(e.pointerId);stick.classList.add('pressed')
 })
 stick.addEventListener('pointermove',e=>{
  if(e.pointerId!==stickPointer||!active())return
  e.preventDefault();const p=pos(e),dx=p.x-stickOrigin.x,dy=p.y-stickOrigin.y,len=Math.hypot(dx,dy)
  const radius=48,ratio=len>radius?radius/len:1
  stickMove={x:dx*ratio/radius,y:dy*ratio/radius}
  stickKnob.style.transform='translate('+dx*ratio+'px,'+dy*ratio+'px)'
 })
 const releaseStick=(e:PointerEvent)=>{
  if(e.pointerId!==stickPointer)return
  e.preventDefault();stickPointer=null;stickMove={x:0,y:0}
  stickKnob.style.transform='translate(0px,0px)';stick.classList.remove('pressed')
 }
 stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);stick.addEventListener('lostpointercapture',releaseStick)
 shoot.addEventListener('pointerdown',e=>{
  if(!active()||shootPointer!==null)return
  e.preventDefault();e.stopPropagation();inputSound();setTouch(true)
  shootPointer=e.pointerId;shootOrigin=pos(e);battle.mouse=null
  shoot.setPointerCapture(e.pointerId);shoot.classList.add('pressed');battle.startDraw()
 })
 shoot.addEventListener('pointermove',e=>{
  if(e.pointerId!==shootPointer||!active())return
  e.preventDefault();const p=pos(e),dx=p.x-shootOrigin.x,dy=p.y-shootOrigin.y
  if(Math.hypot(dx,dy)>8){battle.autoAim=false;battle.angle=Math.atan2(dy,dx)}
 })
 shoot.addEventListener('pointerup',e=>{
  if(e.pointerId!==shootPointer)return
  e.preventDefault();e.stopPropagation();shootPointer=null;shoot.classList.remove('pressed')
  if(active())battle.shoot();else battle.cancel()
 })
 const cancelShot=(e:PointerEvent)=>{
  if(e.pointerId!==shootPointer)return
  shootPointer=null;shoot.classList.remove('pressed');battle.cancel()
 }
 shoot.addEventListener('pointercancel',cancelShot);shoot.addEventListener('lostpointercapture',cancelShot)
 dash.addEventListener('pointerdown',e=>{if(active()){e.preventDefault();e.stopPropagation();inputSound();battle.dodge()}})
 change.addEventListener('pointerdown',e=>{if(active()){e.preventDefault();e.stopPropagation();swap()}})
 for(const [button,kind] of [[skill,'skill'],[burst,'burst'],[summon,'summon']] as const)button.addEventListener('pointerdown',e=>{if(active()){e.preventDefault();e.stopPropagation();cast(kind)}})
 addEventListener('blur',()=>{if(active())pause();else resetInput()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())pause()})
 addEventListener('resize',fit);document.addEventListener('fullscreenchange',fit)
}
function tick(now:number){
 requestAnimationFrame(tick)
 if(!ready)return
 const delta=lastFrame?Math.min((now-lastFrame)/1000,.12):0;lastFrame=now
 if(active()){
  accumulator+=delta
  while(accumulator>=1/60){
   battle.moveX=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stickMove.x
   battle.moveY=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+stickMove.y
   battle.update(1/60);accumulator-=1/60
   if(battle.result)break
  }
 }else accumulator=0
 if(playing){
  paint(battle);paintFX(battle)
  if(now-lastHUD>50){updateHUD();lastHUD=now}
  if(battle.result&&!resultShown){resultShown=true;finished()}
 }
}
async function boot(){
 fit();setTouch(touch)
 try{soundOn=localStorage.getItem('starforest-sound')!=='off'}catch{}
 enableSound(soundOn)
 $('audio').querySelector('use')!.setAttribute('href',soundOn?'#volume':'#muted')
 const img=await images()
 const keyart='url("'+img.keyart.src+'")'
 home.style.backgroundImage=keyart
 home.style.backgroundColor='#123d46';home.style.backgroundSize='cover';home.style.backgroundPosition='center'
 home.hidden=false
 $('backdrop').style.backgroundImage=keyart
 makePortraits(img)
 const density=Math.min(devicePixelRatio||1,1.5)
 world.width=Math.round(W*density);world.height=Math.round(H*density);fx.width=world.width;fx.height=world.height
 paint=makeStage(world,img);paintFX=fxLayer(fx)
 mini.style.backgroundImage='url("'+img.court.src+'")';mini.style.backgroundSize='100% 100%'
 miniCtx.setTransform(mini.width/MW,0,0,mini.height/MH,0,0);drawMap=()=>drawMini(miniCtx,battle)
 battle=new Battle();paint(battle);paintFX(battle)
 for(let i=0;i<12;i++){
  const m=document.createElement('i');m.style.left=(9+i*7.7)%100+'%';m.style.top=(i*13.7)%100+'%';m.style.animationDelay=(-i*1.3)+'s';$('motes').append(m)
 }
 $('continue').hidden=!saved.checkpoint
 $('saveStatus').textContent=saved.wins?'已完成第一章 '+saved.wins+' 次　·　本机存档':saved.checkpoint?'森鹿祭坛前检查点已保存':''
 bind();ready=true;(window as any).__ready=true;$('loader').hidden=true
 requestAnimationFrame(tick)
}
boot().catch(err=>{
 console.error(err)
 const message=$('loader').querySelector('span')!
 message.textContent='风庭加载失败，请用新版 Chrome 或 Edge 重新打开。'
 const retry=document.createElement('button');retry.className='primary';retry.textContent='重新载入';retry.onclick=()=>location.reload();$('loader').append(retry)
})

