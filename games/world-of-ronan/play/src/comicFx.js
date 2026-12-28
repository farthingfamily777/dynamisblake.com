// A World of Ronan — matte, inked world-space spell projectiles and particles.
import * as THREE from "../vendor/three.module.min.js";

const INK = "#16110d";
const cache = new Map();
const tmp = new THREE.Vector3();

function canvasTexture(draw) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.lineJoin = "round";
  g.lineCap = "round";
  draw(g);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

function fill(g, d, color, lw = 5) {
  const p = new Path2D(d);
  g.fillStyle = color;
  g.fill(p);
  if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(p); }
}
function poly(g, pts, color, lw = 5) {
  g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
  g.closePath();
  g.fillStyle = color;
  g.fill();
  if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
}
function drop(g, x, y, s, color) {
  g.save();
  g.translate(x, y); g.scale(s, s);
  fill(g, "M0 -13 Q4 -4 8 2 Q9 11 0 12 Q-9 11 -8 2 Q-4 -4 0 -13 Z", color, 3.5 / Math.max(0.65, s));
  g.restore();
}

const DRAW = {
  fire(g, alt) {
    const d = alt
      ? "M64 10 C77 32 73 39 88 32 C88 47 108 53 108 77 C110 105 88 117 64 117 C35 118 18 101 21 78 C23 60 36 54 39 35 C48 46 49 48 53 47 C53 31 61 24 64 10 Z"
      : "M70 9 C68 31 91 39 101 57 C115 81 106 108 83 115 C54 124 23 111 20 86 C18 65 32 49 42 30 C47 43 49 47 54 45 C55 29 62 20 70 9 Z";
    fill(g, d, "#d65b28", 6);
    fill(g, "M65 35 C70 53 91 59 94 80 C97 101 80 109 62 108 C41 107 33 94 36 79 C39 65 53 57 65 35 Z", "#e9aa38", 0);
    fill(g, "M65 61 C70 73 81 77 80 89 C79 101 52 103 49 90 C47 80 60 73 65 61 Z", "#f6e7b5", 0);
    g.save();
    g.clip(new Path2D(d));
    fill(g, "M91 61 C111 91 91 113 62 114 C91 103 100 85 91 61 Z", "#ad4023", 0);
    g.restore();
  },
  flame(g) {
    fill(g, "M70 18 C65 43 94 55 91 82 C89 104 73 113 57 108 C35 102 34 80 45 63 C48 73 53 73 55 68 C55 48 66 37 70 18 Z", "#df782e", 6);
    fill(g, "M64 61 C68 75 79 80 74 94 C69 104 51 101 50 90 C49 80 60 73 64 61 Z", "#efbd50", 0);
  },
  ice(g) {
    poly(g, [[66,7],[86,48],[77,105],[61,121],[43,99],[42,47]], "#9bcbdc", 5);
    poly(g, [[66,7],[66,111],[61,121],[43,99],[42,47]], "#dceef0", 0);
    poly(g, [[66,7],[86,48],[66,59]], "#c1e0e7", 0);
    poly(g, [[86,48],[77,105],[66,111],[66,59]], "#649fb8", 0);
    g.strokeStyle = INK; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(66,10); g.lineTo(66,111); g.moveTo(43,47); g.lineTo(66,59); g.lineTo(85,48); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); [[66,7],[86,48],[77,105],[61,121],[43,99],[42,47]].forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p)); g.closePath(); g.stroke();
  },
  iceCluster(g) {
    g.save(); g.translate(38, 77); g.rotate(-0.48); g.scale(0.55, 0.65); g.translate(-64,-64); DRAW.ice(g); g.restore();
    g.save(); g.translate(91, 76); g.rotate(0.45); g.scale(0.52, 0.62); g.translate(-64,-64); DRAW.ice(g); g.restore();
    g.save(); g.translate(64, 59); g.scale(0.88, 0.88); g.translate(-64,-64); DRAW.ice(g); g.restore();
  },
  poison(g) {
    const p = new Path2D("M27 78 C13 72 15 51 30 46 C31 29 49 23 60 33 C72 16 94 25 96 42 C114 45 117 67 104 77 C105 94 85 99 75 91 C61 103 43 98 39 88 C30 89 26 84 27 78 Z");
    g.fillStyle = "#4f9d43"; g.fill(p);
    g.save(); g.clip(p);
    fill(g, "M12 70 Q39 82 57 73 Q77 88 116 65 L119 110 L12 110 Z", "#347536", 0);
    fill(g, "M34 47 Q35 35 48 36 Q39 43 40 51 Z M72 39 Q82 30 89 39 Q80 37 72 45 Z", "#79b957", 0);
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 5.5; g.stroke(p);
    drop(g, 37, 108, 0.65, "#72b54d");
    drop(g, 86, 110, 0.78, "#5ca844");
    drop(g, 108, 24, 0.43, "#79b957");
  },
  drop(g) { drop(g, 64, 65, 3.5, "#79b957"); },
  mist(g) {
    fill(g, "M20 73 C31 55 48 65 57 53 C72 36 91 48 105 58 C91 57 87 70 75 74 C58 82 40 75 20 84 Z", "#c7e0e5", 4);
  },
  // Neutral fill preserves its black outline when the material multiplies in a color.
  spark(g) {
    poly(g, [[64,12],[76,51],[113,64],[76,76],[64,116],[51,76],[15,64],[51,51]], "#ffffff", 8);
    poly(g, [[64,64],[113,64],[76,76],[64,116]], "#c7c7c7", 0);
  },
  chip(g) {
    poly(g, [[69,13],[96,54],[79,105],[43,113],[30,62]], "#ffffff", 8);
    poly(g, [[69,13],[96,54],[79,105],[60,65]], "#bcbcbc", 0);
  },
  puff(g) {
    fill(g, "M19 79 C12 62 26 49 39 51 C43 30 68 25 79 43 C99 36 113 54 106 69 C117 85 99 99 83 93 C69 106 49 102 42 91 C29 94 20 89 19 79 Z", "#ffffff", 7);
    fill(g, "M23 79 Q64 91 106 73 Q101 94 81 92 Q60 104 43 90 Z", "#cdcdcd", 0);
  },
  note(g) {
    fill(g, "M51 29 L94 17 L94 39 L65 47 L65 88 C65 108 30 114 25 96 C21 80 40 72 51 75 Z", "#ffffff", 6);
  },
};

export function comicTexture(name) {
  let t = cache.get(name);
  if (!t) {
    const alt = name === "fire2";
    const fn = DRAW[alt ? "fire" : name] || DRAW.spark;
    t = canvasTexture(g => fn(g, alt));
    cache.set(name, t);
  }
  return t;
}

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Clamp every combat sprite in world units and as a fraction of the visible screen.
export function limitFxSprite(engine, sprite, base, opacity, maxScreen = 0.09) {
  const cam = engine.camera;
  if (!cam) return;
  cam.updateMatrixWorld();
  tmp.copy(sprite.position);
  if (sprite.parent) {
    sprite.parent.updateMatrixWorld();
    sprite.parent.localToWorld(tmp);
  }
  const distance = tmp.distanceTo(cam.position);
  tmp.applyMatrix4(cam.matrixWorldInverse);
  const depth = -tmp.z;
  const near = smooth(0.65, 1.65, Math.min(distance, depth));
  const visibleH = 2 * Math.max(0.01, depth) * Math.tan(THREE.MathUtils.degToRad(cam.fov || 68) / 2);
  const visibleMin = visibleH * Math.min(1, cam.aspect || 1);
  const size = Math.min(base, visibleMin * maxScreen);
  sprite.scale.set(Math.max(0.0001, size), Math.max(0.0001, size), 1);
  sprite.material.opacity = opacity * near;
  sprite.visible = near > 0.01 && opacity > 0.005;
}

function clipNear(a, b, near) {
  // Camera space looks down negative Z.
  const da = -a.z, db = -b.z;
  if (da < near && db < near) return null;
  if (da >= near && db >= near) return [a.clone(), b.clone()];
  const f = (near - da) / (db - da);
  const m = a.clone().lerp(b, f);
  return da < near ? [m, b.clone()] : [a.clone(), m];
}

export function makeLightning(paths) {
  const group = new THREE.Group();
  group.name = "comic-lightning";
  const layers = [
    { color:0x16110d, width:5.4 },
    { color:0xe5cc65, width:3.4 },
    { color:0xfffdf0, width:1.5 },
  ];
  for (let i = 0; i < layers.length; i++) {
    const geo = new THREE.BufferGeometry();
    const mat = new THREE.MeshBasicMaterial({
      color:layers[i].color, transparent:true, opacity:1,
      depthWrite:false, side:THREE.DoubleSide, toneMapped:false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10 + i;
    mesh.userData.ownGeometry = true;
    group.add(mesh);
  }
  group.userData.lightning = paths;
  return group;
}

export function updateLightning(engine, f) {
  const group = f.obj, cam = engine.camera;
  if (!cam) return;
  cam.updateMatrixWorld();
  const paths = group.userData.lightning || [];
  const renderer = engine.renderer;
  const H = renderer ? Math.max(1, renderer.domElement.clientHeight || renderer.domElement.height) : 800;
  const tan = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov || 68) / 2);
  const fade = Math.max(0, Math.min(1, f.life / Math.max(0.001, f.max * 0.45)));
  const pixelScale = Math.max(0.8, Math.min(1.35, H / 800));

  group.children.forEach((mesh, li) => {
    const widthPx = [5.4, 3.4, 1.5][li] * pixelScale;
    const verts = [];
    for (let pi = 0; pi < paths.length; pi++) {
      const pts = paths[pi];
      const branch = pi === 0 ? 1 : 0.65;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i].clone().applyMatrix4(cam.matrixWorldInverse);
        const b = pts[i + 1].clone().applyMatrix4(cam.matrixWorldInverse);
        const seg = clipNear(a, b, 0.85);
        if (!seg) continue;
        const [p, q] = seg;
        // Build a camera-facing strip. Split long segments so near fading stays local.
        const steps = Math.max(1, Math.ceil(p.distanceTo(q) / 0.6));
        for (let j = 0; j < steps; j++) {
          const u = p.clone().lerp(q, j / steps);
          const v = p.clone().lerp(q, (j + 1) / steps);
          const du = -u.z, dv = -v.z;
          const taper = pi === 0 ? 1 : 1 - 0.55 * (i / Math.max(1, pts.length - 1));
          const wu = du * tan / H * widthPx * branch * taper * 0.5 * smooth(0.65, 1.7, du);
          const wv = dv * tan / H * widthPx * branch * taper * 0.5 * smooth(0.65, 1.7, dv);
          // Direction in projected space gives a stable perpendicular on screen.
          let dx = (v.x / dv) - (u.x / du);
          let dy = (v.y / dv) - (u.y / du);
          let len = Math.hypot(dx, dy);
          if (len < 1e-7) { dx = 0; dy = 1; len = 1; }
          const nx = -dy / len, ny = dx / len;
          const corners = [
            new THREE.Vector3(u.x + nx * wu, u.y + ny * wu, u.z),
            new THREE.Vector3(u.x - nx * wu, u.y - ny * wu, u.z),
            new THREE.Vector3(v.x + nx * wv, v.y + ny * wv, v.z),
            new THREE.Vector3(v.x - nx * wv, v.y - ny * wv, v.z),
          ].map(c => c.applyMatrix4(cam.matrixWorld));
          for (const k of [0,1,2,2,1,3]) verts.push(corners[k].x, corners[k].y, corners[k].z);
        }
      }
    }
    let attr = mesh.geometry.getAttribute("position");
    if (!attr || attr.array.length < verts.length) {
      mesh.geometry.dispose();
      attr = new THREE.Float32BufferAttribute(new Float32Array(Math.max(3, verts.length)), 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      mesh.geometry.setAttribute("position", attr);
    }
    attr.array.set(verts);
    attr.needsUpdate = true;
    mesh.geometry.setDrawRange(0, verts.length / 3);
    mesh.material.opacity = fade;
  });
}

export function updateWorldFx(engine) {
  if (!engine.camera) return;
  for (const p of engine.projectiles || []) {
    const base = p.fxBase || p.sprite.scale.x;
    if (!p.fxBase) p.fxBase = base;
    if (p.kind === "fire") {
      const frame = Math.floor((1.5 - p.life) * 12) % 2;
      p.sprite.material.map = comicTexture(frame ? "fire2" : "fire");
    }
    limitFxSprite(engine, p.sprite, base, 1, p.kind === "ranged" ? 0.075 : 0.085);
  }
  for (const f of engine.effects || []) {
    if (f.lightning) { updateLightning(engine, f); continue; }
    if (!f.obj.isSprite) continue;
    const base = f.fxBase || f.obj.scale.x;
    const life = Math.max(0, f.life / f.max);
    const opacity = f.baseOpacity ?? 1;
    const shrink = f.shrink ? 0.45 + 0.55 * life : 1;
    limitFxSprite(engine, f.obj, base * shrink, opacity, f.fxMaxScreen || 0.035);
  }
  for (const pt of engine.particles || []) {
    const base = pt.fxBase || pt.sprite.scale.x;
    limitFxSprite(engine, pt.sprite, base, Math.max(0, Math.min(1, pt.life / pt.maxLife)), 0.025);
  }
}
