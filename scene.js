import {createNight} from './moon.js?v=stream1215v2';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.js';
import {createForest} from './forest.js';
import {createWeather} from './weather.js';
import {createNavigator} from './navigation.js';
import {loadTerrain} from './landscape.js';
const V=(...v)=>new T.Vector3(...v);
const poses=[[[0,-.67,56],[0,10.65,0]],[[0,1.86,23.3],[0,4.68,6]],[[0,2.68,7.97],[0,3.84,-1.5]],[[-17.4,11.26,18.35],[-7.3,10,7.5],true],[[12,32,44],[0,7,0],true],[[22.85,2.12,14.69],[18.72,7.82,10.52],true],[[-2.65,5.35,15.22],[-.25,6.35,10.7],true]];
function lamps(scene){
 const hemi=new T.HemisphereLight(0xe5ebff,0xd2c4b6,1.73);scene.add(hemi);
 const sun=new T.DirectionalLight(0xffedda,1.38);sun.position.set(27,51,19);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-39,right:39,bottom:-39,top:39,near:.5,far:124});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00022;sun.shadow.normalBias=.024;scene.add(sun);
 const fill=new T.DirectionalLight(0xd5e8ff,.78);fill.position.set(-6,3,7);scene.add(fill);
 const room=[];const lamp=(x,y,z,power,radius)=>{const o=new T.PointLight(0xffd2a4,power,radius,1.7);o.position.set(x,y,z);scene.add(o);room.push([o,power]);return o};
 for(const x of [-7.7,0,7.7])lamp(x,4.79,3.85,x?14:20,10);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');const grad=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [a,b] of [[0,1],[.09,.8],[.24,.43],[.52,.13],[1,0]])grad.addColorStop(a,`rgba(255,255,255,${b})`);
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);const tex=new T.CanvasTexture(canvas);
 const glows=[];
 for(const [x,y,z,k] of [[-9.2,1,40,1.53],[14,2.44,34,1.03],[-14.3,1.65,17,.66],[14.3,1.65,17,.66],[-8.2,1.54,25,.65],[8.2,1.52,25,.65],[23,2.45,-2,.73],[-23,2.24,-2,.73],[-8,-.72,58,.81],[8,-.78,58,.81],...[-1.63,1.63,-6.4,6.4,-9.5,9.5].map(x=>[x,2.33,2.05,.165])]){
  const o=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xff7329,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));o.position.set(x,y,z);o.scale.setScalar(k*3.96);o.userData.offset=k*.7;o.userData.anchor=o.position.clone();glows.push(o);scene.add(o);
 }
 return (t,camera,isNight)=>{const a=T.MathUtils.smoothstep(camera.position.z,8,34);
 room.forEach(([o,v])=>{o.intensity=v*(1-a*.78)*(isNight?1.19:1)});glows.forEach((o,i)=>{o.material.opacity=.5+.07*Math.sin(t*3.6+i);o.position.copy(o.userData.anchor).addScaledVector(V().subVectors(camera.position,o.userData.anchor).normalize(),o.userData.offset+.075);});};
}
function groupFigures(row){
 row.position.set(0,.81,-1.01);row.scale.setScalar(.9);row.updateMatrixWorld(true);
 const groups=new Map(),names=new Set(),pick=[];
 row.traverse(o=>{
  if(!o.isMesh)return;
  let ancestor=o;while(ancestor && !ancestor.userData['坛像编号'])ancestor=ancestor.parent;
  if(!ancestor){ancestor=o;while(ancestor&&!/^\d\d[_ ]/.test(ancestor.name))ancestor=ancestor.parent;}
  const label=ancestor?.name.replace(/^\d\d[_ ]+/,'').replaceAll('_',' ').split(' · ')[0];
  if(label)names.add(ancestor.userData['坛像编号']||ancestor.name.slice(0,2));
  const mat=o.material;const key=mat.uuid+'|'+(label||'')+'|'+Object.keys(o.geometry.attributes).sort().join('-');
  if(!groups.has(key))groups.set(key,{mat,label,list:[]});groups.get(key).list.push(o);
 });
 const cleaned=new T.Group();cleaned.name='五铺彩塑';
 for(const {mat,label,list} of groups.values()){
  if(!mat.userData.faded){
   mat.userData.faded=true;mat.roughness=Math.max(.77,mat.roughness);if(mat.map)mat.map.anisotropy=4;
   mat.color.multiply(new T.Color(.76,.665,.556));mat.metalness=Math.min(mat.metalness,.24);
   if(mat.map){mat.emissiveMap=mat.map;mat.emissive.setRGB(.052,.037,.022)}
   mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.57,.13))),.26);`)};
  }
  const add=(g)=>{let m=new T.Mesh(g,mat);m.receiveShadow=true;m.userData.label=label;if(label)pick.push(m);cleaned.add(m)};
  const parts=list.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld));
  const merged=parts.length>1?mergeGeometries(parts,false):null;
  if(merged){add(merged);parts.forEach(g=>g.dispose())}else parts.forEach(add);
 }
 if(names.size!==35)console.warn('彩塑索引',names.size,[...names]);
 cleaned.userData.figures=names.size;return [cleaned,pick];
}
function ageWood(mesh,texture,door,vertical){
 const g=mesh.geometry,uv=new Float32Array(g.attributes.position.count*2),shade=new Float32Array(g.attributes.position.count*3);
 const pos=g.attributes.position,n=g.attributes.normal;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i));
  const grain=vertical||(door&&y<4.985),across=a>.6?z:x;
  uv[i*2]=(grain?across:y+.16*z)*.54;uv[i*2+1]=(grain?y:across+.48*z)*.29;
  if(b>.63){uv[i*2]=z*.54;uv[i*2+1]=x*.33}
  const wear=1-.53*Math.exp(-Math.max(y-.85,0)*1.7);
  const v=wear*(.74+.12*Math.sin(x*2.7+z*.42)+.07*Math.sin(y*3.63+x*.49))*(n.getY(i)<-.6?.68:1);
  shade[i*3]=v;shade[i*3+1]=v;shade[i*3+2]=v;
 }
 g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(shade,3));
 const m=mesh.material=mesh.material.clone();m.map=texture;m.vertexColors=true;m.color.setRGB(.94,.99,1.06);m.roughness=.87;m.metalness=0;
 m.emissiveMap=texture;m.emissive.setRGB(.053,.047,.044);
}
// Only the front faces of the eight closed leaves. Keep the original grain,
// vertex shading and ironwork; each bay has its own transparent wear mask.
function doorCorners(mesh,patina){
 const g=mesh.geometry,{position:p,normal:n}=g.attributes,uv=new Float32Array(p.count*2);
 const bays=[-10,-5,5,10],inset=10/1024,span=1-2*inset;
 let found=false;
 uv.fill(.25); // Transparent interior of a tile for non-panel faces.
 for(let i=0;i<p.count;i++){
  if(n.getZ(i)<.98||Math.abs(p.getZ(i)-8.7575)>.002)continue;
  const x=p.getX(i),y=p.getY(i),j=bays.findIndex(center=>Math.abs(x-center)<2.04);
  if(j<0||y<.97||y>4.99)continue;
  uv[2*i]=((j%2)+inset+span*((x-bays[j])/4.075+.5))*.5;
  uv[2*i+1]=1-(Math.floor(j/2)+inset+span*(4.98-y)/4)*.5;
  found=true;
 }
 if(!found)return;
 g.setAttribute('cornerUV',new T.BufferAttribute(uv,2));
 mesh.material.onBeforeCompile=shader=>{
  shader.uniforms.cornerMap={value:patina};
  shader.vertexShader='attribute vec2 cornerUV; varying vec2 vCorner;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvCorner=cornerUV;');
  shader.fragmentShader='uniform sampler2D cornerMap; varying vec2 vCorner;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec4 wear=texture2D(cornerMap,vCorner);
   diffuseColor.rgb=mix(diffuseColor.rgb,wear.rgb,wear.a);`);
 };
}
async function shrine(temple){
 const loader=new T.TextureLoader();
 const [timber,red,paving,patina]=await Promise.all([
  ...['wood','door','paving'].map(async name=>{const tx=await loader.loadAsync(`./assets/${name}.jpg`).catch(()=>null);if(!tx)return null;tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4;return tx}),
  loader.loadAsync('./assets/gate-patina.png').catch(()=>null)
 ]);
 if(patina){patina.colorSpace=T.SRGBColorSpace;patina.anisotropy=4}
 let wood;temple.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,name=m.name;
  o.castShadow=true;o.receiveShadow=true;
  if(name.includes('褐色旧木')||name.includes('旧朱红木')){
   const gate=name.includes('朱红');ageWood(o,gate?red:timber,gate,(o.parent.name+o.name).includes('Columns'));if(!gate)wood=o.material;
   else if(patina&&(o.parent.name+o.name).includes('Enclosure'))doorCorners(o,patina);
   return;
  }
  if(name.includes('台基柱础')||name.includes('砖勒脚')){
   const geo=o.geometry,pos=geo.attributes.position,n=geo.attributes.normal,uv=new Float32Array(pos.count*2);
   for(let i=0;i<pos.count;i++){
    uv[2*i]=(Math.abs(n.getX(i))>.6?pos.getZ(i):pos.getX(i))*.34;
    uv[2*i+1]=(Math.abs(n.getY(i))>.6?pos.getZ(i):pos.getY(i))*.43;
   }
   geo.setAttribute('uv',new T.BufferAttribute(uv,2));m.map=paving;m.color.setRGB(.98,.97,1);return;
  }
  if(m.userData.tuned)return;m.userData.tuned=true;
  if(m.map)m.map.anisotropy=8;
  
  if(name.includes('米黄抹灰'))m.color.setRGB(.205,.149,.101);
  if(name.includes('真实陶瓦'))m.color.multiplyScalar(.72);
  
 });
 for(const side of [-1,1])for(const long of [false,true]){
  const o=new T.Mesh(new T.BoxGeometry(...(long?[33.49,2.68,.064]:[.064,2.68,17])),wood.clone());o.material.vertexColors=false;o.material.color.multiplyScalar(.4);
  o.position.set(long?0:side*16.75,6.91,long?side*8.49:0);o.castShadow=o.receiveShadow=true;temple.add(o);
 }
}
export async function build(canvas,lite,progress,notice,auto){
 const renderer=new T.WebGLRenderer({canvas,antialias:!lite&&!auto,powerPreference:'high-performance',alpha:false});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.01;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.06,530);
 scene.background=new T.Color(0xb8c6d4);scene.fog=new T.FogExp2(0xa8b5c6,.0071);
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);const tick=lamps(scene);if(lite)scene.children.find(c=>c.isDirectionalLight).shadow.mapSize.set(1024,1024);
 // Only geometry necessary for walking blocks entry. Upgrades replace layers in place.
 function download(url,update=()=>{}){
  return new Promise((resolve,reject)=>{
   const xhr=new XMLHttpRequest();let timer;
   const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>xhr.abort(),18000)};
   xhr.open('GET',url);xhr.responseType='arraybuffer';
   xhr.onprogress=e=>{arm();if(e.total)update(e.loaded/e.total)};
   xhr.onloadend=()=>{clearTimeout(timer);if(xhr.status===200&&xhr.response)resolve(xhr.response);else reject(Error(url+' '+xhr.status))};
   arm();xhr.send();
  });
 }
 const get=async (name,update)=>{
  for(let attempt=0;attempt<2;attempt++)try{
   const data=await download('./assets/stream/'+name+'.glb',update);
   return (await loader.parseAsync(data,'./assets/stream/')).scene;
  }catch(err){if(attempt)throw err;await new Promise(r=>setTimeout(r,600))}
 };
 const portion=[0,0,0,0];function step(i,n){portion[i]=Math.max(portion[i],n);progress(portion.reduce((a,b)=>a+b)/4)}
 const [terrain,...entry]=await Promise.all([loadTerrain().catch(()=>loadTerrain()).then(t=>{step(3,1);return t}),...['temple','mountains','powder'].map((k,i)=>get('entry-'+k,n=>step(i,n)).catch(()=>get('low-'+k)).then(o=>{step(i,1);return o}))]);
 const [hall,mountains,powder,forest,row]=Array.from({length:5},()=>new T.Group());scene.add(hall,mountains,powder,forest,row);
 function swap(parent,obj){
  for(const old of [...parent.children]){parent.remove(old);old.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
  parent.add(obj);renderer.shadowMap.needsUpdate=true;
 }
 function preview(root){root.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;o.castShadow=true;const m=o.material;
  if(/木材|旧木|木构/.test(m.name))m.color.setHex(0x634231);
  if(/朱红木/.test(m.name))m.color.setHex(0x863623);
  if(/陶瓦/.test(m.name))m.color.setHex(0x505158);
  if(/c72fd/.test(m.name))m.color.setHex(0x483626);
  if(/Windblown|Slate fissures/.test(m.name)){o.geometry.computeVertexNormals();m.flatShading=false}
  if(/彩塑/.test(m.name))m.color.setHex(0xbd8851);
 });return root}
 function dressSnow(snow){
 snow.traverse(o=>{if(!o.isMesh)return;o.castShadow=!/Snow|Ridge|Lamp_4|Flame|Caps/.test(o.name);o.receiveShadow=true;
 if(o.name==='Flame'||o.name==='Lamp_4'){o.material.emissive.setRGB(3.18,.63,.163);o.material.color.setRGB(.91,.34,.1)}
 if(o.name==='ProcessionalWay')o.material.color.setRGB(.62,.58,.57);
 });return snow}
 swap(hall,preview(entry[0]));swap(mountains,preview(entry[1]));swap(powder,dressSnow(preview(entry[2])));entry.length=0;
 const weather=createWeather(scene,camera,lite),night=createNight(scene,renderer,camera,lite,auto);
 const pick=[],paint=new Set(),done=new Set(),pending=new Map(),retry=new Map();
 function installMountains(mountain){
 mountain.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=false;
  const g=o.geometry,attr=g.attributes.color;
  if(attr)for(let i=0;i<attr.count;i++){
   let y=g.attributes.position.getY(i);let f=Math.min(1,Math.max(0,(y-3)/16));
   if(o.name==='Cliffs')attr.setXYZ(i,.31,.405,.54);
   else if(f>0){const v=.19*Math.max(0,g.attributes.normal.getY(i))+.51;attr.setXYZ(i,attr.getX(i)*(1-f)+f*v*.85,attr.getY(i)*(1-f)+f*v*.91,attr.getZ(i)*(1-f)+f*v)}
  }
  o.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.59,.71,.74),smoothstep(21.,112.,vFogDepth)*.85);`)};
 }});swap(mountains,mountain);
 }
 function installTrees(tree){
 for(const o of [...tree.children])if(o.name.startsWith('maple_0000_'))for(const [x,z,k,r] of [[8.69,35.47,1.21,1.07],[-8.51,39.26,.91,2.54],[10.4,34.25,1.59,-.8]]){const b=o.clone();b.position.set(x,terrain.height(x,z)-.07,z);b.rotation.y=r;b.scale.setScalar(k);tree.add(b)}
 const forest=createForest(scene,tree,lite||auto);
 const leaves=new Set();forest.traverse(o=>{if(!o.material||leaves.has(o.material))return;const m=o.material;leaves.add(m);if(m.name==='maple_leaves')m.color.setRGB(.46,.34,.28);
 if(/(_wood|bark|needles)$/.test(m.name))m.color.multiplyScalar(.48);
 if(m.name==='distant_pine'||m.name.startsWith('fir_')){m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.687,.723,.78),smoothstep(44.,155.,vFogDepth)*.82);`)}}if(m.alphaTest>0)m.alphaToCoverage=!lite;});
 return forest}
 async function installTemple(temple){await shrine(temple);
 const details=new Set();temple.traverse(o=>{if(!o.isMesh||!o.material||details.has(o.material))return;const m=o.material;details.add(m);if(m.map)m.map.anisotropy=lite?2:8;
 if(m.name.includes('门钉')){m.metalness=.44;m.roughness=.29;m.color.setRGB(.24,.19,.11)}
 if(m.name.includes('陶瓦'))m.roughness=.49;
 if(!lite&&m.map&&m.name.includes('木')){m.bumpMap=m.map;m.bumpScale=.012;m.roughness=.68}
 });

 const plaque=[...details].find(m=>m.name.includes('c72fd'));
 if(plaque){
  const base=plaque.color.clone();let wasNight=null;
  if(!lite&&plaque.map){plaque.bumpMap=plaque.map;plaque.bumpScale=.0035}
  plaque.roughness=.79;
  night.tint=()=>{if(wasNight===night.active)return;wasNight=night.active;plaque.color.copy(base);if(wasNight)plaque.color.multiply(new T.Color(.68,.53,.39))};
 }
 swap(hall,temple)}
 function installFigures(obj){const [group,meshes]=groupFigures(obj);pick.push(...meshes);for(const o of pick){const m=o.material;if(!paint.has(m)){paint.add(m);m.userData.base=m.color.clone()}}swap(row,group);if(index===2&&playing)notice('轻点彩塑，查看尊名')}
 const install={temple:installTemple,mountains:installMountains,grove:tree=>swap(forest,installTrees(tree)),powder:o=>swap(powder,dressSnow(o)),figures:installFigures};
 function upgrade(key){
  if(done.has(key)||pending.has(key)||performance.now()<(retry.get(key)||0))return;
  const low=lite||(auto&&!['temple','figures'].includes(key))||(auto&&['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType));
  const job=(async()=>{try{
   const obj=await (low?get('low-'+key):get(key).catch(()=>get('low-'+key)));
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));await install[key](obj);done.add(key);
  }catch(err){console.warn('稍后重试',key,err);retry.set(key,performance.now()+45000);if(key==='figures'&&index===2)notice('暂时显示简版彩塑，稍后自动重试')}
  finally{pending.delete(key)}})();pending.set(key,job);
 }
 let started=false,nextCheck=0;
 function stream(){
  if(!started){started=true;
   new T.TextureLoader().load('./assets/sky.jpg',sky=>{sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;scene.background=sky;scene.backgroundBlurriness=.01},undefined,()=>{});
   get('entry-figures').then(obj=>{if(!done.has('figures'))swap(row,groupFigures(preview(obj))[0])}).catch(()=>{});
  }
  const p=camera.position,close=index===2||(Math.abs(p.x)<13&&Math.abs(p.z)<26&&p.y<9);
  if(close)upgrade('figures');
  for(const k of ['temple','grove','powder','mountains'])if(pending.size<2)upgrade(k);
 }
 const nav=createNavigator(camera,canvas,terrain);let index=0,playing=false,snowing=true,raf,then=0,clock=0,scale=1,lastChange=0,avg=0,frames=0;
 const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.fov=Math.max(45,Math.min(81,2*Math.atan(.72/camera.aspect)*180/Math.PI));camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1.05:1.65,Math.sqrt((lite?690000:auto?1728000:2400000)/(innerWidth*innerHeight)))*scale);renderer.setSize(innerWidth,innerHeight,false)};
 function jump(i,instant=false){index=i;nextCheck=0;const [position,target,fly=false]=poses[i];nav.go(position,target,fly,instant);}
 resize();jump(0,true);window.addEventListener('resize',resize);nav.setEnabled(false);
 function draw(t){
  const p=camera.position,interior=Math.abs(p.x)<16.6&&Math.abs(p.z)<8.36&&p.y<7.76;
  forest.visible=mountains.visible=!(interior&&p.z<7.8&&Math.cos(camera.rotation.y)>.22);
  row.visible=(Math.abs(p.x)<17&&Math.abs(p.z)<9)||(Math.abs(p.x)<2.6+p.z*.23&&p.z<75&&p.z>0&&p.y<7);
  const aft=T.MathUtils.smoothstep(p.z,8.4,36);
  for(const m of paint){m.color.copy(m.userData.base).multiplyScalar(1-.77*aft);m.color.b*=1-.45*aft;m.color.g*=1-.21*aft;m.emissiveIntensity=1-aft*.88}
  night.tint?.();weather.setSnow(snowing&&forest.visible);tick(t,camera,night.active);night.render(t);
 }
 function loop(now){
  if(!playing)return;raf=requestAnimationFrame(loop);
  const dt=Math.min((now-then)/1000,.16);if(dt<1/(nav.moving?75:30)-.001)return;then=now;clock+=dt;nav.update(dt);weather.update(dt);
  if(document.hidden||now-lastChange<950){frames=avg=0}
  else if(nav.moving||nav.traveling||dt>.045){
   avg+=dt;frames++;
   if(frames>=14){const fps=frames/avg;frames=avg=0;
    const next=fps<28?Math.max(lite ? .58 : auto ? .60 : .70,scale-.12):fps>52?Math.min(1,scale+.05):scale;
    if(next!==scale){scale=next;resize();lastChange=now}
   }
  }
  draw(clock);if(now>nextCheck){nextCheck=now+400;stream()}
 }
 let anchor;canvas.addEventListener('pointerdown',e=>{anchor=[e.clientX,e.clientY]});canvas.addEventListener('pointerup',e=>{
  if(!anchor||Math.hypot(e.clientX-anchor[0],e.clientY-anchor[1])>6||Math.abs(camera.position.z)>9||Math.abs(camera.position.x)>16.7||camera.position.y>7.8)return;
  const caster=new T.Raycaster();caster.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-2*e.clientY/innerHeight},camera);const item=caster.intersectObjects(pick,false)[0];if(item)notice(item.object.userData.label);
 });
 draw(0);return {ready:()=>done.has('figures'),nav,jump,camera,scene,renderer,night,snow(state){snowing=state},play(state){playing=state;nav.setEnabled(state);cancelAnimationFrame(raf);if(state){then=performance.now();raf=requestAnimationFrame(loop)}else nav.stop();}};
}
