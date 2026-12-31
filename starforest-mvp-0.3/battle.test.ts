// Bundle with esbuild --platform=node and run with Node. No renderer or test framework required.
import {Battle,valid} from './battle'

const failures:string[] = []
function test(name:string, scenario:()=>void) {
  try {
    scenario()
    console.log('PASS', name)
  } catch (err) {
    failures.push(name)
    console.error('FAIL', name, err instanceof Error ? err.message : String(err))
  }
}
function check(ok:boolean, why:string) {
  if (!ok) throw new Error(why)
}
function advance(b:Battle, frames:number, hz=60) {
  for (let i=0; i<frames; i++) b.update(1/hz)
}
function tap(b:Battle) {
  b.startDraw()
  b.shoot()
}

test('hold does not fire; a release consumes exactly one draw', () => {
  const sounds:string[]=[]
  const b=new Battle(key=>sounds.push(key))
  b.startDraw()
  advance(b,120)
  check(!b.shots&&!b.arrows.length,'fired before release')
  check(sounds.filter(k=>k==='full').length===1,'charge indicator should play once')
  b.shoot()
  check(b.shots===1&&b.arrows.length===1&&b.arrows[0].power,'expected one charged shot')
  advance(b,30)
  b.shoot()
  check(b.shots===1,'a second release fired again')
})

test('tap, sub-threshold and fully charged shots', () => {
  for (const hz of [30,60,120]) {
    const fullFrames=hz*.8
    for(const frames of [0,fullFrames-1,fullFrames,fullFrames+1]){
      const sounds:string[]=[]
      const b=new Battle(key=>sounds.push(key))
      b.startDraw()
      advance(b,frames,hz)
      const charged=frames>=fullFrames
      const at=' at '+frames+'/'+hz+' s'
      check((b.draw>=.8)===charged,'incorrect displayed draw'+at)
      check(sounds.filter(k=>k==='full').length===Number(charged),'incorrect charge cue'+at)
      b.shoot()
      check(b.shots===1&&b.arrows[0].power===charged,'incorrect shot'+at)
    }
  }
})

test('cooldown blocks early taps and allows the next ready shot', () => {
  for (const hz of [30,60,120]) for (const hero of [0,1]) {
    const b=new Battle()
    if (hero===1) b.switchTo(1)
    tap(b)
    const frames=Math.ceil(hz*(hero===0?.4:.25))
    advance(b,frames-1,hz)
    tap(b)
    check(b.shots===1,'early shot accepted')
    advance(b,1,hz)
    tap(b)
    check(b.shots===2,'next shot rejected at '+frames+'/'+hz+' s')
  }
})

test('swap and dodge unlock on the first ready frame', () => {
  for(const hz of [30,60,120]){
    const b=new Battle()
    b.switchTo(1)
    b.dodge()
    const frames=Math.ceil(1.25*hz)
    advance(b,frames-1,hz)
    check(b.rollCD>0,'dodge unlocked early')
    advance(b,1,hz)
    check(b.rollCD===0,'dodge still locked at '+frames+'/'+hz+' s')
    advance(b,hz*2-frames-1,hz)
    check(!b.switchTo(0),'swap unlocked early')
    advance(b,1,hz)
    check(b.swapCD===0&&b.switchTo(0),'swap still locked at 2 s, '+hz+' Hz')
  }
})

test('dodge, input loss and a successful swap cancel draws', () => {
  for(const cancel of [(b:Battle)=>b.dodge(),(b:Battle)=>b.resetInput(),(b:Battle)=>b.switchTo(1)]) {
    const b=new Battle()
    b.startDraw()
    advance(b,55)
    cancel(b)
    advance(b,18)
    b.shoot()
    check(b.draw<0&&b.shots===0,'cancelled draw produced a shot')
  }
})

test('only grounded arrows return, and only a completed return counts', () => {
  const b=new Battle()
  tap(b)
  advance(b,46)
  tap(b)
  check(!b.switchTo(0)&&b.floor.length===1,'same hero recalled arrows')
  check(b.switchTo(1)&&!b.switchTo(0)&&b.swaps===1,'switch cooldown not enforced')
  check(b.floor.length===0&&b.arrows.filter(a=>a.phase==='back'&&a.type===1).length===1,'incorrect return group')
  check(b.arrows.some(a=>a.phase==='out'&&a.type===0),'mid-air arrow changed')
  advance(b,8)
  check(b.recalls===0&&b.meter===0,'return counted too soon')
  advance(b,40)
  check(b.recalls===1&&b.meter===1&&b.floor.length===1,'expected one recovered, one landed')
  check(!b.switchTo(0)&&b.floor.length===1,'rejected swap moved a grounded arrow')
  advance(b,74)
  check(b.switchTo(0),'cooldown did not end')
  advance(b,42)
  check(b.recalls===2&&b.arrows.length===0,'second arrow never returned')
})

test('a real water shot followed by a lightning recall conducts', () => {
  const b=new Battle()
  const first=b.living[0]
  tap(b)
  advance(b,46)
  const before=first.hp
  check(before<first.max&&first.wet>0&&b.floor.length===1,'water did not hit and land')
  check(!b.reactions&&!b.meter,'water shot triggered reaction or meter')
  b.switchTo(1)
  advance(b,21)
  check(b.fx.some(f=>f.kind==='bolt')&&b.fx.some(f=>f.text==='感电'),'missing reaction feedback')
  advance(b,15)
  check(b.recalls===1&&b.reactions>0&&first.wet<=0&&first.hp<before,'missing lightning reaction')
  console.log('  hit points',first.max,'->',before,'->',first.hp,'reactions',b.reactions)
})

test('forced swap cancels a draw, leaves arrows and starts rescue', () => {
  const b=new Battle()
  tap(b)
  advance(b,46)
  b.startDraw()
  b.take(100)
  b.shoot()
  check(b.hero===1&&b.swaps===0&&b.shots===1&&b.draw<0,'forced swap treated as active swap')
  check(b.ghost===0&&b.used[0]&&b.need===3&&!b.switchTo(0),'invalid rescue state')
  advance(b,40)
  check(b.floor.length===1&&!b.recalls&&!b.meter,'forced swap recalled an arrow')
})

test('three real kills rescue the first hero and an intermission recall saves its ultimate', () => {
  const b=new Battle()
  b.take(100)
  for (let frame=0; frame<15*60&&b.intermission<=0; frame++) {
    b.moveX=Math.sin(b.elapsed*1.2)
    b.moveY=Math.cos(b.elapsed*1.2)
    if(frame%16===0) tap(b)
    b.update(1/60)
  }
  check(b.elapsed<=15&&b.kills===3&&b.ghost<0&&b.hp[0]===30,'teammate was not rescued')
  b.resetInput()
  advance(b,44)
  check(b.floor.length===30&&b.switchTo(0),'could not recall 30 arrows during the break')
  advance(b,61)
  check(b.recalls===30&&b.pending&&b.ults===0,'ultimate wasted between waves')
  advance(b,61)
  check(b.wave===2&&b.living.length===5,'second wave did not start')
  check(b.switchTo(1)&&!b.pending&&b.ults===1,'pending ultimate not triggered')
})

test('landed arrows survive the wave break without switching', () => {
  const b=new Battle()
  for (let frame=0; frame<15*60&&b.intermission<=0; frame++) {
    if(frame%26===0) tap(b)
    b.update(1/60)
  }
  const landed=b.floor.slice()
  check(b.wave===1&&landed.length>0&&b.intermission>0,'first wave setup failed')
  advance(b,125)
  check(b.wave===2&&landed.every(a=>b.floor.includes(a)),'lost arrows at wave transition')
})

test('wave break is exactly two seconds and stays at zero afterwards', () => {
  for(const hz of [30,60,120]){
    const b=new Battle()
    b.enemies=[]
    b.update(1/hz)
    check(b.intermission===2,'wave break did not start')
    advance(b,2*hz-1,hz)
    check(b.intermission>0&&b.wave===1,'wave break ended too soon')
    advance(b,1,hz)
    check(b.intermission===0&&b.wave===2,'incorrect wave boundary at '+hz+' Hz')
    advance(b,1,hz)
    check(b.intermission===0&&b.wave===2,'intermission did not stay idle')
  }
})

test('both wave-two mage flanks remain separate when a player camps either spawn', () => {
  for(const y of [222,1202]) for(const x of [1111,1440,1769]){
    const b=new Battle()
    b.p={x,y}
    b.enemies=[]
    b.update(1/60)
    const mages=b.spawn.filter(([kind])=>kind==='mage')
    check(mages.length===2&&mages.some(a=>a[2]<360)&&mages.some(a=>a[2]>1080),'lost a mage flank')
    for (const [,mx,my] of mages) {
      check(valid({x:mx,y:my},29),'mage spawn blocked')
      check(Math.hypot(mx-x,my-y)>=330,'mage spawned too close to player')
    }
    advance(b,120)
    const actual=b.living.filter(e=>e.kind==='mage')
    check(actual.length===2&&actual.every((e,i)=>e.x===mages[i][1]&&e.y===mages[i][2]),'spawn preview differs from actual positions')
  }
})

test('30-arrow cap and ultimate only after all 30 arrivals', () => {
  const b=new Battle()
  b.autoAim=false
  b.angle=Math.PI
  for(let i=0;i<31;i++) {
    tap(b)
    advance(b,26)
  }
  advance(b,24)
  check(b.shots===31&&b.floor.length===30,'cap failed, shots='+b.shots+' floor='+b.floor.length)
  check(!b.ults&&!b.meter&&!b.recalls,'excess arrow counted as recovered')
  check(b.switchTo(1),'could not switch')
  advance(b,18)
  check(!b.ults&&!b.meter,'ultimate activated before return')
  advance(b,14)
  check(b.recalls===30&&b.ults===1&&b.meter===0,'incorrect ultimate count')
  check(b.banner==='万箭归宗'&&b.flash>0,'title/flash missing')
  advance(b,24)
  check(b.fx.some(f=>f.kind==='gold'),'golden arrow effects missing')
  advance(b,54)
  check(b.ult<0&&b.nextBurst===3&&b.ults===1,'ultimate did not finish in three bursts')
})

test('idle party loses and simulation stops', () => {
  const b=new Battle()
  for(let frame=0;!b.result&&frame<180*60;frame++) b.update(1/60)
  check(b.result==='loss'&&!b.hp[0]&&!b.hp[1],'party did not lose')
  const end=b.elapsed
  advance(b,60)
  check(b.elapsed===end,'simulation progressed after loss')
  console.log('  idle loss at',end.toFixed(2),'seconds')
})

test('three waves using movement, tap and swap inputs only', () => {
  const b=new Battle()
  const started:number[]=[], cleared:number[]=[]
  for(let frame=0;!b.result&&frame<180*60;frame++) {
    if(started.length<b.wave) {
      started.push(b.elapsed)
      check(b.living.length===[3,5,4][b.wave-1],'unexpected enemy count')
      if(b.wave===3) check(b.living.some(e=>e.kind==='chief'),'no boss')
    }
    if(b.intermission>0&&cleared.length<b.wave) cleared.push(b.elapsed)
    // The path is a small clockwise circle. No teleports, direct damage or aim overrides.
    b.moveX=Math.sin(b.elapsed*1.2)
    b.moveY=Math.cos(b.elapsed*1.2)
    if(b.intermission<=0) {
      if(frame%180===0&&b.floor.length) b.switchTo()
      if(frame%26===0) tap(b)
    }
    b.update(1/60)
  }
  cleared.push(b.elapsed)
  console.log('  starts',started.map(n=>n.toFixed(2)),'ends',cleared.map(n=>n.toFixed(2)),
    {result:b.result, hp:b.hp, kills:b.kills, shots:b.shots, swaps:b.swaps, recalls:b.recalls, reactions:b.reactions, ults:b.ults})
  check(b.result==='win'&&b.wave===3&&b.kills===12,'failed to clear all waves')
  check(cleared.length===3&&started.length===3,'missing wave transition')
  for(let i=1;i<3;i++) check(Math.abs(started[i]-cleared[i-1]-2)<1e-8,'incorrect break length')
})

if (failures.length) throw new Error('Failed tests: '+failures.join(', '))
