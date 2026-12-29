// A World of Ronan — Kingdom of Ronan v1: tight circle-vs-AABB collision with wall sliding
// Every moving actor is a circle. Walls, doors of enterable buildings, and box furniture are
// axis-aligned boxes; trees, wells, and barrels are circles. Movement is resolved one axis at a
// time so actors slide smoothly along walls and never snag on corners.

export const ACTOR_RADIUS = 0.3;

// Low obstacles a jump can clear. Anything at or below JUMP_CLEAR_HEIGHT is passable
// while the jumper's feet are above its top. Tall walls, buildings, trees, and wells stay solid.
export const JUMP_CLEAR_HEIGHT = 1.05;
const LOW_BOX_KINDS = new Set(["crate", "barrel", "chest"]);

function tileTop(w) {
  return w === "timber" ? 1.0 : Infinity;
}
function circleTop(c) {
  return typeof c.h === "number" ? c.h : Infinity;
}
function boxTop(b) {
  if (typeof b.h === "number") return b.h;
  if (b.kind && LOW_BOX_KINDS.has(b.kind)) return 0.9;
  return Infinity;
}
// A solid blocks when its top is above the feet (with a small tolerance).
function blocks(top, feet) {
  return !(feet > 0.02 && top <= JUMP_CLEAR_HEIGHT && feet >= top - 0.04);
}

export function circleHitsBox(x, z, r, b) {
  const cx = x < b.x0 ? b.x0 : x > b.x1 ? b.x1 : x;
  const cz = z < b.z0 ? b.z0 : z > b.z1 ? b.z1 : z;
  const dx = x - cx, dz = z - cz;
  return dx * dx + dz * dz < r * r - 1e-9;
}

// Push a circle out of one box along the axis of least penetration.
function pushOutOfBox(p, r, b) {
  const cx = p.x < b.x0 ? b.x0 : p.x > b.x1 ? b.x1 : p.x;
  const cz = p.z < b.z0 ? b.z0 : p.z > b.z1 ? b.z1 : p.z;
  const dx = p.x - cx, dz = p.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r - 1e-9) return false;
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2);
    const push = r - d + 1e-4;
    p.x += (dx / d) * push;
    p.z += (dz / d) * push;
    return true;
  }
  // Center is inside the box: leave through the nearest face.
  const left = p.x - b.x0, right = b.x1 - p.x, top = p.z - b.z0, bottom = b.z1 - p.z;
  const m = Math.min(left, right, top, bottom);
  if (m === left) p.x = b.x0 - r - 1e-4;
  else if (m === right) p.x = b.x1 + r + 1e-4;
  else if (m === top) p.z = b.z0 - r - 1e-4;
  else p.z = b.z1 + r + 1e-4;
  return true;
}

function pushOutOfCircle(p, r, c) {
  const dx = p.x - c.x, dz = p.z - c.z;
  const rr = r + c.r;
  const d2 = dx * dx + dz * dz;
  if (d2 >= rr * rr - 1e-9) return false;
  const d = Math.sqrt(d2);
  if (d < 1e-6) { p.x += rr; return true; }
  const push = rr - d + 1e-4;
  p.x += (dx / d) * push;
  p.z += (dz / d) * push;
  return true;
}

export const collisionMethods = {
  // Solid test for a circle centered at (x, z).
  _circleBlocked(x, z, r = ACTOR_RADIUS, feet = 0) {
    const solids = this._solidsNear(x, z, r + 1.2);
    for (const b of solids.boxes) if (circleHitsBox(x, z, r, b) && blocks(b.top ?? boxTop(b), feet)) return true;
    for (const c of solids.circles) {
      const rr = r + c.r;
      if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr - 1e-9 && blocks(circleTop(c), feet)) return true;
    }
    if (solids.bounds) {
      const bd = solids.bounds;
      if (x - r < bd.x0 || z - r < bd.z0 || x + r > bd.x1 || z + r > bd.z1) return true;
    }
    return false;
  },

  _solidsNear(x, z, range) {
    const boxes = [];
    const circles = [];
    let bounds = null;
    const tx0 = Math.floor(x - range), tx1 = Math.floor(x + range);
    const tz0 = Math.floor(z - range), tz1 = Math.floor(z + range);
    if (this.interior) {
      const it = this.interior;
      for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
        if (it.isWall(tx, tz)) boxes.push({ x0: tx, z0: tz, x1: tx + 1, z1: tz + 1, top: Infinity });
      }
      for (const b of it.boxes) boxes.push({ ...b, top: boxTop(b) });
      return { boxes, circles, bounds };
    }
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      if (this._solidTile(tx, tz)) boxes.push({ x0: tx, z0: tz, x1: tx + 1, z1: tz + 1, top: tileTop(this._wallKind(tx, tz)) });
    }
    if (this.openWorld) {
      const cx = Math.floor(x / 32), cz = Math.floor(z / 32);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const ax = cx + dx, az = cz + dz;
        const list = ax === 0 && az === 0 ? this.villageSolids || [] : this.openWorld.chunks.get(ax + "," + az)?.solids || [];
        for (const c of list) circles.push(c);
      }
    } else {
      for (const c of this.solidCircles) circles.push(c);
      const size = this.level?.size || 32;
      bounds = { x0: 0, z0: 0, x1: size, z1: size };
    }
    return { boxes, circles, bounds };
  },

  // A tile blocks movement when it holds a wall. Doors of enterable buildings are closed doors
  // (solid); other doors, such as Construction Kit doors, stay walkable as before.
  _wallKind(tx, tz) {
    if (this.openWorld) return this.openWorld.tile(tx, tz).wall;
    return this.level?.walls[tz]?.[tx];
  },

  _solidTile(tx, tz) {
    let w;
    if (this.openWorld) w = this.openWorld.tile(tx, tz).wall;
    else {
      const size = this.level?.size || 32;
      if (tx < 0 || tz < 0 || tx >= size || tz >= size) return false;
      w = this.level?.walls[tz]?.[tx];
    }
    if (!w) return false;
    if (w === "door") return this.isBuildingDoor?.(tx, tz) || false;
    return true;
  },

  // Move a circle from (x, z) by (dx, dz) with axis-separated sliding. Returns the new position.
  _slideMove(x, z, dx, dz, r = ACTOR_RADIUS, feet = 0) {
    const p = { x, z };
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.2));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      if (sx !== 0) {
        const before = p.x;
        p.x += sx;
        if (this._circleBlocked(p.x, p.z, r, feet)) {
          p.x = before;
          // Creep up to the wall so the actor rests flush against it.
          let lo = 0, hi = 1;
          for (let k = 0; k < 6; k++) {
            const mid = (lo + hi) / 2;
            if (this._circleBlocked(before + sx * mid, p.z, r, feet)) hi = mid; else lo = mid;
          }
          p.x = before + sx * lo;
        }
      }
      if (sz !== 0) {
        const before = p.z;
        p.z += sz;
        if (this._circleBlocked(p.x, p.z, r, feet)) {
          p.z = before;
          let lo = 0, hi = 1;
          for (let k = 0; k < 6; k++) {
            const mid = (lo + hi) / 2;
            if (this._circleBlocked(p.x, before + sz * mid, r, feet)) hi = mid; else lo = mid;
          }
          p.z = before + sz * lo;
        }
      }
    }
    this._depenetrate(p, r, feet);
    return p;
  },

  _depenetrate(p, r = ACTOR_RADIUS, feet = 0) {
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      const s = this._solidsNear(p.x, p.z, r + 1.2);
      for (const b of s.boxes) if (blocks(b.top ?? boxTop(b), feet) && pushOutOfBox(p, r, b)) moved = true;
      for (const c of s.circles) if (blocks(circleTop(c), feet) && pushOutOfCircle(p, r, c)) moved = true;
      if (s.bounds) {
        const bd = s.bounds;
        if (p.x < bd.x0 + r) { p.x = bd.x0 + r; moved = true; }
        if (p.z < bd.z0 + r) { p.z = bd.z0 + r; moved = true; }
        if (p.x > bd.x1 - r) { p.x = bd.x1 - r; moved = true; }
        if (p.z > bd.z1 - r) { p.z = bd.z1 - r; moved = true; }
      }
      if (!moved) break;
    }
    return p;
  },

  // Height of the low obstacle directly under a circle, or 0 for open ground.
  _supportHeight(x, z, r = ACTOR_RADIUS) {
    let top = 0;
    const s = this._solidsNear(x, z, r + 1.2);
    for (const b of s.boxes) {
      const t = b.top ?? boxTop(b);
      if (t <= JUMP_CLEAR_HEIGHT && circleHitsBox(x, z, r * 0.8, b)) top = Math.max(top, t);
    }
    for (const c of s.circles) {
      const t = circleTop(c);
      const rr = r * 0.8 + c.r;
      if (t <= JUMP_CLEAR_HEIGHT && (x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr) top = Math.max(top, t);
    }
    return top;
  },

  // Find a nearby free spot for spawning an actor (used for followers entering interiors).
  _freeSpotNear(x, z, r = ACTOR_RADIUS) {
    if (!this._circleBlocked(x, z, r)) return { x, z };
    for (let ring = 1; ring <= 8; ring++) {
      const rad = ring * 0.45;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
        if (!this._circleBlocked(px, pz, r)) return { x: px, z: pz };
      }
    }
    return { x, z };
  },
};
