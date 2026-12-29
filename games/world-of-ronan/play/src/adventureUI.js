// A World of Ronan — Adventure interface, world saves, and party controls
import { audio } from "./audio.js";
import { ARSENAL, cleanLoadout, defaultLoadout } from "./combat.js";
import { ABILITIES, ABILITY_GROUPS, HUD_BUTTON_IDS, cleanHudSlots, defaultHudSlots, cleanWeaponColors, abilityStance, abilityIconUrl, drawAbilityIcon, COLOR_WEAPONS, COLOR_PRESETS } from "./loadout.js";
import { SPACING, PRESETS } from "./formation.js";
import { DEFAULT_SEED, cleanSeed, randomSeed, prepareVillage } from "./openworld.js";
import { getPlayerState, peekPlayerState, savePlayerState, getAllMoods, replaceMainState, freshPlayerState } from "./backstories.js";
import { getHero, saveHero, sanitizeHero } from "./hero.js";
import { storageGet, storageSet, safeInt, safeText, clamp } from "./utils.js";
import { buildMainLaterEarthWorld } from "./worldData.js";
import { ronanUIMethods } from "./ronanUI.js";
import { realmUIMethods } from "./realmUI.js";

export const SAVE_KEY="casa_remake_world_v1";
const $=id=>document.getElementById(id);
function el(tag,cls="",text="",id="") {
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!=="")e.textContent=safeText(text);
  if(id)e.id=id;
  return e;
}
function button(text,cls,fn,id="") {
  const b=el("button",cls,text,id);
  b.type="button";
  b.addEventListener("click",fn);
  return b;
}
function setText(e,t) {
  t=safeText(t);
  if(e.textContent!==t)e.textContent=t;
}
const finite=(v,d)=>Number.isFinite(Number(v))?Number(v):d;

export class AdventureUI {
  constructor(ctx) {
    this.ctx=ctx;
    this.e=ctx.engine;
    this.activeMain=false;
    this.kind=null;
    this.returnTo=null;
    this.saveTimer=0;
    this.selected=null;

    const overlay=el("div","modal-overlay hidden","","extra-overlay");
    this.overlay=overlay;
    this.panel=el("div","extra-panel boxed-panel","","extra-panel");
    overlay.appendChild(this.panel);
    document.body.appendChild(overlay);

    this._buildHud();
    this._buildTitle();
    this._buildMenu();
    this._buildTalk();
    this.buildRonanUI();
    this.buildRealmUI();

    window.addEventListener("pagehide",()=>this.save());
    document.addEventListener("visibilitychange",()=>{if(document.hidden)this.save();});
    window.addEventListener("keydown",e=>{
      if(e.code==="Escape" && this.kind){e.preventDefault();this.close();}
    });
  }

  get isOpen(){return Boolean(this.kind);}

  show(kind,title) {
    if(!this.kind) {
      this.returnTo=null;
      if(!$("menu-overlay").classList.contains("hidden")) {
        this.returnTo="menu-overlay";
        $("menu-overlay").classList.add("hidden");
      }
    }
    this.kind=kind;
    this.e.setPaused(true);
    this.e.keys.clear();
    this.e.setJoystick(0,0);
    this.overlay.classList.remove("hidden");
    this.overlay.dataset.kind=kind;
    this.panel.replaceChildren();
    const h=el("div","modal-title-box");
    h.appendChild(el("h2","",title));
    this.panel.appendChild(h);
    return this.panel;
  }

  close(forceResume=false) {
    if(!this.kind)return;
    const kind=this.kind;
    this.kind=null;
    this.overlay.classList.add("hidden");
    this.panel.replaceChildren();
    if(kind==="guard") {
      // Closing with Escape counts as leaving the confrontation.
      this.e.guardGrace=Math.max(this.e.guardGrace,12);
    }
    if(this.returnTo && !forceResume) {
      $(this.returnTo).classList.remove("hidden");
      this.refreshMenu();
    } else if(this.e.running) {
      this.e.setPaused(false);
    }
    this.returnTo=null;
    this.refreshHud();
  }

  reset() {
    this.kind=null;
    this.returnTo=null;
    this.overlay.classList.add("hidden");
    this.panel.replaceChildren();
  }

  box(text,cls="info-box",id="") {
    const b=el("div",cls,text,id);
    this.panel.appendChild(b);
    return b;
  }

  _buildHud() {
    const hud=$("hud-layer");
    const actions=$("hud-actions");
    const row=el("div","","","weapon-circles");
    this.circles={};
    this.slotButtons=[];
    HUD_BUTTON_IDS.forEach((bid,i)=>{
      const b=el("button","weapon-circle","",bid);
      b.type="button";
      b.dataset.slot=String(i);
      const img=el("img");img.alt="";img.draggable=false;
      b.appendChild(img);
      const num=el("span","slot-num",String(i+1));
      b.appendChild(num);
      let timer=null,held=false;
      const cancel=()=>{if(timer)clearTimeout(timer);timer=null;};
      b.addEventListener("pointerdown",ev=>{
        if(ev.button!==undefined && ev.button!==0)return;
        held=false;cancel();
        timer=setTimeout(()=>{held=true;timer=null;this.openRemap(i);},480);
      });
      for(const name of ["pointerup","pointerleave","pointercancel"])b.addEventListener(name,cancel);
      b.addEventListener("contextmenu",ev=>{ev.preventDefault();cancel();this.openRemap(i);});
      b.addEventListener("click",()=>{
        if(held){held=false;return;}
        audio.unlock();
        this.e.useHudSlot(i);
        this.refreshHud();
      });
      row.appendChild(b);
      this.slotButtons.push(b);
      this.circles[["sword","magic","spellsword","support"][i]]=b;
    });
    actions.prepend(row);

    const left=el("div","","","hud-left-extra");
    this.sneak=button("Sneak","hud-btn",()=>{
      this.e.toggleSneak();this.refreshHud();
    },"btn-sneak");
    this.sneak.title="Sneak (Shift or C)";
    this.form=button("Form","hud-btn hidden",()=>this.openFormation(),"btn-formation");
    this.bounty=el("div","bounty-badge hidden","","hud-bounty");
    left.append(this.sneak,this.form,this.bounty);
    hud.appendChild(left);

    this.meter=el("div","hidden","","stealth-meter");
    this.meter.innerHTML='<svg viewBox="0 0 40 24" aria-hidden="true"><path class="stealth-shape" d="M3 12 Q20 12 37 12"/><circle class="stealth-pupil" cx="20" cy="12" r="4"/></svg>';
    this.meter.appendChild(el("span","","Hidden","stealth-label"));
    hud.appendChild(this.meter);

    const prompts=el("div","","","interaction-prompts");
    hud.appendChild(prompts);
    prompts.appendChild($("btn-talk-prompt"));
    this.pick=button("Pickpocket","talk-prompt hidden",()=>this.openPickpocket(this.e.nearestNpc),"btn-pickpocket");
    prompts.appendChild(this.pick);
  }

  refreshHud() {
    const e=this.e;
    if(!this.circles)return;
    const p=e.player;
    const slots=cleanHudSlots(e.hudSlots);
    e.hudSlots=slots;
    const active=Number.isInteger(e.activeHudSlot)?e.activeHudSlot:0;
    this.slotButtons.forEach((b,i)=>{
      const id=slots[i];
      const ab=ABILITIES[id];
      const img=b.querySelector("img");
      const key=id+"|"+JSON.stringify((e.weaponColors||{})[id]||null);
      if(img.dataset.key!==key){img.dataset.key=key;img.setAttribute("src",abilityIconUrl(id,e.weaponColors));}
      const on=i===active;
      b.classList.toggle("active",on);
      b.setAttribute("aria-pressed",on?"true":"false");
      const label="Slot "+(i+1)+": "+ab.name;
      if(b.getAttribute("aria-label")!==label){
        b.setAttribute("aria-label",label);
        b.title=label+" — tap to use, hold to remap";
      }
      b.dataset.ability=id;
    });
    this.sneak.classList.toggle("active",Boolean(p.sneaking));
    this.sneak.setAttribute("aria-pressed",p.sneaking?"true":"false");
    setText(this.sneak,p.sneaking?"Sneaking":"Sneak");
    const followers=e.npcs.filter(n=>n.follow).length;
    this.form.classList.toggle("hidden",followers===0);

    const st=peekPlayerState(e.isKitPlay);
    const bounty=Math.max(0,safeInt(st.bounty||0));
    this.bounty.classList.toggle("hidden",bounty<=0);
    setText(this.bounty,"Bounty: "+bounty+"c");

    this.meter.classList.toggle("hidden",!p.sneaking);
    const state=e.stealth || "Hidden";
    if(this.meter.dataset.state!==state) {
      this.meter.dataset.state=state;
      setText($("stealth-label"),state);
      const shape=this.meter.querySelector(".stealth-shape");
      const pupil=this.meter.querySelector(".stealth-pupil");
      shape.setAttribute("d",state==="Hidden"?"M3 12 Q20 17 37 12":
        state==="Cautious"?"M3 13 Q20 2 37 13 Q20 17 3 13 Z":
        "M3 12 Q20 -3 37 12 Q20 27 3 12 Z");
      pupil.style.display=state==="Hidden"?"none":"";
      pupil.setAttribute("r",state==="Cautious"?"2.5":"4");
    }
    const n=e.nearestNpc;
    const canPick=Boolean(p.sneaking && n && !n.follow);
    this.refreshDoorPrompt?.();
    this.pick.classList.toggle("hidden",!canPick);
    if(canPick)setText(this.pick,"Pickpocket "+n.profile.name);
    this.refreshRealmHud?.();
  }

  openRemap(slot=0) {
    const e=this.e;
    this.remapSlot=Math.max(0,Math.min(3,slot|0));
    this.show("remap","Remap HUD");
    this.panel.classList.add("remap-panel");
    this.box("Tap a slot, then tap any ability to put it there. Any slot can hold any weapon, spell, summon, or song.","info-box remap-tip");
    const tabs=el("div","remap-slots","","remap-slots");
    const slots=cleanHudSlots(e.hudSlots);
    for(let i=0;i<4;i++) {
      const ab=ABILITIES[slots[i]];
      const b=button("","remap-slot"+(i===this.remapSlot?" selected":""),()=>{this.openRemap(i);},"remap-slot-"+(i+1));
      const img=el("img");img.src=abilityIconUrl(slots[i],e.weaponColors);img.alt="";
      const tx=el("span","remap-slot-text");
      tx.append(el("small","","Slot "+(i+1)),el("strong","",ab.name));
      b.append(img,tx);
      tabs.appendChild(b);
    }
    this.panel.appendChild(tabs);
    for(const g of ABILITY_GROUPS) {
      this.box(g.name,"section-label remap-group");
      const grid=el("div","arsenal-grid remap-grid");
      for(const it of g.items) {
        const on=slots[this.remapSlot]===it.id;
        const b=button("","arsenal-item"+(on?" selected":""),()=>{
          const s=this.remapSlot;
          e.setHudSlot(s,it.id);
          e.selectHudSlot(s,false);
          if(g.id==="melee"||g.id==="ranged")this.lastWeaponCategory=g.id==="ranged"?"ranged":"melee";
          this.save();
          this.openRemap(s);
        },"choose-"+g.id+"-"+it.id);
        const img=el("img");img.src=abilityIconUrl(it.id,e.weaponColors);img.alt="";
        const text=el("span","arsenal-text");
        text.append(el("strong","",it.name),el("small","",it.desc));
        b.append(img,text);
        b.setAttribute("aria-pressed",on?"true":"false");
        grid.appendChild(b);
      }
      this.panel.appendChild(grid);
    }
    const foot=el("div","two-cols remap-foot");
    foot.append(
      button("Weapon Colors","btn-gold",()=>{this.close(true);this.ctx.openWeaponColors?.();},"btn-remap-colors"),
      button("Reset Defaults","btn-stone",()=>{e.resetHudSlots();this.save();this.openRemap(0);},"btn-remap-reset"),
    );
    this.panel.appendChild(foot);
    this.panel.appendChild(button("Done","btn-wood",()=>this.close(),"extra-close"));
  }

  openArsenal(which="all") {
    const e=this.e;
    const titles={sword:"Weapons",magic:"Magic",spellsword:"Spellsword",support:"Support Spells",all:"Weapons & Spells"};
    this.show("arsenal",titles[which] || "Weapons & Spells");
    let cats=["melee","ranged","magic","support"];
    if(which==="sword")cats=["melee","ranged"];
    if(which==="magic" || which==="spellsword")cats=["magic"];
    if(which==="support")cats=["support"];
    const names={melee:"Melee",ranged:"Ranged",magic:"Magic",support:"Support"};
    for(const cat of cats) {
      this.box(names[cat],"section-label");
      const grid=el("div","arsenal-grid");
      for(const it of ARSENAL[cat]) {
        const b=button("","arsenal-item"+(e.loadout[cat]===it.id?" selected":""),()=>{
          e.chooseWeapon(cat,it.id);
          if(cat==="melee" || cat==="ranged")this.lastWeaponCategory=cat;
          if(which==="spellsword")e.setStance("spellsword");
          if(cat==="support") {
            // Keep the current offensive mode; the support circle casts directly.
            if(["support","heal"].includes(e.player.stance))e.setStance(this.previousStance || "sword");
          }
          this.close();
        },"choose-"+cat+"-"+it.id);
        const img=el("img");img.src="art/sprites/"+it.icon+".png";img.alt="";
        const text=el("span","arsenal-text");
        text.append(el("strong","",it.name),el("small","",it.desc));
        b.append(img,text);
        grid.appendChild(b);
      }
      this.panel.appendChild(grid);
    }
    if(which==="all") {
      this.panel.appendChild(button("Use Spellsword","btn-gold",()=>{e.setStance("spellsword");this.close(true);},"choose-spellsword"));
    }
    this.panel.appendChild(button("Close","btn-wood",()=>this.close(),"extra-close"));
  }

  _buildTitle() {
    const actions=document.querySelector(".title-actions");
    this.continueBtn=button("Continue","btn-gold hidden",()=>this.continueGame(),"btn-continue");
    actions.prepend(this.continueBtn);

    const seedBox=el("div","seed-box");
    const label=el("label","","World Seed");
    label.htmlFor="world-seed";
    const row=el("div","seed-row");
    this.seedInput=el("input","","","world-seed");
    this.seedInput.type="text";
    this.seedInput.inputMode="numeric";
    this.seedInput.maxLength=9;
    this.seedInput.autocomplete="off";
    this.seedInput.value=String(DEFAULT_SEED);
    this.seedInput.addEventListener("input",()=>{
      let v=this.seedInput.value.replace(/[^0-9]/g,"").slice(0,9);
      while(v.includes("666"))v=v.replace(/666/g,"667");
      if(v!==this.seedInput.value)this.seedInput.value=v;
    });
    const roll=button("Roll Seed","btn-stone",()=>{
      this.seedInput.value=String(randomSeed());
      audio.playSfx("dice_roll",0.6);
    },"btn-roll-seed");
    row.append(this.seedInput,roll);
    seedBox.append(label,row);
    const play=$("btn-play-main");
    play.before(seedBox);
    play.textContent="New World";

    this.confirm=el("div","info-box hidden","","new-world-confirm");
    this.confirm.append(
      el("div","","Starting a new world replaces your saved progress."),
    );
    const cr=el("div","two-cols");
    cr.append(
      button("Start New World","btn-gold",()=>this.newGame(this.seedInput.value),"btn-confirm-new"),
      button("Cancel","btn-stone",()=>this.confirm.classList.add("hidden"),"btn-cancel-new")
    );
    this.confirm.appendChild(cr);
    play.after(this.confirm);
    play.addEventListener("click",()=>{
      audio.unlock();
      if(this.getSave())this.confirm.classList.remove("hidden");
      else this.newGame(this.seedInput.value);
    });
    this.refreshTitle();
  }

  getSave() {
    const s=storageGet(SAVE_KEY,null);
    return s && typeof s==="object" && s.player ? s:null;
  }

  refreshTitle() {
    // Character slots: the active slot mirrors the legacy save key.
    if(this.slotList) {
      const slots=this.readSlots();
      const a=this.activeSlot();
      this.selectedSlot=a;
      const ss=slots[a];
      const legacy=this.getSave();
      if(ss && ss.player && !legacy){ try{ localStorage.setItem(SAVE_KEY,JSON.stringify(ss)); }catch{} }
    }
    const s=this.getSave();
    this.continueBtn.classList.toggle("hidden",!s);
    this.confirm.classList.add("hidden");
    if(s)this.seedInput.value=String(cleanSeed(s.seed));
    this.refreshTitleSlots?.();
  }

  _enter() {
    audio.unlock();
    this.ctx.setKit(false);
    this.reset();
    $("title-screen").classList.add("hidden");
    $("menu-overlay").classList.add("hidden");
    this.ctx.kit.hide();
    $("hud-layer").classList.remove("hidden");
    $("btn-back-to-editor").classList.add("hidden");
    this.e.start();
    this.e.setPaused(false);
    audio.playMusic("town_day");
    this.activeMain=true;
    this.saveTimer=0;
    this.refreshHud();
  }

  newGame(seed=DEFAULT_SEED) {
    this.activeMain=false;
    const s=cleanSeed(seed);
    replaceMainState(freshPlayerState(),{});
    this.e.loadout=defaultLoadout();
    this.e.hudSlots=defaultHudSlots();
    this.e.weaponColors={};
    this.e.activeHudSlot=0;
    this.e.activeAbility="sword";
    this.lastWeaponCategory="melee";
    this.e.player.stance="sword";
    const world=prepareVillage(buildMainLaterEarthWorld(),s);
    this.e.loadLevel(world,{isKitPlay:false});
    this._enter();
    this.applyNewGameDifficulty?.();
    this.save();
    this.ctx.toast("World Seed: "+s);
  }

  continueGame() {
    const s=this.getSave();
    if(!s){this.newGame(this.seedInput.value);return;}
    this.activeMain=false;
    const e=this.e;
    const state={...freshPlayerState(),...(s.state||{})};
    state.bounty=Math.max(0,safeInt(state.bounty||0));
    replaceMainState(state,s.moods||{});
    if(s.hero)saveHero(sanitizeHero(s.hero));
    e.loadout=cleanLoadout(s.loadout);
    e.weaponColors=cleanWeaponColors(s.weaponColors);
    if(Array.isArray(s.hudSlots)) {
      e.hudSlots=cleanHudSlots(s.hudSlots);
    } else {
      // Older saves: rebuild the four slots from the classic per-category loadout.
      e.hudSlots=[e.loadout.melee, e.loadout.ranged, e.loadout.magic, e.loadout.support];
    }
    e.activeHudSlot=Number.isInteger(s.activeHudSlot)?Math.max(0,Math.min(3,s.activeHudSlot)):0;
    this.lastWeaponCategory=s.lastWeaponCategory==="ranged"?"ranged":"melee";
    const world=prepareVillage(buildMainLaterEarthWorld(),cleanSeed(s.seed));
    e.loadLevel(world,{isKitPlay:false});
    const p=e.player,sp=s.player;
    p.x=finite(sp.x,p.x);p.z=finite(sp.z,p.z);
    p.y=0;p.vy=0;p.grounded=true;
    p.yaw=finite(sp.yaw,0);p.pitch=finite(sp.pitch,0);
    p.hp=clamp(finite(sp.hp,100),1,p.maxHp);
    p.mp=clamp(finite(sp.mp,100),0,p.maxMp);
    p.stamina=clamp(finite(sp.stamina,100),0,p.maxStamina);
    p.stance=["sword","ranged","magic","spellsword","support"].includes(sp.stance)?sp.stance:"sword";
    p.cameraMode="third"; // third person only; old first-person saves load in third person
    e.heroSprite.visible=true;
    e.kneeling=false;e.kneelTimer=0;e.foeBackoff=0;
    p.sneaking=Boolean(sp.sneaking);
    e.openWorld.defeated=new Set(Array.isArray(s.defeated)?s.defeated:[]);
    e.openWorld.update(true);
    for(const f of e.foes) {
      if(f.alive && e.openWorld.defeated.has(f.id)) {
        f.alive=false;
        f.sprite.visible=false;
        f.sprite.parent?.remove(f.sprite);
      }
    }
    e.restoreFollowers(s.followers||[]);
    e.restoreFormation(s.formation);
    if(s.interior) e.restoreInterior?.(s.interior, s.followers||[]);
    {
      // Restore which HUD slot was active, matching the saved stance when possible.
      const slots=cleanHudSlots(e.hudSlots);
      let idx=e.activeHudSlot||0;
      if(!Array.isArray(s.hudSlots)) {
        const want={sword:"sword",ranged:"ranged",magic:"magic",spellsword:"spellsword",support:"support"}[p.stance];
        const found=slots.findIndex(id=>abilityStance(id)===want);
        if(found>=0)idx=found;
      }
      e.selectHudSlot(idx,false);
    }
    e.updateStealth();
    e._updateCamera(0);
    e._drawMinimap();
    this._enter();
    e.cb.onHudUpdate?.(e.getHudState());
    this.ctx.toast("Welcome back! World Seed: "+e.openWorld.seed);
  }

  // Persist customization into the selected character, including edits made on the title screen.
  saveHeroAppearance() {
    if (this.save()) return true;
    if (this.activeMain || this.ctx.isKit() || this.e.isKitPlay) return false;
    const s = this.getSave();
    if (!s) return false;
    const updated = { ...s, hero: getHero() };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(updated));
      if (this.readSlots && this.writeSlots) {
        const slots = this.readSlots();
        slots[this.activeSlot()] = updated;
        this.writeSlots(slots);
      }
      this.refreshTitle();
      return true;
    } catch { return false; }
  }

  save(manual=false) {
    const e=this.e;
    if(!this.activeMain || !e.openWorld || e.isKitPlay || this.ctx.isKit())return false;
    const p=e.player;
    const state=getPlayerState(false);
    state.bounty=Math.max(0,safeInt(state.bounty||0));
    const data={
      version:1,
      seed:cleanSeed(e.openWorld.seed),
      player:{
        x:p.x,y:0,z:p.z,yaw:p.yaw,pitch:p.pitch,
        hp:e.kneeling?Math.max(1,Math.round(p.maxHp*0.25)):Math.max(1,p.hp),mp:p.mp,stamina:p.stamina,
        stance:p.stance,cameraMode:"third",sneaking:Boolean(p.sneaking),
      },
      state,
      moods:getAllMoods(),
      hero:getHero(),
      loadout:{...e.loadout},
      hudSlots:[...cleanHudSlots(e.hudSlots)],
      activeHudSlot:e.activeHudSlot||0,
      weaponColors:cleanWeaponColors(e.weaponColors),
      lastWeaponCategory:this.lastWeaponCategory || "melee",
      followers:e.serializeFollowers(),
      formation:e.syncFormation(),
      defeated:[...e.openWorld.defeated],
      interior:e.serializeInterior?.() || null,
      savedAt:Date.now(),
    };
    try {
      localStorage.setItem(SAVE_KEY,JSON.stringify(data));
    } catch {
      if(manual)this.ctx.toast("Could not save progress on this device.");
      return false;
    }
    this.afterSave?.();
    if(manual)this.ctx.toast("Progress saved.");
    return true;
  }

  leaveMain() {
    this.save();
    this.activeMain=false;
    this.reset();
  }

  tick(dt) {
    this.saveTimer+=dt;
    if(this.saveTimer>=5) {
      this.saveTimer=0;
      this.save();
    }
  }

  _buildMenu() {
    const card=document.querySelector(".menu-card");
    const box=el("div","skill-box","","menu-world");
    this.menuSeed=el("div","","World Seed: 12345","menu-seed");
    this.menuBounty=el("div","bounty-badge hidden","","menu-bounty");
    this.menuDiscover=el("div","","","menu-discoveries");
    const row=el("div","two-cols");
    row.append(
      button("Save Progress","btn-gold",()=>{
        if(this.save(true))setText(this.menuSaveStatus,"Progress saved.");
      },"btn-save-progress"),
      button("Formation","btn-wood",()=>this.openFormation(),"btn-menu-formation")
    );
    this.menuSaveStatus=el("div","hidden","","menu-save-status");
    box.append(this.menuSeed,this.menuDiscover,this.menuBounty,row,this.menuSaveStatus);
    card.querySelector(".skill-box").after(box);

    const pack=el("details","skill-box","","menu-pack");
    pack.appendChild(el("summary","","Pack","menu-pack-title"));
    this.packList=el("div","pack-list","","menu-pack-list");
    pack.appendChild(this.packList);
    box.after(pack);

    const arsenal=button("Weapons & Spells","btn-stone",()=>{
      this.previousStance=this.e.player.stance;
      this.openArsenal("all");
    },"btn-menu-arsenal");
    $("btn-menu-customize").after(arsenal);
    const remap=button("Remap HUD","btn-gold",()=>this.openRemap(0),"btn-menu-remap");
    arsenal.after(remap);
  }

  refreshMenu() {
    const e=this.e,st=getPlayerState(e.isKitPlay);
    $("menu-coins").textContent=String(safeInt(st.coins));
    setText(this.menuSeed,e.openWorld?"World Seed: "+cleanSeed(e.openWorld.seed):"Construction Kit Level");
    const count=(st.discovered||[]).length;
    setText(this.menuDiscover,"Landmarks discovered: "+safeInt(count));
    const b=Math.max(0,safeInt(st.bounty||0));
    this.menuBounty.classList.toggle("hidden",b<=0);
    setText(this.menuBounty,"Bounty: "+b+"c");
    $("btn-save-progress").disabled=!e.openWorld || e.isKitPlay;
    this.menuSaveStatus.classList.add("hidden");
    this.refreshRealmMenu?.();

    const pack=st.pack||[];
    setText($("menu-pack-title"),"Pack ("+safeInt(pack.length)+")");
    this.packList.replaceChildren();
    if(!pack.length)this.packList.appendChild(el("div","","Your pack is empty."));
    pack.forEach((it,i)=>{
      const row=el("div","pack-row");
      row.append(el("span","",it.name),button("Sell · "+safeInt(it.value)+" coins","btn-stone",()=>{
        const cur=getPlayerState(e.isKitPlay);
        const [sold]=cur.pack.splice(i,1);
        if(sold)cur.coins=safeInt(cur.coins+safeInt(sold.value));
        savePlayerState(cur,e.isKitPlay);
        audio.playSfx("coin",0.7);
        this.save();
        this.refreshMenu();
        $("menu-pack").open=true;
      }));
      this.packList.appendChild(row);
    });
  }

  _buildTalk() {
    const footer=document.querySelector(".dlg-footer");
    this.followBar=el("div","follow-bar hidden","","follow-bar");
    footer.before(this.followBar);
  }

  refreshTalk() {
    const d=this.ctx.dialogue;
    const n=d?.currentNpc;
    if(!this.followBar)return;
    this.followBar.replaceChildren();
    if(!n){this.followBar.classList.add("hidden");return;}
    const e=this.e;
    const mood=this.ctx.getMood(n);
    const act=(mode,msg)=>{
      if(e.setFollower(n,mode)) {
        d._addLog(n.profile.name,msg);
        d._renderLog();
        audio.playSfx("ui_click",0.7);
      }
      this.refreshTalk();
      this.refreshHud();
    };
    if(n.follow) {
      if(n.follow==="wait")this.followBar.appendChild(button("Follow me!","btn-gold",()=>act("follow","Lead the way, friend!"),"btn-follow"));
      else this.followBar.appendChild(button("Wait here","btn-gold",()=>act("wait","I'll wait here for you."),"btn-wait"));
      this.followBar.appendChild(button("Part ways","btn-stone",()=>act(null,"Farewell, friend. I'll head back home."),"btn-part"));
    } else if(mood>=100) {
      this.followBar.appendChild(button("Follow me!","btn-gold",()=>act("follow","Of course! I'll travel with you."),"btn-follow"));
    }
    this.followBar.classList.toggle("hidden",this.followBar.children.length===0);
  }

  openFormation() {
    const e=this.e;
    if(this.kind!=="formation")this.selected=null;
    this.show("formation","Battle Formation");
    const f=e.syncFormation();
    this.box("Tap a person, then tap another place to move or swap.","info-box");
    this.box("▲ Front of the party","formation-direction");
    const grid=el("div","formation-grid","","formation-grid");
    const rows=["Front","Mid","Back"],cols=["Left","Center","Right"];
    const name=id=>{
      if(id==="hero")return "You";
      const n=e.npcs.find(o=>o.profile.id===id);
      return n?n.profile.name:"Empty";
    };
    const tap=key=>{
      const get=k=>k.reserve!==undefined?f.reserve[k.reserve]:f.slots[k.slot];
      const same=this.selected && JSON.stringify(this.selected)===JSON.stringify(key);
      if(same)this.selected=null;
      else if(!this.selected) {
        if(get(key))this.selected=key;
      } else {
        if(!e.swapFormation(this.selected,key))this.ctx.toast("Choose another place for this companion.");
        this.selected=null;
      }
      audio.playSfx("ui_click",0.5);
      this.openFormation();
    };
    for(let i=0;i<9;i++) {
      const id=f.slots[i];
      const selected=this.selected?.slot===i;
      const b=button("","formation-slot"+(id==="hero"?" hero":id?" companion":" empty")+(selected?" selected":""),
        ()=>tap({slot:i}),"formation-slot-"+i);
      b.setAttribute("aria-pressed",selected?"true":"false");
      b.append(el("small","",rows[Math.floor(i/3)]+" "+cols[i%3]),el("strong","",name(id)));
      if(id && id!=="hero") {
        const n=e.npcs.find(o=>o.profile.id===id);
        if(n?.follow==="wait")b.appendChild(el("small","","Waiting"));
      }
      grid.appendChild(b);
    }
    this.panel.appendChild(grid);

    if(f.reserve.length) {
      const reserve=el("div","formation-reserve","","formation-reserve");
      f.reserve.forEach((id,i)=>{
        reserve.appendChild(button("Reserve: "+name(id),"btn-stone"+(this.selected?.reserve===i?" selected":""),
          ()=>tap({reserve:i}),"formation-reserve-"+i));
      });
      this.panel.appendChild(reserve);
    }

    this.box("Presets · "+(f.preset==="custom"?"Custom":PRESETS[f.preset]?.name || "Custom"),"section-label","formation-current");
    const presets=el("div","four-cols");
    for(const [id,p] of Object.entries(PRESETS)) {
      presets.appendChild(button(p.name,(f.preset===id?"btn-gold":"btn-stone"),()=>{
        e.applyFormationPreset(id);this.selected=null;this.openFormation();
      },"formation-"+id));
    }
    this.panel.appendChild(presets);
    this.box("Spacing","section-label");
    const spacing=el("div","three-cols");
    for(const [id,v] of Object.entries(SPACING)) {
      spacing.appendChild(button(id[0].toUpperCase()+id.slice(1)+" · "+v+"m",
        f.spacing===id?"btn-gold":"btn-stone",()=>{
          e.setFormationSpacing(id);this.openFormation();
        },"spacing-"+id));
    }
    this.panel.appendChild(spacing);
    this.panel.appendChild(button("Done","btn-wood",()=>this.close(),"extra-close"));
  }

  openPickpocket(n) {
    const e=this.e;
    if(!n || !e.player.sneaking)return;
    e.updateStealth();
    this.pickNpc=n;
    this.show("pickpocket","Pickpocket — "+n.profile.name);
    this.pickMessage="";
    this.renderPickpocket();
  }

  renderPickpocket() {
    const e=this.e,n=this.pickNpc;
    while(this.panel.children.length>1)this.panel.lastElementChild.remove();
    this.box("Stealth: "+e.stealth+" · Success chance: "+e.pickChance()+"%","info-box","pick-status");
    const list=el("div","stack","","pick-items");
    e.pocketItems(n).forEach((it,i)=>{
      const b=button("","pick-item",()=>{
        e.updateStealth();
        const result=e.pickpocket(n,i);
        this.pickMessage=result.message;
        if(result.caught) {
          this.ctx.toast(result.message);
          this.close(true);
        } else this.renderPickpocket();
      },"pick-item-"+i);
      b.disabled=Boolean(it.taken);
      b.append(el("span","",it.coins?it.value+" Coins":it.name),
        el("strong","",it.taken?"Taken":e.pickChance()+"%"));
      list.appendChild(b);
    });
    this.panel.appendChild(list);
    if(this.pickMessage)this.box(this.pickMessage,"info-box","pick-message");
    this.panel.appendChild(button("Close","btn-wood",()=>this.close(),"extra-close"));
  }

  openGuard(g) {
    const e=this.e;
    const b=Math.max(0,safeInt(getPlayerState(e.isKitPlay).bounty||0));
    if(b<=0)return false;
    if(this.kind)return true;
    if(this.ctx.dialogue.mode!=="closed")this.ctx.dialogue.close();
    this.show("guard","Guard Confrontation");
    this.box(g.profile.name+': "Stop! You have a bounty of '+b+' coins. How will you settle this?"');
    const st=getPlayerState(e.isKitPlay);
    this.box("Bounty: "+b+"c · Your coins: "+safeInt(st.coins)+"c");
    const pay=button("Pay Bounty ("+b+"c)","btn-gold",()=>{
      if(e.resolveBounty("pay"))this.close(true);
    },"btn-pay-bounty");
    pay.disabled=st.coins<b;
    this.panel.appendChild(pay);
    if(st.coins<b)this.box("Paying this bounty requires "+b+" coins.");
    this.panel.appendChild(button("Serve Time","btn-wood",()=>{
      e.resolveBounty("serve");this.close(true);
    },"btn-serve-time"));
    this.panel.appendChild(button("Resist & Run","btn-stone",()=>{
      e.resolveBounty("run");this.close(true);
    },"btn-resist"));
    return true;
  }
}
Object.assign(AdventureUI.prototype, ronanUIMethods, realmUIMethods);
void storageSet;
