// A World of Ronan — third-person crosshair aiming.
// A ray leaves the camera through the center of the screen (the crosshair). It stops at the
// nearest enemy, wall, tree, or the ground, up to a max range. Arrows, bolts, thrown weapons,
// and spells fly from the hero's hand toward that point, so they land where the crosshair is.
import * as THREE from "../vendor/three.module.min.js";

export const AIM_RANGE = 34;
const STEP = 0.12;

function foeBounds(f) {
  const h = f.sprite?.scale?.y || f.def?.h || 1.4;
  const w = f.sprite?.scale?.x || f.def?.w || 1.0;
  const cy = f.sprite?.position?.y ?? f.baseY ?? 0.8;
  // Generous height: foes are short sprites, and a level crosshair sits near head height.
  return { r: Math.max(0.5, w * 0.45), y0: Math.min(0, cy - h / 2), y1: Math.max(cy + h / 2, 1.9), cy };
}

// Solid scenery (walls, trees, furniture) blocks the aim ray when it reaches the ray's height.
function sceneryBlocks(e, x, y, z) {
  if (y < -0.05) return true;
  const s = e._solidsNear(x, z, 1.4);
  for (const b of s.boxes) {
    const top = b.top ?? Infinity;
    if (x >= b.x0 - 0.02 && x <= b.x1 + 0.02 && z >= b.z0 - 0.02 && z <= b.z1 + 0.02 && y <= (top === Infinity ? 3.2 : top) + 0.02) return true;
  }
  for (const c of s.circles) {
    const top = typeof c.h === "number" ? c.h : 3.0;
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r && y <= top + 0.02) return true;
  }
  if (s.bounds && (x < s.bounds.x0 || z < s.bounds.z0 || x > s.bounds.x1 || z > s.bounds.z1)) return true;
  return false;
}

// Ray vs vertical cylinder around a foe. Returns distance along the ray or null.
function rayFoe(o, d, f) {
  const b = foeBounds(f);
  const ox = o.x - f.x, oz = o.z - f.z;
  const a = d.x * d.x + d.z * d.z;
  let tEnter = -Infinity, tExit = Infinity;
  if (a < 1e-8) {
    if (ox * ox + oz * oz > b.r * b.r) return null;
  } else {
    const bq = 2 * (ox * d.x + oz * d.z);
    const cq = ox * ox + oz * oz - b.r * b.r;
    const disc = bq * bq - 4 * a * cq;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    tEnter = (-bq - sq) / (2 * a);
    tExit = (-bq + sq) / (2 * a);
  }
  if (Math.abs(d.y) < 1e-8) {
    if (o.y < b.y0 || o.y > b.y1) return null;
  } else {
    let t0 = (b.y0 - o.y) / d.y, t1 = (b.y1 - o.y) / d.y;
    if (t0 > t1) [t0, t1] = [t1, t0];
    tEnter = Math.max(tEnter, t0);
    tExit = Math.min(tExit, t1);
  }
  if (tEnter > tExit) return null;
  const t = tEnter >= 0 ? tEnter : tExit;
  return t >= 0 ? t : null;
}

export const aimMethods = {
  // Camera ray through screen center.
  _aimRay() {
    // Keep the aim in step with the hero even if the camera has not been refreshed yet
    // (for example right after a teleport, a door, or loading a save while paused).
    const p = this.player;
    const cam = this.camera;
    const yawDiff = Math.abs(Math.atan2(Math.sin(cam.rotation.y - p.yaw), Math.cos(cam.rotation.y - p.yaw)));
    const pitchDiff = Math.abs(cam.rotation.x - ((p.pitch || 0) - 0.10));
    const away = Math.hypot(cam.position.x - p.x, cam.position.z - p.z);
    if (yawDiff > 1e-4 || pitchDiff > 1e-4 || away > 6.5 || cam.rotation.order !== "YXZ") this._updateCamera(0);
    this.camera.updateMatrixWorld();
    const o = this.camera.position.clone();
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    d.normalize();
    return { o, d };
  },

  // Full aim result: point, distance, foe under the crosshair (or null), and what was hit.
  aimInfo(range = AIM_RANGE) {
    const { o, d } = this._aimRay();
    let bestT = range, foe = null, kind = "range";
    // Ground
    if (d.y < -1e-4) {
      const tg = (0.02 - o.y) / d.y;
      if (tg > 0 && tg < bestT) { bestT = tg; kind = "ground"; }
    }
    // Scenery, marched in small steps
    for (let t = 0.3; t < bestT; t += STEP) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (sceneryBlocks(this, x, y, z)) { bestT = Math.max(0.3, t - STEP * 0.5); kind = "wall"; foe = null; break; }
    }
    // Enemies in front of any scenery
    for (const f of this.foes) {
      if (!f.alive) continue;
      const t = rayFoe(o, d, f);
      if (t !== null && t < bestT + 0.05) { bestT = t; foe = f; kind = "foe"; }
    }
    const point = o.clone().addScaledVector(d, bestT);
    return { point, dist: bestT, foe, kind, origin: o, dir: d };
  },

  // Where a shot from the hero's hand should fly: toward the crosshair point.
  _shotVector(start, range = AIM_RANGE) {
    const aim = this.aimInfo(range);
    let end = aim.point.clone();
    const v = end.clone().sub(start);
    // If the crosshair point is very close to (or behind) the hand, shoot straight along the camera ray.
    if (v.length() < 0.6 || v.dot(aim.dir) <= 0) end = start.clone().addScaledVector(aim.dir, Math.max(4, aim.dist));
    return { end, aim, dir: end.clone().sub(start).normalize() };
  },

  // The enemy a swing should hit: within reach and in front, closest to the crosshair line.
  _meleeTarget(range) {
    const p = this.player;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const { o, d } = this._aimRay();
    const flat = Math.hypot(d.x, d.z) || 1;
    const ax = d.x / flat, az = d.z / flat;
    let best = null, bestScore = Infinity;
    for (const f of this.foes) {
      if (!f.alive) continue;
      const dx = f.x - p.x, dz = f.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const facing = (dx * fx + dz * fz) / Math.max(0.01, dist);
      if (facing < 0.2 && dist > 1.3) continue;
      // Distance from the foe to the crosshair line (horizontal), plus a little for foes far along it.
      const rx = f.x - o.x, rz = f.z - o.z;
      const along = rx * ax + rz * az;
      const lateral = Math.abs(rx * az - rz * ax);
      if (lateral > 1.35 && dist > 1.3) continue;
      const score = lateral * 3 + Math.max(0, along) * 0.05 + dist * 0.1;
      if (score < bestScore) { bestScore = score; best = f; }
    }
    return best;
  },

  // Ground spot near the crosshair point, kept within a short range of the hero and out of walls.
  _aimGroundSpot(maxDist = 6) {
    const p = this.player;
    const aim = this.aimInfo();
    let x = aim.point.x, z = aim.point.z;
    const dx = x - p.x, dz = z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > maxDist) { x = p.x + dx / d * maxDist; z = p.z + dz / d * maxDist; }
    if (d < 1.0) {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      x = p.x + fx * 1.4; z = p.z + fz * 1.4;
    }
    // Pull back toward the hero if the spot is blocked or behind a wall.
    for (let k = 0; k < 12 && this._isSolidAt(x, z); k++) {
      x += (p.x - x) * 0.2; z += (p.z - z) * 0.2;
    }
    if (this._isSolidAt(x, z)) { x = p.x; z = p.z; }
    return { x, z, aim };
  },
};
