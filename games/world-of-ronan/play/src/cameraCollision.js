// A World of Ronan — third-person camera collision and near-camera cutaways.
import * as THREE from "../vendor/three.module.min.js";

const CELL = 4;
const cache = new WeakMap();
const tmpV = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpI = new THREE.Matrix4();
const tmpB = new THREE.Box3();
const tri = new THREE.Triangle(), point = new THREE.Vector3(), closest = new THREE.Vector3();

function materials(o) {
  return Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
}

function isScenery(o) {
  if (!o.isMesh || o.isSprite || !o.geometry?.attributes?.position) return false;
  const ms = materials(o);
  return ms.length > 0 && ms.every(m => m.isMeshLambertMaterial && (!m.transparent || o.userData.cameraGate));
}

function matrixChanged(a, b) {
  for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return true;
  return false;
}

function meshCache(o) {
  let c = cache.get(o);
  if (c && c.geometry === o.geometry && c.version === o.instanceMatrix?.version &&
      (!o.isInstancedMesh || c.count === o.count) && !matrixChanged(c.matrix, o.matrixWorld.elements)) return c;

  const g = o.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const bounds = new THREE.Box3();
  if (o.isInstancedMesh) {
    if (!o.boundingBox) o.computeBoundingBox();
    else o.computeBoundingBox();
    bounds.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
  } else {
    bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
  }
  c = {
    geometry: g, matrix: o.matrixWorld.elements.slice(), version: o.instanceMatrix?.version,
    count: o.isInstancedMesh ? o.count : 1, bounds, data: null, buckets: null,
  };
  cache.set(o, c);
  return c;
}

function buildTriangles(o, c) {
  if (c.data) return;
  const g = o.geometry, pos = g.attributes.position, idx = g.index;
  const out = [];
  const pts = new Float64Array(9);
  for (let n = 0; n < c.count; n++) {
    tmpM.copy(o.matrixWorld);
    if (o.isInstancedMesh) {
      o.getMatrixAt(n, tmpI);
      tmpM.multiply(tmpI);
      tmpB.copy(g.boundingBox).applyMatrix4(tmpM);
      if (tmpB.max.y <= 0.06) continue;
    }
    const count = idx ? idx.count : pos.count;
    for (let t = 0; t + 2 < count; t += 3) {
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx.getX(t + k) : t + k;
        tmpV.fromBufferAttribute(pos, vi).applyMatrix4(tmpM);
        pts[k * 3] = tmpV.x; pts[k * 3 + 1] = tmpV.y; pts[k * 3 + 2] = tmpV.z;
      }
      if (Math.max(pts[1], pts[4], pts[7]) <= 0.06) continue;
      out.push(
        Math.min(pts[0], pts[3], pts[6]), Math.min(pts[1], pts[4], pts[7]), Math.min(pts[2], pts[5], pts[8]),
        Math.max(pts[0], pts[3], pts[6]), Math.max(pts[1], pts[4], pts[7]), Math.max(pts[2], pts[5], pts[8]),
        pts[0], pts[1], pts[2], pts[3], pts[4], pts[5], pts[6], pts[7], pts[8]
      );
    }
  }
  c.data = new Float32Array(out);
  c.buckets = new Map();
  const d = c.data;
  for (let i = 0; i < d.length; i += 15) {
    for (let x = Math.floor(d[i] / CELL); x <= Math.floor(d[i + 3] / CELL); x++) {
      for (let z = Math.floor(d[i + 2] / CELL); z <= Math.floor(d[i + 5] / CELL); z++) {
        const key = x + "," + z;
        let list = c.buckets.get(key);
        if (!list) { list = []; c.buckets.set(key, list); }
        list.push(i);
      }
    }
  }
}

function triangleDistanceSq(d, i, x, y, z) {
  tri.a.set(d[i + 6], d[i + 7], d[i + 8]);
  tri.b.set(d[i + 9], d[i + 10], d[i + 11]);
  tri.c.set(d[i + 12], d[i + 13], d[i + 14]);
  point.set(x, y, z);
  tri.closestPointToPoint(point, closest);
  return (closest.x - x) ** 2 + (closest.y - y) ** 2 + (closest.z - z) ** 2;
}

// Per-fragment fading works on batched walls too: only the part right next to
// the camera disappears, never the whole town. Floors remain intact.
const sightUniforms = {
  ronanHero: { value: new THREE.Vector3() },
  ronanCamera: { value: new THREE.Vector3() },
};

const fenceMaterials = new WeakMap();
const fenceCopies = new WeakMap();
export function originalCameraMaterial(m) { return fenceMaterials.get(m) || m; }

function buildFadeShader(shader, low) {
  Object.assign(shader.uniforms, sightUniforms);
  shader.uniforms.ronanLow = { value: low ? 1 : 0 };
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vRonanWorld;")
    .replace("#include <project_vertex>", [
      "#include <project_vertex>",
      "vec4 ronanLocal = vec4(transformed, 1.0);",
      "#ifdef USE_INSTANCING",
      "ronanLocal = instanceMatrix * ronanLocal;",
      "#endif",
      "vRonanWorld = (modelMatrix * ronanLocal).xyz;"
    ].join("\n"));
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vRonanWorld;\nuniform vec3 ronanHero;\nuniform vec3 ronanCamera;\nuniform float ronanLow;")
    .replace("#include <clipping_planes_fragment>", [
      "#include <clipping_planes_fragment>",
      "if (vRonanWorld.y > 0.06) {",
      "  vec2 ronanAxis = ronanHero.xz - ronanCamera.xz;",
      "  float ronanLen = length(ronanAxis);",
      "  if (ronanLow > 0.5 && vRonanWorld.y < 1.25 && ronanLen > 0.1) {",
      "    ronanAxis /= ronanLen;",
      "    vec2 ronanRel = vRonanWorld.xz - ronanCamera.xz;",
      "    float ronanDepth = dot(ronanRel, ronanAxis);",
      "    float ronanSide = abs(dot(ronanRel, vec2(-ronanAxis.y, ronanAxis.x)));",
      "    if (ronanDepth > -0.2 && ronanDepth < ronanLen - 0.35 && ronanSide < 1.0 + max(0.0, ronanDepth) * 0.8) {",
      "      float ronanLowFade = 1.0 - smoothstep(1.08, 1.25, vRonanWorld.y);",
      "      float ronanNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));",
      "      if (ronanNoise < ronanLowFade * 0.92) discard;",
      "    }",
      "  }",
      "  float ronanDist = distance(vRonanWorld, cameraPosition);",
      "  if (ronanDist < 0.6) {",
      "    float ronanKeep = smoothstep(0.28, 0.6, ronanDist) * 0.7;",
      "    float ronanDither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));",
      "    if (ronanDither >= ronanKeep) discard;",
      "  }",
      "}"
    ].join("\n"));
}

function nearFadeShader(shader) { buildFadeShader(shader, false); }
function lowFadeShader(shader) { buildFadeShader(shader, true); }
function fadeCacheKey() { return "ronan-camera-near-fade"; }
function lowFadeCacheKey() { return "ronan-camera-low-fade"; }

function installNearFade(o) {
  for (const m of materials(o)) {
    if (!m.isMeshLambertMaterial || m.onBeforeCompile === nearFadeShader || m.onBeforeCompile === lowFadeShader) continue;
    const low = fenceMaterials.has(m);
    m.onBeforeCompile = low ? lowFadeShader : nearFadeShader;
    m.customProgramCacheKey = low ? lowFadeCacheKey : fadeCacheKey;
    m.needsUpdate = true;
  }
}

export const cameraCollisionMethods = {
  _prepareCameraCollision(reach) {
    const p = this.player;
    for (const sprite of this._cameraHiddenProps || []) {
      if (sprite.userData.cameraHidden) {
        sprite.visible = true;
        sprite.userData.cameraHidden = false;
      }
    }
    this._cameraHiddenProps = [];
    this.worldGroup.updateMatrixWorld(true);

    // The town gate lintels are in front of the hero and only begin at 2 m.
    // Remove the nearby lintel from view rather than moving the camera into the hero.
    const gates = this.openWorld?.gateGroup?.children || [];
    for (const gate of gates) {
      const b = meshCache(gate).bounds;
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      const forward = (cx - p.x) * -Math.sin(p.yaw) + (cz - p.z) * -Math.cos(p.yaw);
      const hd = Math.hypot(
        Math.max(b.min.x - p.x, 0, p.x - b.max.x),
        Math.max(b.min.z - p.z, 0, p.z - b.max.z)
      );
      const limit = gate.visible ? 5.6 : 6.3;
      gate.visible = !(hd < limit && (forward > -2.5 || hd < 2.0)) || Boolean(this.interior);
    }

    const minX = p.x - reach, maxX = p.x + reach, minZ = p.z - reach, maxZ = p.z + reach;
    const flatList = [];
    const roofs = [];

    const visit = (o) => {
      if (o.userData.cameraHidden) {
        o.visible = true;
        o.userData.cameraHidden = false;
      }
      if (!o.visible && !o.userData.cameraCeiling) return;
      if (o.userData.pitchedRoof) roofs.push(o);
      if (isScenery(o)) {
        if (o.userData.cameraLow && !fenceMaterials.has(o.material)) {
          const original = o.material;
          let dedicated = fenceCopies.get(original);
          if (!dedicated) {
            dedicated = original.clone();
            fenceMaterials.set(dedicated, original);
            fenceCopies.set(original, dedicated);
          }
          o.material = dedicated;
        }
        installNearFade(o);
        const c = meshCache(o), b = c.bounds;
        if (!o.userData.cameraGate && !o.userData.cameraCeiling && b.max.y > 0.06 &&
            b.max.x >= minX && b.min.x <= maxX && b.max.z >= minZ && b.min.z <= maxZ) {
          buildTriangles(o, c);
          const d = c.data, seen = new Set();
          for (let x = Math.floor(minX / CELL); x <= Math.floor(maxX / CELL); x++) {
            for (let z = Math.floor(minZ / CELL); z <= Math.floor(maxZ / CELL); z++) {
              const list = c.buckets.get(x + "," + z);
              if (!list) continue;
              for (const i of list) {
                if (seen.has(i)) continue;
                seen.add(i);
                if (d[i + 3] < minX || d[i] > maxX || d[i + 5] < minZ || d[i + 2] > maxZ) continue;
                for (let k = 0; k < 15; k++) flatList.push(d[i + k]);
              }
            }
          }
        }
      }
      for (const child of o.children) visit(child);
    };
    const root = this.interior && this.interiorGroup ? this.interiorGroup : this.worldGroup;
    visit(root);
    this._cameraRoofs = roofs;

    const flat = Float32Array.from(flatList);
    const solids = this._solidsNear(p.x, p.z, reach + 1.6);
    const r = 0.25;
    this._cameraBlocked = (x, y, z) => {
      if (y < 0.25) return true;
      if (this.interior) {
        const it = this.interior;
        if (x < 1 + r || z < 1 + r || x > it.W - 1 - r || z > it.D - 1 - r) return true;
        if (y > 2.22) return true;
      }
      for (const b of solids.boxes) {
        const top = b.top ?? Infinity;
        const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
        if ((x - cx) ** 2 + (z - cz) ** 2 < r * r && y < (top === Infinity ? 3.4 : top) + 0.1) return true;
      }
      for (const c of solids.circles) {
        const top = typeof c.h === "number" ? c.h : 3.0;
        const rr = r + c.r;
        if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr && y < top + 0.1) return true;
      }
      if (solids.bounds && (x < solids.bounds.x0 + 0.1 || z < solids.bounds.z0 + 0.1 ||
          x > solids.bounds.x1 - 0.1 || z > solids.bounds.z1 - 0.1)) return true;

      if (!this.interior) {
        for (const gate of gates) {
          if (!gate.visible) continue;
          const b = meshCache(gate).bounds;
          if (x > b.min.x - r && x < b.max.x + r && y > b.min.y - r && y < b.max.y + r &&
              z > b.min.z - r && z < b.max.z + r) return true;
        }
      }
      const mr = 0.20;
      for (let i = 0; i < flat.length; i += 15) {
        if (x < flat[i] - mr || x > flat[i + 3] + mr ||
            y < flat[i + 1] - mr || y > flat[i + 4] + mr ||
            z < flat[i + 2] - mr || z > flat[i + 5] + mr) continue;
        if (triangleDistanceSq(flat, i, x, y, z) < mr * mr) return true;
      }
      return false;
    };
  },

  _finishCameraCutaway() {
    const cam = this.camera.position;
    sightUniforms.ronanCamera.value.copy(cam);
    sightUniforms.ronanHero.value.set(this.player.x, this.player.y, this.player.z);
    if (!this.interior) {
      for (const gate of this.openWorld?.gateGroup?.children || []) {
        if (meshCache(gate).bounds.distanceToPoint(cam) < 1.5) gate.visible = false;
      }
      // A roof directly against the camera is cut away until the camera clears it.
      for (const roof of this._cameraRoofs || []) {
        const first = roof.children[0];
        if (!first) continue;
        const b = meshCache(first).bounds;
        if (cam.y > b.min.y - 0.6 && b.distanceToPoint(cam) < 0.6) {
          roof.visible = false;
          roof.userData.cameraHidden = true;
        }
      }
    } else if (this.interiorGroup) {
      // Keep the room's ceiling visible from a normal distance; hide it only
      // if the camera itself comes within the near-camera distance.
      const hide = (2.49 - cam.y) < 0.6;
      for (const o of this.interiorGroup.children) {
        if (o.userData.cameraCeiling) o.visible = !hide;
      }
    }

    // Large billboard trees and bushes can cover the whole screen even when
    // their trunk is off to the side. Hide only foreground props that obstruct it.
    if (!this.interior) {
      this.camera.updateMatrixWorld();
      const p = this.player;
      const hero = new THREE.Vector3(p.x, p.y + 1.0, p.z).applyMatrix4(this.camera.matrixWorldInverse);
      const heroDepth = -hero.z;
      for (const pr of this.props || []) {
        const sp = pr.sprite;
        if (!sp || !sp.visible || !sp.parent) continue;
        let shown = true;
        for (let q = sp.parent; q; q = q.parent) if (!q.visible) { shown = false; break; }
        if (!shown) continue;
        const wp = sp.getWorldPosition(new THREE.Vector3());
        if (Math.abs(wp.x - cam.x) > 6 || Math.abs(wp.z - cam.z) > 6) continue;
        const local = wp.clone().applyMatrix4(this.camera.matrixWorldInverse);
        const depth = -local.z;
        const hw = Math.abs(sp.scale.x) / 2, hh = Math.abs(sp.scale.y) / 2;
        const dx = Math.max(0, Math.abs(local.x) - hw);
        const dy = Math.max(0, Math.abs(local.y) - hh);
        const near = Math.hypot(depth, dx, dy) < 0.6;
        let obstruct = false;
        if (depth > -0.1 && depth < heroDepth - 0.15) {
          // Compare at the prop's depth with the center view and the hero.
          const f = heroDepth > 0 ? Math.max(0, depth) / heroDepth : 0;
          const hx = hero.x * f, hy = hero.y * f;
          const coversHero = Math.abs(local.x - hx) < hw * 0.8 + 0.2 && Math.abs(local.y - hy) < hh;
          const coversCenter = Math.abs(local.x) < hw * 0.65 && Math.abs(local.y) < hh * 0.85;
          const fillsScreen = hw / Math.max(0.1, depth) > 0.65 &&
            Math.abs(local.x) < hw + Math.max(0.1, depth) * this.camera.aspect * 0.5;
          obstruct = (depth < 2.2 && (coversHero || fillsScreen));
        }
        if (near || obstruct) {
          sp.visible = false;
          sp.userData.cameraHidden = true;
          this._cameraHiddenProps.push(sp);
        }
      }
    }
  },
};

