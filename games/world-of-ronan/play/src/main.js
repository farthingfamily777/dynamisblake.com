import { drawFirstPerson } from "./fpaint.js";
// A World of Ronan (Later Earth) — Main Entrypoint
import { audio } from "./audio.js";
import { getPlayerState, resetKitPlayState, savePlayerState, getNpcMood, onStateChange } from "./backstories.js";
import { AdventureUI } from "./adventureUI.js";
import { prepareVillage, DEFAULT_SEED } from "./openworld.js";
import { safeText } from "./utils.js";
import { DialogueSystem } from "./dialogue.js";
import { CasaEngine } from "./engine.js";
import { loadFaceAtlases } from "./faces.js";
import { HeroCustomizer } from "./customizer.js";
import { ConstructionKit } from "./kit.js";
import { storageGet, storageSet } from "./utils.js";
import { buildMainLaterEarthWorld } from "./worldData.js";

const $ = (id) => document.getElementById(id);

let bigText = Boolean(storageGet("casa_remake_bigtext_v1", false));
let inKitPlay = false;
let toastTimer = null;
let adventure = null;

function applyBigText() {
  document.body.classList.toggle("big-text", bigText);
  $("btn-title-bigtext").textContent = `Big Text: ${bigText ? "On" : "Off"}`;
  $("btn-hud-bigtext").textContent = bigText ? "Aa+" : "Aa";
}

function applyMuteLabel() {
  $("btn-title-mute").textContent = `Music: ${audio.muted ? "Muted" : "On"}`;
  $("btn-hud-mute").textContent = audio.muted ? "Mute" : "SFX";
}

function showToast(msg) {
  const el = $("hud-toast");
  el.textContent = safeText(msg);
  el.classList.remove("hidden");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
}

async function boot() {
  await loadFaceAtlases();
  applyBigText();
  applyMuteLabel();

  const engine = new CasaEngine($("game-canvas"), $("minimap-canvas"), {
    onHudUpdate: (hud) => {
      $("bar-hp").style.width = `${(hud.hp / hud.maxHp) * 100}%`;
      $("bar-mp").style.width = `${(hud.mp / hud.maxMp) * 100}%`;
      $("bar-st").style.width = `${(hud.stamina / hud.maxStamina) * 100}%`;

      $("btn-hud-cam").textContent = hud.cameraMode === "first" ? "1st" : "3rd";
      const attackLabel = hud.stance === "magic" || hud.stance === "support" ? "Cast" : hud.stance === "ranged" ? "Shoot" : "Strike";
      if ($("btn-attack").textContent !== attackLabel) $("btn-attack").textContent = attackLabel;
      adventure?.refreshHud();

      // Update first-person pixel weapon sprites
      const fpLayer = $("fp-weapon-layer");
      const showFp = engine.running && hud.cameraMode === "first";
      fpLayer.classList.toggle("hidden", !showFp);
      const fpCanvas = $("fp-canvas");
      if (fpCanvas && showFp) {
        const stance = hud.stance || "sword";
        const load = hud.loadout || engine.loadout || {};
        const activeAb = engine.activeAbility;
        let id = load.melee || "sword";
        if (stance === "sword" && ["sword", "axe", "mace", "halberd", "dagger"].includes(activeAb)) id = activeAb;
        else if (stance === "ranged") id = ["bow", "crossbow", "knives", "throwaxe"].includes(activeAb) ? activeAb : (load.ranged || "bow");
        else if (stance === "magic") id = ["fire", "lightning", "ice", "poison"].includes(activeAb) ? activeAb : (load.magic || "fire");
        else if (stance === "spellsword") id = load.melee || "sword";
        else if (stance === "support" || stance === "heal") {
          id = ["heal", "shield", "tornado", "summon", "bonearcher", "wraith", "boneknight", "hymn", "charm", "ward", "dirge"].includes(activeAb)
            ? activeAb : (load.support || "heal");
        }
        const act = engine.fpAction;
        let attack = null;
        if (act) {
          const u = (performance.now() / 1000 - act.start) / act.dur;
          if (u >= 0 && u < 1) attack = u;
        }
        const hero = engine.heroConfig || {};
        drawFirstPerson(fpCanvas.getContext("2d"), {
          stance, id,
          meleeId: load.melee || "sword",
          magicId: load.magic || "fire",
          t: performance.now() / 1000, attack,
          dir: (act && act.dir) || "overhead",
          dirSign: (act && act.dirSign != null) ? act.dirSign : 1,
          walking: Boolean(engine.player.walking),
          skin: hero.skin, sleeve: hero.tunic, armor: hero.armor || "leather",
          colors: engine.weaponColors || null,
        });
      }
    },
    onWeaponAnimate: () => {
      const fp = $("fp-weapon-layer");
      fp.classList.remove("swinging");
      void fp.offsetWidth;
      fp.classList.add("swinging");
      setTimeout(() => fp.classList.remove("swinging"), 150);
    },
    onNearestNpc: (npc) => {
      const btn = $("btn-talk-prompt");
      if (npc) {
        btn.textContent = `Talk to ${npc.profile.name} (E)`;
        btn.classList.remove("hidden");
      } else {
        btn.classList.add("hidden");
      }
    },
    onTalkNpc: (npc) => openDialogue(npc),
    onToast: (msg) => showToast(msg),
    onAdventure: () => adventure?.refreshHud(),
    onTick: (dt) => adventure?.tick(dt),
    onProgress: () => adventure?.save(),
    onGuard: (g) => {
      if (!adventure || adventure.isOpen || dialogue.mode !== "closed" || customizer.isOpen) return;
      adventure.openGuard(g);
    },
  });

  const dialogue = new DialogueSystem(
    {
      overlay: $("dialogue-overlay"),
      talkPanel: $("talk-panel"),
      wheelPanel: $("wheel-panel"),
      portraitCanvas: $("talk-portrait"),
      npcName: $("talk-npc-name"),
      npcTrade: $("talk-npc-trade"),
      moodText: $("talk-mood-text"),
      moodFill: $("talk-mood-fill"),
      logBox: $("talk-log"),
      topicsBox: $("talk-topics"),
      btnPersuade: $("btn-talk-persuade"),
      btnGoodbye: $("btn-talk-goodbye"),
      wheelPortraitCanvas: $("wheel-portrait"),
      wheelNpcName: $("wheel-npc-name"),
      wheelRound: $("wheel-round"),
      wheelMoodText: $("wheel-mood-text"),
      wheelMoodFill: $("wheel-mood-fill"),
      wheelSvg: $("wheel-svg"),
      wheelFeedback: $("wheel-feedback"),
      btnRotate: $("btn-wheel-rotate"),
      btnBribe: $("btn-wheel-bribe"),
      btnWheelBack: $("btn-wheel-back"),
      wheelButtons: {
        admire: $("btn-w-admire"),
        joke: $("btn-w-joke"),
        coerce: $("btn-w-coerce"),
        boast: $("btn-w-boast"),
      },
    },
    {
      onOpen: () => engine.setPaused(true),
      onClose: () => { if (!adventure?.isOpen) engine.setPaused(false); },
      onMoodChanged: (npcId, newMood) => {
        engine.refreshNpcSprite(npcId, newMood);
        adventure?.refreshTalk();
      },
      onRenderTalk: () => adventure?.refreshTalk(),
    }
  );

  const kit = new ConstructionKit(
    {
      overlay: $("kit-overlay"),
      levelNameInput: $("kit-level-name"),
      btnPlayLevel: $("btn-kit-play"),
      btnCloseKit: $("btn-kit-close"),
      btnSave: $("kit-btn-save"),
      btnLoad: $("kit-btn-load"),
      btnNew: $("kit-btn-new"),
      btnSample: $("kit-btn-sample"),
      btnExport: $("kit-btn-export"),
      btnImport: $("kit-btn-import"),
      importInput: $("kit-import-input"),
      paletteBox: $("kit-palette"),
      canvas: $("kit-canvas"),
      statusBox: $("kit-status"),
      toolButtons: {
        place: $("kit-tool-place"),
        move: $("kit-tool-move"),
        rotate: $("kit-tool-rotate"),
        delete: $("kit-tool-delete"),
        edit: $("kit-tool-edit"),
      },
      catButtons: {
        blocks: $("kit-cat-blocks"),
        props: $("kit-cat-props"),
        npcs: $("kit-cat-npcs"),
        foes: $("kit-cat-foes"),
        spawn: $("kit-cat-spawn"),
      },
      npcModal: $("kit-npc-modal"),
      npcNameInput: $("kit-npc-name"),
      npcSeedInput: $("kit-npc-seed"),
      npcTopicTitleInput: $("kit-npc-topic-title"),
      npcTopicTextInput: $("kit-npc-topic-text"),
      npcModalSave: $("kit-npc-save"),
      npcModalCancel: $("kit-npc-cancel"),
    },
    {
      onPlayLevel: (levelSnapshot) => {
        audio.unlock();
        adventure.leaveMain();
        inKitPlay = true;
        resetKitPlayState();
        kit.hide();
        $("title-screen").classList.add("hidden");
        $("hud-layer").classList.remove("hidden");
        $("btn-back-to-editor").classList.remove("hidden");
        engine.loadLevel(levelSnapshot, { isKitPlay: true });
        engine.start();
        engine.setPaused(false);
        audio.playMusic("town_day");
        showToast(`Playing "${levelSnapshot.name}" (press B or tap Back to editor)`);
      },
      onClose: () => {
        kit.hide();
        if (engine.running && engine.isKitPlay) {
          engine.stop();
          $("title-screen").classList.remove("hidden");
          adventure.refreshTitle();
          return;
        }
        if (engine.running && adventure.getSave() && engine.openWorld) {
          adventure.continueGame();
          return;
        }
        if (!engine.running) {
          $("title-screen").classList.remove("hidden");
        } else {
          engine.setPaused(false);
        }
      },
    }
  );

  function openDialogue(npc) {
    if (!npc) return;
    audio.playSfx("ui_click");
    if (npc.guard && (getPlayerState(inKitPlay).bounty || 0) > 0) {
      adventure.openGuard(npc);
      return;
    }
    dialogue.open(npc, inKitPlay);
  }

  function returnToEditor() {
    if (!inKitPlay) return;
    audio.playSfx("ui_click");
    adventure.reset();
    dialogue.close();
    $("menu-overlay").classList.add("hidden");
    $("hud-layer").classList.add("hidden");
    $("fp-weapon-layer").classList.add("hidden");
    $("btn-back-to-editor").classList.add("hidden");
    engine.setPaused(true);
    inKitPlay = false;
    kit.open();
  }

  function openMainWorld(seed = DEFAULT_SEED) {
    adventure.newGame(seed);
  }

  function openPauseMenu() {
    audio.playSfx("ui_click");
    adventure.refreshMenu();
    engine.setPaused(true);
    const st = getPlayerState(inKitPlay);
    $("menu-level").textContent = String(st.level);
    $("menu-xp").textContent = String(st.xp);
    $("menu-coins").textContent = String(st.coins);
    const btn = $("btn-learn-spellsword");
    if (st.spellswordUnlocked) {
      $("menu-spellsword-desc").textContent = "Spellsword is ready! Tap the crossed sword and lightning to wield Sword + Magic together.";
      btn.textContent = "Spellsword Active";
      btn.disabled = true;
    } else {
      $("menu-spellsword-desc").textContent = `Spellsword Skill: Wield Sword & Magic together (Requires 50 XP · You have ${st.xp} XP).`;
      btn.textContent = "Learn Spellsword (50 XP)";
      btn.disabled = st.xp < 50;
    }
    $("menu-overlay").classList.remove("hidden");
  }

  let customizerReturn = null;
  const customizer = new HeroCustomizer({
    getWeaponColors: () => engine.weaponColors || {},
    setWeaponColors: (colors) => {
      engine.weaponColors = colors;
      adventure?.refreshHud();
      adventure?.save();
      engine.renderer.render(engine.scene, engine.camera);
    },
    onRemap: () => {
      if (customizerReturn) $(customizerReturn).classList.remove("hidden");
      customizerReturn = null;
      if (!engine.running) return;
      adventure?.openRemap(0);
    },
    onSave: () => {
      engine.refreshHeroSprite();
      engine.renderer.render(engine.scene, engine.camera);
      adventure?.saveHeroAppearance();
    },
    onClose: () => {
      if (customizerReturn) $(customizerReturn).classList.remove("hidden");
      const backToHud = customizerReturn === "hud-layer";
      customizerReturn = null;
      // Returning straight to play (from the Remap HUD panel) resumes the game.
      if (backToHud && engine.running && !adventure?.isOpen) {
        engine.setPaused(false);
        adventure?.refreshHud();
      }
    },
  });
  function openCustomizer(from) {
    audio.unlock();
    audio.playSfx("ui_click");
    customizerReturn = from;
    $(from).classList.add("hidden");
    if (engine.running) engine.setPaused(true);
    engine.keys.clear();
    engine.setJoystick(0, 0);
    customizer.open();
  }
  $("btn-title-customize").addEventListener("click", () => openCustomizer("title-screen"));
  $("btn-menu-customize").addEventListener("click", () => openCustomizer("menu-overlay"));

  adventure = new AdventureUI({
    engine, dialogue, kit,
    setKit: (v) => { inKitPlay = v; },
    isKit: () => inKitPlay,
    toast: showToast,
    openWeaponColors: () => {
      customizer.pendingTab = "colors";
      openCustomizer("hud-layer");
    },
    getMood: (n) => getNpcMood(n.profile.id, n.profile.baseMood, inKitPlay),
  });
  onStateChange(() => adventure?.save());

  // Title & HUD button wiring
  $("btn-open-kit").addEventListener("click", () => {
    audio.unlock();
    audio.playSfx("ui_click");
    $("title-screen").classList.add("hidden");
    kit.open();
  });
  $("btn-title-bigtext").addEventListener("click", () => {
    bigText = !bigText;
    storageSet("casa_remake_bigtext_v1", bigText);
    applyBigText();
  });
  $("btn-hud-bigtext").addEventListener("click", () => {
    bigText = !bigText;
    storageSet("casa_remake_bigtext_v1", bigText);
    applyBigText();
  });
  $("btn-title-mute").addEventListener("click", () => {
    audio.unlock();
    audio.toggleMute();
    applyMuteLabel();
  });
  $("btn-hud-mute").addEventListener("click", () => {
    audio.unlock();
    audio.toggleMute();
    applyMuteLabel();
  });

  $("btn-hud-menu").addEventListener("click", openPauseMenu);
  $("btn-hud-cam").addEventListener("click", () => engine.toggleCameraMode());
  $("btn-attack").addEventListener("click", () => engine.attackOrCast());
  $("btn-jump").addEventListener("click", () => engine.jump());
  $("btn-talk-prompt").addEventListener("click", () => openDialogue(engine.nearestNpc));
  $("btn-back-to-editor").addEventListener("click", returnToEditor);

  $("btn-menu-resume").addEventListener("click", () => {
    audio.playSfx("ui_click");
    $("menu-overlay").classList.add("hidden");
    engine.setPaused(false);
  });
  $("btn-menu-kit").addEventListener("click", () => {
    audio.playSfx("ui_click");
    adventure.leaveMain();
    $("menu-overlay").classList.add("hidden");
    $("hud-layer").classList.add("hidden");
    $("fp-weapon-layer").classList.add("hidden");
    engine.setPaused(true);
    inKitPlay = false;
    kit.open();
  });
  $("btn-menu-title").addEventListener("click", () => {
    audio.playSfx("ui_click");
    adventure.leaveMain();
    adventure.refreshTitle();
    $("menu-overlay").classList.add("hidden");
    $("hud-layer").classList.add("hidden");
    $("fp-weapon-layer").classList.add("hidden");
    engine.stop();
    inKitPlay = false;
    $("title-screen").classList.remove("hidden");
    audio.playMusic("main_theme");
  });
  $("btn-learn-spellsword").addEventListener("click", () => {
    const st = getPlayerState(inKitPlay);
    if (st.xp >= 50 && !st.spellswordUnlocked) {
      st.spellswordUnlocked = true;
      savePlayerState(st, inKitPlay);
      engine.setStance("spellsword");
      audio.playSfx("level_up_fanfare", 0.9);
      openPauseMenu();
      showToast("Learned Spellsword! Sword & Magic ready together!");
    }
  });

  // B key returns to editor seamlessly during Kit Play
  window.addEventListener("keydown", (e) => {
    if (inKitPlay && e.code === "KeyB" && dialogue.mode === "closed" && !customizer.isOpen && !adventure?.isOpen) {
      returnToEditor();
    }
  });

  // Touch Virtual Joystick
  const joyEl = $("touch-joy");
  const knobEl = $("touch-joy-knob");
  let joyActive = false;
  let joyCenter = { x: 0, y: 0 };
  const maxR = 32;

  joyEl.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    audio.unlock();
    joyActive = true;
    const r = joyEl.getBoundingClientRect();
    joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    joyEl.setPointerCapture?.(e.pointerId);
  });
  joyEl.addEventListener("pointermove", (e) => {
    if (!joyActive) return;
    e.stopPropagation();
    let dx = e.clientX - joyCenter.x;
    let dy = e.clientY - joyCenter.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    engine.setJoystick(dx / maxR, dy / maxR);
  });
  const resetJoy = () => {
    joyActive = false;
    knobEl.style.transform = "translate(0px, 0px)";
    engine.setJoystick(0, 0);
  };
  joyEl.addEventListener("pointerup", resetJoy);
  joyEl.addEventListener("pointercancel", resetJoy);

  // Unlock audio on first user gesture
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener("pointerdown", unlockOnce);
    window.removeEventListener("keydown", unlockOnce);
  };
  window.addEventListener("pointerdown", unlockOnce);
  window.addEventListener("keydown", unlockOnce);

  // Render initial background world behind Title Screen for immediate visual charm!
  engine.loadLevel(prepareVillage(buildMainLaterEarthWorld(), DEFAULT_SEED), { isKitPlay: false });
  engine.renderer.render(engine.scene, engine.camera);
  audio.playMusic("main_theme");

  // Expose clean hooks for automated verification
  window.__CASA__ = {
    engine,
    adventure,
    customizer,
    dialogue,
    kit,
    audio,
    openMainWorld,
    openDialogue,
    returnToEditor,
    setBigText: (flag) => {
      bigText = Boolean(flag);
      applyBigText();
    },
  };
}

boot();

// Make sure the bundled local fonts are ready before canvas labels (compass, map, name tags) draw.
if (document.fonts && document.fonts.load) {
  Promise.all([
    document.fonts.load("700 20px 'Ronan Serif'"),
    document.fonts.load("400 20px 'Ronan Comic'"),
    document.fonts.load("700 20px 'Ronan Display'"),
    document.fonts.load("500 16px 'Ronan Body'"),
  ]).catch(() => {});
}
