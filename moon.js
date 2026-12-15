import * as T from 'three';

// The light sources and the reflection shader share the model's metre coordinates.
export function createNight(scene,renderer,camera,lite,auto){
 const group=new T.Group();group.name='月照松庭 · 檐灯';scene.add(group);
 const brass=new T.MeshStandardMaterial({color:0x956134,roughness:.38,metalness:.56});
 const soot=new T.MeshStandardMaterial({color:0x362014,roughness:.66});
 const silk=new T.MeshBasicMaterial({color:new T.Color(3.9,1.07,.18)});
 const rim=new T.MeshBasicMaterial({color:new T.Color(1.65,.48,.055)});
 const red=new T.MeshStandardMaterial({color:0x9a3017,roughness:.64});
 const body=new T.CylinderGeometry(.166,.166,.47,12),cap=new T.CylinderGeometry(.19,.218,.056,12),wire=new T.CylinderGeometry(.009,.009,.49,5),band=new T.TorusGeometry(.166,.004,4,12),suspension=new T.CylinderGeometry(.013,.013,.97,6),finial=new T.SphereGeometry(.055,10,6),tie=new T.CylinderGeometry(.025,.048,.19,8);
 const lightmap=document.createElement('canvas');lightmap.width=lightmap.height=128;
 const ctx=lightmap.getContext('2d'),gr=ctx.createRadialGradient(64,64,0,64,64,64);for(const [d,v] of [[0,.85],[.14,.4],[.3,.17],[.56,.05],[1,0]])gr.addColorStop(d,`rgba(255,255,255,${v})`);ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
 const glow=new T.SpriteMaterial({map:new T.CanvasTexture(lightmap),color:0xff8d3d,opacity:.67,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
 const parts=new Map();function part(g,m,x,y,z,h=false){if(!parts.has(g))parts.set(g,[m,[]]);const mat=new T.Matrix4();if(h)mat.makeRotationX(Math.PI/2);mat.setPosition(x,y,z);parts.get(g)[1].push(mat)}
 for(const x of [-14.9,-10,-5,-1.97,1.97,5,10,14.9]){
   const y=4.72,z=9.59;part(body,silk,x,y,z);part(suspension,soot,x,y+.75,z);
   for(const dy of [-.264,.264])part(cap,brass,x,y+dy,z);
   for(let i=0;i<8;i++){const a=i*Math.PI/4;part(wire,soot,x+.167*Math.sin(a),y,z+.167*Math.cos(a))}
   for(let i=-3;i<=3;i++)part(band,rim,x,y+i*.063,z,true);
   part(finial,brass,x,y-.34,z);part(tie,red,x,y-.457,z);
   const o=new T.Sprite(glow);o.scale.setScalar(2.64);o.position.set(x,y,z+.17);group.add(o);
 }
 for(const [g,[m,poses]] of parts){const batch=new T.InstancedMesh(g,m,poses.length);poses.forEach((v,i)=>batch.setMatrixAt(i,v));group.add(batch)}
 const hemi=scene.children.find(o=>o.isHemisphereLight),sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow),fill=scene.children.find(o=>o.isDirectionalLight&&!o.castShadow);
 const day=[hemi,sun,fill].map(l=>[l.color.clone(),l.intensity,l.position.clone()]);const floor=hemi.groundColor.clone();
 const hdr=!!renderer.extensions.has('EXT_color_buffer_float');
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:lite||auto?0:Math.min(2,renderer.capabilities.maxSamples)});
 const size=new T.Vector2(),origin=new T.Vector3(),post=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={source:{value:target.texture},depthMap:{value:target.depthTexture},invSize:{value:new T.Vector2()},invProj:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld},eye:{value:origin},uProj:{value:camera.projectionMatrix},worldToEye:{value:camera.matrixWorldInverse},clock:{value:0}};
 const film=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,defines:{STEPS:auto?15:26,TAPS:auto?8:12,SLICES:auto?4:7,LITE:lite?1:0},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 varying vec2 v;uniform sampler2D source,depthMap;uniform vec2 invSize;uniform mat4 invProj,world,worldToEye,uProj;uniform vec3 eye;uniform float clock;
 float hash(vec2 p){vec3 r=fract(p.xyx*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
 float noise(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
 float readZ(vec2 q){float z=texture2D(depthMap,q).r*2.-1.;return uProj[3][2]/(z+uProj[2][2]);}
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float sq(float a){return a*a;}
 float pool(vec3 p,vec3 l,vec3 n){vec3 a=l-p;float d=dot(a,a);return (.14+.86*max(0.,dot(n,a)*inversesqrt(d+.001)))/(1.+.28*d+.023*d*d);}
 float rayGlow(vec3 ray,vec3 center,float d,float rad){vec3 delta=center-eye;float proj=dot(delta,ray);vec3 a=delta-ray*clamp(proj,0.,d);return exp(-dot(a,a)/(rad*rad))*smoothstep(.5,2.,proj);}
 vec3 reflectStone(vec3 pos,vec3 dir){
   vec3 color=vec3(0.);float travel=.12;vec3 a=(worldToEye*vec4(pos,1.)).xyz,b=mat3(worldToEye)*dir;
   for(int i=0;i<STEPS;i++){
    vec3 hit=a+travel*b;vec4 clip=uProj*vec4(hit,1.);vec2 uv=.5*clip.xy/clip.w+.5;
    if(clip.w<.06||min(uv.x,uv.y)<.002||max(uv.x,uv.y)>.998)break;
    float gap=-hit.z-readZ(uv);
    if(gap>0.&&gap<(.16+travel*.095)){
      vec2 w=min(uv,1.-uv);float e=smoothstep(.0,.095,min(w.x,w.y));
      color=min(texture2D(source,uv).rgb,vec3(3.))*e*smoothstep(.2,1.4,travel);break;
    }
    travel+=.067+.186*travel;
   }return color;
 }
 void main(){
   float z=texture2D(depthMap,v).r;vec4 view=invProj*vec4(v*2.-1.,2.*z-1.,1.);vec3 p=(world*vec4(view.xyz/view.w,1.)).xyz;
   vec3 ray=normalize(p-eye);float dist=length(p-eye);vec3 normal=normalize(cross(dFdx(p),dFdy(p))+vec3(1.e-8));
   vec3 src=texture2D(source,v).rgb;float l=lum(src);vec3 ax=vec3(abs(p.x),p.y,p.z);
   float inside=(1.-smoothstep(8.25,9.2,abs(p.z)))*(1.-smoothstep(16.,17.,ax.x))*(1.-smoothstep(7.,8.,p.y));
   float stone=(1.-smoothstep(6.,7.6,ax.x))*smoothstep(9.,12.,p.z)*(1.-smoothstep(62.,67.,p.z))*(1.-smoothstep(.92,1.08,p.y));
   float powder=smoothstep(.27,.8,l)*(1.-smoothstep(.075,.33,abs(src.r-src.b)));
   vec3 cold=vec3(.23,.54,.78),amber=vec3(1.,.39,.095);
   vec3 moonDir=normalize(vec3(-.128,.418,-1.));float moonDist=length(ray-moonDir);
   float moon=exp(-moonDist*4.8);float back=smoothstep(48.,125.,dist);
   vec3 albedo=mix(src,vec3(l),.12);vec3 light=albedo*mix(vec3(.8,1.,1.1),vec3(.43,.82,1.01),powder);
   float inHall=(1.-smoothstep(7.8,11.,abs(eye.z)))*(1.-smoothstep(15.,19.,abs(eye.x)))*(1.-smoothstep(7.,9.,eye.y));
   vec3 lightPos=vec3(ax.x<3.?1.97:clamp(5.*floor(ax.x*.2+.5),5.,15.),4.72,9.59);
   vec3 lightRay=lightPos-ax;vec3 toLight=normalize(lightRay);float warm=pool(ax,lightPos,normal)*2.7;
   float lamp=pool(ax,vec3(8.2,1.5,25.),normal)*3.4+pool(ax,vec3(14.3,1.65,17.),normal)*2.4+pool(ax,vec3(8.,-.75,58.),normal)*3.;
   lamp+=pool(p,vec3(-9.2,1.,40.),normal)*4.5+pool(p,vec3(14.,2.44,34.),normal)*4.;
   float nearEntry=exp(-.08*sq(ax.x)-.09*sq(p.z-9.)-.095*sq(p.y-2.));
   vec3 lit=light+amber*(sqrt(max(src,vec3(.0)))+.017)*(warm+lamp+nearEntry*.83);
   lit=mix(lit,src*vec3(1.34,1.22,1.08)+vec3(.017,.008,.003),inside*.91);
   float shine=max(0.,src.r-1.3*src.b-.11)*smoothstep(.48,1.7,src.r);lit+=amber*shine*.7;
   // Blender XYZ -> web X,Z,-Y. Local reflected light without extra shadow passes.
   if(p.y>4.5 && p.y<10. && p.z>7. && p.z<13. && ax.x<21.){
    float mask=smoothstep(4.5,5.7,p.y)*(1.-smoothstep(8.4,10.,p.y))*smoothstep(7.,8.6,p.z)*(1.-smoothstep(11.8,13.,p.z));
    float corner=smoothstep(13.,17.,ax.x)*(1.-smoothstep(19.8,21.,ax.x));
    vec3 face=vec3(normal.x*sign(p.x),normal.yz);
    float under=pool(ax,vec3(18.6,4.1,12.),face);
    float edgeLight=max(dot(face,normalize(vec3(23.,10.2,14.)-ax)),0.);
    float plaque=exp(-.16*sq(p.x)-.52*sq(p.y-6.5));
    float side=pool(p,vec3(3.,8.1,14.),normal);
    vec3 wood=sqrt(max(src,vec3(0.)));
    lit+=mask*wood*(corner*(vec3(1.,.48,.19)*under*3.1+vec3(.19,.24,.32)*(.55+edgeLight)+vec3(.12,.055,.025))+plaque*(vec3(.67,.79,1.)*side*2.1+vec3(.18,.085,.032)));
   }
   if(p.y>5. && p.z>8. && p.z<12.25 && ax.x<17.){
    float bounced=exp(-.28*sq(p.y-5.8)-.23*sq(p.z-9.6));
    lit+=bounced*vec3(.22,.116,.046)*sqrt(max(src,vec3(.0)));
   }
   if(stone>.01&&normal.y>.49){
    vec2 xz=p.xz;vec2 cells=xz/vec2(1.14,.6);cells.x+=floor(cells.y)*.5;
    vec2 tile=abs(fract(cells)-.5);float seam=smoothstep(.46,.497,max(tile.x,tile.y));
    float wet=stone*(1.-.92*powder)*(.42+.58*smoothstep(.23,.68,noise(xz*.76)+.18*noise(xz*4.)));
    vec2 ripple=vec2(noise(xz*vec2(19.,8.)),noise(xz*vec2(6.,22.)))-.5;
    vec3 n=normalize(vec3(ripple.x*.108,1.,ripple.y*.095));vec3 r=reflect(ray,n);
    float edge=pow(1.-max(0.,-dot(n,ray)),3.);
    lit*=1.-wet*(.46+.31*seam);
    vec3 refl=vec3(.0);
    #if LITE == 0
    if(wet>.065&&edge>.05)refl=reflectStone(p+n*.026,r);
    #endif
    vec3 shineDir=normalize(vec3(lightRay.x*sign(p.x),lightRay.yz));
    float gold=pow(max(0.,dot(r,shineDir)),68.)+pow(max(0.,dot(r,normalize(vec3(sign(p.x)*1.97,4.7,9.59)-p))),100.);
    float sheen=pow(max(0.,dot(r,moonDir)),25.);
    lit+=wet*(.13+edge)*(.9*refl+gold*amber*.6+cold*(.065+sheen*.34))*(1.-seam*.72);
   }
   vec3 bloom=vec3(0.);float ao=0.;float zv=readZ(v);
   #if LITE == 0
    const int taps=TAPS;
   #else
    const int taps=4;
   #endif
   for(int i=0;i<taps;i++){
     float a=float(i)*2.4;float k=(float(i)+1.)/float(taps);vec2 uv=v+invSize*vec2(cos(a),sin(a))*(1.+k*k*21.);
     vec3 c=texture2D(source,uv).rgb;bloom+=max(c-vec3(.87,.65,.36),vec3(0.))*smoothstep(.66,1.8,c.r-c.b);
     float d=zv-readZ(uv);ao+=smoothstep(.008,.13,d)*(1.-smoothstep(.18,1.55,d));
   }
   lit*=1.-ao*(.61/float(taps));lit+=bloom*.33/float(taps);
   float haze=1.-exp(-.000153*dist*dist);haze*=1.-inHall*.78;
   vec3 aerial=vec3(.022,.064,.081)+moon*vec3(.23,.39,.47);
   lit=mix(lit,aerial,clamp(haze*.68,0.,.87));
   if(z>=.999995){lit=vec3(.012,.036,.067)+src*vec3(.26,.38,.57)+moon*vec3(.37,.56,.69);}
   lit+=vec3(.68,.84,1.)*back*(.49*exp(-moonDist*14.)+2.8*(1.-smoothstep(.021,.023,moonDist)));
   float pathMist=0.,slants=0.;
   #if LITE == 0
   const int slices=SLICES;
   #else
   const int slices=2;
   #endif
   float reach=min(dist,84.);
   for(int i=0;i<slices;i++){
    vec3 h=eye+ray*reach*(float(i)+.5)/float(slices);
    float lane=smoothstep(10.,21.,h.z)*(1.-smoothstep(49.,77.,h.z));
    float ht=h.y+smoothstep(23.,36.,h.z)*2.84;
    if(lane>0. && abs(ht-.27)<4.){vec2 u=h.xz*.168+vec2(-clock*.043,.016*clock);float fog=noise(u)+.3*noise(u*3.1);
    pathMist+=lane*exp(-sq((ht-.27)/1.24))*max(fog-.24,0.);}
    if(ht>6. && h.z> -29.){vec2 band=(h.xy-h.z*moonDir.xy/moonDir.z)*vec2(.44,.072);
    slants+=smoothstep(.54,.97,noise(band+clock*.008))*smoothstep(6.,18.,ht)*smoothstep(-29.,1.,h.z);}
   }
   lit+=vec3(.17,.56,.65)*(pathMist*.0068+slants*.010*moon)*reach/float(slices);
   lit+=amber*(rayGlow(ray,vec3(-9.2,1.,40.),dist,1.65)*.23+rayGlow(ray,vec3(14.,2.44,34.),dist,1.56)*.21);
   vec3 c=max(lit,vec3(.0));c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c*=1.-.48*dot(v-.5,v-.5);
   float grain=(hash(floor(v/invSize))-.5)*.0028;
   gl_FragColor=vec4(max(vec3(.0),c+grain),1.);
   #include <colorspace_fragment>
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),film);quad.frustumCulled=false;post.add(quad);
 let active=false;
 function set(on){if(active===on)return;active=on;group.visible=on;
   if(on){hemi.color.set(0xaed4ff);hemi.groundColor.set(0x788599);hemi.intensity=.37;
   sun.color.set(0xbcdfff);sun.intensity=1.09;sun.position.set(-10,37,-46);fill.intensity=.15;scene.backgroundIntensity=.16;scene.fog.color.set(0x40617b);scene.fog.density=.005;}
   else{[hemi,sun,fill].forEach((l,i)=>{l.color.copy(day[i][0]);l.intensity=day[i][1];l.position.copy(day[i][2])});hemi.groundColor.copy(floor);scene.backgroundIntensity=1.2;scene.fog.color.set(0xa8b5c6);scene.fog.density=.0071;target.setSize(1,1)}
   renderer.shadowMap.needsUpdate=true;
 }
 function render(t){if(!active){renderer.render(scene,camera);return}
   renderer.getDrawingBufferSize(size);target.setSize(size.x,size.y);uniforms.depthMap.value=target.depthTexture;uniforms.invSize.value.set(1/size.x,1/size.y);origin.copy(camera.position);uniforms.clock.value=t;
   renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(post,quadCam);
 }
 set(true);return {set,render,get active(){return active}};
}
