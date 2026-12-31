import * as T from 'three/webgpu'
import {uniform} from 'three/tsl'

// Only the small patch surrounding the projected silhouette is drawn twice,
// and only during the last transition between live relief and baked colour.
// Linear-light premultiplied RGBA resolves holes without a screen-door mask.
export function patch(side=384){
 const target=new T.RenderTarget(side,side,{type:T.HalfFloatType,samples:4,generateMipmaps:false})
 const sample=uniform(new T.Vector4())
 const camera=new T.PerspectiveCamera()
 const point=new T.Vector3(),clear=new T.Color()
 function capture(renderer,scene,eye,rock,origin,extent){
  const {width:w,height:h}=renderer.domElement
  point.copy(origin).project(eye)
  // 1:1 aligned pixel centres in the ordinary band, bounded at high DPI.
  const span=Math.max(side,Math.ceil(1.34*extent/16)*16)
  const left=Math.round((point.x+1)*w*.5-span*.5),top=Math.round((1-point.y)*h*.5-span*.5)
  camera.copy(eye)
  camera.view=null
  camera.setViewOffset(w,h,left,top,span,span)
  camera.updateMatrixWorld()
  sample.value.set(w/span,h/span,-left/span,-top/span)
  const hide=scene.children.filter(m=>m!==rock&&(m.isMesh||m.isGroup)&&m.visible)
  const fog=scene.fog
  if(rock.isGroup)scene.fog=null
  const previous=renderer.getRenderTarget(),a=renderer.getClearAlpha(),auto=renderer.autoClear
  renderer.getClearColor(clear)
  hide.forEach(m=>m.visible=false)
  try{
   rock.visible=true;renderer.autoClear=true
   renderer.setClearColor(0,0);renderer.setRenderTarget(target)
   renderer.render(scene,camera)
  }finally{
   renderer.setRenderTarget(previous);renderer.setClearColor(clear,a);renderer.autoClear=auto
   rock.visible=false;scene.fog=fog;hide.forEach(m=>m.visible=true)
  }
 }
 return {target,sample,capture,dispose:()=>target.dispose()}
}
