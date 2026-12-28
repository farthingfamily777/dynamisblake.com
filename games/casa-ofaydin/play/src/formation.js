// Casa O'Faydin — 3x3 party formations
export const SPACING = { tight:1.8, normal:2.8, wide:4.2 };
export const PRESETS = {
  phalanx:{ name:"Phalanx", hero:7, order:[0,1,2,3,4,5,6,8], spacing:"tight" },
  wedge:{ name:"Wedge", hero:1, order:[3,5,6,8,4,7,0,2], spacing:"normal" },
  line:{ name:"Line", hero:4, order:[3,5,0,1,2,6,7,8], spacing:"wide" },
  square:{ name:"Square", hero:4, order:[0,2,6,8,1,3,5,7], spacing:"normal" },
};
export function defaultFormation() {
  return { slots:[null,null,null,null,"hero",null,null,null,null], reserve:[], preset:"square", spacing:"normal" };
}
export const formationMethods = {
  syncFormation() {
    if(!this.formation)this.formation=defaultFormation();
    const f=this.formation;
    const ids=this.npcs.filter(n=>n.follow).map(n=>n.profile.id);
    const valid=new Set(ids);
    const seen=new Set();
    f.slots=Array.from({length:9},(_,i)=>f.slots?.[i] ?? null).map(id=>{
      if(id==="hero" && !seen.has(id)){seen.add(id);return id;}
      if(valid.has(id) && !seen.has(id)){seen.add(id);return id;}
      return null;
    });
    if(!f.slots.includes("hero")) {
      let i=f.slots.indexOf(null);
      if(i<0){i=4;f.reserve.unshift(f.slots[i]);}
      f.slots[i]="hero";
    }
    const reserve=[];
    for(const id of [...(f.reserve||[]),...ids]) {
      if(valid.has(id) && !f.slots.includes(id) && !reserve.includes(id))reserve.push(id);
    }
    f.reserve=[];
    const order=PRESETS[f.preset]?.order || PRESETS.square.order;
    for(const id of reserve) {
      const slot=order.find(i=>f.slots[i]===null) ?? f.slots.indexOf(null);
      if(slot>=0)f.slots[slot]=id;
      else f.reserve.push(id);
    }
    if(!SPACING[f.spacing])f.spacing="normal";
    return f;
  },

  applyFormationPreset(name) {
    const p=PRESETS[name];
    if(!p)return;
    const f=this.syncFormation();
    const members=[...f.slots.filter(id=>id && id!=="hero"),...f.reserve];
    f.slots=Array(9).fill(null);
    f.slots[p.hero]="hero";
    p.order.forEach((slot,i)=>{if(members[i])f.slots[slot]=members[i];});
    f.reserve=members.slice(8);
    f.preset=name;
    f.spacing=p.spacing;
    this.cb.onProgress?.("formation");
  },

  setFormationSpacing(spacing) {
    if(!SPACING[spacing])return;
    this.syncFormation().spacing=spacing;
    this.cb.onProgress?.("formation");
  },

  swapFormation(a,b) {
    const f=this.syncFormation();
    const get=k=>k.reserve!==undefined?f.reserve[k.reserve]:f.slots[k.slot];
    const set=(k,v)=>{if(k.reserve!==undefined)f.reserve[k.reserve]=v;else f.slots[k.slot]=v;};
    const av=get(a) ?? null,bv=get(b) ?? null;
    // Reserve places cannot hold the hero or become empty.
    if((a.reserve!==undefined && !bv) || (b.reserve!==undefined && !av))return false;
    if((a.reserve!==undefined && av==="hero") || (b.reserve!==undefined && bv==="hero"))return false;
    if((a.reserve!==undefined && bv==="hero") || (b.reserve!==undefined && av==="hero"))return false;
    set(a,bv);set(b,av);
    f.preset="custom";
    this.cb.onProgress?.("formation");
    return true;
  },

  restoreFormation(raw) {
    const d=defaultFormation();
    if(raw && typeof raw==="object") {
      d.slots=Array.isArray(raw.slots)?Array.from({length:9},(_,i)=>typeof raw.slots[i]==="string"?raw.slots[i]:null):d.slots;
      d.reserve=Array.isArray(raw.reserve)?raw.reserve.filter(x=>typeof x==="string"):[];
      d.preset=PRESETS[raw.preset] || raw.preset==="custom"?raw.preset:"square";
      d.spacing=SPACING[raw.spacing]?raw.spacing:"normal";
    }
    this.formation=d;
    this.syncFormation();
  },

  formationTarget(n) {
    const f=this.formation || this.syncFormation();
    const p=this.player;
    const h=Math.max(0,f.slots.indexOf("hero"));
    const hr=Math.floor(h/3),hc=h%3;
    const slot=f.slots.indexOf(n.profile.id);
    let row,col;
    if(slot>=0){row=Math.floor(slot/3);col=slot%3;}
    else {
      const ri=Math.max(0,f.reserve.indexOf(n.profile.id));
      row=3+Math.floor(ri/3);
      col=1;
    }
    const s=SPACING[f.spacing] || 2.8;
    const right=(col-hc)*s, forward=(hr-row)*s;
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
    return {
      x:p.x+cos*right-sin*forward,
      z:p.z-sin*right-cos*forward,
      slot,row,col,
    };
  },

  _marchFollower(n,dt) {
    const p=this.player;
    const target=this.formationTarget(n);
    // Carry the follower along with changes to its formation position.
    if(n.lastFormationTarget && !n.wasFighting) {
      const cx=target.x-n.lastFormationTarget.x,cz=target.z-n.lastFormationTarget.z;
      if(Math.hypot(cx,cz)<3 && Math.hypot(n.x-n.lastFormationTarget.x,n.z-n.lastFormationTarget.z)<0.35) {
        if(!this._isSolidAt(n.x+cx,n.z))n.x+=cx;
        if(!this._isSolidAt(n.x,n.z+cz))n.z+=cz;
      }
    }
    n.lastFormationTarget={x:target.x,z:target.z};
    n.wasFighting=false;
    const d=Math.hypot(target.x-n.x,target.z-n.z);
    if(Math.hypot(p.x-n.x,p.z-n.z)>22) {
      if(!this._isSolidAt(target.x,target.z)){n.x=target.x;n.z=target.z;}
      else {n.x=p.x;n.z=p.z;}
      return;
    }
    if(d<0.015) {
      if(!this._isSolidAt(target.x,target.z)){n.x=target.x;n.z=target.z;}
      return;
    }
    const step=Math.min(d,Math.max(7,d*7)*dt);
    const nx=n.x+(target.x-n.x)/d*step;
    const nz=n.z+(target.z-n.z)/d*step;
    const ox=n.x,oz=n.z;
    if(!this._isSolidAt(nx,nz)){n.x=nx;n.z=nz;}
    else {
      if(!this._isSolidAt(nx,n.z))n.x=nx;
      if(!this._isSolidAt(n.x,nz))n.z=nz;
      if(Math.hypot(n.x-ox,n.z-oz)<0.00001 && this._isSolidAt(target.x,target.z)===false) {
        this._moveActor(n,target.x,target.z,7,dt,0);
      }
    }
  },
};
