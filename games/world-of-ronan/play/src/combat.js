// A World of Ronan — Weapons, ranged attacks, elemental magic, and support spells
import * as THREE from "../vendor/three.module.min.js";
import { audio } from "./audio.js";

export const ARSENAL = {
  melee: [
    { id:"sword", name:"Sword", desc:"Fast, balanced slash", icon:"weapon_sword", dmg:18, range:2.85, cd:0.36 },
    { id:"axe", name:"Axe", desc:"Heavy cleave", icon:"weapon_axe", dmg:30, range:3.1, cd:0.65 },
    { id:"mace", name:"Mace", desc:"Stuns and knocks foes back", icon:"weapon_mace", dmg:23, range:2.9, cd:0.52 },
    { id:"halberd", name:"Halberd", desc:"Long sweeping reach", icon:"weapon_halberd", dmg:21, range:4.6, cd:0.48 },
  ],
  ranged: [
    { id:"knives", name:"Throwing Knives", desc:"Fast, light throw", icon:"weapon_knives", proj:"proj_knife", dmg:12, speed:20, cd:0.22 },
    { id:"throwaxe", name:"Throwing Axes", desc:"Heavy spinning axe", icon:"weapon_throwaxe", proj:"weapon_throwaxe", dmg:30, speed:12, cd:0.65 },
    { id:"crossbow", name:"Crossbow", desc:"Very fast bolt", icon:"weapon_crossbow", proj:"proj_bolt", dmg:32, speed:32, cd:0.72 },
    { id:"bow", name:"Bow & Arrow", desc:"Classic arrow shot", icon:"weapon_bow", proj:"proj_arrow", dmg:21, speed:21, cd:0.42 },
  ],
  magic: [
    { id:"fire", name:"Fire", desc:"Fireball and fiery explosion", icon:"magic_fire", color:0xff7a2a, dmg:22 },
    { id:"lightning", name:"Lightning", desc:"Crackling lightning bolt", icon:"magic_lightning", color:0xffe65c, dmg:24 },
    { id:"ice", name:"Ice", desc:"Frost shard that slows foes", icon:"magic_ice", color:0x8de5ff, dmg:18 },
    { id:"poison", name:"Poison", desc:"Poison cloud over time", icon:"magic_poison", color:0x83dc45, dmg:10 },
  ],
  support: [
    { id:"heal", name:"Healing Spell", desc:"Restore 35 health", icon:"support_heal", cost:20 },
    { id:"shield", name:"Shield Spell", desc:"Protect yourself for 15 seconds", icon:"support_shield", cost:20 },
    { id:"summon", name:"Summon Skeleton", desc:"Friendly helper for 25 seconds", icon:"support_summon", cost:30 },
    { id:"tornado", name:"Tornado Circle", desc:"Damage and push back nearby foes", icon:"support_tornado", cost:25 },
  ],
};

export function defaultLoadout() {
  return { melee:"sword", ranged:"bow", magic:"lightning", support:"heal" };
}
export function cleanLoadout(raw) {
  const out = defaultLoadout();
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(out)) {
      if (ARSENAL[k].some(a => a.id === raw[k])) out[k] = raw[k];
    }
  }
  return out;
}
export const COMBAT_TEXTURES = Object.fromEntries(
  [...Object.values(ARSENAL).flat().map(a => a.icon),
   "proj_arrow","proj_bolt","proj_knife","ally_skeleton","fx_pixel","fx_orb"]
  .map(n => [n, "art/sprites/" + n + ".png"])
);

function item(e, category) {
  return ARSENAL[category].find(a => a.id === e.loadout[category]) || ARSENAL[category][0];
}

export const combatMethods = {
  resetCombat() {
    for (const f of this.effects || []) this._removeEffect(f);
    this.effects = [];
    this.clouds = [];
    this.ally = null;
    this.shield = null;
    this.player.shieldTime = 0;
    this.player.shieldPower = 0;
  },

  _effectSprite(tex, x, y, z, color, scale, life, extra = {}) {
    const mat = new THREE.SpriteMaterial({
      map:this.spriteTextures[tex] || this.spriteTextures.spark,
      color, transparent:true, opacity:1, depthWrite:false,
    });
    const s = new THREE.Sprite(mat);
    s.position.set(x,y,z);
    s.scale.set(scale,scale,1);
    this.worldGroup.add(s);
    const f = { obj:s, life, max:life, vx:0, vy:0, vz:0, ...extra };
    (this.effects ||= []).push(f);
    return f;
  },

  _removeEffect(f) {
    this.worldGroup.remove(f.obj);
    f.obj.traverse?.(o => {
      if (o.geometry && o.userData.ownGeometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  },

  _burst(x,y,z,color,count=12,scale=0.22) {
    for (let i=0;i<count;i++) {
      const a=Math.random()*Math.PI*2;
      const sp=1+Math.random()*2.8;
      this._effectSprite("fx_pixel",x,y,z,color,scale*(0.6+Math.random()*0.7),0.35+Math.random()*0.4,
        {vx:Math.cos(a)*sp,vy:1+Math.random()*2.5,vz:Math.sin(a)*sp,gravity:5});
    }
    this._flash(x,y,z,color);
  },

  _flash(x,y,z,color) {
    // Keep a fixed number of lights to avoid shader recompilation.
    if (!this.combatLight) {
      this.combatLight = new THREE.PointLight(0xffffff,0,9,1.5);
      this.scene.add(this.combatLight);
    }
    this.combatLight.position.set(x,y,z);
    this.combatLight.color.setHex(color);
    this.combatLight.intensity=4;
    this.combatFlash=0.25;
  },

  _aimTarget(range=15) {
    const fx=-Math.sin(this.player.yaw), fz=-Math.cos(this.player.yaw);
    let best=null, score=Infinity;
    for (const f of this.foes) {
      if(!f.alive) continue;
      const dx=f.x-this.player.x, dz=f.z-this.player.z;
      const d=Math.hypot(dx,dz);
      if(d>range) continue;
      const dot=(dx*fx+dz*fz)/Math.max(0.01,d);
      if(dot<0.4) continue;
      const s=d+(1-dot)*8;
      if(s<score){score=s;best=f;}
    }
    return best;
  },

  cycleStance() {
    const list=["sword","ranged","magic","spellsword","support"];
    const i=list.indexOf(this.player.stance);
    this.setStance(list[(i+1)%list.length]);
    audio.playSfx("ui_click",0.8);
  },

  setStance(stance) {
    if(stance==="heal") stance="support";
    this.player.stance=stance;
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("loadout");
  },

  chooseWeapon(category,id) {
    if(!ARSENAL[category]?.some(a=>a.id===id)) return;
    this.loadout[category]=id;
    const stance={melee:"sword",ranged:"ranged",magic:"magic",support:"support"}[category];
    this.setStance(stance);
    audio.playSfx("ui_click",0.8);
  },

  attackOrCast() {
    if(this.player.attackCooldown>0) return;
    audio.unlock();
    const stance=this.player.stance;
    if(stance==="support" || stance==="heal") {
      this.castSupport();
      return;
    }
    const melee=item(this,"melee");
    this.player.attackCooldown=0.36;
    this.cb.onWeaponAnimate?.(stance);
    this._beginHeroAction?.(stance);
    this.playerSneakAttack=Boolean(this.player.sneaking && this.updateStealth()==="Hidden");

    if(stance==="sword" || stance==="spellsword") {
      this.player.attackCooldown=melee.cd;
      audio.playSfx("sword_swing",0.85);
      this.player.stamina=Math.max(0,this.player.stamina-(melee.id==="axe"?9:5));
      const fx=-Math.sin(this.player.yaw), fz=-Math.cos(this.player.yaw);
      this._burst(this.player.x+fx*1.3,this.player.y+1.1,this.player.z+fz*1.3,0xffe484,melee.id==="axe"?8:4,0.16);
      for(const f of this.foes) {
        if(!f.alive) continue;
        const dx=f.x-this.player.x, dz=f.z-this.player.z;
        const d=Math.hypot(dx,dz);
        const dot=(dx*fx+dz*fz)/Math.max(0.01,d);
        const wide=melee.id==="axe" || melee.id==="halberd";
        if(d<melee.range && (dot>(wide?-0.15:0.25) || d<1.3)) {
          this._damageFoe(f,melee.dmg,{sneak:this.playerSneakAttack});
          if(melee.id==="axe") this._burst(f.x,f.baseY,f.z,0xffb347,20,0.38);
          if(melee.id==="mace" && f.alive) {
            f.stun=1.6;
            this._knock(f,1.8);
            this._burst(f.x,f.baseY+0.5,f.z,0xfff0a0,12,0.25);
          }
          if(melee.id==="halberd") this._burst(f.x,f.baseY,f.z,0xdcecff,10,0.2);
        }
      }
    }

    if(stance==="ranged") {
      const w=item(this,"ranged");
      this.player.attackCooldown=w.cd;
      audio.playSfx("sword_swing",0.65);
      this._launch(w.proj,w.dmg,w.speed,{kind:"ranged",weapon:w.id,spin:w.id==="throwaxe"});
    }

    if(stance==="magic" || stance==="spellsword") {
      const m=item(this,"magic");
      if(this.player.mp<10) {
        this.cb.onToast?.("Not enough magic. Wait a moment for it to refill.");
      } else {
        this.player.mp-=10;
        audio.playSfx(m.id==="lightning"?"lightning":"lux_spell",0.85);
        if(m.id==="lightning") {
          this._lightning(m);
        } else {
          this._launch(m.id==="ice"?"magic_ice":"fx_orb",m.dmg,m.id==="ice"?19:14,
            {kind:m.id,color:m.color,scale:m.id==="ice"?0.65:0.85});
        }
      }
    }
    this.attackVillager?.();
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("combat");
  },

  _launch(tex,dmg,speed,opts={}) {
    const target=this._aimTarget(16);
    const fx=-Math.sin(this.player.yaw), fz=-Math.cos(this.player.yaw);
    const start=new THREE.Vector3(this.player.x+fx*0.55,this.player.y+1.15,this.player.z+fz*0.55);
    let end;
    if(target) end=new THREE.Vector3(target.x,target.sprite.position.y,target.z);
    else end=new THREE.Vector3(this.player.x+fx*15,this.player.y+1.15+Math.sin(this.player.pitch)*15,this.player.z+fz*15);
    const dir=end.clone().sub(start).normalize();
    const mat=new THREE.SpriteMaterial({map:this.spriteTextures[tex],color:opts.color ?? 0xffffff,transparent:true,alphaTest:0.05});
    const sprite=new THREE.Sprite(mat);
    const sc=opts.scale || (opts.weapon==="throwaxe"?0.65:0.7);
    sprite.scale.set(sc,sc,1);
    sprite.position.copy(start);
    this.worldGroup.add(sprite);
    this.projectiles.push({
      sneak:Boolean(this.playerSneakAttack),
      sprite,vx:dir.x*speed,vy:dir.y*speed,vz:dir.z*speed,
      life:1.5,dmg,target,...opts,
    });
  },

  _lightning(m) {
    const target=this._aimTarget(15);
    const fx=-Math.sin(this.player.yaw),fz=-Math.cos(this.player.yaw);
    const start=new THREE.Vector3(this.player.x+fx*0.5,this.player.y+1.1,this.player.z+fz*0.5);
    let end;
    if(target) end=target.sprite.position.clone();
    else {
      end=start.clone();
      for(let i=1;i<=12;i++) {
        const x=this.player.x+fx*i,z=this.player.z+fz*i;
        if(this._isSolidAt(x,z)) break;
        end.set(x,this.player.y+1.15,z);
      }
    }
    // Block lightning at solid walls between the hero and the target.
    let blocked=false;
    const dist=start.distanceTo(end);
    for(let t=0.5;t<dist;t+=0.5) {
      const p=start.clone().lerp(end,t/dist);
      if(this._wallAt(p.x,p.z)){end=p;blocked=true;break;}
    }
    const pts=[start.clone()];
    const n=Math.max(4,Math.ceil(dist*1.5));
    for(let i=1;i<n;i++) {
      const p=start.clone().lerp(end,i/n);
      p.x+=(Math.random()-0.5)*0.45;
      p.y+=(Math.random()-0.5)*0.55;
      p.z+=(Math.random()-0.5)*0.45;
      pts.push(p);
    }
    pts.push(end.clone());
    const group=new THREE.Group();
    for(let i=0;i<pts.length-1;i++) {
      const a=pts[i],b=pts[i+1];
      const len=a.distanceTo(b);
      const geo=new THREE.BoxGeometry(0.09,0.09,Math.max(0.01,len));
      const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:i%2?0xfff6b0:0x9de8ff,transparent:true,opacity:0.95}));
      mesh.userData.ownGeometry=true;
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.lookAt(b);
      group.add(mesh);
    }
    this.worldGroup.add(group);
    this.effects.push({obj:group,life:0.3,max:0.3,vx:0,vy:0,vz:0,flicker:true});
    this.lastShot={kind:"lightning",target:target?.id || null};
    this._burst(end.x,end.y,end.z,0xffe65c,14,0.2);
    if(target && !blocked) this._damageFoe(target,m.dmg,{sneak:this.playerSneakAttack});
  },

  _knock(f,amount) {
    let dx=f.x-this.player.x,dz=f.z-this.player.z;
    const d=Math.hypot(dx,dz)||1;
    dx/=d;dz/=d;
    const steps=6;
    for(let i=0;i<steps;i++) {
      const x=f.x+dx*amount/steps,z=f.z+dz*amount/steps;
      if(this._isSolidAt(x,z)) break;
      f.x=x;f.z=z;
    }
  },

  _impact(p) {
    const {x,y,z}=p.sprite.position;
    if(p.kind==="fire") {
      this._burst(x,y,z,0xff6a20,22,0.42);
      this._burst(x,y,z,0xffd04a,10,0.28);
    } else if(p.kind==="ice") {
      this._burst(x,y,z,0x9cecff,18,0.28);
    } else if(p.kind==="poison") {
      this._burst(x,y,z,0x83dc45,12,0.3);
      const cloud={x,z,life:4,tick:0};
      this.clouds.push(cloud);
      for(let i=0;i<12;i++) {
        this._effectSprite("fx_orb",x+(Math.random()-0.5)*2.4,0.4+Math.random()*1.1,z+(Math.random()-0.5)*2.4,
          0x79c943,0.8+Math.random()*0.6,4,{cloud:true});
      }
    } else {
      this._burst(x,y,z,0xffefc2,6,0.16);
    }
  },

  _updateCombat(dt,t) {
    if(!this.effects) this.resetCombat();
    for(let i=this.projectiles.length-1;i>=0;i--) {
      const p=this.projectiles[i];
      p.life-=dt;
      // Small substeps prevent fast bolts from skipping over targets.
      const steps=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vz)*dt/0.4));
      let hit=p.life<=0;
      for(let s=0;s<steps && !hit;s++) {
        if(p.target && p.target.alive) {
          const sp=p.sprite.position;
          const desired=new THREE.Vector3(p.target.x-sp.x,p.target.sprite.position.y-sp.y,p.target.z-sp.z).normalize();
          const speed=Math.hypot(p.vx,p.vy||0,p.vz);
          p.vx=desired.x*speed;p.vy=desired.y*speed;p.vz=desired.z*speed;
        }
        p.sprite.position.x+=p.vx*dt/steps;
        p.sprite.position.y+=(p.vy||0)*dt/steps;
        p.sprite.position.z+=p.vz*dt/steps;
        const pos=p.sprite.position;
        if(this._wallAt(pos.x,pos.z) || pos.y<0) {hit=true;break;}
        for(const f of this.foes) {
          if(!f.alive) continue;
          if(Math.hypot(f.x-pos.x,f.z-pos.z)<0.85) {
            if(p.kind==="fire") {
              for(const other of this.foes) {
                if(other.alive && other!==f && Math.hypot(other.x-f.x,other.z-f.z)<2) this._damageFoe(other,12,{sneak:p.sneak});
              }
            }
            if(p.kind==="ice"){f.slow=4;}
            if(p.kind==="poison"){f.poison=4;f.poisonTick=0;}
            this._damageFoe(f,p.dmg,{sneak:p.sneak});
            hit=true;
            break;
          }
        }
      }
      if(p.spin) p.sprite.material.rotation+=dt*18;
      if(hit) {
        this._impact(p);
        this.worldGroup.remove(p.sprite);
        p.sprite.material.dispose();
        this.projectiles.splice(i,1);
      }
    }

    for(const f of this.foes) {
      if(!f.alive) continue;
      if(f.poison>0) {
        f.poison-=dt;
        f.poisonTick=(f.poisonTick||0)+dt;
        if(f.poisonTick>=1) {
          f.poisonTick-=1;
          this._effectSprite("fx_orb",f.x,f.baseY+0.3,f.z,0x83dc45,0.45,0.5,{vy:0.8});
          this._damageFoe(f,5,{companion:true});
        }
      }
      if(f.slow>0) f.slow-=dt;
      if(f.stun>0) f.stun-=dt;
    }
    for(let i=this.clouds.length-1;i>=0;i--) {
      const c=this.clouds[i];
      c.life-=dt;c.tick+=dt;
      if(c.tick>=0.5) {
        c.tick=0;
        for(const f of this.foes) if(f.alive && Math.hypot(f.x-c.x,f.z-c.z)<1.8) {
          f.poison=Math.max(f.poison||0,2);
        }
      }
      if(c.life<=0)this.clouds.splice(i,1);
    }

    if(this.player.shieldTime>0) {
      this.player.shieldTime=Math.max(0,this.player.shieldTime-dt);
      if(this.shield) {
        this.shield.position.set(this.player.x,this.player.y+0.9,this.player.z);
        this.shield.rotation.y+=dt*1.5;
        this.shield.visible=this.player.cameraMode==="third" || this.player.shieldTime>0;
        this.shield.material.opacity=this.player.cameraMode==="first"?0.12:0.38;
      }
      if(this.player.shieldTime<=0)this._clearShield();
    }

    if(this.ally) {
      const a=this.ally;
      a.life-=dt;
      a.cd-=dt;
      let target=null,best=10;
      for(const f of this.foes) {
        if(!f.alive)continue;
        const d=Math.hypot(f.x-a.x,f.z-a.z);
        if(d<best && Math.hypot(f.x-this.player.x,f.z-this.player.z)<12){best=d;target=f;}
      }
      let tx,tz,stop;
      if(target){tx=target.x;tz=target.z;stop=1.15;}
      else {
        tx=this.player.x+Math.cos(this.player.yaw)*1.1+Math.sin(this.player.yaw)*0.2;
        tz=this.player.z-Math.sin(this.player.yaw)*1.1+Math.cos(this.player.yaw)*0.2;
        stop=0.5;
      }
      const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz);
      if(Math.hypot(this.player.x-a.x,this.player.z-a.z)>14){a.x=this.player.x;a.z=this.player.z;}
      else if(d>stop) {
        const step=Math.min(d,dt*(target?4.2:5.8));
        const nx=a.x+dx/d*step,nz=a.z+dz/d*step;
        const mv=this._slideMove(a.x,a.z,nx-a.x,nz-a.z);a.x=mv.x;a.z=mv.z;
      }
      if(target && best<1.6 && a.cd<=0) {
        a.cd=0.9;
        this._damageFoe(target,14,{companion:true});
        this._burst(target.x,target.baseY,target.z,0xffdf85,6,0.18);
      }
      a.sprite.position.set(a.x,0.85+Math.abs(Math.sin(t*7))*0.06,a.z);
      a.tag.position.set(a.x,1.95,a.z);
      a.aura.position.set(a.x,0.06,a.z);
      if(a.life<=0)this._clearAlly();
    }

    for(let i=this.effects.length-1;i>=0;i--) {
      const f=this.effects[i];
      f.life-=dt;
      f.obj.position.x+=f.vx*dt;
      f.obj.position.y+=f.vy*dt;
      f.obj.position.z+=f.vz*dt;
      if(f.gravity)f.vy-=f.gravity*dt;
      if(f.tornado) {
        const a=f.angle+(f.max-f.life)*9;
        const r=f.radius*(0.45+0.55*(1-f.life/f.max));
        f.obj.position.set(this.player.x+Math.cos(a)*r,this.player.y+f.height,this.player.z+Math.sin(a)*r);
      }
      if(f.obj.material) f.obj.material.opacity=f.cloud?Math.min(0.55,f.life/4):Math.max(0,Math.min(1,f.life/f.max*1.5));
      if(f.flicker)f.obj.visible=Math.floor(f.life*40)%3!==0;
      if(f.life<=0){this._removeEffect(f);this.effects.splice(i,1);}
    }
    if(this.combatLight) {
      this.combatFlash=Math.max(0,(this.combatFlash||0)-dt);
      this.combatLight.intensity=this.combatFlash*16;
    }
  },

  _beginHeroAction(stance) {
    const load=this.loadout || {};
    let kind="melee", weapon=load.melee || "sword";
    if(stance==="ranged") {
      weapon=load.ranged || "bow";
      kind=weapon==="bow"?"bow":weapon==="crossbow"?"xbow":"throw";
    } else if(stance==="magic" || stance==="spellsword") {
      kind="cast"; weapon=load.magic || "fire";
    } else if(stance==="support" || stance==="heal") {
      kind="cast"; weapon=load.support || "heal";
    }
    this.heroAction={kind, weapon, start:performance.now()/1000, dur: kind==="cast"?0.72:0.48};
    this.fpAction=this.heroAction;
  },

  castSupport() {
    if(this.player.attackCooldown>0)return false;
    audio.unlock();
    const s=item(this,"support");
    const p=this.player;
    if(s.id==="heal" && p.hp>=p.maxHp) {
      this.cb.onToast?.("Your health is already full.");
      return false;
    }
    if(p.mp<s.cost) {
      this.cb.onToast?.("Not enough magic. Wait a moment for it to refill.");
      return false;
    }
    p.mp-=s.cost;
    p.attackCooldown=0.35;
    this._beginHeroAction("support");
    this.cb.onWeaponAnimate?.("support");
    if(s.id==="heal") {
      p.hp=Math.min(p.maxHp,p.hp+35);
      audio.playSfx("fairy_refill_chime",0.9);
      this._burst(p.x,p.y+1,p.z,0xffdf70,14,0.24);
      this._burst(p.x,p.y+0.8,p.z,0x8ce88a,14,0.24);
      this.cb.onToast?.("Healed! +35 health");
    } else if(s.id==="shield") {
      this._clearShield();
      p.shieldTime=15;
      p.shieldPower=60;
      const geo=new THREE.SphereGeometry(1.15,12,8);
      const mat=new THREE.MeshBasicMaterial({color:0x65c8ff,transparent:true,opacity:0.38,wireframe:true,depthWrite:false});
      this.shield=new THREE.Mesh(geo,mat);
      this.shield.position.set(p.x,p.y+0.9,p.z);
      this.worldGroup.add(this.shield);
      audio.playSfx("fairy_refill_chime",0.8);
      this._burst(p.x,p.y+1,p.z,0x65c8ff,16,0.22);
      this.cb.onToast?.("Shield active for 15 seconds.");
    } else if(s.id==="summon") {
      this._clearAlly();
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:this.spriteTextures.ally_skeleton,transparent:true,alphaTest:0.1}));
      sprite.scale.set(1.2,1.65,1);
      const tag=this._makeNameTag("Friendly Skeleton",100);
      const aura=new THREE.Mesh(new THREE.RingGeometry(0.45,0.7,20),
        new THREE.MeshBasicMaterial({color:0xffd978,transparent:true,opacity:0.8,side:THREE.DoubleSide,depthWrite:false}));
      aura.rotation.x=-Math.PI/2;
      let x=p.x-Math.sin(p.yaw)*1.2,z=p.z-Math.cos(p.yaw)*1.2;
      if(this._isSolidAt(x,z)){x=p.x;z=p.z;}
      this.ally={x,z,life:25,cd:0,sprite,tag,aura};
      sprite.position.set(x,0.85,z);
      tag.position.set(x,1.95,z);
      aura.position.set(x,0.06,z);
      this.worldGroup.add(sprite,tag,aura);
      audio.playSfx("fairy_refill_chime",0.8);
      this._burst(x,1,z,0xffdf85,16,0.24);
      this.cb.onToast?.("A friendly skeleton joins you for 25 seconds.");
    } else if(s.id==="tornado") {
      for(let i=0;i<36;i++) {
        this._effectSprite("fx_pixel",p.x,p.y+0.5,p.z,i%3===0?0xffffff:0xb8e5e8,0.28,0.9,
          {tornado:true,angle:i/36*Math.PI*2,radius:2.2+(i%4)*0.8,height:0.2+(i%6)*0.35});
      }
      let count=0;
      for(const f of this.foes) {
        if(f.alive && Math.hypot(f.x-p.x,f.z-p.z)<5.5) {
          count++;
          this._damageFoe(f,24);
          if(f.alive)this._knock(f,2.8);
        }
      }
      audio.playSfx("camera_flip_whoosh",1);
      this.cb.onToast?.(count?"Tornado swept away nearby foes!":"Tornado circle cast!");
    }
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("combat");
    return true;
  },

  _clearShield() {
    if(this.shield) {
      this.worldGroup.remove(this.shield);
      this.shield.geometry.dispose();
      this.shield.material.dispose();
      this.shield=null;
    }
    this.player.shieldTime=0;
    this.player.shieldPower=0;
  },

  _clearAlly() {
    if(!this.ally)return;
    const a=this.ally;
    for(const o of [a.sprite,a.tag,a.aura]) {
      this.worldGroup.remove(o);
      if(o===a.tag)o.material.map?.dispose();
      if(o===a.aura)o.geometry.dispose();
      o.material.dispose();
    }
    this.ally=null;
  },
};
