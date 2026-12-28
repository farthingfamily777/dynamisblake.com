import { comicTexture, makeLightning, updateWorldFx } from "./comicFx.js";
// A World of Ronan — Weapons, ranged attacks, elemental magic, and support spells
import * as THREE from "../vendor/three.module.min.js";
import { audio } from "./audio.js";
import { ABILITIES, abilityStance, defaultHudSlots, cleanHudSlots, cleanWeaponColors } from "./loadout.js";
import { getNpcMood, setNpcMood } from "./backstories.js";

export const ARSENAL = {
  melee: [
    { id:"sword", name:"Sword", desc:"Fast, balanced slash", icon:"weapon_sword", dmg:18, range:2.85, cd:0.36 },
    { id:"axe", name:"Axe", desc:"Heavy cleave", icon:"weapon_axe", dmg:30, range:3.1, cd:0.65 },
    { id:"mace", name:"Mace", desc:"Stuns and knocks foes back", icon:"weapon_mace", dmg:23, range:2.9, cd:0.52 },
    { id:"halberd", name:"Halberd", desc:"Long sweeping reach", icon:"weapon_halberd", dmg:21, range:4.6, cd:0.48 },
    { id:"dagger", name:"Dagger", desc:"Quick close stab", icon:"weapon_knives", dmg:13, range:2.4, cd:0.24 },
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
    for (const a of this.allies || []) this._removeAlly(a);
    this.allies = [];
    this.ally = null;
    this.shield = null;
    this.hymnTime = 0;
    this.player.shieldTime = 0;
    this.player.shieldPower = 0;
  },

  _effectSprite(tex, x, y, z, color, scale, life, extra = {}) {
    let map = this.spriteTextures[tex] || this.spriteTextures.spark;
    let size = scale;
    if (tex.startsWith("comic_")) {
      map = comicTexture(tex.slice(6));
    } else if (tex === "fx_pixel") {
      map = comicTexture(Math.random() < 0.5 ? "spark" : "chip");
      size = Math.min(0.16, scale * 0.48);
    } else if (tex === "fx_orb") {
      map = comicTexture("puff");
      size = Math.min(0.22, scale * 0.48);
    }
    const mat = new THREE.SpriteMaterial({
      map, color, transparent:true, opacity:1, depthWrite:false, alphaTest:0.03,
    });
    const s = new THREE.Sprite(mat);
    s.position.set(x,y,z);
    s.scale.set(size,size,1);
    this.worldGroup.add(s);
    const f = { obj:s, life, max:life, vx:0, vy:0, vz:0, fxBase:size, baseOpacity:1, ...extra };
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
      this._effectSprite("fx_pixel",x,y,z,color,scale*(0.6+Math.random()*0.7),0.28+Math.random()*0.3,
        {vx:Math.cos(a)*sp,vy:1+Math.random()*2.5,vz:Math.sin(a)*sp,gravity:5,shrink:true});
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
      this.castSupport(this.activeAbility && ABILITIES[this.activeAbility]?.group && ["support","summon","bard"].includes(ABILITIES[this.activeAbility].group) ? this.activeAbility : undefined);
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
    const spellTex={fire:"fire",ice:"iceCluster",poison:"poison"}[opts.kind];
    const mat=new THREE.SpriteMaterial({
      map:spellTex?comicTexture(spellTex):this.spriteTextures[tex],
      color:spellTex?0xffffff:(opts.color ?? 0xffffff),transparent:true,alphaTest:0.05,
    });
    const sprite=new THREE.Sprite(mat);
    const sc=spellTex?{fire:0.48,ice:0.46,poison:0.46}[opts.kind]:Math.min(0.5,opts.scale || 0.5);
    if(spellTex) {
      // Start the visible spell a little farther into the world, unless a wall is close.
      const ahead=start.clone().addScaledVector(dir,0.65);
      if(!this._wallAt(ahead.x,ahead.z) && ahead.distanceTo(start)<start.distanceTo(end)) start.copy(ahead);
    }
    sprite.scale.set(sc,sc,1);
    sprite.position.copy(start);
    this.worldGroup.add(sprite);
    this.projectiles.push({
      sneak:Boolean(this.playerSneakAttack),
      sprite,vx:dir.x*speed,vy:dir.y*speed,vz:dir.z*speed,
      life:1.5,dmg,target,...opts,fxBase:sc,trailClock:0,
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
    // Start the visual bolt farther forward, between the caster's raised hands.
    const visualStart=start.clone();
    const full=start.distanceTo(end);
    if(full>1.8) visualStart.lerp(end,Math.min(1.15,full*0.3)/full);
    const visualLen=visualStart.distanceTo(end);
    const side=new THREE.Vector3(Math.cos(this.player.yaw),0,-Math.sin(this.player.yaw));
    const pts=[visualStart.clone()];
    const n=Math.max(4,Math.min(18,Math.ceil(visualLen*1.1)));
    for(let i=1;i<n;i++) {
      const p=visualStart.clone().lerp(end,i/n);
      const sign=i%2?1:-1;
      const amp=Math.min(0.24,visualLen*0.035)*(0.55+Math.random()*0.45);
      p.addScaledVector(side,sign*amp);
      p.y+=(Math.random()-0.5)*amp*1.4;
      pts.push(p);
    }
    pts.push(end.clone());
    const paths=[pts];
    if(visualLen>1.2) {
      for(const [j,at] of [0.35,0.66].entries()) {
        const idx=Math.max(1,Math.min(n-1,Math.floor(n*at)));
        const root=pts[idx];
        const direction=j===0?-1:1;
        const branch=[root.clone()];
        const reach=Math.min(1.15,visualLen*0.18);
        const forward=end.clone().sub(visualStart).normalize();
        for(let k=1;k<=3;k++) {
          const q=root.clone().addScaledVector(forward,reach*k/3)
            .addScaledVector(side,direction*reach*(k/3)*0.75+(k===2?-direction*0.08:0));
          q.y+=reach*(k/3)*(j===0?0.45:-0.3);
          branch.push(q);
        }
        if(!this._wallAt(branch[3].x,branch[3].z)) paths.push(branch);
      }
    }
    const group=makeLightning(paths);
    this.worldGroup.add(group);
    (this.effects ||= []).push({obj:group,life:0.18,max:0.18,vx:0,vy:0,vz:0,lightning:true});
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
      this._burst(x,y,z,0xff6a20,14,0.3);
      this._burst(x,y,z,0xffd04a,8,0.24);
    } else if(p.kind==="ice") {
      this._burst(x,y,z,0x9cecff,18,0.28);
    } else if(p.kind==="poison") {
      this._burst(x,y,z,0x83dc45,12,0.3);
      const cloud={x,z,life:4,tick:0};
      this.clouds.push(cloud);
      for(let i=0;i<6;i++) {
        this._effectSprite("comic_poison",x+(Math.random()-0.5)*2.4,0.4+Math.random()*1.1,z+(Math.random()-0.5)*2.4,
          0xffffff,0.34+Math.random()*0.14,4,{cloud:true,fxMaxScreen:0.06});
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
      if(!hit && (p.kind==="fire" || p.kind==="ice" || p.kind==="poison")) {
        p.trailClock=(p.trailClock || 0)+dt;
        if(p.trailClock>=0.045) {
          p.trailClock=0;
          const v=new THREE.Vector3(p.vx,p.vy||0,p.vz).normalize();
          const pos=p.sprite.position.clone().addScaledVector(v,-0.25);
          const kind=p.kind==="fire"?"comic_flame":p.kind==="ice"?"comic_ice":
            (Math.random()<0.5?"comic_drop":"comic_poison");
          const trail=this._effectSprite(kind,
            pos.x+(Math.random()-0.5)*0.12,pos.y+(Math.random()-0.5)*0.12,pos.z+(Math.random()-0.5)*0.12,
            0xffffff,p.kind==="fire"?0.19:0.15,0.16+Math.random()*0.08,
            {vx:-v.x*0.4,vy:p.kind==="poison"?-0.15:0.25,vz:-v.z*0.4,shrink:true,trail:true});
          trail.obj.material.rotation=(Math.random()-0.5)*0.8;
        }
      }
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
          this._effectSprite("comic_poison",f.x,f.baseY+0.3,f.z,0xffffff,0.24,0.5,{vy:0.8});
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

    if(this.hymnTime>0) this.hymnTime=Math.max(0,this.hymnTime-dt);
    for(const a of [...(this.allies||[])]) {
      a.life-=dt;
      a.cd-=dt;
      let target=null,best=a.kind==="bonearcher"?14:10;
      for(const f of this.foes) {
        if(!f.alive)continue;
        const d=Math.hypot(f.x-a.x,f.z-a.z);
        if(d<best && Math.hypot(f.x-this.player.x,f.z-this.player.z)<14){best=d;target=f;}
      }
      let tx,tz,stop;
      const reach=a.kind==="bonearcher"?7:1.6;
      if(target){tx=target.x;tz=target.z;stop=a.kind==="bonearcher"?6:1.15;}
      else {
        const k=(this.allies.indexOf(a)+1)*0.9;
        tx=this.player.x+Math.cos(this.player.yaw+k)*1.3;
        tz=this.player.z-Math.sin(this.player.yaw+k)*1.3;
        stop=0.5;
      }
      const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz);
      if(Math.hypot(this.player.x-a.x,this.player.z-a.z)>16){a.x=this.player.x;a.z=this.player.z;}
      else if(d>stop) {
        const step=Math.min(d,dt*(target?4.2:5.8));
        const nx=a.x+dx/d*step,nz=a.z+dz/d*step;
        const mv=this._slideMove(a.x,a.z,nx-a.x,nz-a.z);a.x=mv.x;a.z=mv.z;
      }
      if(target && best<reach && a.cd<=0) {
        a.cd=a.kind==="bonearcher"?1.3:0.9;
        this._damageFoe(target,a.dmg,{companion:true});
        if(a.kind==="wraith" && target.alive) target.slow=Math.max(target.slow||0,2);
        if(a.kind==="bonearcher") {
          const shot=this._effectSprite("proj_arrow",a.x,1.1,a.z,0xffffff,0.5,0.25,{});
          shot.vx=(target.x-a.x)/0.25; shot.vz=(target.z-a.z)/0.25;
        }
        this._burst(target.x,target.baseY,target.z,a.kind==="wraith"?0xbfe6f4:0xffdf85,6,0.18);
      }
      const bob=a.kind==="wraith"?0.25+Math.sin(t*3)*0.12:Math.abs(Math.sin(t*7))*0.06;
      a.sprite.position.set(a.x,0.85+bob,a.z);
      a.tag.position.set(a.x,1.95+(a.kind==="boneknight"?0.25:0),a.z);
      a.aura.position.set(a.x,0.06,a.z);
      if(a.life<=0)this._removeAlly(a);
    }
    this.ally=this.allies?.[0] || null;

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
      f.baseOpacity=f.cloud?Math.min(0.88,Math.max(0,f.life)/1.2):Math.max(0,Math.min(1,f.life/f.max*1.5));
      if(f.obj.material) f.obj.material.opacity=f.baseOpacity;
      if(f.flicker)f.obj.visible=Math.floor(f.life*40)%3!==0;
      if(f.life<=0){this._removeEffect(f);this.effects.splice(i,1);}
    }
    if(this.combatLight) {
      this.combatFlash=Math.max(0,(this.combatFlash||0)-dt);
      this.combatLight.intensity=this.combatFlash*16;
    }
  },

  _getMeleeDirection() {
    let fwd = 0, right = 0;
    if (this.keys) {
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) fwd += 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) fwd -= 1;
      if (this.keys.has("KeyD")) right += 1;
      if (this.keys.has("KeyA")) right -= 1;
    }
    if (this.joy) {
      if (Math.abs(this.joy.y) > 0.22) fwd -= this.joy.y;
      if (Math.abs(this.joy.x) > 0.22) right += this.joy.x;
    }
    const hasFwd = Math.abs(fwd) > 0.22;
    const hasRight = Math.abs(right) > 0.22;
    const dirSign = right < -0.22 ? -1 : 1;
    if (hasFwd && hasRight) return { dir: "diagonal", dirSign };
    if (hasRight) return { dir: "horizontal", dirSign };
    if (fwd > 0.22) return { dir: "stab", dirSign: 1 };
    return { dir: "overhead", dirSign: 1 };
  },

  _beginHeroAction(stance) {
    const load=this.loadout || {};
    let kind="melee", weapon=load.melee || "sword", dir="overhead", dirSign=1, magicId=null;
    if(stance==="sword" && this.activeAbility && ABILITIES[this.activeAbility]?.group==="melee" && this.activeAbility!=="spellsword") weapon=this.activeAbility;
    if(stance==="sword" || stance==="spellsword") {
      const m=this._getMeleeDirection();
      dir=m.dir; dirSign=m.dirSign;
    }
    if(stance==="ranged") {
      weapon=load.ranged || "bow";
      kind=weapon==="bow"?"bow":weapon==="crossbow"?"xbow":"throw";
    } else if(stance==="magic") {
      kind="cast"; weapon=load.magic || "fire";
    } else if(stance==="spellsword") {
      kind="melee"; weapon=load.melee || "sword"; magicId=load.magic || "fire";
    } else if(stance==="support" || stance==="heal") {
      kind="cast"; weapon=load.support || "heal";
      if(this.activeAbility && ["support","summon","bard"].includes(ABILITIES[this.activeAbility]?.group)) weapon=this.activeAbility;
    }
    this.heroAction={kind, weapon, dir, dirSign, magicId, start:performance.now()/1000, dur: kind==="cast"?0.72:0.48};
    this.fpAction=this.heroAction;
  },

  castSupport(forcedId) {
    if(this.player.attackCooldown>0)return false;
    audio.unlock();
    let s=item(this,"support");
    if(forcedId && ABILITIES[forcedId]) s={...ABILITIES[forcedId], cost: SUPPORT_COSTS[forcedId] ?? 20};
    if(["summon","bonearcher","wraith","boneknight"].includes(s.id)) return this._summonAlly(s.id);
    if(["hymn","charm","ward","dirge"].includes(s.id)) return this._singSong(s.id);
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

  _removeAlly(a) {
    if(!a)return;
    for(const o of [a.sprite,a.tag,a.aura]) {
      this.worldGroup.remove(o);
      if(o===a.tag)o.material.map?.dispose();
      if(o===a.aura)o.geometry.dispose();
      o.material.dispose();
    }
    this.allies=(this.allies||[]).filter(x=>x!==a);
    this.ally=this.allies[0] || null;
  },

  _clearAlly() {
    for(const a of [...(this.allies||[])]) this._removeAlly(a);
    this.allies=[];
    this.ally=null;
  },

  _summonAlly(kind) {
    const p=this.player;
    const cost=SUPPORT_COSTS[kind] ?? 30;
    if(p.mp<cost) {
      this.cb.onToast?.("Not enough magic. Wait a moment for it to refill.");
      return false;
    }
    p.mp-=cost;
    p.attackCooldown=0.35;
    this._beginHeroAction("support");
    this.cb.onWeaponAnimate?.("support");
    this.allies ||= [];
    const old=this.allies.find(a=>a.kind===kind);
    if(old) this._removeAlly(old);
    const defs={
      summon:{name:"Friendly Skeleton",tint:0xffffff,scale:[1.2,1.65],dmg:14,aura:0xffd978},
      bonearcher:{name:"Bone Archer",tint:0xd8c8a0,scale:[1.2,1.65],dmg:12,aura:0xc9a24a},
      wraith:{name:"Wraith",tint:0x9fc4d8,scale:[1.25,1.75],dmg:11,aura:0x8fd0ea},
      boneknight:{name:"Bone Knight",tint:0xb9c0c6,scale:[1.45,1.95],dmg:24,aura:0xd5dbe0},
    };
    const d=defs[kind];
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:this.spriteTextures.ally_skeleton,color:d.tint,transparent:true,alphaTest:0.1,opacity:kind==="wraith"?0.78:1}));
    sprite.scale.set(d.scale[0],d.scale[1],1);
    const tag=this._makeNameTag(d.name,100);
    const aura=new THREE.Mesh(new THREE.RingGeometry(0.45,0.7,20),
      new THREE.MeshBasicMaterial({color:d.aura,transparent:true,opacity:0.8,side:THREE.DoubleSide,depthWrite:false}));
    aura.rotation.x=-Math.PI/2;
    const n=this.allies.length;
    const side=(n%2?1:-1)*(0.6+Math.floor(n/2)*0.8);
    let x=p.x-Math.sin(p.yaw)*1.2+Math.cos(p.yaw)*side,z=p.z-Math.cos(p.yaw)*1.2-Math.sin(p.yaw)*side;
    if(this._isSolidAt(x,z)){x=p.x;z=p.z;}
    const a={kind,x,z,life:25,cd:0,dmg:d.dmg,sprite,tag,aura};
    sprite.position.set(x,0.85,z);
    tag.position.set(x,1.95,z);
    aura.position.set(x,0.06,z);
    this.worldGroup.add(sprite,tag,aura);
    this.allies.push(a);
    this.ally=this.allies[0];
    audio.playSfx("fairy_refill_chime",0.8);
    this._burst(x,1,z,d.aura,16,0.24);
    this.cb.onToast?.(d.name+" rises to fight beside you for 25 seconds.");
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("combat");
    return true;
  },

  _singSong(id) {
    const p=this.player;
    const cost=SUPPORT_COSTS[id] ?? 15;
    if(p.mp<cost) {
      this.cb.onToast?.("Not enough magic. Wait a moment for it to refill.");
      return false;
    }
    p.mp-=cost;
    p.attackCooldown=0.35;
    this._beginHeroAction("support");
    this.cb.onWeaponAnimate?.("support");
    audio.playSfx("fairy_refill_chime",0.9);
    const notes=[0xd8b04a,0xc2557a,0x4a78b8,0x8a6fb0];
    for(let i=0;i<14;i++) {
      const an=i/14*Math.PI*2;
      this._effectSprite("comic_note",p.x+Math.cos(an)*1.2,p.y+0.6+(i%4)*0.35,p.z+Math.sin(an)*1.2,notes[i%4],0.16,1.1,{vy:0.9});
    }
    if(id==="hymn") {
      this.hymnTime=30;
      this._burst(p.x,p.y+1.2,p.z,0xd8b04a,16,0.24);
      this.cb.onToast?.("Battle Hymn! Your attacks hit harder for 30 seconds.");
    } else if(id==="charm") {
      let calmed=0;
      for(const f of this.foes) {
        if(f.alive && Math.hypot(f.x-p.x,f.z-p.z)<8) { f.stun=Math.max(f.stun||0,6); calmed++; }
      }
      let warmed=0;
      for(const n of this.npcs||[]) {
        if(Math.hypot(n.x-p.x,n.z-p.z)<10) {
          const m=getNpcMood(n.profile.id,n.profile.baseMood,this.isKitPlay);
          setNpcMood(n.profile.id,Math.min(100,m+15),this.isKitPlay);
          this.refreshNpcSprite?.(n.profile.id,Math.min(100,m+15));
          warmed++;
        }
      }
      this.cb.onToast?.("Charm Ballad! "+(warmed?"Neighbors smile warmly. ":"")+(calmed?"Nearby foes are calmed.":""));
    } else if(id==="ward") {
      this._clearShield();
      p.shieldTime=18;
      p.shieldPower=60;
      const geo=new THREE.SphereGeometry(1.15,12,8);
      const mat=new THREE.MeshBasicMaterial({color:0xd8b04a,transparent:true,opacity:0.38,wireframe:true,depthWrite:false});
      this.shield=new THREE.Mesh(geo,mat);
      this.shield.position.set(p.x,p.y+0.9,p.z);
      this.worldGroup.add(this.shield);
      this.cb.onToast?.("Ward Chant! A musical barrier shields you for 18 seconds.");
    } else if(id==="dirge") {
      let count=0;
      for(const f of this.foes) {
        if(f.alive && Math.hypot(f.x-p.x,f.z-p.z)<6) { count++; this._damageFoe(f,20,{companion:true}); }
      }
      this._burst(p.x,p.y+0.8,p.z,0x5b4a78,22,0.34);
      this.cb.onToast?.(count?"Dirge of Ruin! The dark chord strikes nearby foes.":"Dirge of Ruin echoes around you.");
    }
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("combat");
    return true;
  },

  // ------------------------------------------------------------ HUD slots
  setHudSlot(i,id) {
    if(!(i>=0 && i<4) || !ABILITIES[id]) return false;
    this.hudSlots=cleanHudSlots(this.hudSlots);
    this.hudSlots[i]=id;
    if(this.activeHudSlot===i) this.selectHudSlot(i,false);
    this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("loadout");
    return true;
  },

  // Make slot i the active action without performing it.
  selectHudSlot(i,notify=true) {
    this.hudSlots=cleanHudSlots(this.hudSlots);
    i=Math.max(0,Math.min(3,i|0));
    this.activeHudSlot=i;
    const id=this.hudSlots[i];
    this.activeAbility=id;
    const g=ABILITIES[id].group;
    if(g==="melee" && id!=="spellsword") this.loadout.melee=id;
    if(g==="ranged") this.loadout.ranged=id;
    if(g==="magic") this.loadout.magic=id;
    if(g==="support") this.loadout.support=id;
    this.player.stance=abilityStance(id);
    if(notify) this.cb.onHudUpdate?.(this.getHudState());
    this.cb.onProgress?.("loadout");
  },

  // Tap a HUD slot: select it and perform its exact ability.
  useHudSlot(i) {
    this.selectHudSlot(i,false);
    this.attackOrCast();
    this.cb.onHudUpdate?.(this.getHudState());
  },

  resetHudSlots() {
    this.hudSlots=defaultHudSlots();
    this.activeHudSlot=0;
    this.selectHudSlot(0,false);
  },
};

export const SUPPORT_COSTS = { heal:20, shield:20, summon:30, tornado:25, bonearcher:30, wraith:35, boneknight:40, hymn:15, charm:15, ward:20, dirge:20 };
