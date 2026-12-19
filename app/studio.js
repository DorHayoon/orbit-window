// Orbit Window / the light chamber. All coordinates are in units of 1/10 of the display height.
import * as T from './lib/three.module.min.js';
const TAU=Math.PI*2, V=(x,y,z)=>new T.Vector3(x,y,z);
const vertex=`
varying vec3 P,N,L;
varying vec2 st;
void main(){
    st=uv; L=position;
    vec4 p=modelMatrix*vec4(position,1.);
    P=p.xyz;
    N=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*p;
}`;
const common=`
uniform mat4 modelMatrix;
varying vec3 P,N,L; varying vec2 st;
float sq(float a){return a*a;}
float sat(float x){return clamp(x,0.,1.);}
float soft(float d,float w,float s){return 1.-smoothstep(w-s,w+s,d);}
float panel(vec3 d,vec3 pole,vec3 h,vec2 size,float softness){
  vec3 n=normalize(pole), x=normalize(cross(n,h)), y=cross(n,x);
  float z=dot(d,n);vec2 a=abs(vec2(dot(d,x),dot(d,y)))-size*z;
  return soft(max(a.x,a.y),0.,softness)*smoothstep(0.,.15,z);
}
// Swept overhead diffusion, vertical lightboxes, fill, flags and a warm rim.
vec3 studio(vec3 d,float r){
  vec3 up=vec3(0.,1.,0.), side=vec3(1.,0.,0.);
  vec3 c=mix(vec3(.023,.031,.05),vec3(.53,.52,.58),pow(abs(d.y),3.));
  c+=vec3(.28,.33,.45)*smoothstep(-.1,.55,d.y);
  c+=vec3(.32,.35,.42)*smoothstep(.15,.82,-d.y);
  c*=1.-.82*panel(d,vec3(.55,.5,.8),up,vec2(.46,.65),.08+r);
  c+=vec3(5.,4.8,4.5)*panel(d,vec3(-.33,1.,.18),side,vec2(1.2,.32),.08+r);
  c+=vec3(6.,5.9,5.6)*panel(d,vec3(-1.,.23,.59),up,vec2(.16,.74),.03+r);
  c+=vec3(3.,3.5,4.5)*panel(d,vec3(-1.,.23,.18),up,vec2(.034,.74),.012+r);
  c+=vec3(1.5,1.95,2.35)*panel(d,vec3(.9,.03,.55),up,vec2(.05,1.),.014+r);
  c+=vec3(4.2,4.7,5.6)*panel(d,vec3(.9,.03,.22),up,vec2(.12,.91),.028+r);
  c+=vec3(1.7,.63,.24)*panel(d,vec3(.45,-.63,.23),side,vec2(.36,1.2),.15+r);
  c+=vec3(.6,1.22,2.2)*panel(d,vec3(-.73,-.68,-.42),side,vec2(.07,1.2),.03+r);
  c+=vec3(.32,1.6,2.2)*panel(d,vec3(.03,.5,-1.),side,vec2(.14,1.2),.05+r);
  c+=vec3(1.,.72,.45)*4.*pow(max(0.,dot(d,normalize(vec3(.94,.6,-.65)))),16.);
  c+=vec3(.125,.145,.22)*smoothstep(.3,.85,d.z);
  return c;
}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
`;
const output=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// The trefoil lives in front of the glass. Use its medial curve for occlusion and bounced light.
function makeKnot(){
  const points=[];
  for(let i=0;i<240;i++){
    const t=i*TAU/240;
    points.push(V(.79*(Math.sin(t)+2*Math.sin(2*t)),.79*(Math.cos(t)-2*Math.cos(2*t))+.31,-.945*Math.sin(3*t)));
  }
  const path=new T.CatmullRomCurve3(points,true);
  path.arcLengthDivisions=1200;
  let g=new T.TubeGeometry(path,480,.485,96,true);
  const center=path.getSpacedPoints(72).slice(0,72);
  const m=new T.ShaderMaterial({uniforms:{spine:{value:center}},vertexShader:vertex,fragmentShader:common+`
    uniform vec3 spine[72];
    void main(){
      vec3 v=normalize(cameraPosition-P),n=normalize(N);
      vec3 a=dFdx(P),b=dFdy(P); vec2 da=dFdx(st),db=dFdy(st);
      vec3 tangent=normalize(a*db.y-b*da.y);
      float q=st.y*6.28318531;
      float line=st.x*6.28318531*312.;
      float clarity=1.-smoothstep(.5,3.3,fwidth(line));
      float grain=hash(gl_FragCoord.xy)-.5;
      float lathe=sin(line)*.009*clarity;
      n=normalize(n+tangent*(lathe+.008*grain));
      vec3 r=reflect(-v,n);
      vec3 u=normalize((vec4(r,0.)*modelMatrix).xyz);
      vec3 ln=normalize((vec4(n,0.)*modelMatrix).xyz);
      float fres=pow(1.-sat(dot(n,v)),4.);
      float vis=1.,occ=0.; vec3 lightDir=normalize((vec4(-.6,1.,.3,0.)*modelMatrix).xyz);
      float shade=1.;
      for(int i=0;i<72;i++){
        vec3 t=spine[i]-L;
        float l2=dot(t,t);float il=inversesqrt(l2);
        float d=dot(t,ln);
        occ+=max(d+.05,0.)*il/(l2+.03);
        float s=max(dot(u,t),0.);
        float hit=l2-s*s;
        float behind=smoothstep(.04,.75,s);
        float f=.05+.076*s;
        vis=min(vis,1.-behind*soft(hit,.244,f));
        float sl=max(dot(t,lightDir),0.);
        shade=min(shade,1.-soft(l2-sl*sl,.22,.06+.25*sl)*smoothstep(.05,.8,sl));
      }
      float ao=exp(-.108*occ);
      vec3 env=studio(r,.079)*.68;
      vec3 au=mix(vec3(1.,.282,.041),vec3(1.,.559,.177),.5+.5*sin(2.*q+st.x*18.85));
      vec3 albedo=mix(au,vec3(1.,.898,.702),fres);
      vec3 bounce=au*au*(.059+.31*max(n.y,0.))+.016;
      vec3 col=mix(bounce,env*albedo,vis)*(.29+.71*ao);
      col+=au*.12*(.25+shade*max(0.,dot(n,normalize(vec3(-.6,1.,.3)) )))*ao;
      col+=vec3(.46,.79,.96)*fres*.45;
      col+=grain*.032*min(col,vec3(1.));
      col*=1.-.022*clarity*cos(line);
      gl_FragColor=vec4(col,1.);
  `+output});
  return new T.Mesh(g,m);
}

function jewelGeometry(sides,cut){
  const pos=[],planes=[];
  function face(...pts){
    let n=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
    if(n.dot(pts[0])<0){n.negate();pts.reverse()}
    planes.push(new T.Vector4(n.x,n.y,n.z,n.dot(pts[0])));
    for(let i=1;i<pts.length-1;i++)for(const v of [pts[0],pts[i],pts[i+1]])pos.push(v.x,v.y,v.z);
  }
  function band(r,y,off=0){return Array.from({length:sides},(_,i)=>V(r*Math.cos((i+off)*TAU/sides),y,r*Math.sin((i+off)*TAU/sides)))}
  const a=band(.58,.66),b=band(1,.105,cut?.5:0),c=band(.95,-.19,cut?.5:0),d=band(.49,-.756);
  face(...a);face(...d);
  for(let i=0;i<sides;i++){
    let j=(i+1)%sides;
    if(cut){
      face(a[i],a[j],b[i]);face(a[j],b[j],b[i]);
      face(c[i],c[j],d[j]);face(c[i],d[j],d[i]);
    }else{ face(a[i],a[j],b[j],b[i]);face(c[i],c[j],d[j],d[i]); }
    face(b[i],b[j],c[j],c[i]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  return {g,planes};
}
function makeJewel({g,planes},color){
  const m=new T.ShaderMaterial({uniforms:{planes:{value:planes},dye:{value:new T.Color(color)}},vertexShader:vertex,fragmentShader:common+`
    uniform vec4 planes[${planes.length}];
    uniform vec3 dye;
    void main(){
      vec3 v=normalize(cameraPosition-P), n=normalize(N);
      vec3 b=normalize((vec4(refract(-v,n,1./1.55),0.)*modelMatrix).xyz);
      vec3 origin=L, col=vec3(0.), tint=vec3(1.);
      float fres=.055+.94*pow(1.-sat(dot(n,v)),5.);
      float bevel=99.;
      for(int k=0;k<4;k++){
        float best=99.; vec3 wall=vec3(0.);
        for(int j=0;j<${planes.length};j++){
          vec3 f=planes[j].xyz;float dist=planes[j].w-dot(origin,f);
          if(k==0 && dist>.0001)bevel=min(bevel,dist);
          float dp=dot(f,b);
          if(dp>.00001 && dist<best*dp){best=dist/dp;wall=f;}
        }
        origin+=b*best;
        tint*=exp(-best*(1.-dye)*1.43);
        vec3 outDir=refract(b,-wall,1.55);
        bool escapes=dot(outDir,outDir)>.01;
        vec3 ray=mat3(modelMatrix)*(escapes?outDir:reflect(b,wall));
        vec3 env=studio(normalize(ray),.025);
        col+=tint*(escapes?.76:.075)*(env+vec3(.14,.17,.23));
        tint*=escapes?.12:.96;
        b=reflect(b,wall);
      }
      col+=tint*dye*.82+dye*(.016+.025*sat(n.y));
      col=mix(col*(.18+.86*dye),studio(reflect(-v,n),.014),fres*.76);
      float seam=(1.-smoothstep(.0008,.0095,bevel));
      col+=seam*(dye+.24)*(.12+.21*max(0.,n.y));
      gl_FragColor=vec4(col,1.);
    `+output});
  return new T.Mesh(g,m);
}
function makeOrb(silver){
 return new T.Mesh(new T.SphereGeometry(1,52,36),new T.ShaderMaterial({uniforms:{metal:{value:new T.Color(silver?'#adcce1':'#fcad61')}},vertexShader:vertex,fragmentShader:common+`
   uniform vec3 metal;
   void main(){
     vec3 n=normalize(N),v=normalize(cameraPosition-P);
     float f=pow(1.-sat(dot(v,n)),3.);
     vec3 c=studio(reflect(-v,n),.04)*mix(metal,vec3(.9,.92,1.),f);
     gl_FragColor=vec4(c,1.);
   `+output}));
}



// The walls start on the physical display plane. Each joint is anchored in world units.
function chamber(texture){
 const group=new T.Group();
 const wall=new T.ShaderMaterial({
   uniforms:{halfSpan:{value:new T.Vector2(8.88,5)},reflection:{value:texture}},
   vertexShader:vertex,side:T.DoubleSide,
   fragmentShader:common+`
     uniform mat4 projectionMatrix; uniform vec2 halfSpan;
     uniform sampler2D reflection;
     float axis(float n){
       float d=abs(fract(n+.5)-.5);
       return 1.-smoothstep(0.,max(.004,fwidth(n)*.85),d);
     }
     float light(float d,float w) {return exp(-abs(d)/w);}
     void main(){
       vec3 pos=abs(P); vec2 dist=halfSpan-pos.xy;
       vec2 xy=P.xy/halfSpan;
       float depth=sat(-P.z/12.);
       bool end=abs(N.z)>.5, sides=abs(N.x)>.5;
       bool floorSide=N.y>.5;
       vec2 coord=end?P.xy:(sides?P.zy:P.xz);
       float border=end?min(dist.x,dist.y):(sides?dist.y:dist.x);
       float terminal=abs(12.+P.z);
       float along=sides?abs(P.y):abs(P.x);
       vec2 lines=vec2(axis(coord.x/1.5),axis(coord.y/1.5));
       float grain=hash(gl_FragCoord.xy);
       vec3 navy=vec3(.003,.008,.021);
       vec3 cold=vec3(.085,.39,.67);
       vec3 pale=vec3(.52,.84,1.);
       vec3 col;
       if(end){
         col=navy*.76;
         col+=vec3(.004,.029,.065)*exp(-1.2*dot(xy,xy));
         col+=vec3(.009,.014,.036)*pow(sat(xy.y),2.);
         col+=vec3(.048,.024,.04)*exp(-5.*length(xy-vec2(.15,-.32)));
         col+=cold*(.021*light(border,1.6)+.009*light(border,.14));
         col+=vec3(.003,.011,.016)*max(lines.x,lines.y)*.36;
       } else {
         col=navy*(.36+depth*.44);
         col+=cold*.032*light(terminal,2.);
         if(floorSide){
           vec4 q=projectionMatrix*viewMatrix*vec4(P,1.);
           vec2 u=(q.xy/q.w)*vec2(.5,-.5)+.5;
           vec3 reflected=textureLod(reflection,u,2.7-.85*depth).rgb;
           col+=min(reflected,vec3(1.35))*.165*(.4+.6*depth);
           col+=vec3(.04,.055,.085)*light(P.x,5.)*light(P.z+6.,5.);
         }
         float power=sides?.65:(floorSide?.98:.42);
         col+=power*vec3(.014,.039,.067)*max(lines.x,lines.y)*(.48+.3*depth);
         vec2 dots=abs(fract(coord/1.5+.5)-.5);
         float marker=1.-smoothstep(.006,.013+fwidth(coord.x)*.6,length(dots));
         col+=pale*marker*.16*power;
         col+=cold*.1*light(border,.67);
         float fixture=abs(border-.19);
         float trunc=soft(abs(P.z+5.53),4.56,.75);
         col+=cold*(.145*light(fixture,.48)+.395*light(fixture,.095))*trunc;
         col+=pale*(.11+1.18*trunc)*soft(fixture,.018,.006+fwidth(border)*.6);
         // A shallow reveal where each panel meets the far wall.
         col+=cold*.045*light(terminal,.7);
         float guide=abs(terminal-.13);
         col+=cold*light(guide,.08)*.14;
         col+=pale*light(guide,.019)*.18;
       }
       col+=cold*light(border,.03)*.12;
       col*=.95+.10*grain;
       gl_FragColor=vec4(col,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       gl_FragColor.rgb+=(grain-.5)/255.;
     }`
 });
 let quad=new T.PlaneGeometry(1,1);
 for(let i=0;i<5;i++){
   let x=new T.Mesh(quad,wall);
   group.add(x);
 }
 group.fit=(w,h)=>{
   wall.uniforms.halfSpan.value.set(w,h);
   const [back,left,right,top,bottom]=group.children;
   back.scale.set(2*w,2*h,1);back.position.z=-12;
   [left,right].forEach((node,i)=>{
     node.scale.set(12,h*2,1);node.rotation.y=i?-Math.PI/2:Math.PI/2;
     node.position.set(i?w:-w,0,-6);
   });
   [top,bottom].forEach((node,i)=>{
     node.scale.set(w*2,12,1);node.rotation.x=i?-Math.PI/2:Math.PI/2;
     node.position.set(0,i?-h:h,-6);
   });
 };
 return group;
}
function motes(){
  const g=new T.BufferGeometry(),pos=[],sizes=[];
  let seed=6;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  for(let i=0;i<780;i++){
    pos.push(rand()*18-9,rand()*9.7-4.85,rand()*13.7-11.5);sizes.push(.28+rand()**4*1.9);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('dustSize',new T.Float32BufferAttribute(sizes,1));
  const m=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{clock:{value:0},scalePx:{value:1}},
  vertexShader:`uniform float clock,scalePx;attribute float dustSize;varying float power;
    void main(){
      vec3 p=position;
      p.x+=.13*sin(clock*.2+position.y*5.);p.y+=.21*sin(clock*.37+position.x*4.);
      vec4 q=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*q;
      gl_PointSize=clamp((dustSize*2.55)*scalePx*12./-q.z,1.,11.);
      power=(.5+.5*sin(clock*.58+p.z*9.))*(.09+.27*dustSize);
    }`,fragmentShader:`varying float power;void main(){float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.58,.85,1.,power*exp(-d*d*17.));}`});
  return new T.Points(g,m);
}
export function makeStudio(scene){
 const rt=new T.WebGLRenderTarget(512,288,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true});
 const walls=chamber(rt.texture),dust=motes(),hero=makeKnot(),pieces=[];
 const shapes=[jewelGeometry(6,true),jewelGeometry(5,false),jewelGeometry(8,true)];
 const props=[
 // screen position, depth and apparent radius, material, quartz cut, rotation
 [-5.68,1.28,-3.55,1.04,'#09e8cb',0, .72,.23,.53],
 [ 5.40,1.61,-5.1,1.09,'#a459ff',2,.33,.92,-.56],
 [ 5.89,-1.17, .40,.84,'#24ccff',0,.68,.3,.15],
 [-3.92,-1.94,-1.76,.77,'#4264ff',2,-.2,.5,-.4],
 [-3.20,2.51,-7.50,.49,'#fe7640',1,.16,.94,.26],
 [ 3.51,-2.41,-6.28,.54,'#ff4779',1,.92,.5,.25],
 [ 2.73,2.97,-8.05,.34,'#3688ff',0,-.13,.08,.21],
 [-6.64,-1.04,1.55,.28,'gold'],
 [ 3.73,.24,1.53,.29,'silver'],
 [ 6.94,2.53,-2.55,.22,'gold'],
 [-1.60,-2.92,-5.35,.23,'silver'],
 [-4.05, .15,-9.65,.29,'silver'],
 [ 7.37,-2.36,-8.75,.30,'#08dfbd',1,-.72,.23,.53],
 [-6.72,-2.67,-6.25,.42,'#ae61ff',1,.98,.33,.23],
 [-1.53,3.16,.35,.135,'silver'],
 [ .88,-3.01,.12,.14,'gold']
 ];
 props.forEach(([x,y,z,size,col,cut,rx=0,ry=0,rz=0],i)=>{
   const node=cut===undefined?makeOrb(col==='silver'):makeJewel(shapes[cut],col);
   scene.add(node); pieces.push({node,x,y,z,size,rx,ry,rz});
 });
 scene.add(walls,dust,hero);
 const virtual=new T.PerspectiveCamera();
 let h=5,w=8.88,base=15.5,tall=0,phone=false;
 function fit(hw,hh,neutral,px,mobile){
   w=hw;h=hh;base=neutral;
   phone=mobile;
   tall=mobile?Math.min(1,Math.max(0,(h/w-.73)*.94)):0;
   hero.scale.setScalar(1+.17*tall);
   if(mobile)rt.setSize(288,162);
   walls.fit(w,h);dust.material.uniforms.scalePx.value=px;
 }
 const tx=[-3.18,3.06,3.08,-2.88,-1.02,1.44,1.25,-3.65,3.55,3.71,-1.06,-3.71,3.48,-3.16,-1.7,.28];
 const ty=[.40,.365,-.323,-.37,.56,-.54,.55,-.12,.101,.589,-.5,.185,-.56,-.576,.286,-.344];
 function update(t,dt,camera,renderer){
   hero.rotation.set(.15+.40*Math.sin(t*.27),.28*Math.sin(t*.36-.65)+.21,.30+.134*t);
   hero.position.set(.09*Math.sin(t*.41),.13*Math.cos(t*.38)-.045,1.43+.25*Math.sin(t*.30));
   dust.material.uniforms.clock.value=t;
   pieces.forEach(({node,x,y,z,size,rx,ry,rz},i)=>{
     const span=Math.min(w/8.88,1.24);
     if(tall){
       x=x*(1-tall)+tx[i]*tall/span;
       y=y*(1-tall)+ty[i]*h*tall;
       size*=1+tall*.38;
     }
     const cap=Math.min((w-.29)/(Math.abs(x*span)+size),(h-.26)/(Math.abs(y)+size));
     const f=Math.min(1-z/base,cap),k=.5+.5*Math.sin(i*4.1);
     node.position.set(x*span*f+.19*Math.sin(t*.43+2*i),y*f+.155*Math.sin(t*.65+i*13),(1-f)*base+.28*Math.cos(t*.4+i*21));
     node.scale.setScalar(size*f*Math.min(1,span*1.13));
     node.rotation.set(rx+.21*Math.cos(t*.41+i),ry+t*(.095+k*.31),rz+.23*Math.sin(t*.28+i));
   });
   if(renderer&&!(phone&&tall>.3)){
     walls.visible=false;dust.visible=false;
     virtual.copy(camera);virtual.position.y=-2*h-camera.position.y;
     virtual.projectionMatrix.elements[9]*=-1;
     virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
     renderer.setRenderTarget(rt);renderer.render(scene,virtual);renderer.setRenderTarget(null);
     walls.visible=true;dust.visible=true;
   }
 }
 update.fit=fit;
 return update;
}


