import * as THREE from 'three'
import {Battle,W,H,MW,MH,CHARGE} from './battle'

export const frames:any={
 water:{rect:[[89,29,363,434],[564,37,418,401],[1084,32,390,430],[66,540,370,439],[540,546,413,433],[1049,543,394,436]],ax:[.56,.51,.49,.53,.51,.56]},
 volt:{rect:[[48,11,418,469],[559,31,374,435],[1079,27,356,450],[39,536,408,452],[544,531,435,459],[1051,534,417,460]],ax:[.56,.58,.58,.55,.51,.55]},
 wind:{rect:[[97,22,346,461],[542,31,407,434],[1065,28,379,451],[83,541,362,444],[522,538,439,448],[1058,538,396,448]],ax:[.52,.54,.50,.49,.51,.49]},
 deer:{rect:[[98,32,542,631],[667,85,674,571],[1395,123,746,494]],ax:[.43,.57,.53]},
 bud:{rect:[[116,77,209,247],[515,104,220,218],[914,102,255,222]],ax:[.48,.48,.405]},
 mage:{rect:[[81,473,286,264],[485,423,268,313],[827,474,368,262]],ax:[.44,.45,.73]},
 chief:{rect:[[85,835,259,322],[494,870,267,284],[889,877,310,275]],ax:[.47,.49,.38]}
}
frames.shield=frames.chief
export type Images=Record<string,HTMLImageElement>
export async function images(){
 const imgs:Images={}
 await Promise.all(['water','volt','wind','deer','mobs','court','keyart'].map(async k=>{
  const i=new Image();i.src=(window as any).DATA[k];await i.decode();imgs[k]=i
 }))
 return imgs
}
function spriteSheet(src:HTMLImageElement,r:number[]){
 const c=document.createElement('canvas');c.width=r[2];c.height=r[3]
 c.getContext('2d')!.drawImage(src,r[0],r[1],r[2],r[3],0,0,c.width,c.height)
 return c
}
export function makePortraits(img:Images){
 for(const [i,r] of [[166,42,244,244],[162,12,252,252],[177,40,193,193]].entries()){
  const el=document.querySelector('#face'+i) as HTMLCanvasElement
  if(!el)continue
  el.width=el.height=152
  const ctx=el.getContext('2d')!
  ctx.drawImage(img[['water','volt','wind'][i]],r[0],r[1],r[2],r[3],0,0,152,152)
 }
}
function shadow(){
 const c=document.createElement('canvas');c.width=c.height=96
 const ctx=c.getContext('2d')!,r=ctx.createRadialGradient(48,48,0,48,48,48)
 r.addColorStop(0,'#122139a9');r.addColorStop(.52,'#1537477f');r.addColorStop(1,'#20444300')
 ctx.fillStyle=r;ctx.fillRect(0,0,96,96);return c
}
// Orthographic world layer. The same draw list can also be drawn on a browser without WebGL2.
export function makeStage(canvas:HTMLCanvasElement,img:Images){
 const assets:Record<string,HTMLCanvasElement|HTMLImageElement>={court:img.court,shadow:shadow()}
 for(const key of Object.keys(frames))frames[key].rect.forEach((r:number[],i:number)=>assets[key+i]=spriteSheet(img[key]||img.mobs,r))
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,150)
 const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'})
 let renderer:any,ctx:CanvasRenderingContext2D|null=null
 const maps:any={},pool:any[]=[]
 if(context){
  renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:false})
  renderer.setSize(canvas.width,canvas.height,false)
  for(const k of Object.keys(assets)){
   const t=new THREE.Texture(assets[k]);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true
   maps[k]=t
  }
  canvas.dataset.engine='Three.js r'+THREE.REVISION
 }else{
  ctx=canvas.getContext('2d')!;canvas.dataset.engine='Canvas2D'
 }
 let count=0
 function place(k:string,x:number,y:number,w:number,h:number,alpha=1,ang=0,flip=false,light=0){
  if(renderer){
   let m=pool[count]
   if(!m){
    m=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthWrite:false,depthTest:false}))
    m.renderOrder=count;pool.push(m);scene.add(m)
   }
   count++;m.visible=true;m.material.map=maps[k];m.material.opacity=alpha
   m.material.rotation=-ang;m.material.color.setRGB(1+light,1+light,1+light)
   m.position.set(x,-y,0);m.scale.set(flip?-w:w,h,1)
   // Sprite scale uses absolute model scale, so use a mirrored texture for left-facing poses.
   if(flip){
    if(!maps[k+'M']){const mt=maps[k].clone();mt.offset.x=1;mt.repeat.x=-1;mt.needsUpdate=true;maps[k+'M']=mt}
    m.material.map=maps[k+'M']
   }
  }else if(ctx){
   ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(ang);if(flip)ctx.scale(-1,1)
   ctx.drawImage(assets[k],-w/2,-h/2,w,h);ctx.restore()
  }
 }
 function actor(key:string,frame:number,x:number,y:number,h:number,flip:boolean,angle=0,alpha=1,light=0){
  const data=frames[key],r=data.rect[frame],w=h*r[2]/r[3]
  const dx=(.5-data.ax[frame])*w*(flip?-1:1)
  place(key+frame,x+dx,y-h*.49,w,h,alpha,angle,flip,light)
 }
 return (b:Battle)=>{
  count=0;camera.position.set(b.camera.x,-b.camera.y,50)
  ctx?.setTransform(canvas.width/W,0,0,canvas.height/H,(W/2-b.camera.x)*canvas.width/W,(H/2-b.camera.y)*canvas.height/H)
  place('court',MW/2,MH/2,MW,MH)
  if(renderer)pool[0].material.color.set(b.room===4?'#789aaf':b.room===1?'#c2e0d8':b.room===3?'#e0efd1':'#ffffff')
  const moving=b.moveX!==0||b.moveY!==0,heroKey=['water','volt','wind'][b.hero]
  const frame=b.draw>=CHARGE?4:b.draw>=0?3:b.release>0?5:moving?[1,2,0,2][Math.floor(b.walk*11)%4]:0
  const rolling=b.roll>0
  const charY=b.p.y+37
  const items:{y:number,draw:()=>void}[]=[]
  place('shadow',b.p.x,charY-2,84,29,.84)
  items.push({y:charY,draw:()=>{
   const lift=rolling?13*Math.sin(Math.PI*b.roll/.215):moving?Math.abs(Math.sin(b.walk*11))*3:Math.sin(b.elapsed*3)*1.3
   actor(heroKey,rolling?2:frame,b.p.x,charY-lift,rolling?68:frame===1?79:85,b.face<0,rolling?Math.sign(Math.cos(b.rollDir))*Math.PI*2*(1-b.roll/.215):0,b.immune>0&&Math.floor(b.immune*13)%2===1?.58:1,b.hurt>0?.42:0)
  }})
  for(const e of b.living){
   const h=e.kind==='deer'?240:e.kind==='chief'?96:e.kind==='shield'?84:e.kind==='mage'?76:63, y=e.y+h*.45
   const f=['warn','fan','roots'].includes(e.state)?1:e.state==='charge'||e.kind==='mage'&&e.state==='rest'?2:0
   const actual=h*frames[e.kind].rect[f][3]/frames[e.kind].rect[0][3]
   const hop=e.state==='walk'?Math.abs(Math.sin(e.walk*7+e.id))*(e.kind==='deer'?3:6):0
   place('shadow',e.x,y-3,h*1.06,h*.33,.8)
   items.push({y,draw:()=>actor(e.kind,f,e.x,y-hop,actual,Math.cos(e.dir)>0,e.state==='stun'?.21:0,1,e.flash>0?.91:0)})
  }
  items.sort((a,c)=>a.y-c.y).forEach(a=>a.draw())
  for(const effect of b.fx)if(effect.kind==='deersoul'){
   actor('deer',0,effect.x+80,effect.y-40,230,false,0,Math.sin(Math.PI*effect.t/effect.dur)*.6,.5)
  }
  if(renderer){for(let i=count;i<pool.length;i++)pool[i].visible=false;renderer.render(scene,camera)}
 }
}
