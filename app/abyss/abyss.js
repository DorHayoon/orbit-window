/*
 * Pelagia. Parametric exumbrellae, folded feeding arms and a curtain of
 * tapered marginal tentacles. All geometry follows the same oral axis.
 * The shader palette is in display RGB for consistent translucent compositing.
 */
export function makeAbyss(T, scene) {
  const clock={value:0}, view={value:1.78}, tau=2*Math.PI, swimmers=[];
  let seed=4848291;
  function rand(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296 }
  function material(u,vs,fs,extra={}) {
    return new T.ShaderMaterial({uniforms:{time:clock,aspect:view,...u},vertexShader:vs,
      fragmentShader:fs,transparent:true,depthWrite:false,side:T.DoubleSide,
      forceSinglePass:true,toneMapped:false,...extra});
  }
  function put(root,geo,mat,order,type=T.Mesh) {
    const obj=new type(geo,mat); obj.renderOrder=order; obj.frustumCulled=false;
    root.add(obj); return obj;
  }

  const noise=`
  float hash(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
  }
  float noise2(vec2 p) {
    vec2 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),
               mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
  }
  float cloud(vec2 p) {
    mat2 m=mat2(1.7,-1.2,1.2,1.7);
    return .56*noise2(p)+.27*noise2(m*p)+.12*noise2(m*m*p)+.05*noise2(m*m*m*p);
  }
  float sq(float a){return a*a;}
  float lobe(float a){return exp(-a*a);}
  `;

  // A moving wave field over the entrance pupil casts a fan of shafts.
  put(scene,new T.PlaneGeometry(2,2),material({},`
  varying vec2 p;
  void main(){p=position.xy; gl_Position=vec4(p,.9999,1.);}
  `,`
  uniform float time,aspect;
  varying vec2 p;
  ${noise}
  void main(){
    float t=.09*time;
    vec2 uv=p*vec2(aspect,1.)-cameraPosition.xy*.048;
    vec2 d=uv-vec2(-.59,1.68);
    float k=atan(d.x,-d.y);
    float r=length(d);
    float w=cloud(uv*2.3+vec2(.42*t,t));
    k+=.05*(w-.5);
    float g=cloud(vec2(4.2*k+sin(.54*t+k)*.35,t*.67+1.96));
    float h=cloud(vec2(17.*k+sin(k*8.+t)*.65,t+.08*r));
    float f=noise2(vec2(98.*k+sin(12.*k+t),.88*t+.1*r));
    float streaks=pow(.45*g+.41*h+.14*f,3.)*1.81;
    float fog=exp(-1.78*max(0.,r-.58))*(.26+1.02*w);
    float water=smoothstep(-1.3,1.2,p.y);
    vec3 c=mix(vec3(.003,.012,.052),vec3(.011,.087,.174),water);
    c+=vec3(.018,.2,.25)*water*water*(.1+.94*w);
    c+=vec3(.09,.58,.66)*fog*(.40+streaks);
    c+=vec3(.014,.19,.28)*exp(-2.7*sq(k-.34))*(.52+1.3*streaks)*exp(-.54*r);
    c+=vec3(.01,.08,.13)*water*pow(h*f,1.8)*1.23;
    c+=vec3(.019,.016,.055)*smoothstep(.46,.82,w)*smoothstep(.0,.97,p.x);
    c*=1.-.24*dot(p*.8,p*.8);
    c+=(hash(gl_FragCoord.xy)-.5)*.009;
    gl_FragColor=vec4(c,1.);
  }
  `,{transparent:false,depthTest:false}), -500);

  // Soft motes throughout the volume, with a few distinctly defocused
  // particles crossing the glass in front of the focused swimming plane.
  const pp=[],pr=[];
  for(let i=0;i<3200;i++){
    const z=i<210?rand()*6:-rand()*46;
    const f=(16-z)/16;
    pp.push((rand()-.5)*30*f,(rand()-.5)*17*f,z);
    pr.push(rand(),rand(),rand());
  }
  const dust=new T.BufferGeometry();
  dust.setAttribute('position',new T.Float32BufferAttribute(pp,3));
  dust.setAttribute('seed',new T.Float32BufferAttribute(pr,3));
  put(scene,dust,material({},`
    uniform float time;
    attribute vec3 seed;
    varying vec3 tint; varying float blur;
    void main(){
      float t=time*(.12+.06*seed.y)+seed.x*30.;
      vec3 v=position+vec3(.45*sin(t)+.25*sin(.34*t),.88*sin(t*.73)+.25*cos(t),.38*cos(t*.72));
      vec4 mv=modelViewMatrix*vec4(v,1.);
      gl_Position=projectionMatrix*mv;
      blur=smoothstep(1.,6.,v.z);
      gl_PointSize=clamp((2.+6.*seed.y*seed.y+blur*12.)*16./max(1.,-mv.z),1.3,32.);
      tint=mix(vec3(.35,.8,1.),vec3(1.,.56,.33),step(.92,seed.x));
      tint*=(.2+.87*pow(seed.z,3.))*(.75+.23*sin(t*5.))*(1.-blur*.72);
    }
  `,`
    varying vec3 tint; varying float blur;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);
      gl_FragColor=vec4(tint*((1.-blur)*.8*exp(-16.*d)+(.31+.3*blur)*exp(-4.*d)),1.);
    }
  `,{blending:T.AdditiveBlending}),900,T.Points);

  // Non-indexed parameters live in position. A single indexed surface per
  // family of appendages lets the vertex shader animate every strand.
  function grid(cols,rows,count=1) {
    const a=[],idx=[];
    for(let i=0;i<count;i++)for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      const q=a.length/3; a.push(x/cols,y/rows,i);
      if(y&&x)idx.push(q-cols-2,q-cols-1,q,q,q-1,q-cols-2);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);return g;
  }
  function topology(detail){
    return detail===2 ? [grid(320,57),grid(2,110,76),grid(22,207,6)] :
           detail===1 ? [grid(160,33),grid(2,67,44),grid(14,95,5)] :
                        [grid(86,18),grid(2,35,28),grid(8,48,4)];
  }
  const lod=[0,1,2].map(topology);
  const quad=new T.PlaneGeometry(2,2);
  const common=`
  uniform float time, phase, power, count;
  uniform vec3 tint, hot, silk;
  const float TAU=6.28318530718;
  float rnd(float n){return fract(sin(n*13.179+7.854)*5835.538);}
  vec2 dir(float a){return vec2(cos(a),sin(a));}
  float pulse(float s){return sin(phase-s*.93)+.17*sin(phase*2.-s*2.);}
  vec3 bell(float a,float v){
    float q=pulse(v);
    float m=smoothstep(.51,1.,v);
    float b=1.816*v;
    float l=sin(12.*a+.76*sin(3.*a)+.37*sin(phase));
    float f=sin(36.*a+.96*l+v*3.);
    float wave=.026*l+.008*f+.004*sin(72.*a+f);
    float R=sin(b)*(1.+.085*q*v+.005*sin(8.*a)*v+m*(wave+.02*sin(3.*a+phase*.45)));
    float y=.90*cos(b)*(1.-.075*q)+.017*sin(8.*a+v)*v;
    y+=m*m*(1.55*wave+.045*sin(5.*a+.57*phase)+.022*sin(8.*a+phase));
    return vec3(R*cos(a),y,R*sin(a));
  }
  vec3 trail(float z, float seed){
    float lag=.68*time-2.3*z+seed;
    return vec3(-.084*z*z+.135*z*sin(lag*.78),.036*z*cos(lag),.102*z*cos(lag*.81));
  }
  `;

  const capVS=common+`
    varying vec2 st; varying vec3 eye, norm, local;
    void main(){
      st=position.xy;
      float a=position.x*TAU, v=position.y;
      vec3 p=bell(a,v);
      vec3 u=bell(a+.003,max(.002,v))-bell(a-.003,max(.002,v));
      vec3 w=bell(a,v+.006)-bell(a,v-.006);
      norm=normalMatrix*normalize(cross(u,w));
      local=p;
      vec4 mv=modelViewMatrix*vec4(p,1.); eye=-mv.xyz;
      gl_Position=projectionMatrix*mv;
    }
  `;
  const capFS=common+noise+`
    varying vec2 st;varying vec3 eye,norm,local;
    void main(){
      float a=st.x*TAU, v=st.y;
      vec3 n=normalize(norm), e=normalize(eye);
      float front=smoothstep(-.02,.02,dot(n,e));
      float fres=1.-abs(dot(n,e));
      float rim=pow(fres,3.4);
      float sky=clamp(dot(n,normalize(vec3(-.5,.85,.45))),0.,1.);
      // The latitude circles share a texture seam. Fade the high-frequency
      // pattern into its periodic neighbour as the angle approaches 2π.
      vec2 tex=vec2(a*2.6, v*7.);
      float detail=cloud(tex*vec2(3.,1.7));
      if(st.x>.964) detail=mix(detail,cloud(vec2((a-TAU)*7.8,v*11.9)),smoothstep(.964,1.,st.x));
      float vein=a*12.+.62*sin(3.*a)+.48*sin(8.*v+4.*a)+.81*(detail-.5)*v;
      float arch=sin(vein*.5);
      float ribs=pow(abs(arch),10.)*smoothstep(.03,.3,v);
      float root=sin(vein*1.5+1.5*sin(vein)*v+.84*sin(13.*v));
      float fil=pow(abs(root),24.);
      float lip=1.-v;
      float lace=cos(vein*5.+.67*sin(v*39.+a*18.)+detail*3.4);
      float hem=exp(-lip*22.);
      float fringe=lobe((lip-.034-.009*lace)*184.);
      float ripple=sin(9.*v-phase*1.75+cos(4.*a)*.43);
      float flecks=noise2(tex*vec2(9.,7.));
      float spots=smoothstep(.74,.96,flecks);
      float pearl=smoothstep(.75,.98,noise2(tex*24.));
      float glow=pow(abs(sin(3.*v-phase*.5+1.4*detail)),9.);
      float sparkle=pow(max(0.,dot(n,normalize(e+normalize(vec3(-.61,.87,-.15))))),56.);
      float cells=(.11+.27*ribs+.12*fil)*(.28+detail);
      float veins=pow(abs(arch),170.)*.64+fil*.19;
      vec3 c=tint*(.35+cells+.09*ripple)+silk*(.078+fres*.37);
      c=mix(c,hot,.61*smoothstep(.51,1.,v)*(.63+.32*lace)+.22*hem);
      c+=vec3(.25,.42,.64)*sky*sky*(detail+.42);
      c+=silk*(veins*(.33+.48*detail)+.53*pearl+.69*spots+.61*rim+.66*sparkle);
      c+=tint*.43*glow*fil+hot*.49*glow*spots;
      c+=hot*(hem*.84+fringe*.45);
      float alpha=.19+cells*.26+.55*rim+.08*veins+.25*spots+.17*pearl+.12*sky+.35*sparkle;
      alpha+=hem*.47+fringe*.3;
      alpha*=mix(.35,1.,front);
      gl_FragColor=vec4(c,clamp(alpha,0.,.96)*power);
    }
  `;

  const armVS=common+`
    varying vec2 st; varying vec3 pos; varying float seed;
    vec3 arm(float u,float s,float i) {
      float a=TAU*i/count;
      float k=rnd(i*2.);
      float z=s*(1.56+k*.92);
      float wave=sin(phase-4.*z+i);
      float ang=a+1.24*z+.34*wave;
      float rad=(.23+.086*sin(z*4.+i+.52*time)+.096*z)*(.84+.15*pulse(z));
      vec2 q=rad*dir(ang);
      float w=(.16+.052*cos(z*7.-.7*phase+i))*(1.-smoothstep(.47,1.,s))+.007;
      float fold=(.38*time+a+z*6.+.74*sin(z*7.-time+i));
      float frill=sin(z*23.+i+1.1*sin(z*13.+.72*time)+.34*time+1.6*u);
      float frill2=sin(z*59.+i+frill*1.6+u*4.1);
      q+=dir(fold)*u*w*(1.+.38*frill+.12*frill2);
      q+=dir(fold+1.57)*w*(.65*frill+.17*frill2)*u*u;
      float h=.18-z+.08*wave+.31*w*u*frill;
      return vec3(q.x,h,q.y)+trail(z,i*.21);
    }
    void main(){
      st=position.xy;seed=position.z;
      vec4 p=modelViewMatrix*vec4(arm(st.x*2.-1.,st.y,seed),1.);
      pos=p.xyz;gl_Position=projectionMatrix*p;
    }
  `;
  const armFS=common+noise+`
    varying vec2 st; varying vec3 pos; varying float seed;
    void main(){
      float s=st.y, w=abs(2.*st.x-1.);
      vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
      float fres=1.-abs(dot(n,normalize(pos)));
      float l=sin(st.y*28.+phase+seed*.92);
      float cell=noise2(st*vec2(8.,79.)+seed);
      float edge=pow(w,15.);
      vec3 c=mix(tint*.71,hot,.65+.22*l+.22*cell);
      c+=silk*(.17*fres+.40*edge+.21*smoothstep(.56,.88,cell));
      float a=.074+.095*fres+.20*edge+.084*cell;
      gl_FragColor=vec4(c,a*power*(1.-.62*s));
    }
  `;
  const threadVS=common+`
    varying vec2 st; varying float seed, part;
    vec3 thread(float i,float s){
      float a=TAU*(i+.35*rnd(i))/count;
      float k=rnd(i+12.), deep=rnd(i*2.812);
      float len=.55+2.71*k*k;
      if(mod(i,4.)==0.)len=2.25+1.23*deep;
      vec3 p=bell(a, .995);
      float z=s*len;
      float t=1.28*time-3.82*z+a;
      float radius=1.-(.59*deep+.09)*smoothstep(0.,2.2,z);
      float ripple=(.048+.074*deep)*sin(t+.41*sin(z*5.+i))+.042*sin(2.6*t+i);
      float twist=.29*z*sin(z*1.2+time*.58+2.*a);
      float fan=radius*length(p.xz)+smoothstep(0.,.38,z)*ripple;
      vec2 q=dir(a+twist)*fan;
      float h=p.y-z+.045*s*sin(t);
      return vec3(q.x,h,q.y)+trail(z,1.04+sin(a)*.89);
    }
    void main(){
      st=position.xy;
      float s=st.y, i=position.z;
      part=i;seed=rnd(i*2.812);
      vec4 mv=modelViewMatrix*vec4(thread(i,s),1.);
      vec3 tangent=(modelViewMatrix*vec4(thread(i,s+.0023),1.)).xyz-mv.xyz;
      vec2 off=normalize(vec2(tangent.y,-tangent.x)+.0000001);
      float wide=(.0065+.010*seed*seed)*(1.-s*.64);
      if(mod(i,4.)==0.)wide*=1.8;
      wide=max(wide,abs(mv.z)*.00084);
      mv.xy+=wide*off*(st.x*2.-1.);
      gl_Position=projectionMatrix*mv;
    }
  `;
  const threadFS=common+`
    varying vec2 st; varying float seed, part;
    void main(){
      float f=st.y;
      float beads=pow(.5+.5*sin(f*142.+part*3.+phase*2.),9.);
      float glow=.5+.5*sin(phase*1.45-9.*f+part*.47);
      vec3 c=mix(tint,hot,smoothstep(.42,.89,seed))+.26*silk*beads;
      float a=(.27+.22*glow+.18*beads)*(1.-smoothstep(.59,1.,f));
      gl_FragColor=vec4(c,power*a*exp(-4.4*pow(abs(st.x*2.-1.),1.64)));
    }
  `;
  const orbVS=`
    varying vec2 st;uniform vec3 halo;
    void main(){
      st=position.xy;
      vec4 mv=modelViewMatrix*vec4(0.,halo.z,0.,1.);
      mv.xy+=st*halo.xy*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
    }
  `;
  const orbFS=`
    varying vec2 st; uniform vec3 glow; uniform float power,phase;
    void main(){
      float d=dot(st,st);
      float g=.47*exp(-4.6*d)+.53*exp(-16.*d);
      gl_FragColor=vec4(glow,g*power*(1.+.1*sin(phase)));
    }
  `;
  let tall=0,stretch=1;
  function jelly(x,y,z,r,roll,pitch,speed,offset,palette,level){
    const group=new T.Group(); scene.add(group);
    const [cap,threads,arms]=lod[level];
    const [tint,hot,silk]=palette.map(a=>new T.Vector3(...a));
    const u={phase:{value:0},power:{value:Math.exp(z*.044)},tint:{value:tint},hot:{value:hot},silk:{value:silk}};
    const order=Math.round(z*12);
    const add={blending:T.AdditiveBlending};
    function halo(ax,ay,cy,color){
      put(group,quad,material({...u,glow:{value:color},halo:{value:new T.Vector3(ax,ay,cy)}},orbVS,orbFS,add),order);
    }
    halo(2.73,2.26,.11,tint.clone().multiplyScalar(.40));
    halo(1.45,1.55,-.46,hot.clone().multiplyScalar(.55));
    put(group,threads,material({...u,count:{value:[28,44,76][level]}},threadVS,threadFS,add),order+1);
    put(group,arms,material({...u,count:{value:4+level}},armVS,armFS,add),order+2);
    put(group,cap,material(u,capVS,capFS,{forceSinglePass:false}),order+3);
    swimmers.push(time=>{
      const t=time*speed+offset;
      u.phase.value=t;
      group.position.set(x*(1-.58*tall)+.22*r*Math.sin(.23*t),y*stretch+r*(.145*Math.sin(.45*t)+.059*Math.cos(t)),z+.18*r*Math.sin(.28*t));
      group.rotation.set(pitch+.092*Math.sin(t*.37),.089*t,roll+.113*Math.sin(t*.38),'ZXY');
      group.scale.setScalar(r);
    });
  }
  const arctic=[[.016,.80,1.],[1.,.25,.45],[.68,.94,1.]];
  const rose=[[.55,.38,1.],[1.,.35,.155],[1.,.86,.75]];
  const ice=[[.055,.65,1.],[.13,1.,.91],[.68,.93,1.]];
  const mango=[[.95,.35,.35],[1.,.76,.32],[1.,.86,.70]];
  jelly(.18,.97,-.72,2.66,-.35,-.21,1.7,.57,arctic,2);
  jelly(-9.38,2.16,-10,1.97,.33,-.22,1.86,3.9,rose,1);
  jelly(7.62,-1.26,-6,1.59,.21,.26,2.02,1.18,mango,1);
  jelly(10.5,5.54,-19,1.40,-.38,-.34,2.12,.72,ice,0);
  jelly(-8.44,-4.04,-18,1.58,-.25,-.26,1.83,2.5,ice,0);
  jelly(-14.9,-2.72,-21,1.07,.29,.15,2.21,5.4,arctic,0);
  jelly(16.5,3.85,-24,1.24,-.35,.03,2.05,2.7,rose,0);
  jelly(-5.91,10.39,-30,1.01,.14,-.36,2.34,1.24,ice,0);
  jelly(8.43,-6.97,-23,1.07,-.27,.22,2.4,4.42,arctic,0);
  const update=(t,dt,camera)=>{
    clock.value=t;
    view.value=camera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[0];
    for(const swim of swimmers)swim(t);
  };
  update.fit=(w,h,neutral,px,mobile)=>{
    tall=mobile?Math.min(1,Math.max(0,(h/w-.74)*1.21)):0;
    stretch=1+tall*(h/4.45-1);
  };
  return update;
}
