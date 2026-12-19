/*
 * Orbit Window — the rings
 * All surface, cloud, dust and ring maps are original deterministic procedural work.
 * Geometry and eclipse calculations use the equatorial radius as the planet unit.
 */
export function makeOrrery(T, scene) {
  const world = new T.Group();
  scene.add(world);
  const planetFrame = new T.Group();
  world.add(planetFrame);
  planetFrame.position.set(-.18,.45,-3.15);
  planetFrame.rotation.order = 'ZXY';
  planetFrame.rotation.set(.313,0,.336);
  const sun = new T.Vector3(-.91,-.052,.29).normalize();
  const light = sun.clone().applyQuaternion(planetFrame.quaternion.clone().invert());
  const assets = [], loader = new T.TextureLoader();
  function map(file, repeat = true) {
    let tex;
    assets.push(new Promise((ok,fail) => {
      tex = loader.load(new URL(file+'.webp',import.meta.url).href,ok,undefined,fail);
      if(repeat) tex.wrapS = T.RepeatWrapping;
      tex.anisotropy = 4;
    }));
    return tex;
  }
  let seed=1249000;
  function random() { seed=(1664525*seed+1013904223)>>>0;return seed/4294967296 }
  const {exp,abs,min,max,sin,PI} = Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const sat=t=>min(1,max(0,t));
  const smooth=x=>sat(x)**2*(3-2*sat(x));
  const step=(a,b,x)=>smooth((x-a)/(b-a));
  const r1=1.10, r2=2.43;
  // Sample optical density at high resolution. Mipmaps preserve thin rings when
  // seen almost edge-on. The same profile casts the shadow on the southern belts.
  function ringProfile(){
    const N=4096, data = new Uint8Array(4*N);
    const noise=Float32Array.from({length:N},()=>random()*2-1);
    const f=x=>mix(noise[Math.floor(x)%N],noise[(Math.floor(x)+1)%N],smooth(x%1));
    for(let i=0;i<N;i++) {
      const r=mix(r1,r2,(i+.5)/N);
      const zone=(lo,hi,e=.0013)=>step(lo,lo+e,r)*step(hi,hi-e,r);
      const line=(x,w)=>exp(-(((r-x)/w)**2));
      const m=f(i*.051)*.54+f(i*.144)*.29+f(i*.6)*.2;
      const grain=.53*f(i*.48)+.34*f(i*.16)+.22*f(i*.072);
      const slow=.57*f(i*.012)+.43*f(i*.0034);
      const grooves = .37*m+.26*grain+.28*slow;
      const b=zone(1.525,1.948),a=zone(2.02,2.277);
      let d= .027*zone(1.11,1.231,.028)+.185*zone(1.232,1.525,.009)+.67*b+.406*a;
      d+= .109*zone(1.805,1.947,.023)+.149*zone(1.637,1.754,.009)
          +.055*zone(1.948,2.02)+.031*zone(2.28,2.398,.049);
      d*=1+grooves+.154*sin(r*140+3.6*slow)+.091*sin(r*391+3*m);
      for(const [edge,e,amount] of [[1.271,.004,.82],[1.417,.007,.8],[1.569,.002,.94],
           [1.643,.006,.48],[1.748,.004,.74],[1.782,.011,.32],[1.93,.0038,.84],[1.96,.004,.91],
           [1.986,.008,.95],[2.177,.0022,.72],[2.224,.006,.985],[2.264,.002,.98]]) {
        d*= 1-amount*line(edge,e);
      }
      d+= .22*line(1.229,.0014)+.27*line(1.381,.0045)+.23*line(1.434,.0019)
         +.26*line(1.49,.0042)+.3*line(1.579,.0025)+.37*line(1.627,.003)
         +.28*line(1.944,.003)+.11*line(1.973,.003)+.21*line(2.021,.004)
         +.13*line(2.232,.0032)+.51*line(2.326,.0028)+.11*line(2.351,.001);
      // Dusty umber C ring, warm ivory B ring, cold silver A ring.
      let warm=.49+.22*slow+.34*m+.22*grain-.39*a+.26*zone(1.525,1.76);
      data[4*i+0]=255*sat(d);
      data[4*i+1]=255*sat(warm);
      data[4*i+2]=255*sat(.57+.13*b+.22*slow+.24*m+.14*grain);
      data[4*i+3]=255;
    }
    const tex=new T.DataTexture(data,N,1,T.RGBAFormat);
    tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;
    tex.needsUpdate=true;
    return tex;
  }
  const uTime={value:0};
  const u={
    time:uTime, profile:{value:ringProfile()}, bands:{value:map('bands')},
    light:{value:light}, sun:{value:sun}, regolith:{value:map('regolith')}, sky:{value:map('veil',false)}
  };
  const end=`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
  function mesh(parent,geo,vs,fs,opts={}) {
    const mat=new T.ShaderMaterial({
      uniforms:u,vertexShader:vs,fragmentShader:fs+end,...opts
    });
    const ob = new T.Mesh(geo,mat);
    parent.add(ob);
    return ob;
  }
  const bg = mesh(world,new T.PlaneGeometry(2,2),`
    varying vec3 view;
    void main(){
      vec4 ray=inverse(projectionMatrix)*vec4(position.xy,0.,1.);
      view=(vec4(ray.xyz,0.)*viewMatrix).xyz;
      gl_Position=vec4(position.xy,1.,1.);
    }`,`
    varying vec3 view;
    uniform sampler2D sky;
    void main(){
      vec2 f=view.xy/max(.001,-view.z)*vec2(.236,.373);
      vec2 coord=.5+f/sqrt(1.+4.*f*f);
      vec3 gas=texture2D(sky,coord).rgb;
      vec3 col=pow(gas,vec3(2.28))*vec3(.27,.27,.252)+vec3(.0012,.0016,.003);
      float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      col+=.00053*(dither-.5);
      gl_FragColor=vec4(col,1.);
    `,{depthWrite:false,depthTest:false});
  bg.frustumCulled=false;
  bg.renderOrder=-40;
  const radius=3.08;
  // Planet frame coordinates, to keep the optical integrals independent of
  // the screen projection and position of the virtual eye.
  const planetaryVertex=flatten=>`
    varying vec3 P,E;
    varying vec2 coord;
    void main(){
      P=position*vec3(1.,${flatten},1.);
      E=(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz-P;
      coord=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
    }`;
  const common=`
    varying vec3 P,E;
    varying vec2 coord;
    uniform vec3 light;
    uniform float time;
    uniform sampler2D profile;
    const float R=3.08;
    const float k=.92;
    vec3 sampleRing(float r,float bias){
      return texture2D(profile,vec2((r-1.10)/1.33,.5),bias).rgb;
    }
    vec3 atmosphere(float nu,float mu){
      float solar=smoothstep(-.24,.68,mu);
      float f=pow(1.-clamp(nu,0.,1.),3.);
      vec3 c=mix(vec3(.002,.014,.034),vec3(.23,.34,.48),solar);
      c+=vec3(1.5,.96,.57)*smoothstep(.16,1.,mu)*pow(f,3.);
      return c*f;
    }
  `;
  mesh(planetFrame,new T.SphereGeometry(radius,192,128),planetaryVertex('.92'),common+`
    uniform sampler2D bands;
    void main(){
      vec3 n=normalize(P*vec3(1.,1./(k*k),1.));
      vec3 v=normalize(E);
      float mu=dot(n,light),nu=max(0.,dot(v,n));
      vec2 st=vec2(coord.x-time*.0019,coord.y);
      vec3 albedo=pow(texture2D(bands,st).rgb,vec3(2.05));
      // Solar extinction as the ray to the sun crosses the ring plane.
      float rayT=-P.y/light.y;
      vec3 hit=P+light*rayT;
      float rho=length(hit.xz)/R;
      float tau=sampleRing(rho,1.35).r;
      float shadow=rayT>0.?exp(-3.3*tau/light.y):1.;
      float day=smoothstep(-.052,.32,mu);
      float diffuse=pow(max(0.,mu+.053),.86)*day;
      float limb=.56+.44*pow(nu,.44);
      vec3 lit=vec3(1.52,1.32,1.22)*(diffuse*shadow+.076*day*(.29+.71*shadow));
      float equator=exp(-pow(abs(n.y)*2.3,2.));
      vec3 bounce=vec3(.046,.048,.051)*equator*(.69+.31*max(0.,mu));
      vec3 col=albedo*((lit+bounce)*limb+vec3(.009,.021,.048));
      col+=vec3(.002,.003,.006)+atmosphere(nu,mu);
      col+=vec3(.0003,.005,.018)*smoothstep(.15,.75,-mu)*(1.-nu);
      gl_FragColor=vec4(col,1.);
    `);
  const atm = mesh(planetFrame,new T.SphereGeometry(radius*1.16,132,86),planetaryVertex('.92'),common+`
    void main(){
      vec3 eye=(P+E)*vec3(1.,1./k,1.)/R;
      vec3 ray=normalize(E*vec3(1.,1./k,1.));
      vec3 tangent=eye-ray*dot(eye,ray);
      float d=max(0.,length(tangent)-1.);
      float s=dot(normalize(tangent),light);
      vec3 haze=vec3(.02,.068,.14)*(.24+smoothstep(-.17,.7,s));
      haze+=vec3(.81,.514,.29)*smoothstep(.26,.99,s);
      haze*=exp(-d*111.)+.087*exp(-d*18.);
      gl_FragColor=vec4(haze,1.);
    `,{side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  atm.renderOrder=1;
  const rings=mesh(planetFrame,new T.RingGeometry(r1*radius,r2*radius,384).rotateX(-PI/2),
    planetaryVertex('1.'),common+`
    void main(){
      vec3 v=normalize(E);
      float r=length(P.xz)/R;
      vec3 layers=sampleRing(r,-.38);
      float optical=layers.x;
      float altitude=max(.035,abs(v.y));
      float alpha=1.-exp(-1.28*optical/altitude);
      vec3 point=P/R;
      // Analytic oblate ellipsoid eclipse with soft penumbra.
      vec3 direction=normalize(light*vec3(1.,1./k,1.));
      vec3 nearPoint=point+direction*max(0.,dot(-point,direction));
      float vis=smoothstep(.975,1.046,length(nearPoint));
      vec3 pigment=mix(vec3(.51,.596,.745),vec3(.87,.615,.351),layers.y);
      pigment*=.29+.82*layers.z;
      float glint=pow(max(0.,dot(-v,light)),3.);
      vec3 reflection=normalize(point);
      float sunward=.50+.50*dot(reflection,light);
      pigment*=.67+.78*sunward;
      vec3 illum=vec3(1.21,1.06,.98)*(.345+.49*light.y+.56*glint);
      vec3 col=pigment*(mix(vec3(.037,.047,.079),illum,vis));
      col+=vec3(.024,.018,.015)*(1.-smoothstep(1.11,1.9,r))*(.3+vis);
      gl_FragColor=vec4(col,alpha);
    `,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  rings.renderOrder=2;
  const moonGeometry = new T.SphereGeometry(1,108,72);
  function moon(size,xyz,color){
    const satellite=mesh(world,moonGeometry,`
      varying vec3 N,E,A,B;
      varying vec2 coord;
      void main(){
        N=normalize(mat3(modelMatrix)*normal);
        vec3 t=normalize(vec3(normal.z,0.,-normal.x)+1e-7);
        A=normalize(mat3(modelMatrix)*t);
        B=normalize(cross(N,A));
        coord=uv;
        E=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,`
      varying vec3 N,E,A,B;
      varying vec2 coord;
      uniform vec3 sun,tint;
      uniform sampler2D regolith;
      void main(){
        vec3 data=texture2D(regolith,coord).rgb;
        vec3 n=normalize(N-3.38*((data.g-.5)*A+(data.b-.5)*B));
        float mu=dot(sun,n);
        vec3 albedo=tint*pow(data.r,2.49);
        float spread=smoothstep(-.18,.16,dot(sun,N));
        float sunlit=spread*max(0.,mu);
        float bounce=max(0.,dot(n,vec3(.7,-.29,.5)));
        float rim=pow(max(0.,1.-dot(normalize(N),normalize(E))),4.);
        vec3 col=albedo*(vec3(1.32,1.17,1.04)*sunlit+vec3(.014,.031,.062)*(.6+1.2*bounce));
        col+=vec3(.001,.002,.005)+rim*vec3(.006,.009,.013);
        gl_FragColor=vec4(col,1.);
      `,{uniforms:{...u,tint:{value:new T.Vector3(...color)}}});
    satellite.position.set(...xyz);
    satellite.scale.setScalar(size);
    return satellite;
  }
  const inner=moon(.461,[4.17,-1.86,2.16],[.84,.88,.91]);
  inner.rotation.z=.43;
  const outer=moon(.649,[-7.19,2.96,-6.7],[1.08,.83,.59]);
  outer.rotation.z=-.58;
  // Celestial and near-camera particle layers are separate from the background
  // texture. Distant stars follow viewing direction, close ones have parallax.
  const resolution={value:1};
  const viewport = new T.Vector2();
  bg.onBeforeRender = (renderer)=>{
    renderer.getDrawingBufferSize(viewport);
    resolution.value=min(2.4,max(.84,viewport.y/1030));
  };
  function particles(count,far){
    const geometry=new T.BufferGeometry(),points=[],params=[];
    for(let i=0;i<count;i++){
      if(far) {
        points.push((random()-.5)*4.4,(random()-.5)*2.5,-1);
      } else {
        let x,y,z;
        do {
          x=(random()-.5)*22;y=(random()-.5)*13;z=random()*7.1-3.1;
        } while(x*x+y*y<10 || (z>1&&abs(x)<4.2));
        points.push(x,y,z);
      }
      params.push(random(),random(),random(),random());
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setAttribute('info',new T.Float32BufferAttribute(params,4));
    const mat=new T.ShaderMaterial({
      uniforms:{time:uTime,resolution},
      vertexShader:`
        attribute vec4 info;
        varying vec3 col;
        varying float shape;
        uniform float time,resolution;
        void main(){
          vec3 p=position;
          float e=pow(info.x,7.);
          float flare=smoothstep(.985,.999,info.x);
          float flux=(.073+1.54*e)*(.93+.07*sin(1.9*time+info.z*125.));
          col=mix(vec3(.46,.71,1.),vec3(1.,.73,.47),info.y)*flux;
          shape=flare;
          ${far?`
            gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
            gl_Position.z=.99999*gl_Position.w;
            gl_PointSize=1.36+e*2.31+flare*9.;
          `:`
            p+=.16*vec3(sin(time*.223+info.z*27.),cos(time*.24+info.w*27.),0.);
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            gl_PointSize=clamp((12.+40.*info.z*info.z)/max(.2,gl_Position.w),1.,10.);
            col*=.25;
            shape=0.;
          `}
          gl_PointSize*=resolution;
        }`,
      fragmentShader:`
        varying vec3 col;
        varying float shape;
        void main(){
          vec2 xy=abs(gl_PointCoord-.5)*2.;
          float r=length(xy);
          float core=exp(-r*r*(4.8+80.*shape));
          float glow=shape*(.088*exp(-r*r*4.2)+.091*exp(-24.*min(xy.x,xy.y)-2.9*r));
          gl_FragColor=vec4(col*(core+glow),1.);
      `+end,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    });
    const layer = new T.Points(geometry,mat);
    layer.frustumCulled=false;
    layer.renderOrder=far?-10:-9;
    world.add(layer);
  }
  particles(16400,true);
  particles(570,false);
  // Slow differential motion of icy flecks in the thin outer F ring.
  const flecks=new T.BufferGeometry(), specks=[];
  for(let i=0;i<2570;i++){
    const r=2.33 + (random()-.36)*(.047+.16*random()**3);
    specks.push(r,2*PI*random(),random());
  }
  flecks.setAttribute('position',new T.Float32BufferAttribute(specks,3));
  const ice=new T.Points(flecks,new T.ShaderMaterial({
    uniforms:{time:uTime,resolution,light:u.light},
    vertexShader:`
      uniform float time,resolution;
      uniform vec3 light;
      varying float flux;
      void main(){
        float r=position.x;
        float a=position.y+time*.103*pow(r,-1.5);
        float l=position.z;
        vec3 p=vec3(cos(a)*r,.006+.018*(l-.46),sin(a)*r);
        vec3 dawn=p+max(0.,dot(-p,light))*light;
        float vis=smoothstep(1.,1.08,length(dawn));
        float twinkle=.5+.5*sin(time*1.7+position.y*517.);
        flux=vis*(.007+.51*pow(l,5.))*(.32+.68*twinkle);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(3.08*p,1.);
        gl_PointSize=resolution*clamp((8.+15.*l)/gl_Position.w,1.,3.65);
      }`,
    fragmentShader:`
      varying float flux;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(vec3(1.,.8,.59)*flux*exp(-18.*d*d),1.);
    `+end,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  ice.frustumCulled=false;
  ice.renderOrder=3;
  planetFrame.add(ice);
  let portrait=0;
  function tick(t){
    uTime.value=t;
    inner.rotation.y=.92+t*.026;
    inner.position.y=-1.86-2.7*portrait+.205*sin(t*.186);
    inner.position.x=4.17-1.17*portrait+.21*sin(t*.131);
    outer.position.x=-7.19+4*portrait+.51*sin(t*.098);
    outer.position.y=2.96+2.2*portrait-.27*sin(t*.106);
    outer.rotation.y=2.23+t*.016;
  }
  tick.fit=(w,h,neutral,px,mobile)=>{
    portrait=mobile?min(1,max(0,(h/w-.72)*1.45)):0;
    planetFrame.rotation.z=.336+.61*portrait;
    light.copy(sun).applyQuaternion(planetFrame.quaternion.clone().invert());
  };
  tick.ready=Promise.all(assets);
  tick(0);
  return tick;
}
