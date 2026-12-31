import {Battle,Point,step,vec,dist,toward,hues,W,H,MW,MH,clamp,CHARGE} from './battle'
const gold='#ffe199', tau=Math.PI*2
export function fxLayer(c:HTMLCanvasElement){
 const g=c.getContext('2d')!
 const scale=c.width/W
 function line(points:Point[],color:string,w:number){
  g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.strokeStyle=color;g.lineWidth=w;g.stroke()
 }
 function polygon(points:Point[],col:string){
  g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=col;g.fill()
 }
 function glow(color:string,n:number){g.shadowColor=color;g.shadowBlur=n*scale}
 function ring(p:Point,r:number,color:string,w=2,fill='',progress=1){
  g.beginPath();g.arc(p.x,p.y,r,-Math.PI*.5,tau*progress-Math.PI*.5)
  if(fill){g.fillStyle=fill;g.fill()}
  if(w>0){g.lineWidth=w;g.strokeStyle=color;g.stroke()}
 }
 function label(p:Point,t:string,col:string,size:number){
  g.save();g.font='bold '+size+'px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle'
  g.lineWidth=3;g.strokeStyle='rgba(20,39,60,.84)';g.strokeText(t,p.x,p.y);g.fillStyle=col;g.fillText(t,p.x,p.y);g.restore()
 }
 function star(p:Point,r:number,col:string){
  polygon(Array.from({length:8},(_,i)=>step(p,i*tau/8,i%2?r*.26:r)),col)
 }
 function arrow(p:Point,a:number,color:string,len:number,bright:boolean){
  g.save();g.translate(p.x,p.y);g.rotate(a)
  const k=bright?1:.72;g.scale(k,k)
  if(bright)glow(color,7)
  line([vec(-len,0),vec(-6,0)],bright?color:'#18465c',bright?5:4)
  line([vec(-len,0),vec(-6,0)],bright?'#ffffff':color,2)
  polygon([vec(3,0),vec(-14,-6),vec(-10,0),vec(-14,6)],bright?'#fffeef':color)
  for(const y of [1,-1])polygon([vec(-len+14,0),vec(-len+3,y*6),vec(-len-6,y*6),vec(-len,0)],color)
  g.restore()
 }
 function bolt(a:Point,b:Point,col:string){
  const p:Point[]=[a],v=toward(a,b),d=dist(a,b)
  for(let i=1;i<9;i++)p.push(step(step(a,v,d*i/9),v+Math.PI/2,Math.sin(i*9.3+a.x)*13))
  p.push(b);g.save();glow(col,10);line(p,col,7);line(p,'white',2.5);g.restore()
 }
 return (b:Battle)=>{
  g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,W,H)
  g.lineJoin='round';g.lineCap='round'
  const cx=b.camera.x-W/2,cy=b.camera.y-H/2,p=b.p,t=b.elapsed,hue=hues[b.hero]
  g.save();g.translate(-cx,-cy)
  for(let i=0;i<52;i++){
   const pt=vec(((i*719+29*t)%MW),((i*413+18*t)%MH)+15*Math.cos(i+t))
   if(b.visible(pt))star(pt,2+1.3*Math.sin(i+t),'#ffffcfb5')
  }
  for(const h of b.hazards){
   if(h.kind!=='root'&&h.kind!=='ember'){
    const color=h.kind==='wind'?'#b9ffdf':'#d5a7ff'
    g.save();g.globalAlpha=Math.min(1,(h.life-h.t)*2)*.7;glow(color,4)
    for(let i=0;i<5;i++){
     g.beginPath();g.ellipse(h.x,h.y,h.r*(.2+i*.15),h.r*(.14+i*.09),-h.t*1.3+i*.2,h.t*2+i,Math.PI*1.3+h.t*2+i)
     g.lineWidth=3;g.strokeStyle=color;g.stroke()
    }
    g.restore()
   }
  }
  if(b.room>=0){
   const pet=vec(p.x-55+8*Math.sin(t*2.2),p.y-20+8*Math.cos(t*2.7)),col=hues[b.hero]
   g.save();glow(col,10);ring(pet,10,col,1.5,col+'80');star(pet,6,'#f1fff0')
   if(b.hero===0)for(let i=-1;i<=1;i++)line([vec(pet.x+i*6,pet.y+7),vec(pet.x+i*7+4*Math.sin(t*3+i),pet.y+21)],'#b3ffff',1.7)
   if(b.hero===1)for(const i of [-1,1])polygon([vec(pet.x+i*4,pet.y-9),vec(pet.x+i*12,pet.y-17),vec(pet.x+i*13,pet.y-3)],col)
   if(b.hero===2)for(const i of [-1,1])polygon([pet,vec(pet.x+i*27,pet.y-16+Math.sin(t*8)*5),vec(pet.x+i*17,pet.y+6)],col)
   g.restore()
  }
  for(const a of b.arrows){
   if(a.phase==='floor'){
    const color=hues[a.type]
    g.save();g.globalAlpha=.68+.17*Math.sin(t*4+a.x)
    ring(a,10,color,1.6,'#173d5859');star(a,6,'white');g.restore()
    arrow(a,a.dir,color,39,false)
    if(b.swapCD<=0&&b.floor.length<9){
     g.setLineDash([5,11]);line([a,p],a.type?'#d0e6ff69':'#e2ccff73',1.2);g.setLineDash([])
    }
   }else{
    const color=hues[a.type]
    g.save();g.globalAlpha=.55;line([step(a,a.dir,-96),a],color,a.power?13:6);g.restore()
    arrow(a,a.dir,color,a.power?75:56,true)
   }
  }
  if(b.draw>=0){
   const power=clamp(b.draw/CHARGE,0,1)
   g.save();g.setLineDash([7,8]);line([step(p,b.angle,44),step(p,b.angle,390)],'#fff9d79e',1.9)
   g.setLineDash([]);glow(hue,7);ring(p,54,'#16314c9f',5);ring(p,54,power===1?gold:hue,3,'',power)
   const tip=step(p,b.angle,54)
   star(tip,6+power*11,'#fffffc')
   for(let i=0;i<8;i++)star(step(tip,i*.785+t*3,46-((t*65+i*11)%41)),2+power*2,hue)
   if(power===1)arrow(step(p,b.angle,73),b.angle,hue,50,true)
   g.restore()
  }
  if(b.roll>0)for(let i=0;i<4;i++){
   const end=step(p,b.rollDir+Math.PI/2,(i-1.5)*12)
   line([step(end,b.rollDir,-60-(i%2)*28),end],'#ecffffa8',2.6)
  }
  if(b.ult>=0){
   const v=b.ult
   g.save();g.globalAlpha=clamp(Math.min(v*7,(1.2-v)*3.6),0,1)
   glow('#ffc94a',10);ring(p,80,gold,3);ring(p,88,'#fffce0',1)
   for(let i=0;i<12;i++)star(step(p,i*tau/12+v,88),6,'#fffbd4')
   for(const dir of [-1,1]){
    for(let i=0;i<7;i++){
     const a=-Math.PI/2+dir*(.38+i*.17),s=step(p,a,56),end=step(p,a,162-i*10+18*Math.sin(v*7))
     polygon([s,step(s,a+Math.PI/2,12),end,step(s,a-Math.PI/2,10)],i%2?'#fffbd3d9':'#ffd465da')
     star(end,8,'white')
    }
   }
   for(let i=0;i<30;i++)if(i%3>=b.nextBurst){
    const a=-Math.PI/2+(i-14.5)*.1
    arrow(step(p,a,185+(i%3)*15),a,gold,42,true)
   }
   g.restore()
  }
  for(const f of b.fx){
   const u=f.t/f.dur
   g.save();g.globalAlpha=Math.min(1,(1-u)*2)
   if(f.kind==='ring'){ring(f,f.size*(.25+u*.75),f.color,3.5*(1-u)+.3)}
   if(f.kind==='num')label(vec(f.x,f.y-22-39*u),f.text!,f.color,f.size*(1+.19*Math.sin(u*Math.PI)))
   if(f.kind==='spark')for(let i=0;i<9;i++)star(step(f,i*tau/9+f.x,f.size*(.12+u*.88)*(1-.24*(i%2))),6*(1-u)+1,f.color)
   if(f.kind==='bolt')bolt(f,f.to!,f.color)
   if(f.kind==='gold'){
    const a=toward(f,f.to!),pt=step(f,a,dist(f,f.to!)*u)
    line([f,pt],'#ffe99880',3);arrow(pt,a,gold,57,true)
   }
   if(f.kind==='tide'&&f.to){
    const a=toward(f,f.to),pt=step(f,a,dist(f,f.to)*u)
    line([f,pt],'#6be8ed59',84);line([step(pt,a+Math.PI/2,62),step(pt,a+Math.PI/2,-62)],'#dcffff',7)
   }
   if(f.kind==='spike'&&f.to){
    const a=toward(f,f.to),pt=step(f,a,dist(f,f.to)*u)
    arrow(pt,a,'#b49267',62,true)
   }
   g.restore()
  }
  // Always paint hostile warnings above friendly effects.
  for(const h of b.hazards){
   if(h.kind==='root'){
    ring(h,h.r,'#ff7463',2,'#ea3c3b28');ring(h,h.r,'#fff0a0',4,'',Math.min(1,h.t/1.15))
    if(h.hit)for(let i=0;i<8;i++)line([step(h,i*tau/8,h.r),step(h,i*tau/8,h.r*.28)],'#754959',8)
   }else if(h.kind==='ember'){
    ring(h,h.r,'#ff785c',3,'#d5443655');ring(h,h.r*(.48+.07*Math.sin(t*8)),'#ffcc82',2)
    label(vec(h.x,h.y-10),'灼地 · 离开红圈','#ffe4b5',15)
   }
  }
  if(b.tutorialActive&&b.living.length){
   const target=b.living[0];ring(target,47,'#ffe9a8',2,'#fff0aa13');label(vec(target.x,target.y-95),'练习目标','#fff2be',18)
  }
  for(const e of b.living){
   if(e.state==='fan'){
    const poly=[e,...Array.from({length:12},(_,i)=>step(e,e.dir-.64+i*.128,465))]
    polygon(poly,'#f34d494d');line(poly.slice(1),'#ffad71',3)
   }
   if(e.state==='warn'){
    if(e.kind==='mage'){
     ring(e.aim,89,'#ff594e',2,'#ee424039')
     ring(e.aim,89,'#fff8bf',4,'',1-e.timer/1.12)
     ring(e.aim,Math.max(4,(1-e.timer/1.12)*89),'#ff765c',2,'#ff55332a')
    }else{
     const d=e.kind==='deer'?560:e.kind==='chief'?470:348,front=step(e,e.dir,e.r+3),end=step(e,e.dir,d),a=e.dir+Math.PI*.5,r=e.r+13
     const box=[step(front,a,r),step(end,a,r),step(end,a,-r),step(front,a,-r)]
     polygon(box,'#f3444050');line([box[0],box[1],box[2],box[3]],'#ff695b',2)
     for(let i=0;i<3;i++){const q=step(end,e.dir,-24-i*34);line([step(q,e.dir+2.4,14),q,step(q,e.dir-2.4,14)],'#fff0c3',3)}
    }
   }
   const y=e.y-e.r-18,w=e.kind==='chief'?99:57
   g.fillStyle='#2e273aab';g.beginPath();g.roundRect(e.x-w/2-2,y-2,w+4,9,4);g.fill()
   g.fillStyle=e.kind==='chief'?'#ffb951':'#ff725d';g.fillRect(e.x-w/2,y,w*e.hp/e.max,5)
   if(e.wet>0){
    const d=vec(e.x-w/2-11,y+2)
    ring(d,6,'#e7ffff',1.5,'#24bbf8');polygon([step(d,-Math.PI/2,11),step(d,3.5,6),step(d,-.35,6)],'#9af2ff')
   }
   if(e.poison>0){
    for(let i=0;i<5;i++)ring(vec(e.x-20+i*10,y-10),3.3,e.poison>=5?'#f6bbff':'#d599ff',1,i<e.poison?'#dd94ff':'#273d4f')
    if(e.poison>=5)star(vec(e.x,y-24),8+Math.sin(t*6)*2,'#f5c6ff')
   }
   if(e.kind==='shield'&&e.guard<=0){
    const front=step(e,e.dir,20),bx=front.x,by=front.y+15
    polygon([vec(bx-18,by-24),vec(bx+18,by-24),vec(bx+18,by+9),vec(bx,by+24),vec(bx-18,by+9)],'#65472e')
    line([vec(bx-16,by-22),vec(bx+16,by-22),vec(bx+16,by+8),vec(bx,by+21),vec(bx-16,by+8),vec(bx-16,by-22)],'#e3ba6b',2.5)
    for(const off of [-7,7])line([vec(bx+off,by-20),vec(bx+off,by+11)],'#b98e5a',1.5)
    star(vec(bx,by-4),8,'#ebc77e')
   }
   if(e.kind==='deer'&&e.weak>0){
    const q=vec(e.x+Math.cos(e.dir)*-42,e.y-45)
    ring(q,21,'#fff3a4',2);star(q,13+Math.sin(t*10)*4,'#ffefac')
   }
   if(e.state==='stun')for(let i=0;i<3;i++)star(vec(e.x+Math.sin(i*2+t*7)*22,y-12+Math.cos(i*2+t*7)*4),6,'#ffef93')
  }
  for(const [_,x,y] of b.spawn){ring(vec(x,y),24+(t*53)%42,'#ffc279',4);label(vec(x,y),'!','#fff4bc',26)}
  g.restore()
  const boss=b.living.find(e=>e.kind==='deer')
  if(boss){
   label(vec(W/2,114),'森之灵鹿  ·  黑藤耐久','#fff1c5',20)
   g.fillStyle='#152b3de6';g.beginPath();g.roundRect(390,133,500,12,6);g.fill()
   g.fillStyle=boss.hp<boss.max/2?'#df96cf':'#9bd5b6';g.beginPath();g.roundRect(393,136,494*boss.hp/boss.max,6,3);g.fill()
   line([vec(640,133),vec(640,146)],'#fff0c5',2)
  }
  const indicators=new Map<string,{a:number,n:number,col:string}>()
  function pin(pt:Point,col:string,key:string){
   if(b.visible(pt))return
   const a=toward(b.camera,pt),id=key+Math.round(a*5)
   const v=indicators.get(id)
   if(v)v.n++;else indicators.set(id,{a,n:1,col})
  }
  for(const e of b.living)pin(e,'#ff815d','e')
  for(const a of b.floor)pin(a,hues[a.type],'a')
  for(const [k,x,y] of b.spawn)pin({x,y},'#ffeaa1','w')
  for(const [key,{a,n,col}] of indicators){
   const u=step(vec(W/2,H/2),a,Math.min((W/2-33)/Math.abs(Math.cos(a)),(H/2-44)/Math.abs(Math.sin(a))))
   u.y=clamp(u.y,113,611)
   ring(u,13,col,1.6,'#10283dbd')
   polygon([step(u,a,24),step(step(u,a,15),a+Math.PI/2,6),step(step(u,a,15),a-Math.PI/2,6)],col)
   label(u,key[0]==='w'?'!':key[0]==='a'?'↟'+n:String(n),col,key[0]==='a'?12:15)
  }
  if(b.hurt>0||b.flash>0){
   const gr=g.createRadialGradient(640,360,189,640,360,715);gr.addColorStop(0,'#00000000');gr.addColorStop(1,b.hurt>0?'#ff393caa':'#ffdf6a8a')
   g.fillStyle=gr;g.globalAlpha=Math.max(b.hurt,b.flash)*3;g.fillRect(0,0,W,H);g.globalAlpha=1
  }
  if(b.mouse){
   const m=b.mouse;ring(m,12,'#1c485997',3);ring(m,12,'#fffff1',1.6)
   for(let i=0;i<4;i++)line([step(m,i*tau/4,8),step(m,i*tau/4,18)],'#fffef6',2)
   ring(m,2,gold,0,gold)
  }
 }
}
export function drawMini(g:CanvasRenderingContext2D,b:Battle){
 g.clearRect(0,0,MW,MH)
 g.lineWidth=20;g.strokeStyle='#ffffffc7';g.fillStyle='#ffffff21'
 const x=b.camera.x-W/2,y=b.camera.y-H/2
 g.fillRect(x,y,W,H);g.strokeRect(x,y,W,H)
 function dot(p:Point,color:string,r:number){
  g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);g.fillStyle=color;g.fill();g.lineWidth=12;g.strokeStyle='#253752';g.stroke()
 }
 for(const a of b.floor)dot(a,hues[a.type],23)
 for(const e of b.living)dot(e,'#fc684c',e.kind==='chief'?94:62)
 for(const [k,x,y] of b.spawn)dot({x,y},'#ffdc6b',67)
 dot(b.p,'white',81)
}
