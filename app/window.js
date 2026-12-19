import * as T from './lib/three.module.min.js';
import {makeStudio} from './studio.js';
import {makeOrrery} from './orrery/orrery.js';
import {makeAbyss} from './abyss/abyss.js';

export class Window3D {
  constructor(canvas,mobile=false){
    this.mobile=mobile;
    this.budget=mobile?1180000:8500000;
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.setClearColor(0x01050b);
    this.camera=new T.PerspectiveCamera(40,16/9,.10,240);
    this.scenes=[];
  }
  async load(index){
    if(!this.scenes[index]){
      const scene=new T.Scene();
      const move=index===0?makeStudio(scene):[null,makeOrrery,makeAbyss][index](T,scene);
      const ready=Promise.resolve(move.ready).then(()=>this.renderer.compileAsync(scene,this.camera)).catch(err=>{delete this.scenes[index];throw err});
      this.scenes[index]={scene,move,ready};
      this.fit();
    }
    return this.scenes[index].ready;
  }
  resize(width,height,pixelRatio,viewDistance) {
    this.view={width,height,pixelRatio,viewDistance};
    const scale=Math.max(1,(this.mobile?1.06:1.34)*height/width);
    this.h=5*scale;
    this.w=this.h*width/height;
    this.neutral=T.MathUtils.clamp(viewDistance,10,this.mobile?65:30);
    this.camera.aspect=width/height;
    const px=Math.min(pixelRatio,Math.sqrt(this.budget/(width*height)));
    this.renderer.setSize(Math.round(width*px),Math.round(height*px),false);
    this.fit();
  }
  fit(){for(const item of this.scenes)item?.move.fit?.(this.w,this.h,this.neutral,this.renderer.domElement.height/960,this.mobile)}
  draw(index,time,delta,x,y,z){
    const {renderer,camera,w,h}=this;
    const {scene,move}=this.scenes[index];
    // The screen is the fixed z=0 rectangle. Project from the measured eye
    // through its corners. A point on the display has zero motion parallax.
    camera.position.set(x,y,z);
    const f=camera.near/z;
    camera.projectionMatrix.makePerspective((-w-x)*f,(w-x)*f,(h-y)*f,(-h-y)*f,camera.near,camera.far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    move(time,delta,camera,renderer);
    renderer.render(scene,camera);
    if(this.mobile&&this.budget>420000){
      const now=performance.now();
      if(this.previous&&now-this.previous<120){
        this.samples=(this.samples||0)+1;
        this.cost=(this.cost||0)+(now-this.previous);
        if(this.samples>=70){
          if(this.cost/this.samples>32){
            this.budget=Math.max(420000,this.budget*.71);
            const {width,height,pixelRatio,viewDistance}=this.view;
            this.resize(width,height,pixelRatio,viewDistance);
          }
          this.cost=this.samples=0;
        }
      }
      this.previous=now;
    }
  }
}
