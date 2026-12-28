import { defaultFormation } from "./formation.js";
// Casa O'Faydin — Stealth, pockets, town guards, and followers
import * as THREE from "../vendor/three.module.min.js";
import { audio } from "./audio.js";
import { getPlayerState, peekPlayerState, savePlayerState, getNpcMood, setNpcMood, rollNpcProfile } from "./backstories.js";
import { createCitizenSpriteCanvas } from "./faces.js";
import { mulberry32, safeInt, clamp } from "./utils.js";

const POCKET_ITEMS = [
  { name:"Apple", value:3 },
  { name:"Silver Ring", value:12 },
  { name:"Old Key", value:5 },
  { name:"Lucky Charm", value:8 },
  { name:"Honey Cake", value:4 },
  { name:"Blue Ribbon", value:6 },
  { name:"Brass Button", value:2 },
];

function makeCanvasTexture(canvas) {
  const t=new THREE.CanvasTexture(canvas);
  t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;
  t.colorSpace=THREE.SRGBColorSpace;
  return t;
}

function guardCanvas() {
  const c=createCitizenSpriteCanvas(4242,55);
  const x=c.getContext("2d");
  // Steel helmet and blue-gold town guard tabard.
  x.fillStyle="#59616b";x.fillRect(14,3,36,11);
  x.fillStyle="#aab3bc";x.fillRect(16,4,30,7);
  x.fillStyle="#d5dbe0";x.fillRect(18,5,12,2);
  x.fillStyle="#59616b";x.fillRect(12,12,40,3);
  x.fillStyle="#2f568f";x.fillRect(18,49,28,25);
  x.fillStyle="#e8be42";x.fillRect(30,51,4,19);
  x.fillStyle="#e8be42";x.fillRect(23,56,18,3);
  x.fillStyle="#79502e";x.fillRect(53,25,3,66);
  x.fillStyle="#d5dbe0";x.fillRect(51,20,7,9);
  return c;
}

export const adventureMethods = {
  initAdventure() {
    this.player.sneaking=false;
    this.stealth="Hidden";
    this.guards=[];
    this.guardGrace=0;
    this.adventureTimer=0;
    this.alertTime=0;
    this.formation=defaultFormation();
    if(!this.openWorld)return;
    const routes=[
      [[16,19],[20,19],[20,11],[16,11],[11,11],[11,19]],
      [[16,3],[16,9],[16,3],[10,2],[22,2]],
    ];
    routes.forEach((route,i)=>{
      const raw={id:"guard_"+i,name:i===0?"Guard Rowan":"Guard Mira",seed:4242+i*17};
      const profile=rollNpcProfile(raw);
      profile.trade="Town Guard";
      const tex=makeCanvasTexture(guardCanvas());
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,alphaTest:0.1}));
      sprite.scale.set(1.15,1.72,1);
      const x=route[0][0]+0.5,z=route[0][1]+0.5;
      sprite.position.set(x,0.86,z);
      const tagSprite=this._makeNameTag(profile.name,55);
      tagSprite.position.set(x,1.98,z);
      this.worldGroup.add(sprite,tagSprite);
      const g={profile,x,z,baseY:0.86,phase:i,sprite,tex,tagSprite,guard:true,route,routeIndex:1,facing:0};
      this.guards.push(g);
      this.npcs.push(g);
    });
  },

  toggleSneak(force) {
    this.player.sneaking=typeof force==="boolean"?force:!this.player.sneaking;
    this.updateStealth();
    this._updateCamera(0);
    this.cb.onHudUpdate?.(this.getHudState());
  },

  lineOfSight(ax,az,bx,bz) {
    const d=Math.hypot(bx-ax,bz-az);
    const steps=Math.ceil(d/0.5);
    for(let i=1;i<steps;i++) {
      const t=i/steps;
      if(this._wallAt(ax+(bx-ax)*t,az+(bz-az)*t))return false;
    }
    return true;
  },

  updateStealth() {
    const p=this.player;
    let state="Hidden";
    if(this.alertTime>0)state="Detected";
    for(const n of [...this.npcs,...this.foes.filter(f=>f.alive)]) {
      if(n.follow==="follow" || n.follow==="wait")continue;
      const dx=p.x-n.x,dz=p.z-n.z,d=Math.hypot(dx,dz);
      if(d>9 || !this.lineOfSight(n.x,n.z,p.x,p.z))continue;
      const facing=n.facing ?? 0;
      const dot=(Math.sin(facing)*dx+Math.cos(facing)*dz)/Math.max(0.01,d);
      let seen="Hidden";
      if(p.sneaking) {
        if(d<1.8 && dot>0.55)seen="Detected";
        else if(d<3.5 && dot>0.8)seen="Detected";
        else if(d<5.5 && (dot>-0.1 || d<2.2))seen="Cautious";
      } else {
        if(d<5 || (d<8 && dot>0.3))seen="Detected";
        else seen="Cautious";
      }
      if(seen==="Detected"){state="Detected";break;}
      if(seen==="Cautious")state="Cautious";
    }
    this.stealth=state;
    return state;
  },

  _moveActor(a,tx,tz,speed,dt,stop=0.1) {
    const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz);
    if(d<=stop)return false;
    const step=Math.min(d-stop,speed*dt);
    const nx=a.x+dx/d*step,nz=a.z+dz/d*step;
    const ox=a.x,oz=a.z;
    if(!this._isSolidAt(nx,a.z))a.x=nx;
    if(!this._isSolidAt(a.x,nz))a.z=nz;
    if(Math.hypot(a.x-ox,a.z-oz)<0.00001) {
      // Try a sideways step around small obstacles.
      const side=a.avoid || 1;
      const sx=a.x-dz/d*step*side,sz=a.z+dx/d*step*side;
      if(!this._isSolidAt(sx,sz)){a.x=sx;a.z=sz;}
      else a.avoid=-side;
    }
    a.facing=Math.atan2(a.x-ox,a.z-oz);
    return true;
  },

  _updateAdventure(dt,t) {
    this.alertTime=Math.max(0,(this.alertTime||0)-dt);
    this.guardGrace=Math.max(0,(this.guardGrace||0)-dt);
    const p=this.player;

    this.syncFormation();
    for(const n of this.npcs) {
      if(n.follow==="follow") {
        n.fightCd=(n.fightCd||0)-dt;
        let target=null,best=4.5;
        const quiet=p.sneaking && this.stealth==="Hidden";
        if(!quiet) {
          for(const f of this.foes) {
            if(!f.alive)continue;
            const fd=Math.hypot(f.x-n.x,f.z-n.z);
            if(fd<best && Math.hypot(f.x-p.x,f.z-p.z)<10){best=fd;target=f;}
          }
        }
        if(target) {
          n.wasFighting=true;
          if(best>1.5)this._moveActor(n,target.x,target.z,4.5,dt,1.2);
          if(best<2.2 && n.fightCd<=0) {
            n.fightCd=1;
            this._damageFoe(target,12,{companion:true});
            this._burst(target.x,target.baseY,target.z,0xffdf85,8,0.22);
          }
        } else this._marchFollower(n,dt);
      } else if(n.guard) {
        const st=peekPlayerState(this.isKitPlay);
        const d=Math.hypot(p.x-n.x,p.z-n.z);
        if((st.bounty||0)>0 && this.guardGrace<=0 && d<10 && p.x>-3 && p.z>-3 && p.x<35 && p.z<35 && this.lineOfSight(n.x,n.z,p.x,p.z) &&
           (!p.sneaking || this.stealth==="Detected" || d<2)) {
          this._moveActor(n,p.x,p.z,3.8,dt,1.3);
          if(d<1.9)this.cb.onGuard?.(n);
        } else {
          const r=n.route[n.routeIndex];
          const tx=r[0]+0.5,tz=r[1]+0.5;
          n.stuck=(n.stuck||0)+dt;
          if(Math.hypot(tx-n.x,tz-n.z)<0.25 || n.stuck>12) {
            n.routeIndex=(n.routeIndex+1)%n.route.length;
            n.stuck=0;
          } else this._moveActor(n,tx,tz,1.25,dt,0.1);
        }
      } else {
        // Townspeople and foes gradually turn, giving the player a chance to slip behind them.
        if(n.facing===undefined)n.facing=(n.profile.seed%628)/100;
        n.facing+=Math.sin(t*0.35+n.phase)*dt*0.35;
      }
      if(n.follow || n.guard) {
        const crouch=n.follow==="follow" && p.sneaking ? 0.72 : 1;
        n.sprite.scale.set(1.15,1.72*crouch,1);
        n.sprite.position.set(n.x,n.baseY*crouch,n.z);
        n.tagSprite.position.set(n.x,1.98*crouch,n.z);
      }
    }
    for(const f of this.foes) {
      if(!f.alive)continue;
      const dx=p.x-f.x,dz=p.z-f.z,d=Math.hypot(dx,dz);
      if(f.facing===undefined)f.facing=f.phase;
      if(d<(p.sneaking?3:8.5))f.facing=Math.atan2(dx,dz);
      else f.facing+=dt*0.25;
    }
    this.adventureTimer=(this.adventureTimer||0)-dt;
    if(this.adventureTimer<=0) {
      this.adventureTimer=0.15;
      this.updateStealth();
      this.cb.onAdventure?.();
    }
  },

  addBounty(amount) {
    const st=getPlayerState(this.isKitPlay);
    st.bounty=safeInt(clamp((st.bounty||0)+amount,0,99999));
    savePlayerState(st,this.isKitPlay);
    this.cb.onAdventure?.();
    this.cb.onProgress?.("bounty");
    return st.bounty;
  },

  pocketItems(n) {
    const id=n.profile.id;
    const st=getPlayerState(this.isKitPlay);
    st.pockets ||= {};
    if(!st.pockets[id]) {
      const rng=mulberry32(n.profile.seed*7+3);
      const count=2+Math.floor(rng()*3);
      const items=[{name:"Coins",value:5+Math.floor(rng()*12),coins:true,taken:false}];
      const pool=POCKET_ITEMS.slice();
      while(items.length<count) {
        const it=pool.splice(Math.floor(rng()*pool.length),1)[0];
        items.push({...it,taken:false});
      }
      st.pockets[id]=items;
      savePlayerState(st,this.isKitPlay);
    }
    return st.pockets[id];
  },

  pickChance() {
    return this.stealth==="Hidden"?90:this.stealth==="Cautious"?55:20;
  },

  pickpocket(n,index,roll=Math.random()*100) {
    if(!n || !this.player.sneaking)return {ok:false,message:"Sneak close to pick a pocket."};
    const items=this.pocketItems(n);
    const it=items[index];
    if(!it || it.taken)return {ok:false,message:"That item is already gone."};
    const chance=this.pickChance();
    if(roll<chance) {
      const st=getPlayerState(this.isKitPlay);
      st.pockets[n.profile.id][index].taken=true;
      if(it.coins)st.coins=safeInt(st.coins+it.value);
      else {
        st.pack ||= [];
        st.pack.push({name:it.name,value:it.value});
      }
      savePlayerState(st,this.isKitPlay);
      audio.playSfx("fairy_refill_chime",0.3);
      this.cb.onProgress?.("pickpocket");
      return {ok:true,message:it.coins?"You quietly took "+it.value+" coins.":"You quietly took the "+it.name.toLowerCase()+". It is now in your pack."};
    }
    const mood=getNpcMood(n.profile.id,n.profile.baseMood,this.isKitPlay);
    const next=setNpcMood(n.profile.id,mood-20,this.isKitPlay);
    this.refreshNpcSprite(n.profile.id,next);
    this.alertTime=3;
    this.updateStealth();
    const bounty=this.addBounty(15);
    audio.playSfx("ui_click",0.8);
    return {ok:false,caught:true,message:n.profile.name+': "Hey! Keep your hands to yourself!" Bounty: '+bounty+"c."};
  },

  attackVillager() {
    if(this.player.stance==="support")return;
    const p=this.player;
    const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
    for(const n of this.npcs) {
      if(n.follow)continue;
      const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz);
      if(d<2.85 && (dx*fx+dz*fz)/Math.max(0.01,d)>0.65) {
        // Do not penalize an attack aimed at a foe.
        if(this.foes.some(f=>f.alive && Math.hypot(f.x-p.x,f.z-p.z)<3))return;
        const mood=getNpcMood(n.profile.id,n.profile.baseMood,this.isKitPlay);
        this.refreshNpcSprite(n.profile.id,setNpcMood(n.profile.id,mood-15,this.isKitPlay));
        const b=this.addBounty(20);
        this.alertTime=3;
        this.cb.onToast?.(n.profile.name+': "Stop! Leave me alone!" Bounty: '+b+"c.");
        return;
      }
    }
  },

  resolveBounty(choice) {
    const st=getPlayerState(this.isKitPlay);
    const b=st.bounty||0;
    if(choice==="pay") {
      if(st.coins<b)return false;
      st.coins=safeInt(st.coins-b);
      st.bounty=0;
      audio.playSfx("coin",0.8);
      this.cb.onToast?.("Bounty paid.");
    } else if(choice==="serve") {
      st.bounty=0;
      const p=this.player;
      p.x=16;p.z=18.8;p.y=0;p.vy=0;p.yaw=0;p.pitch=0;p.grounded=true;
      this.openWorld?.update(true);
      this._updateCamera(0);
      this.cb.onToast?.("Time served. You are back in the town square.");
    } else if(choice==="run") {
      this.guardGrace=12;
      this.cb.onToast?.("You can run out into the open world. Your bounty remains.");
    }
    savePlayerState(st,this.isKitPlay);
    this.alertTime=0;
    this.cb.onAdventure?.();
    this.cb.onProgress?.("bounty");
    return true;
  },

  setFollower(n,mode) {
    if(!n)return false;
    if(mode==="follow") {
      if(getNpcMood(n.profile.id,n.profile.baseMood,this.isKitPlay)<100)return false;
      if(!n.follow && this.npcs.filter(o=>o.follow).length>=9) {
        this.cb.onToast?.("Your party is full: 8 companions in formation and 1 reserve.");
        return false;
      }
      this._detachFollower(n);
      n.follow="follow";
    } else if(mode==="wait") {
      this._detachFollower(n);
      n.follow="wait";
    } else {
      n.follow=null;
      // Dismissed followers return to their original home.
      if(n.home) {
        n.x=n.home.x;n.z=n.home.z;
        n.sprite.position.set(n.x,n.baseY,n.z);
        n.tagSprite.position.set(n.x,1.98,n.z);
      }
      if(n.chunk && this.openWorld) {
        const c=this.openWorld.chunks.get(n.chunk);
        if(c) {
          c.npcs.push(n);c.group.add(n.sprite,n.tagSprite);
        } else {
          this.npcs=this.npcs.filter(o=>o!==n);
          this._disposeNpc(n);
        }
      }
    }
    this.syncFormation();
    this.cb.onProgress?.("followers");
    this.cb.onAdventure?.();
    return true;
  },

  _detachFollower(n) {
    if(!n.home)n.home={x:n.x,z:n.z};
    if(n.chunk && this.openWorld) {
      const c=this.openWorld.chunks.get(n.chunk);
      if(c)c.npcs=c.npcs.filter(o=>o!==n);
      this.worldGroup.add(n.sprite,n.tagSprite);
    }
  },

  _disposeNpc(n) {
    this.worldGroup.remove(n.sprite,n.tagSprite);
    n.sprite.material.map?.dispose();
    n.sprite.material.dispose();
    n.tagSprite.material.map?.dispose();
    n.tagSprite.material.dispose();
  },

  serializeFollowers() {
    return this.npcs.filter(n=>n.follow).map(n=>({
      id:n.profile.id,name:n.profile.name,seed:n.profile.seed,
      customTopics:n.profile.customTopics||[],
      x:n.x,z:n.z,home:n.home||{x:n.x,z:n.z},
      chunk:n.chunk||null,follow:n.follow,
    }));
  },

  restoreFollowers(list) {
    for(const f of Array.isArray(list)?list:[]) {
      if(!f || typeof f.id!=="string")continue;
      let n=this.npcs.find(o=>o.profile.id===f.id);
      if(!n) {
        const profile=rollNpcProfile(f);
        const mood=getNpcMood(profile.id,profile.baseMood,this.isKitPlay);
        const tex=makeCanvasTexture(createCitizenSpriteCanvas(profile.seed,mood));
        const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,alphaTest:0.1}));
        sprite.scale.set(1.15,1.72,1);
        const tagSprite=this._makeNameTag(profile.name,mood);
        n={profile,x:f.x,z:f.z,baseY:0.86,phase:0,sprite,tex,tagSprite};
        if(f.chunk)n.chunk=f.chunk;
        this.worldGroup.add(sprite,tagSprite);
        this.npcs.push(n);
      }
      n.home={x:Number(f.home?.x ?? f.x),z:Number(f.home?.z ?? f.z)};
      n.x=Number(f.x);n.z=Number(f.z);
      n.follow=f.follow==="wait"?"wait":"follow";
      this._detachFollower(n);
      n.sprite.position.set(n.x,n.baseY,n.z);
      n.tagSprite.position.set(n.x,1.98,n.z);
    }
  },
};
