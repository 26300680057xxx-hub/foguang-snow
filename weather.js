import {
  BufferGeometry, Data3DTexture, Float32BufferAttribute, LinearFilter, Mesh,
  Points, RedFormat, RepeatWrapping, ShaderMaterial, Vector4
} from './vendor/three/build/three.module.js';

// The three populations share one draw. Their cells wrap around the observer,
// but the flakes stay anchored in world space as the camera moves and turns.
function snowfall(clock, random, lite) {
  const xyz = [], seeds = [];
  const layers = lite ? [[8,520],[23,1380],[57,2250]] : [[8,800],[23,2400],[57,4300]];
  for (const [radius,count] of layers) {
    for (let i = 0; i < count; ++i) {
      xyz.push(random()*radius*2,random()*radius*2,random()*radius*2);
      seeds.push(radius,random(),random());
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('flake',new Float32BufferAttribute(seeds,3));
  const viewport = new Vector4();
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{time:clock,viewport:{value:viewport}},
    vertexShader:`
      uniform float time;
      uniform vec4 viewport;
      attribute vec3 flake;
      varying float strength;
      void main() {
        float r=flake.x, phase=6.283185*flake.y, size=flake.z;
        float swing=time*(0.77+flake.y*0.7)+phase;
        vec3 drift=vec3(
          time*(0.31+0.17*size)+0.27*sin(swing)+1.1*sin(time*0.28),
          -time*(0.59+0.68*size)+0.10*sin(swing*1.41),
          -0.09*time+0.31*cos(swing*0.81)+0.44*sin(time*0.55+phase));
        vec3 rel=mod(position+drift-cameraPosition+r,2.0*r)-r;
        float dist=length(rel);
        vec3 p=rel+cameraPosition;
        // Swept hip roof of hall.glb: ridge 13.98 m, eaves 8.61 m,
        // plan +/-20.86 by +/-12.16. Shelter extends over the veranda.
        float slope=max(abs(p.z),abs(p.x)-8.7);
        float shelter=(1.0-smoothstep(12.18,12.58,slope))*
                      (1.0-smoothstep(14.22-0.43*slope,14.6-0.43*slope,p.y));
        float fade=smoothstep(0.43,1.65,dist)*(1.0-smoothstep(0.71,0.995,dist/r));
        vec3 view=mat3(viewMatrix)*rel;
        if (shelter>=1.0 || fade<=0.0 || view.z>=-0.1) {
          strength=0.0; gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=1.0; return;
        }
        gl_Position=projectionMatrix*vec4(view,1.0);
        float pixels=(0.013+0.017*size)*0.5*viewport.w*projectionMatrix[1][1]/-view.z;
        float defocus=1.0-smoothstep(1.1,4.7,dist);
        gl_PointSize=clamp(pixels*(1.0+defocus*0.56),2.0,29.0);
        strength=fade*(1.0-shelter)*(0.51+0.31*size)*(1.0-0.61*defocus)
                 *(0.81+0.19*sin(1.8*swing)) * clamp(pixels*0.6,0.32,1.0);
      }`,
    fragmentShader:`
      varying float strength;
      void main() {
        vec2 p=gl_PointCoord*2.0-1.0;
        float rr=dot(p,p);
        float opacity=strength*(1.0-smoothstep(0.0,1.0,rr))*exp(-2.9*rr);
        gl_FragColor=vec4(1.30,1.48,1.72,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const snow = new Points(geo,mat);
  snow.name = 'Courtyard snowfall';
  snow.frustumCulled = false;
  snow.renderOrder = 9;
  snow.onBeforeRender = renderer => renderer.getCurrentViewport(viewport);
  return snow;
}

// Each bank is a stack of translucent cross-sections through an ellipsoid.
// Cut towards the viewer in unit-sphere space so the mist keeps its depth from
// the side and above. Every slice depth-tests separately against the treetops.
function mountainMist(clock, random, lite) {
  const slices = lite ? 5 : 9;
  const positions = [], centers = [], scales = [], indices = [];
  for (const [x,y,z,rx,ry,rz] of [
    [-17.8,27.3,-27.5,23,8.1,5.8], [17.2,28.1,-27.8,23,8.3,5.6],
    [1.8,24.6,-22.9,33,5.25,4.4]
  ]) {
    for (let i = 0; i < slices; ++i) {
      const d = 2*(i+.5)/slices-1, s = Math.sqrt(1-d*d), base = positions.length/3;
      for (const [u,v] of [[-s,-s],[s,-s],[s,s],[-s,s]]) {
        positions.push(u,v,d);
        centers.push(x,y,z);
        scales.push(rx,ry,rz);
      }
      indices.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('bank',new Float32BufferAttribute(centers,3));
  geo.setAttribute('radii',new Float32BufferAttribute(scales,3));
  geo.setIndex(indices);
  const n = 48, voxels = new Uint8Array(n*n*n);
  for (let i = 0; i < voxels.length; ++i) voxels[i] = random()*256;
  const noise = new Data3DTexture(voxels,n,n,n);
  noise.format = RedFormat;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.needsUpdate = true;
  const mat = new ShaderMaterial({
    uniforms:{time:clock,field:{value:noise}},
    defines:{SLICE_DEPTH:(2/slices).toFixed(8)},
    transparent:true, depthWrite:false,
    vertexShader:`
      attribute vec3 bank,radii;
      varying vec3 local,world;
      void main() {
        vec3 dir=normalize((cameraPosition-bank)/radii+vec3(0.,0.,0.00001));
        vec3 up=abs(dir.y)>0.995 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
        vec3 right=normalize(cross(up,dir));
        local=mat3(right,cross(dir,right),dir)*position;
        world=bank+local*radii;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.0);
      }`,
    fragmentShader:`
      uniform highp sampler3D field;
      uniform float time;
      varying vec3 local,world;
      float cloud(vec3 p) { return texture(field,p/48.0).r; }
      void main() {
        float envelope=1.0-dot(local,local);
        if (envelope<0.0) discard;
        vec3 q=world*vec3(0.118,0.279,0.167)-time*vec3(0.046,0.008,-0.014);
        q.y+=0.74*cloud(q.zxy*0.72+time*0.021);
        float swirl=0.50*cloud(q)+0.27*cloud(q.yzx*2.09+time*0.029)
                   +0.155*cloud(q.zxy*4.52)+0.075*cloud(q*9.21);
        float density=smoothstep(0.285,0.713,swirl);
        float edge=smoothstep(19.7,24.5,world.y)*(1.0-smoothstep(30.3,35.5,world.y));
        float breath=0.91+0.09*sin(time*0.34+world.x*0.13);
        float alpha=SLICE_DEPTH*envelope*envelope*edge*breath*(0.078+0.66*density);
        alpha*=smoothstep(0.8,5.5,distance(cameraPosition,world));
        gl_FragColor=vec4(mix(vec3(0.43,0.575,0.78),vec3(0.85,0.97,1.14),swirl),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mist = new Mesh(geo,mat);
  mist.name = 'Cedar mist';
  mist.frustumCulled = false;
  mist.renderOrder = 6;
  return mist;
}

export function createWeather(scene,camera,lite=false) {
  let seed = 857;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296);
  const clock = {value:0};
  const snow = snowfall(clock,random,lite), mist = mountainMist(clock,random,lite);
  scene.add(mist,snow);
  return {
    update(dt) {
      if (dt > 0 && Number.isFinite(dt)) clock.value += dt;
      mist.visible = camera.position.distanceToSquared(mist.position) < 260*260;
    },
    setSnow(enabled) { snow.visible = !!enabled; }
  };
}
