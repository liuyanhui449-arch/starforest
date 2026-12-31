// Local declarations for the rendering subset used by this prototype.
// The runtime is the unmodified Three.js r180 library distributed under MIT.
declare module 'three' {
 export const REVISION:string
 export const SRGBColorSpace:string
 type Vec={set(x:number,y:number,z?:number):void}
 export class Scene {add(object:Sprite):void}
 export class OrthographicCamera {
  constructor(left:number,right:number,top:number,bottom:number,near:number,far:number)
  position:Vec
 }
 export class Texture {
  constructor(image:HTMLImageElement|HTMLCanvasElement)
  colorSpace:string
  needsUpdate:boolean
  offset:{x:number,y:number}
  repeat:{x:number,y:number}
  clone():Texture
 }
 export class SpriteMaterial {
  constructor(options:{transparent:boolean,depthWrite:boolean,depthTest:boolean})
 }
 export class Sprite {
  constructor(material:SpriteMaterial)
  renderOrder:number
 }
 export class WebGLRenderer {
  constructor(options:{canvas:HTMLCanvasElement,context:WebGL2RenderingContext,alpha:boolean,antialias:boolean})
  setSize(width:number,height:number,updateStyle?:boolean):void
 }
}
interface CanvasRenderingContext2D {
 roundRect(x:number,y:number,w:number,h:number,radii?:number|number[]):void
}
