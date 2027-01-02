// Casa O'Faydin — 2.5D Pixel-Art Raycaster, Doom-Style Aiming, Morrowind Talk & Family HUD
(function () {
  const { safeNum, clamp, AudioMgr } = window.CasaUtils;
  const Faces = window.CasaFaces;
  const World = window.CasaWorld;

  const HERO_NAMES = {
    mage: "Pip the Star Mage",
    thief: "Kip the Nimble Scout",
    warrior: "Rowan the Kind Knight",
  };

  const state = {
    started: false,
    hero: {
      cls: "mage",
      skin: 0,
      hair: 2,
      hat: 2,
      outfit: 1,
      eyes: 0,
    },
    player: {
      x: 6.5,
      y: 7.0,
      angle: 0.0,
      hearts: 5,
      maxHearts: 5,
      coins: 25,
      speedBonus: 0,
      stepDist: 0,
      bobPhase: 0,
      invulnTimer: 0,
    },
    inventory: {
      berry: 0,
      log: 0,
      ribbon: 0,
    },
    stats: {
      foesZapped: 0,
      stepsTaken: 0,
      talkedCount: 0,
    },
    lightMode: "day",
    tutorialStep: 1,
    tutorialHidden: false,
    activeNpcId: null,
    activeTopic: "quest",
    npcs: World.createInitialNPCs(),
    pickups: World.createInitialPickups(),
    props: World.createInitialProps(),
    foes: World.createInitialFoes(),
    particles: [],
    floatingTexts: [],
    zapCooldown: 0,
    muzzleFlash: 0,
    toastTimer: 0,
    hold: { forward: false, back: false, left: false, right: false },
    keys: {},
    targetNpc: null,
    targetFoe: null,
    lastZone: "",
  };

  const wallTextures = World.createWallTextures();
  const spriteCache = {
    npcs: {},
    foes: {
      sparkbug: Faces.createFoeSprite("sparkbug"),
      beetle: Faces.createFoeSprite("beetle"),
    },
    props: {
      berry: Faces.createPropSprite("berry"),
      log: Faces.createPropSprite("log"),
      ribbon: Faces.createPropSprite("ribbon"),
      lantern: Faces.createPropSprite("lantern"),
      fountain: Faces.createPropSprite("fountain"),
    },
  };

  function getNpcMood(disp) {
    if (disp >= 70) return "happy";
    if (disp < 35) return "grumpy";
    return "neutral";
  }

  function refreshNpcSprite(npc) {
    spriteCache.npcs[npc.id] = Faces.createCharacterSprite(npc.face, getNpcMood(npc.disposition));
  }
  state.npcs.forEach(refreshNpcSprite);

  // DOM References
  const elTitleScreen = document.getElementById("title-screen");
  const elGameScreen = document.getElementById("game-screen");
  const heroPreviewCanvas = document.getElementById("hero-preview-canvas");
  const heroPreviewCtx = heroPreviewCanvas.getContext("2d");
  const elHeroName = document.getElementById("hero-name-display");

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const minimapCanvas = document.getElementById("minimap-canvas");
  const miniCtx = minimapCanvas.getContext("2d");

  const elHearts = document.getElementById("hud-hearts");
  const elCoins = document.getElementById("hud-coins");
  const elZone = document.getElementById("hud-zone");
  const elQuestBadge = document.getElementById("quest-badge");
  const elTargetPrompt = document.getElementById("target-prompt");
  const elToast = document.getElementById("toast-box");
  const elTutorialBar = document.getElementById("tutorial-bar");
  const elTutorialStepBadge = document.getElementById("tutorial-step-badge");
  const elTutorialText = document.getElementById("tutorial-text");

  const elTalkModal = document.getElementById("talk-modal");
  const talkPortraitCanvas = document.getElementById("talk-portrait");
  const talkPortraitCtx = talkPortraitCanvas.getContext("2d");
  const elTalkName = document.getElementById("talk-npc-name");
  const elTalkRole = document.getElementById("talk-npc-role");
  const elDispWord = document.getElementById("disp-word");
  const elDispVal = document.getElementById("disp-value");
  const elDispBar = document.getElementById("disp-bar-fill");
  const elTalkSpeech = document.getElementById("talk-speech-text");
  const elQuestActionRow = document.getElementById("quest-action-row");
  const elShopActionRow = document.getElementById("shop-action-row");
  const elTopicShopBtn = document.getElementById("topic-shop-btn");

  const elQuestsModal = document.getElementById("quests-modal");
  const elQuestsList = document.getElementById("quests-list");

  // Title Screen Hero Maker
  function renderHeroPreview() {
    Faces.drawPortrait(heroPreviewCtx, state.hero, 128, "happy");
    elHeroName.textContent = HERO_NAMES[state.hero.cls];
  }
  renderHeroPreview();

  document.querySelectorAll("#class-picker .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#class-picker .pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.hero.cls = btn.dataset.class;
      renderHeroPreview();
    });
  });

  document.getElementById("btn-skin").addEventListener("click", () => {
    state.hero.skin = (state.hero.skin + 1) % Faces.SKINS.length;
    renderHeroPreview();
  });
  document.getElementById("btn-hair").addEventListener("click", () => {
    state.hero.hair = (state.hero.hair + 1) % Faces.HAIRS.length;
    renderHeroPreview();
  });
  document.getElementById("btn-hat").addEventListener("click", () => {
    state.hero.hat = (state.hero.hat + 1) % Faces.HATS.length;
    renderHeroPreview();
  });
  document.getElementById("btn-outfit").addEventListener("click", () => {
    state.hero.outfit = (state.hero.outfit + 1) % Faces.OUTFITS.length;
    renderHeroPreview();
  });
  document.getElementById("btn-random-hero").addEventListener("click", () => {
    state.hero.skin = Math.floor(Math.random() * Faces.SKINS.length);
    state.hero.hair = Math.floor(Math.random() * Faces.HAIRS.length);
    state.hero.hat = Math.floor(Math.random() * Faces.HATS.length);
    state.hero.outfit = Math.floor(Math.random() * Faces.OUTFITS.length);
    state.hero.eyes = Math.floor(Math.random() * Faces.EYES.length);
    renderHeroPreview();
  });

  function toggleBigText() {
    document.body.classList.toggle("big-text");
    const isBig = document.body.classList.contains("big-text");
    document.getElementById("btn-title-bigtext").textContent = isBig ? "Big Text: ON" : "Big Text: OFF";
    document.getElementById("btn-bigtext").classList.toggle("active-toggle", isBig);
  }
  document.getElementById("btn-title-bigtext").addEventListener("click", toggleBigText);
  document.getElementById("btn-bigtext").addEventListener("click", toggleBigText);
  document.getElementById("btn-bigtext").classList.add("active-toggle");

  document.getElementById("btn-start-game").addEventListener("click", () => {
    state.started = true;
    elTitleScreen.classList.remove("active");
    elGameScreen.classList.add("active");
    AudioMgr.unlock();
    AudioMgr.playSfx("chime", 0.5);
    AudioMgr.playMusic("town_day");
    resizeCanvas();
    updateHud();
    showToast("Welcome to Casa O'Faydin! Walk up to Maren to start.");
  });

  function showToast(msg, dur = 3.2) {
    elToast.textContent = msg;
    elToast.classList.remove("hidden");
    state.toastTimer = dur;
  }

  function spawnScreenParticles(x, y, color, count = 10, spread = 80) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * spread;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        size: 4 + Math.random() * 5,
        color,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
      });
    }
  }

  function spawnFloatingText(text, color = "#fff4b8") {
    state.floatingTexts.push({
      text,
      x: canvas.width * 0.5 + (Math.random() - 0.5) * 32,
      y: canvas.height * 0.45,
      vy: -36,
      color,
      life: 1.15,
    });
  }

  function updateTutorial() {
    if (state.tutorialHidden || state.tutorialStep >= 4) {
      elTutorialBar.classList.add("hidden");
      return;
    }
    elTutorialBar.classList.remove("hidden");
    elTutorialStepBadge.textContent = "Tip " + state.tutorialStep + " of 3";
    if (state.tutorialStep === 1) {
      elTutorialText.textContent = "Walk around! Tap the arrows below or use WASD.";
    } else if (state.tutorialStep === 2) {
      elTutorialText.textContent = "Walk near Maren or Nana Bea and tap TALK!";
    } else if (state.tutorialStep === 3) {
      elTutorialText.textContent = "Go east to the Sunny Meadow and tap ZAP on a Spark-Bug!";
    }
  }
  document.getElementById("btn-skip-tutorial").addEventListener("click", () => {
    state.tutorialHidden = true;
    updateTutorial();
  });

  function updateHud() {
    const heartsStr = "❤️".repeat(state.player.hearts) + "🤍".repeat(Math.max(0, state.player.maxHearts - state.player.hearts));
    elHearts.textContent = heartsStr;
    elCoins.textContent = "🪙 " + safeNum(state.player.coins);
    const zone = World.getZoneName(state.player.x, state.player.y);
    elZone.textContent = zone;
    const doneCount = state.npcs.filter((n) => n.quest.state === "done").length;
    elQuestBadge.textContent = safeNum(doneCount) + "/" + safeNum(state.npcs.length);

    if (state.started) {
      if (zone === "Sunny Meadow" || zone === "North Woods") {
        AudioMgr.playMusic("overworld");
      } else if (state.lightMode === "dusk") {
        AudioMgr.playMusic("town_night");
      } else {
        AudioMgr.playMusic("town_day");
      }
    }
  }

  document.getElementById("btn-light").addEventListener("click", () => {
    state.lightMode = state.lightMode === "day" ? "dusk" : "day";
    const btn = document.getElementById("btn-light");
    btn.textContent = state.lightMode === "day" ? "Light: Day" : "Light: Lantern";
    btn.classList.toggle("active-toggle", state.lightMode === "dusk");
    AudioMgr.playSfx("click", 0.45);
    spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.35, "#ffe484", 14, 100);
    updateHud();
  });

  document.getElementById("btn-music").addEventListener("click", () => {
    const on = AudioMgr.toggle();
    document.getElementById("btn-music").textContent = on ? "Music: ON" : "Music: OFF";
  });

  function checkQuestReady(npc) {
    const q = npc.quest;
    if (q.state !== "active") return false;
    if (q.checkReady) return q.checkReady(npc);
    if (q.targetKind) return (state.inventory[q.targetKind] || 0) >= q.targetCount;
    if (q.targetStat) return (state.stats[q.targetStat] || 0) >= q.targetCount;
    return false;
  }

  function openQuestsModal() {
    AudioMgr.playSfx("click", 0.4);
    elQuestsList.innerHTML = "";
    state.npcs.forEach((npc) => {
      const q = npc.quest;
      if (q.state === "active" && checkQuestReady(npc)) q.state = "ready";
      const card = document.createElement("div");
      card.className = "quest-card" + (q.state === "done" ? " done" : "");
      let statusLabel = "Not started";
      if (q.state === "active") statusLabel = "In progress";
      if (q.state === "ready") statusLabel = "Ready! Talk to " + npc.name;
      if (q.state === "done") statusLabel = "Done!";
      let progress = "";
      if (q.state === "active" && q.targetKind) {
        progress = " (" + safeNum(state.inventory[q.targetKind] || 0) + "/" + safeNum(q.targetCount) + ")";
      } else if (q.state === "active" && q.targetStat) {
        progress = " (" + safeNum(state.stats[q.targetStat] || 0) + "/" + safeNum(q.targetCount) + ")";
      } else if (q.state === "active" && q.checkReady) {
        progress = " (Mood " + safeNum(npc.disposition) + "/70)";
      }
      card.innerHTML =
        '<div class="quest-card-head"><span>' + q.title + " (" + npc.name + ")</span><span>" + statusLabel + progress + "</span></div>" +
        '<div class="quest-card-desc">' + q.summary + " · Reward: " + safeNum(q.rewardCoins) + " coins</div>";
      elQuestsList.appendChild(card);
    });
    elQuestsModal.classList.remove("hidden");
  }

  document.getElementById("btn-quests").addEventListener("click", openQuestsModal);
  document.getElementById("btn-close-quests").addEventListener("click", () => {
    elQuestsModal.classList.add("hidden");
  });

  // Morrowind-style Talk & Persuasion Wheel
  function getActiveNpc() {
    return state.npcs.find((n) => n.id === state.activeNpcId) || null;
  }

  function renderTalkHeader(npc) {
    const disp = safeNum(clamp(npc.disposition, 0, 100));
    Faces.drawPortrait(talkPortraitCtx, npc.face, 96, getNpcMood(disp));
    elTalkName.textContent = npc.name;
    elTalkRole.textContent = npc.role;
    elDispVal.textContent = disp + " / 100";
    elDispBar.style.width = disp + "%";
    if (disp >= 70) {
      elDispWord.textContent = "Happy";
      elDispBar.style.backgroundColor = "#2e7d47";
    } else if (disp < 35) {
      elDispWord.textContent = "Grumpy";
      elDispBar.style.backgroundColor = "#c4452b";
    } else {
      elDispWord.textContent = "Neutral";
      elDispBar.style.backgroundColor = "#d99b26";
    }
    elTopicShopBtn.classList.toggle("hidden", !npc.hasShop);
  }

  function renderTalkTopic(npc, topic) {
    state.activeTopic = topic;
    document.querySelectorAll("#talk-topics .topic-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.topic === topic);
    });
    elQuestActionRow.classList.add("hidden");
    elQuestActionRow.innerHTML = "";
    elShopActionRow.classList.add("hidden");
    elShopActionRow.innerHTML = "";

    const q = npc.quest;
    if (q.state === "active" && checkQuestReady(npc)) q.state = "ready";

    if (topic === "quest") {
      if (q.state === "available") {
        elTalkSpeech.textContent = q.offerText;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quest-cta-btn";
        btn.textContent = "Accept Quest: " + q.title;
        btn.addEventListener("click", () => {
          q.state = "active";
          if (checkQuestReady(npc)) q.state = "ready";
          AudioMgr.playSfx("chime", 0.5);
          showToast("Quest started: " + q.title);
          renderTalkTopic(npc, "quest");
          updateHud();
        });
        elQuestActionRow.appendChild(btn);
        elQuestActionRow.classList.remove("hidden");
      } else if (q.state === "active") {
        elTalkSpeech.textContent = q.activeText;
      } else if (q.state === "ready") {
        elTalkSpeech.textContent = q.readyText;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quest-cta-btn";
        btn.textContent = "Complete Quest (+ " + safeNum(q.rewardCoins) + " Coins)";
        btn.addEventListener("click", () => {
          q.state = "done";
          state.player.coins = safeNum(state.player.coins + q.rewardCoins);
          npc.disposition = clamp(npc.disposition + 15, 0, 100);
          refreshNpcSprite(npc);
          AudioMgr.playSfx("fanfare", 0.55);
          spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.45, "#ffd54f", 24, 140);
          spawnFloatingText("+" + safeNum(q.rewardCoins) + " Coins!", "#ffe47a");
          showToast("Quest Complete! +" + safeNum(q.rewardCoins) + " Coins!");
          renderTalkHeader(npc);
          renderTalkTopic(npc, "quest");
          updateHud();
        });
        elQuestActionRow.appendChild(btn);
        elQuestActionRow.classList.remove("hidden");
      } else {
        elTalkSpeech.textContent = q.doneText;
      }
    } else if (topic === "rumor") {
      elTalkSpeech.textContent = npc.rumors[Math.floor(Math.random() * npc.rumors.length)];
    } else if (topic === "about") {
      elTalkSpeech.textContent = npc.about;
    } else if (topic === "shop" && npc.hasShop) {
      elTalkSpeech.textContent = "Take your time, friend! Everything in my basket is made with care.";
      npc.shopItems.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quest-cta-btn";
        btn.textContent = item.name + " (" + safeNum(item.price) + " Coins)";
        btn.addEventListener("click", () => {
          if (state.player.coins < item.price) {
            elTalkSpeech.textContent = "You need " + safeNum(item.price) + " coins for that. Try zapping a Spark-Bug or helping a neighbor!";
            AudioMgr.playSfx("click", 0.4);
            return;
          }
          state.player.coins = safeNum(state.player.coins - item.price);
          if (item.effect === "heal") {
            state.player.hearts = state.player.maxHearts;
            elTalkSpeech.textContent = "Enjoy that warm Honey Bun! Your hearts are all full. Thank you, friend!";
          } else if (item.effect === "speed") {
            state.player.speedBonus = 0.7;
            elTalkSpeech.textContent = "The Pilgrim Star Charm fits you well! You will walk extra lively now. Thank you!";
          }
          AudioMgr.playSfx("coin", 0.55);
          spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.5, "#ffe47a", 16, 110);
          updateHud();
        });
        elShopActionRow.appendChild(btn);
      });
      elShopActionRow.classList.remove("hidden");
    }
  }

  function openTalkModal(npc) {
    state.activeNpcId = npc.id;
    state.stats.talkedCount += 1;
    if (state.tutorialStep === 2) {
      state.tutorialStep = 3;
      updateTutorial();
    }
    AudioMgr.playSfx("click", 0.5);
    spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.48, "#9ef0c2", 14, 90);
    renderTalkHeader(npc);
    elTalkSpeech.textContent = npc.greeting;
    renderTalkTopic(npc, "quest");
    elTalkModal.classList.remove("hidden");
  }

  function closeTalkModal() {
    elTalkModal.classList.add("hidden");
    state.activeNpcId = null;
    AudioMgr.playSfx("click", 0.35);
  }
  document.getElementById("btn-close-talk").addEventListener("click", closeTalkModal);

  document.querySelectorAll("#talk-topics .topic-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const npc = getActiveNpc();
      if (!npc) return;
      AudioMgr.playSfx("click", 0.4);
      renderTalkTopic(npc, btn.dataset.topic);
    });
  });

  const PERSUADE_LINES = {
    admire: [
      "Why thank you! That is so kind of you to notice.",
      "You really know how to brighten a neighbor's day!",
    ],
    joke: [
      "Haha! What did the Spark-Bug say to the lantern? 'You light up my life!'",
      "Heehee, that's a good one! Tell Odin and Fae that joke too!",
    ],
    help: [
      "Offering a helping hand is the true pilgrim way. Thank you!",
      "Many hands make light work in Casa O'Faydin!",
    ],
    song: [
      "What a lovely tune! It reminds me of summer evenings on the pier.",
      "You hum just like the town minstrel! Encore!",
    ],
  };

  document.querySelectorAll("#persuasion-wheel .wheel-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const npc = getActiveNpc();
      if (!npc) return;
      const action = btn.dataset.persuade;
      const gain = npc.likes[action] || 10;
      npc.disposition = clamp(npc.disposition + gain, 0, 100);
      refreshNpcSprite(npc);
      AudioMgr.playSfx("chime", 0.5);
      spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.45, "#a8f5c8", 14, 95);
      const lines = PERSUADE_LINES[action];
      elTalkSpeech.textContent = lines[Math.floor(Math.random() * lines.length)] + " (+" + safeNum(gain) + " Mood)";
      renderTalkHeader(npc);
      if (npc.quest.state === "active" && checkQuestReady(npc)) {
        npc.quest.state = "ready";
        renderTalkTopic(npc, "quest");
      }
    });
  });

  function doTalkAction() {
    if (!state.started || !elTalkModal.classList.contains("hidden")) return;
    if (state.targetNpc) openTalkModal(state.targetNpc);
    else showToast("Walk a little closer to a neighbor to talk!");
  }

  function hasLineOfSight(x0, y0, x1, y1) {
    const steps = 16;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (World.isSolid(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) return false;
    }
    return true;
  }

  function doZapAction() {
    if (!state.started || !elTalkModal.classList.contains("hidden")) return;
    if (state.zapCooldown > 0) return;
    state.zapCooldown = 0.25;
    state.muzzleFlash = 0.14;
    AudioMgr.playSfx("zap", 0.5);
    spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.52, "#7df9ff", 10, 75);

    let bestFoe = null;
    let bestDist = 999;
    const p = state.player;
    for (const foe of state.foes) {
      if (!foe.alive) continue;
      const dx = foe.x - p.x;
      const dy = foe.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8.5) continue;
      let diff = Math.atan2(dy, dx) - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.26 && dist < bestDist && hasLineOfSight(p.x, p.y, foe.x, foe.y)) {
        bestDist = dist;
        bestFoe = foe;
      }
    }

    if (bestFoe) {
      bestFoe.hp -= 1;
      AudioMgr.playSfx("hit", 0.5);
      spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.48, "#ffe47a", 18, 120);
      if (bestFoe.hp <= 0) {
        bestFoe.alive = false;
        bestFoe.respawnTimer = 14;
        state.stats.foesZapped += 1;
        state.player.coins = safeNum(state.player.coins + 5);
        AudioMgr.playSfx("coin", 0.55);
        spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.46, "#ffd54f", 26, 150);
        spawnFloatingText("Puff! +5 Coins", "#ffe47a");
        if (state.tutorialStep === 3) {
          state.tutorialStep = 4;
          updateTutorial();
          showToast("Woohoo! You finished all 3 tips. Explore Casa O'Faydin!");
        }
        updateHud();
      } else {
        spawnFloatingText("Boop!", "#b8f7ff");
      }
    }
  }

  document.getElementById("btn-talk").addEventListener("click", doTalkAction);
  document.getElementById("btn-zap").addEventListener("click", doZapAction);

  document.querySelectorAll("[data-hold]").forEach((btn) => {
    const dir = btn.dataset.hold;
    const start = (e) => {
      e.preventDefault();
      state.hold[dir] = true;
      btn.classList.add("pressed");
    };
    const end = (e) => {
      e.preventDefault();
      state.hold[dir] = false;
      btn.classList.remove("pressed");
    };
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", end);
    btn.addEventListener("pointerleave", end);
    btn.addEventListener("pointercancel", end);
  });

  let dragStartX = null;
  let dragged = false;
  canvas.addEventListener("pointerdown", (e) => { dragStartX = e.clientX; dragged = false; });
  canvas.addEventListener("pointermove", (e) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 4) dragged = true;
    state.player.angle += dx * 0.0055;
    dragStartX = e.clientX;
  });
  canvas.addEventListener("pointerup", () => {
    if (dragStartX !== null && !dragged) doZapAction();
    dragStartX = null;
  });
  canvas.addEventListener("pointercancel", () => { dragStartX = null; });

  window.addEventListener("keydown", (e) => {
    state.keys[e.code] = true;
    if (!state.started) return;
    if (e.code === "KeyE" || e.code === "Enter") {
      if (elTalkModal.classList.contains("hidden")) doTalkAction();
    } else if (e.code === "Space") {
      e.preventDefault();
      doZapAction();
    } else if (e.code === "KeyQ") {
      if (elQuestsModal.classList.contains("hidden")) openQuestsModal();
      else elQuestsModal.classList.add("hidden");
    } else if (e.code === "Escape") {
      closeTalkModal();
      elQuestsModal.classList.add("hidden");
    }
  });
  window.addEventListener("keyup", (e) => { state.keys[e.code] = false; });

  function resizeCanvas() {
    const wrap = document.getElementById("viewport-wrap");
    canvas.width = Math.max(320, Math.min(640, Math.floor(wrap.clientWidth * 0.85)));
    canvas.height = Math.max(200, Math.min(400, Math.floor(wrap.clientHeight * 0.85)));
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener("resize", resizeCanvas);

  function tryMove(nx, ny) {
    const r = 0.28;
    const canX =
      !World.isSolid(Math.floor(nx - r), Math.floor(state.player.y - r)) &&
      !World.isSolid(Math.floor(nx + r), Math.floor(state.player.y - r)) &&
      !World.isSolid(Math.floor(nx - r), Math.floor(state.player.y + r)) &&
      !World.isSolid(Math.floor(nx + r), Math.floor(state.player.y + r));
    if (canX) state.player.x = nx;

    const canY =
      !World.isSolid(Math.floor(state.player.x - r), Math.floor(ny - r)) &&
      !World.isSolid(Math.floor(state.player.x + r), Math.floor(ny - r)) &&
      !World.isSolid(Math.floor(state.player.x - r), Math.floor(ny + r)) &&
      !World.isSolid(Math.floor(state.player.x + r), Math.floor(ny + r));
    if (canY) state.player.y = ny;
  }

  function update(dt) {
    if (!state.started) return;

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) elToast.classList.add("hidden");
    }
    if (state.zapCooldown > 0) state.zapCooldown -= dt;
    if (state.muzzleFlash > 0) state.muzzleFlash -= dt;
    if (state.player.invulnTimer > 0) state.player.invulnTimer -= dt;

    const modalOpen = !elTalkModal.classList.contains("hidden") || !elQuestsModal.classList.contains("hidden");
    if (!modalOpen) {
      const turnSpeed = 2.25;
      const moveSpeed = 3.1 + state.player.speedBonus;
      if (state.hold.left || state.keys["ArrowLeft"] || state.keys["KeyA"]) state.player.angle -= turnSpeed * dt;
      if (state.hold.right || state.keys["ArrowRight"] || state.keys["KeyD"]) state.player.angle += turnSpeed * dt;

      let moveDir = 0;
      if (state.hold.forward || state.keys["ArrowUp"] || state.keys["KeyW"]) moveDir += 1;
      if (state.hold.back || state.keys["ArrowDown"] || state.keys["KeyS"]) moveDir -= 1;

      if (moveDir !== 0) {
        const oldX = state.player.x;
        const oldY = state.player.y;
        tryMove(
          state.player.x + Math.cos(state.player.angle) * moveSpeed * moveDir * dt,
          state.player.y + Math.sin(state.player.angle) * moveSpeed * moveDir * dt
        );
        state.player.stepDist += Math.hypot(state.player.x - oldX, state.player.y - oldY);
        state.player.bobPhase += dt * 9.5;
        if (state.player.stepDist > 0.85) {
          state.player.stepDist = 0;
          state.stats.stepsTaken += 1;
          const z = World.getZoneName(state.player.x, state.player.y);
          AudioMgr.playSfx(z === "Town Square" ? "step_stone" : "step_dirt", 0.35);
          spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.92, "#d8cbb0", 4, 45);
          if (state.tutorialStep === 1 && state.stats.stepsTaken >= 2) {
            state.tutorialStep = 2;
            updateTutorial();
          }
        }
      }
    }

    // Auto-detect zone change for HUD & music
    const zone = World.getZoneName(state.player.x, state.player.y);
    if (zone !== state.lastZone) {
      state.lastZone = zone;
      updateHud();
    }

    if (zone === "Town Square" && state.player.hearts < state.player.maxHearts) {
      state.player.hearts = state.player.maxHearts;
      AudioMgr.playSfx("chime", 0.4);
      updateHud();
    }

    for (const item of state.pickups) {
      if (item.collected) continue;
      if (Math.hypot(item.x - state.player.x, item.y - state.player.y) < 0.85) {
        item.collected = true;
        state.inventory[item.kind] = (state.inventory[item.kind] || 0) + 1;
        state.player.coins = safeNum(state.player.coins + 2);
        AudioMgr.playSfx("coin", 0.55);
        spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.55, "#ffe47a", 16, 110);
        spawnFloatingText("Found " + item.name + "!", "#ffe47a");
        showToast("Picked up " + item.name + "! (+2 Coins)");
        updateHud();
      }
    }

    for (const foe of state.foes) {
      if (!foe.alive) {
        foe.respawnTimer -= dt;
        if (foe.respawnTimer <= 0) {
          foe.alive = true;
          foe.hp = foe.maxHp;
          foe.x = foe.homeX;
          foe.y = foe.homeY;
        }
        continue;
      }
      foe.bob += dt * 4.5;
      const targetX = foe.homeX + Math.cos(foe.bob * 0.35) * 1.1;
      const targetY = foe.homeY + Math.sin(foe.bob * 0.45) * 1.1;
      if (!World.isSolid(Math.floor(targetX), Math.floor(targetY))) {
        foe.x += (targetX - foe.x) * dt * 1.5;
        foe.y += (targetY - foe.y) * dt * 1.5;
      }
      const dist = Math.hypot(foe.x - state.player.x, foe.y - state.player.y);
      if (dist < 0.65 && state.player.invulnTimer <= 0 && !modalOpen) {
        state.player.invulnTimer = 2.0;
        state.player.hearts = Math.max(0, state.player.hearts - 1);
        AudioMgr.playSfx("bug", 0.45);
        spawnScreenParticles(canvas.width * 0.5, canvas.height * 0.5, "#ffab91", 12, 90);
        if (state.player.hearts <= 0) {
          state.player.hearts = state.player.maxHearts;
          state.player.x = 6.5;
          state.player.y = 7.0;
          state.player.angle = 0;
          showToast("You rested by the Town Fountain! All hearts full and 0 coins lost.");
        } else {
          spawnFloatingText("Boop! -1 Heart", "#ffd1b3");
        }
        updateHud();
      }
    }

    state.targetNpc = null;
    let closestNpcDist = 2.6;
    for (const npc of state.npcs) {
      const dist = Math.hypot(npc.x - state.player.x, npc.y - state.player.y);
      if (dist < closestNpcDist) {
        closestNpcDist = dist;
        state.targetNpc = npc;
      }
    }

    state.targetFoe = null;
    for (const foe of state.foes) {
      if (!foe.alive) continue;
      const dx = foe.x - state.player.x;
      const dy = foe.y - state.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8.5) continue;
      let diff = Math.atan2(dy, dx) - state.player.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.22 && hasLineOfSight(state.player.x, state.player.y, foe.x, foe.y)) {
        state.targetFoe = foe;
        break;
      }
    }

    if (state.targetNpc) {
      elTargetPrompt.textContent = "Tap TALK (or E) to chat with " + state.targetNpc.name;
      elTargetPrompt.classList.remove("hidden");
    } else if (state.targetFoe) {
      elTargetPrompt.textContent = "Aimed at " + state.targetFoe.name + " — Tap ZAP (or Space)!";
      elTargetPrompt.classList.remove("hidden");
    } else {
      elTargetPrompt.classList.add("hidden");
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  function render() {
    if (!state.started) return;
    const W = canvas.width;
    const H = canvas.height;
    const halfH = Math.floor(H / 2 + Math.sin(state.player.bobPhase) * 3);
    const isDusk = state.lightMode === "dusk";

    const skyGrad = ctx.createLinearGradient(0, 0, 0, halfH);
    if (isDusk) {
      skyGrad.addColorStop(0, "#1d2d44");
      skyGrad.addColorStop(1, "#4c5f7a");
    } else {
      skyGrad.addColorStop(0, "#63a4d6");
      skyGrad.addColorStop(1, "#b8e0f5");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, halfH);

    const sunScreenX = ((0.6 - state.player.angle) / (Math.PI / 3) + 0.5) * W;
    if (sunScreenX > -40 && sunScreenX < W + 40) {
      ctx.fillStyle = isDusk ? "#f7f3d0" : "#ffe680";
      ctx.fillRect(Math.floor(sunScreenX) - 16, 22, 32, 32);
    }

    const zone = World.getZoneName(state.player.x, state.player.y);
    const floorGrad = ctx.createLinearGradient(0, halfH, 0, H);
    if (zone === "Sunny Meadow") {
      floorGrad.addColorStop(0, isDusk ? "#2c4a30" : "#5a964e");
      floorGrad.addColorStop(1, isDusk ? "#1e3321" : "#44783a");
    } else if (zone === "Sunhaven Pier") {
      floorGrad.addColorStop(0, isDusk ? "#4a3726" : "#9c744c");
      floorGrad.addColorStop(1, isDusk ? "#332519" : "#785738");
    } else if (zone === "North Woods") {
      floorGrad.addColorStop(0, isDusk ? "#2a3b2a" : "#4f7a47");
      floorGrad.addColorStop(1, isDusk ? "#1b261b" : "#3a5c34");
    } else {
      floorGrad.addColorStop(0, isDusk ? "#42413c" : "#9e988a");
      floorGrad.addColorStop(1, isDusk ? "#2b2a27" : "#7a7468");
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, halfH, W, H - halfH);

    const fov = Math.PI / 3;
    const stripW = 2;
    const numRays = Math.ceil(W / stripW);
    const zBuffer = new Float32Array(numRays);
    const p = state.player;

    for (let i = 0; i < numRays; i++) {
      const cameraX = (2 * i) / numRays - 1;
      const rayAngle = p.angle + Math.atan(cameraX * Math.tan(fov / 2));
      const rayDirX = Math.cos(rayAngle);
      const rayDirY = Math.sin(rayAngle);

      let mapX = Math.floor(p.x);
      let mapY = Math.floor(p.y);
      const deltaDistX = Math.abs(1 / (rayDirX || 1e-6));
      const deltaDistY = Math.abs(1 / (rayDirY || 1e-6));

      let stepX, stepY, sideDistX, sideDistY;
      if (rayDirX < 0) { stepX = -1; sideDistX = (p.x - mapX) * deltaDistX; }
      else { stepX = 1; sideDistX = (mapX + 1.0 - p.x) * deltaDistX; }
      if (rayDirY < 0) { stepY = -1; sideDistY = (p.y - mapY) * deltaDistY; }
      else { stepY = 1; sideDistY = (mapY + 1.0 - p.y) * deltaDistY; }

      let hit = 0, side = 0, guard = 0;
      while (hit === 0 && guard < 36) {
        guard++;
        if (sideDistX < sideDistY) { sideDistX += deltaDistX; mapX += stepX; side = 0; }
        else { sideDistY += deltaDistY; mapY += stepY; side = 1; }
        if (World.isSolid(mapX, mapY)) {
          hit = (mapY >= 0 && mapY < World.MAP_H && mapX >= 0 && mapX < World.MAP_W) ? World.MAP[mapY][mapX] : 3;
        }
      }

      const rawDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
      const perpDist = Math.max(0.15, rawDist * Math.cos(rayAngle - p.angle));
      zBuffer[i] = perpDist;

      const lineH = Math.floor(H / perpDist);
      const drawStart = Math.floor(halfH - lineH / 2);
      let wallX = side === 0 ? p.y + rawDist * rayDirY : p.x + rawDist * rayDirX;
      wallX -= Math.floor(wallX);

      const tex = wallTextures[hit] || wallTextures[2];
      const texX = clamp(Math.floor(wallX * 32), 0, 31);
      ctx.drawImage(tex, texX, 0, 1, 32, i * stripW, drawStart, stripW, lineH);

      const shade = clamp((perpDist / (isDusk ? 11 : 18)) + (side === 1 ? 0.12 : 0), 0, 0.62);
      if (shade > 0.03) {
        ctx.fillStyle = isDusk ? "rgba(18, 24, 38," + shade.toFixed(2) + ")" : "rgba(28, 36, 30," + (shade * 0.55).toFixed(2) + ")";
        ctx.fillRect(i * stripW, drawStart, stripW, lineH);
      }
    }

    const billboards = [];
    for (const npc of state.npcs) {
      billboards.push({
        type: "npc", x: npc.x, y: npc.y, img: spriteCache.npcs[npc.id], scale: 0.92, yOffset: 0.05, label: npc.name,
        questMark: npc.quest.state === "available" ? "!" : (npc.quest.state === "ready" || (npc.quest.state === "active" && checkQuestReady(npc)) ? "?" : ""),
      });
    }
    for (const foe of state.foes) {
      if (!foe.alive) continue;
      billboards.push({
        type: "foe", x: foe.x, y: foe.y, img: spriteCache.foes[foe.kind], scale: 0.62, yOffset: -0.05 + Math.sin(foe.bob) * 0.06,
      });
    }
    for (const item of state.pickups) {
      if (item.collected) continue;
      billboards.push({
        type: "pickup", x: item.x, y: item.y, img: spriteCache.props[item.kind], scale: 0.45,
        yOffset: 0.24 + Math.sin(performance.now() * 0.005) * 0.03, glow: "rgba(255,228,122,0.35)",
      });
    }
    for (const prop of state.props) {
      billboards.push({
        type: "prop", x: prop.x, y: prop.y, img: spriteCache.props[prop.kind],
        scale: prop.kind === "fountain" ? 0.95 : 0.85, yOffset: 0.08,
        glow: prop.light ? (isDusk ? "rgba(255,218,120,0.38)" : "rgba(255,232,150,0.16)") : null,
      });
    }

    for (const b of billboards) b.dist = Math.hypot(b.x - p.x, b.y - p.y);
    billboards.sort((a, b) => b.dist - a.dist);

    for (const b of billboards) {
      if (b.dist < 0.3) continue;
      let angle = Math.atan2(b.y - p.y, b.x - p.x) - p.angle;
      while (angle > Math.PI) angle -= Math.PI * 2;
      while (angle < -Math.PI) angle += Math.PI * 2;
      if (Math.abs(angle) > fov * 0.8) continue;

      const perpDist = b.dist * Math.cos(angle);
      if (perpDist < 0.25) continue;

      const screenX = Math.floor((0.5 + Math.tan(angle) / (2 * Math.tan(fov / 2))) * W);
      const sprH = Math.floor((H / perpDist) * b.scale);
      const sprW = Math.floor(sprH * (b.img.width / b.img.height));
      const drawX = Math.floor(screenX - sprW / 2);
      const drawY = Math.floor(halfH - sprH / 2 + (H / perpDist) * b.yOffset);

      const startCol = clamp(Math.floor(drawX / stripW), 0, numRays - 1);
      const endCol = clamp(Math.floor((drawX + sprW) / stripW), 0, numRays - 1);
      let anyVisible = false;
      for (let c = startCol; c <= endCol; c++) {
        if (perpDist < zBuffer[c]) {
          anyVisible = true;
          const sx = Math.floor(((c * stripW - drawX) / sprW) * b.img.width);
          if (sx >= 0 && sx < b.img.width) {
            ctx.drawImage(b.img, sx, 0, 1, b.img.height, c * stripW, drawY, stripW, sprH);
          }
        }
      }

      if (anyVisible) {
        if (b.glow) {
          ctx.save();
          const rad = Math.max(12, sprW * 0.85);
          const grad = ctx.createRadialGradient(screenX, drawY + sprH * 0.35, 2, screenX, drawY + sprH * 0.35, rad);
          grad.addColorStop(0, b.glow);
          grad.addColorStop(1, "rgba(255,220,120,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(screenX - rad, drawY + sprH * 0.35 - rad, rad * 2, rad * 2);
          ctx.restore();
        }
        if (b.type === "npc" && b.dist < 6.5) {
          ctx.font = "bold 13px Trebuchet MS, sans-serif";
          ctx.textAlign = "center";
          const tag = b.questMark ? b.label + " [" + b.questMark + "]" : b.label;
          const tw = ctx.measureText(tag).width + 10;
          ctx.fillStyle = "rgba(250, 243, 224, 0.92)";
          ctx.fillRect(Math.floor(screenX - tw / 2), drawY - 22, Math.floor(tw), 18);
          ctx.strokeStyle = "#7a5c3e";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(Math.floor(screenX - tw / 2), drawY - 22, Math.floor(tw), 18);
          ctx.fillStyle = b.questMark ? "#b23a00" : "#241c15";
          ctx.fillText(tag, screenX, drawY - 9);
        }
      }
    }

    if (isDusk) {
      const lg = ctx.createRadialGradient(W * 0.5, H * 0.6, 15, W * 0.5, H * 0.6, W * 0.55);
      lg.addColorStop(0, "rgba(255, 225, 140, 0.16)");
      lg.addColorStop(1, "rgba(10, 16, 28, 0.25)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);
    }

    if (state.muzzleFlash > 0) {
      ctx.strokeStyle = "#7df9ff";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(W * 0.58, H * 0.92);
      ctx.lineTo(W * 0.5, H * 0.5);
      ctx.stroke();
    }

    const cx = Math.floor(W / 2);
    const cy = Math.floor(H / 2);
    ctx.strokeStyle = state.targetFoe ? "#ffd54f" : (state.targetNpc ? "#80ed99" : "rgba(255,255,255,0.85)");
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy); ctx.lineTo(cx - 3, cy);
    ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 3);
    ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy + 10);
    ctx.stroke();

    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), Math.ceil(pt.size), Math.ceil(pt.size));
    }
    ctx.globalAlpha = 1;

    ctx.font = "bold 18px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    for (const ft of state.floatingTexts) {
      ctx.globalAlpha = clamp(ft.life, 0, 1);
      ctx.fillStyle = "#1f1914";
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    renderMinimap();
  }

  function renderMinimap() {
    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;
    const cellW = mw / World.MAP_W;
    const cellH = mh / World.MAP_H;
    miniCtx.clearRect(0, 0, mw, mh);
    for (let y = 0; y < World.MAP_H; y++) {
      for (let x = 0; x < World.MAP_W; x++) {
        const t = World.MAP[y][x];
        if (t === 0) miniCtx.fillStyle = "#c2b9a5";
        else if (t === 7) miniCtx.fillStyle = "#6ca85b";
        else if (t === 8) miniCtx.fillStyle = "#4d8045";
        else if (t === 9) miniCtx.fillStyle = "#a37b51";
        else if (t === 4) miniCtx.fillStyle = "#3a7ca5";
        else if (t === 3) miniCtx.fillStyle = "#264730";
        else miniCtx.fillStyle = "#6e563f";
        miniCtx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
    miniCtx.fillStyle = "#ffe066";
    for (const npc of state.npcs) miniCtx.fillRect(npc.x * cellW - 2, npc.y * cellH - 2, 4, 4);
    miniCtx.fillStyle = "#ff785a";
    for (const foe of state.foes) {
      if (foe.alive) miniCtx.fillRect(foe.x * cellW - 2, foe.y * cellH - 2, 4, 4);
    }
    const px = state.player.x * cellW;
    const py = state.player.y * cellH;
    miniCtx.fillStyle = "#ffffff";
    miniCtx.beginPath();
    miniCtx.arc(px, py, 3, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.strokeStyle = "#b23a00";
    miniCtx.lineWidth = 2;
    miniCtx.beginPath();
    miniCtx.moveTo(px, py);
    miniCtx.lineTo(px + Math.cos(state.player.angle) * 7, py + Math.sin(state.player.angle) * 7);
    miniCtx.stroke();
  }

  window.__CASA_STATE__ = state;
  window.__CASA_API__ = { openTalkModal, doZapAction, doTalkAction, openQuestsModal };

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
