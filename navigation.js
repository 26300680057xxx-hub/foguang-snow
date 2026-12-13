// East Hall: Three.js metres, +Y up. Preset positions are eye positions.
const EYE = 1.66, PITCH = Math.PI / 2 - .025, DURATION = 1.3;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const mix = (a, b, t) => a + (b - a) * t;
const angleDelta = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const walkKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftLeft','ShiftRight']);

// Only visible while a touch on the left half owns the stick.
function createStick() {
  const base = document.createElement('div'), knob = document.createElement('div');
  base.setAttribute('aria-hidden', 'true');
  base.style.cssText = `position:fixed;display:none;z-index:20;pointer-events:none;box-sizing:border-box;
    width:104px;height:104px;border:1px solid #fff4d88c;border-radius:50%;background:#15243340;
    box-shadow:0 2px 18px #05152838,inset 0 0 0 10px #fff6df0c;`;
  knob.style.cssText = `position:absolute;left:32px;top:32px;width:36px;height:36px;border-radius:50%;
    border:1px solid #fff6dfb3;background:#ffebc78c;box-shadow:0 1px 9px #101c3240;`;
  base.appendChild(knob);
  document.body.appendChild(base);
  return { base, knob };
}

export function createNavigator(camera, canvas, terrain) {
  const p = camera.position, rot = camera.rotation;
  rot.reorder('YXZ');
  const keys = new Set(), stick = createStick();
  let enabled = true, flying = false, trip = null, landing = false;
  let yaw = rot.y, pitch = rot.x, drag = null, thumb = null;
  let side = 0, forward = 0, wheel = 0, vx = 0, vy = 0, vz = 0;
  const lastFloor = [0, 19];
  const floor = (x, z) => terrain.height(x, z) + EYE;
  const allowed = (x,z) => Math.abs(x) <= 94 && z >= -101 && z <= 106 && terrain.canWalk(x,z);
  const interactive = target => target?.isContentEditable || target?.closest?.('input,select,textarea,button,a[href],[role=button],[role=slider],[role=textbox],[contenteditable=true]');
  const down = (...codes) => Number(codes.some(code => keys.has(code)));

  function release(id) {
    if (drag?.id === id) drag = null;
    if (thumb?.id === id) {
      thumb = null;
      side = forward = 0;
      stick.base.style.display = 'none';
    }
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function clearInput() {
    keys.clear();
    if (drag) release(drag.id);
    if (thumb) release(thumb.id);
    vx = vy = vz = wheel = 0;
    if (!trip) { yaw = rot.y; pitch = rot.x; }
  }

  // When leaving free flight directly above an obstacle, settle on the nearest
  // usable ground. Fall back to the last path position outside the walkable map.
  function land() {
    if (!allowed(p.x, p.z)) {
      let nearest = lastFloor;
      search: for (let r = .35; r <= 7; r += .35) {
        for (let i = 0; i < 24; ++i) {
          const x = p.x + r * Math.cos(i * Math.PI / 12), z = p.z + r * Math.sin(i * Math.PI / 12);
          if (allowed(x,z)) { nearest = [x,z]; break search; }
        }
      }
      [p.x, p.z] = nearest;
    }
    landing = true;
  }
  function interrupt() {
    if (!trip) return;
    trip = null;
    yaw = rot.y; pitch = rot.x;
    if (!flying) land();
  }
  function setFly(value) {
    if (flying === !!value && !trip) return;
    trip = null;
    clearInput();
    flying = !!value;
    landing = false;
    if (!flying) land();
  }

  canvas.style.touchAction = 'none';
  canvas.style.userSelect = 'none';
  canvas.addEventListener('pointerdown', e => {
    if (!enabled || e.button !== 0 || e.target !== canvas) return;
    const rect = canvas.getBoundingClientRect();
    const isStick = e.pointerType === 'touch' && e.clientX - rect.left < rect.width / 2;
    if (isStick ? thumb : drag) return;
    e.preventDefault();
    if (interactive(document.activeElement)) document.activeElement.blur();
    interrupt();
    canvas.setPointerCapture(e.pointerId);
    const pointer = { id:e.pointerId, x:e.clientX, y:e.clientY };
    if (isStick) {
      thumb = pointer;
      stick.base.style.left = `${thumb.x - 52}px`;
      stick.base.style.top = `${thumb.y - 52}px`;
      stick.knob.style.transform = 'none';
      stick.base.style.display = 'block';
    } else drag = pointer;
  });
  canvas.addEventListener('pointermove', e => {
    if (thumb?.id === e.pointerId) {
      const x = e.clientX - thumb.x, y = e.clientY - thumb.y;
      const radius = Math.hypot(x,y), factor = 1 / Math.max(35, radius);
      const amount = clamp((radius - 4) / 31, 0, 1) / Math.max(1,radius);
      side = x * amount; forward = -y * amount;
      stick.knob.style.transform = `translate3d(${x * factor * 35}px,${y * factor * 35}px,0)`;
    } else if (drag?.id === e.pointerId) {
      const sensitivity = e.pointerType === 'touch' ? 2.2 / Math.max(320,Math.min(canvas.clientWidth,canvas.clientHeight)) : .0033;
      yaw -= (e.clientX - drag.x) * sensitivity;
      pitch = clamp(pitch - (e.clientY - drag.y) * sensitivity, -PITCH, PITCH);
      drag.x = e.clientX; drag.y = e.clientY;
    }
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type, e => release(e.pointerId));
  }
  canvas.addEventListener('wheel', e => {
    if (!enabled || e.ctrlKey || e.metaKey || !e.deltaY) return;
    e.preventDefault();
    interrupt();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1);
    wheel = clamp(wheel - px * .095, -20, 20);
  }, { passive:false });
  window.addEventListener('keydown', e => {
    if (!enabled || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || interactive(e.target)) return;
    const code = e.code;
    if (!walkKeys.has(code) && !(flying && (code === 'KeyQ' || code === 'KeyE'))) return;
    if (!code.startsWith('Shift')) {
      e.preventDefault();
      if (e.repeat && !keys.has(code)) return;
      interrupt();
    }
    keys.add(code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
  function go(position, target, fly = false, instant = false) {
    clearInput();
    flying = !!fly; landing = false;
    const [x,y,z] = position;
    const dx = target[0]-x, dy = target[1]-y, dz = target[2]-z;
    const horizontal = Math.hypot(dx,dz);
    yaw = horizontal < 1e-7 ? rot.y : rot.y + angleDelta(Math.atan2(-dx,-dz) - rot.y);
    pitch = clamp(Math.atan2(dy,horizontal), -PITCH, PITCH);
    if (instant) {
      p.set(x,y,z);
      rot.set(pitch,yaw,0,'YXZ');
      trip = null;
      return;
    }
    // Enter low interior views through the central opening, not the tiled roof.
    const interior = (a,b,c) => Math.abs(a) < 17 && Math.abs(c) < 9 && b < 7;
    const inside = interior(p.x,p.y,p.z), entering = interior(x,y,z);
    const points = [[p.x,p.y,p.z]];
    if (inside !== entering) {
      const via = [[0,2.38,15],[0,2.55,11],[0,2.62,7]];
      points.push(...(entering ? via : via.reverse()));
    }
    points.push([x,y,z]);
    let length = 0;
    const route = points.slice(1).map((b,i) => {
      const a = points[i], start = length;
      length += Math.max(1e-5, Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]));
      return {a,b,start,end:length};
    });
    trip = { route, length, time:0, startYaw:rot.y, startPitch:rot.x };
  }
  function advanceTrip(dt) {
    trip.time += dt;
    const t = trip.time >= DURATION - 1e-8 ? 1 : trip.time / DURATION;
    const ease = t*t*(3-2*t), d = ease * trip.length;
    const {a,b,start,end} = trip.route.find(segment => d <= segment.end) || trip.route.at(-1);
    const u = (d-start)/(end-start);
    p.set(mix(a[0],b[0],u),mix(a[1],b[1],u),mix(a[2],b[2],u));
    rot.set(mix(trip.startPitch,pitch,ease),mix(trip.startYaw,yaw,ease),0,'YXZ');
    if (t >= 1) trip = null;
  }

  function walk(dx,dz) {
    // Small steps keep narrow walls solid even after a slow mobile frame.
    // Independent axes let the viewer slide along the wall to the doorway.
    const n = Math.ceil(Math.hypot(dx,dz)/.09);
    for (let i = 0; i < n; ++i) {
      const x = p.x + dx/n, z = p.z + dz/n;
      if (dx && allowed(x,p.z)) p.x = x;
      if (dz && allowed(p.x,z)) p.z = z;
    }
    lastFloor[0] = p.x; lastFloor[1] = p.z;
    landing = true;
  }
  function update(dt) {
    if (!(dt > 0 && Number.isFinite(dt))) return;
    if (trip) { advanceTrip(dt); return; }
    if (!enabled) return;
    dt = Math.min(dt,.1);
    const turn = damp(32,dt);
    rot.x = mix(rot.x,pitch,turn); rot.y = mix(rot.y,yaw,turn); rot.z = 0;
    const along = forward + down('KeyW','ArrowUp') - down('KeyS','ArrowDown');
    const across = side + down('KeyD','ArrowRight') - down('KeyA','ArrowLeft');
    const up = flying ? down('KeyE') - down('KeyQ') : 0;
    const boost = down('ShiftLeft','ShiftRight') ? 2.15 : 1;
    const speed = (flying ? 9 : 3.8) * boost / Math.max(1,Math.hypot(along,across,up));
    const thrust = along * speed + wheel * (flying ? 2 : 1);
    const planar = flying ? thrust * Math.cos(rot.x) : thrust;
    const c = Math.cos(rot.y), s = Math.sin(rot.y), blend = damp(14,dt);
    vx = mix(vx,across*speed*c - planar*s,blend);
    vz = mix(vz,-across*speed*s - planar*c,blend);
    vy = flying ? mix(vy,up*speed + thrust*Math.sin(rot.x),blend) : 0;
    wheel *= Math.exp(-9*dt);
    if (Math.abs(wheel)<.01) wheel = 0;
    if (Math.hypot(vx,vy,vz) > .005) {
      if (flying) {
        p.x = clamp(p.x+vx*dt,-94,94);
        p.z = clamp(p.z+vz*dt,-101,106);
        p.y = clamp(p.y+vy*dt,terrain.height(p.x,p.z)+.78,132);
      } else walk(vx*dt,vz*dt);
    } else vx = vy = vz = 0;
    if (landing) {
      const h = floor(p.x,p.z);
      p.y = mix(p.y,h,damp(Math.abs(p.y-h)>1 ? 6 : 18,dt));
      if (Math.abs(p.y-h)<.001) { p.y = h; landing = false; }
    }
  }
  return {
    update, go, setFly,
    get traveling(){return !!trip;},
    stop(){interrupt();clearInput();},
    get flying() { return flying; },
    get moving() {
      return !!trip || (enabled && !!(landing || drag || thumb || wheel || vx || vy || vz ||
        Math.abs(rot.x-pitch)+Math.abs(rot.y-yaw)>.0001 || keys.size));
    },
    setEnabled(state) {
      enabled = !!state;
      if (!enabled) clearInput();
    }
  };
}

