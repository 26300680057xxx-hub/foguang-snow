// Three.js metres, +Z faces out of the East Hall. Camera height belongs to navigation.js.
const BODY = .26;
const FLOOR = .81, EDGE_X = 19.57, EDGE_Z = 11.075, HALF_STAIR = 2.40;
const sq = x => x*x;

// Sample the same diagonal as grid() in 制作/forms.py, including the variable
// spacing in distant terrain. The source axes are Blender X and Y (= -world Z).
function lowerCell(axis, v) {
  let lo = 0, hi = axis.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (axis[mid] <= v) lo = mid; else hi = mid;
  }
  return lo;
}
function surface(X, Y, H) {
  const w = X.length;
  if (w < 2 || Y.length < 2 || w * Y.length !== H.length) throw new Error('山地高度数据不完整');
  return function ground(x,z) {
    x = Math.max(X[0],Math.min(X[w-1],x));
    const y = Math.max(Y[0],Math.min(Y[Y.length-1],-z));
    const i = lowerCell(X,x), j = lowerCell(Y,y), k = j*w+i;
    const u = (x-X[i])/(X[i+1]-X[i]), v = (y-Y[j])/(Y[j+1]-Y[j]);
    return u >= v ? H[k]*(1-u) + H[k+1]*(u-v) + H[k+w+1]*v
                  : H[k]*(1-v) + H[k+w]*(v-u) + H[k+w+1]*u;
  };
}

function walkSurface(ground) {
  return function height(x,z) {
    const a = Math.abs(x);
    if (a <= EDGE_X && Math.abs(z) <= EDGE_Z) {
      if (a <= 2.18 && z >= 8.47 && z <= 8.89) return .98; // wooden sill
      return FLOOR;
    }
    if (a <= HALF_STAIR && z > EDGE_Z && z <= 12.685) {
      return z <= 11.425 ? FLOOR : z <= 11.845 ? .6075 : z <= 12.265 ? .405 : .2025;
    }
    const h = ground(x,z);
    if (z < 12.3 || z > 67.2 || a > 7.65) return h;
    if (z <= 24) return Math.max(h,.117);
    if (z >= 34.8) return a <= 6.3 ? Math.max(h,-2.763) : h;
    // 18 overlapping treads, with 24 mm of nosing on each side.
    const k = Math.max(0, Math.ceil((z-24-.024)/.6)-1);
    return a <= 7.64-.07*k ? Math.max(h,.117-.16*(k+1)) : h;
  };
}

// Pillar bases, stone lanterns, the dharani pillar, votives and nearby pines.
const disks = [];
function disk(x,z,r) { disks.push([x,z,sq(r+BODY)]); }
for (const x of [-12.5,-7.5,-2.5,2.5,7.5,12.5]) {
  for (const sign of [-1,1]) {
    disk(x,sign*4.425,.444);
    disk(x,sign*8.85,.403);
  }
}
for (const x of [-17,17]) for (let i = -2; i <= 2; ++i) disk(x,i*4.425,.403);
for (const x of [-1.63,1.63,-6.4,6.4,-9.5,9.5]) disk(x,2.05,.33);
for (const [x,z,scale] of [
  [-9.2,40,1.53],[14,34,1.03],[-14.3,17,.66],[14.3,17,.66],[-8.2,25,.65],
  [8.2,25,.65],[23,-2,.73],[-23,-2,.73],[-8,58,.81],[8,58,.81]
]) disk(x,z,.95*scale);
disk(13,21,2);
for (const [x,z,scale] of [
  [-12.35,37,1.19],[13.75,36,1.21],[-16.4,27,1.14],[19.7,27,.87],[-25,14,.94],
  [26,7,1],[-14,57,1.1],[13,59,.93],[-22,-11,.96],[22,-13,.96]
]) disk(x,z,.54*scale);

// Rectangular obstacles expanded by a circular body, with round corners.
function hits(x,z,left,right,back,front) {
  return sq(Math.max(left-x,0,x-right)) + sq(Math.max(back-z,0,z-front)) < sq(BODY);
}
function canWalk(x,z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const a = Math.abs(x);
  if (a < 20 && z > -12 && z < 13) {
    // Without a previous position in the API, guard the 81 cm drop itself.
    // Keep a gap across the front landing, with four passable risers.
    if (hits(a,z,EDGE_X,EDGE_X,-EDGE_Z,EDGE_Z) || hits(a,z,0,EDGE_X,-EDGE_Z,-EDGE_Z) ||
        hits(a,z,HALF_STAIR,EDGE_X,EDGE_Z,EDGE_Z) || hits(a,z,HALF_STAIR,HALF_STAIR,EDGE_Z,12.265)) return false;
    if (hits(a,z,0,17.1,-8.9,-8.47) || hits(a,z,16.57,17.1,-8.9,8.94) ||
        hits(a,z,2.04,17.1,8.43,8.94) || hits(a,z,1.87,2.18,6.678,8.704)) return false;
    // The projecting central altar steps are narrower than the raised altar.
    if (hits(a,z,0,11.5,-3.88,.96) || hits(a,z,0,1.18,.96,1.86) || hits(x,z,-12.3,-11.4,-.6,1.01)) return false;
  }
  for (const [cx,cz,r2] of disks) if (sq(x-cx)+sq(z-cz) < r2) return false;
  return true;
}

export async function loadTerrain() {
  const [axes,data] = await Promise.all([
    fetch(new URL('./assets/hill.json', import.meta.url)),
    fetch(new URL('./assets/hill.f32', import.meta.url))
  ]);
  if (!axes.ok || !data.ok) throw new Error(`无法读取山地数据 (${axes.status}, ${data.status})`);
  const [[X,Y],buffer] = await Promise.all([axes.json(),data.arrayBuffer()]);
  return {height:walkSurface(surface(X,Y,new Float32Array(buffer))),canWalk};
}
