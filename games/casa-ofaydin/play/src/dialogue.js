// Casa O'Faydin — One Global Morrowind-Style Boxed Talk Window & Oblivion Persuasion Wheel
import { audio } from "./audio.js";
import { drawPortrait, moodLabel } from "./faces.js";
import { getNpcMood, getPlayerState, savePlayerState, setNpcMood } from "./backstories.js";
import { clamp, safeInt, safeText } from "./utils.js";

const WHEEL_ACTIONS = [
  { id: "admire", label: "Admire", color: "#4e9a51" },
  { id: "joke", label: "Joke", color: "#d49b2a" },
  { id: "coerce", label: "Coerce", color: "#c24b3d" },
  { id: "boast", label: "Boast", color: "#4a78b8" },
];

export class DialogueSystem {
  constructor(dom, callbacks = {}) {
    this.dom = dom;
    this.cb = callbacks;
    this.currentNpc = null;
    this.isKitPlay = false;
    this.mode = "closed"; // "closed" | "talk" | "wheel"
    this.logEntries = [];

    // Persuasion wheel round state
    this.wheel = {
      round: 1,
      maxRounds: 3,
      sizes: [1, 2, 3, 4], // wedge sizes for [admire, joke, coerce, boast]
      used: new Set(),
      rotatedThisRound: false,
      feedback: "Choose a wedge to shift their mood.",
    };

    this._bindEvents();
  }

  _bindEvents() {
    this.dom.btnPersuade.addEventListener("click", () => {
      audio.playSfx("ui_click");
      this.openWheel();
    });
    this.dom.btnGoodbye.addEventListener("click", () => {
      audio.playSfx("ui_click");
      this.close();
    });
    this.dom.btnWheelBack.addEventListener("click", () => {
      audio.playSfx("ui_click");
      this.showTalkView();
    });
    this.dom.btnRotate.addEventListener("click", () => this.rotateWheel());
    this.dom.btnBribe.addEventListener("click", () => this.offerCoins());

    for (const act of WHEEL_ACTIONS) {
      const btn = this.dom.wheelButtons[act.id];
      btn.addEventListener("click", () => this.pickWedge(act.id));
    }
  }

  open(npc, isKitPlay = false) {
    this.currentNpc = npc;
    this.isKitPlay = isKitPlay;
    this.mode = "talk";
    this.logEntries = [];

    const p = npc.profile;
    const st = getPlayerState(isKitPlay);
    if (!st.talkedTo.includes(p.id)) {
      st.talkedTo.push(p.id);
      // Delivering parcel quest completes when talking to another townsperson
      for (const [otherId, qStatus] of Object.entries(st.quests)) {
        if (otherId !== p.id && qStatus === "active") {
          st.quests[otherId] = "ready";
        }
      }
      savePlayerState(st, isKitPlay);
    }

    const mood = getNpcMood(p.id, p.baseMood, isKitPlay);
    const greeting =
      mood >= 70
        ? `Well met, friend! I am ${p.name}, ${p.trade} here in Later Earth. Ask me about my [background], a [story], [rumors], or a [favor].`
        : mood >= 40
        ? `Hello, traveler. I am ${p.name}, ${p.trade}. You can ask about my [background], local [rumors], a favorite [story], or a [favor].`
        : `Hmph. ${p.name} here. What do you want? We can talk [background] or [rumors], if you make it quick.`;

    this._addLog(p.name, greeting);
    this._renderHeader();
    this._renderTopics();
    this._renderLog();

    this.dom.overlay.classList.remove("hidden");
    this.dom.talkPanel.classList.remove("hidden");
    this.dom.wheelPanel.classList.add("hidden");
    this.cb.onOpen?.();
  }

  showTalkView() {
    this.mode = "talk";
    this._renderHeader();
    this._renderTopics();
    this._renderLog();
    this.dom.talkPanel.classList.remove("hidden");
    this.dom.wheelPanel.classList.add("hidden");
  }

  close() {
    this.mode = "closed";
    this.currentNpc = null;
    this.dom.overlay.classList.add("hidden");
    this.dom.talkPanel.classList.add("hidden");
    this.dom.wheelPanel.classList.add("hidden");
    this.cb.onClose?.();
  }

  _renderHeader() {
    if (!this.currentNpc) return;
    const p = this.currentNpc.profile;
    const mood = getNpcMood(p.id, p.baseMood, this.isKitPlay);
    const lbl = moodLabel(mood);

    this.dom.npcName.textContent = safeText(p.name);
    this.dom.npcTrade.textContent = safeText(p.trade);
    this.dom.moodText.textContent = `${lbl} · Mood ${mood}/100`;
    this.dom.moodFill.style.width = `${mood}%`;
    this.dom.moodFill.style.background =
      mood >= 70 ? "#4caf50" : mood >= 40 ? "#d9a536" : "#d9534f";

    drawPortrait(this.dom.portraitCanvas, p.seed, mood);

    // Sync wheel header too
    this.dom.wheelNpcName.textContent = safeText(p.name);
    this.dom.wheelMoodText.textContent = `${lbl} · Mood ${mood}/100`;
    this.dom.wheelMoodFill.style.width = `${mood}%`;
    this.dom.wheelMoodFill.style.background = this.dom.moodFill.style.background;
    drawPortrait(this.dom.wheelPortraitCanvas, p.seed, mood);
  }

  _addLog(speaker, text) {
    this.logEntries.push({ speaker: safeText(speaker), text: safeText(text) });
  }

  _renderLog() {
    const box = this.dom.logBox;
    box.innerHTML = "";
    for (const entry of this.logEntries) {
      const row = document.createElement("div");
      row.className = "dlg-entry-box";

      const sp = document.createElement("div");
      sp.className = "dlg-speaker";
      sp.textContent = entry.speaker;
      row.appendChild(sp);

      const body = document.createElement("div");
      body.className = "dlg-body";
      // Turn [keyword] tokens into tappable keyword buttons
      const parts = entry.text.split(/(\[[^\]]+\])/g);
      for (const part of parts) {
        if (part.startsWith("[") && part.endsWith("]")) {
          const kw = part.slice(1, -1);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "dlg-keyword";
          btn.textContent = kw;
          btn.addEventListener("click", () => {
            audio.playSfx("ui_click");
            this.selectTopic(kw.toLowerCase());
          });
          body.appendChild(btn);
        } else {
          body.appendChild(document.createTextNode(part));
        }
      }
      row.appendChild(body);
      box.appendChild(row);
    }
    box.scrollTop = box.scrollHeight;
  }

  _renderTopics() {
    if (!this.currentNpc) return;
    const p = this.currentNpc.profile;
    const box = this.dom.topicsBox;
    box.innerHTML = "";

    const topics = [
      { id: "background", label: "Background" },
      { id: "story", label: "Favorite Story" },
      { id: "rumors", label: "Rumors" },
      { id: "favor", label: "Favor Quest" },
      { id: "secret", label: "Little Secret" },
    ];
    for (const ct of p.customTopics || []) {
      if (ct && ct.title) {
        topics.unshift({ id: `custom:${ct.title.toLowerCase()}`, label: safeText(ct.title), custom: ct });
      }
    }

    for (const t of topics) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "topic-btn" + (t.custom ? " topic-custom" : "");
      btn.textContent = t.label;
      btn.addEventListener("click", () => {
        audio.playSfx("ui_click");
        this.selectTopic(t.id, t.custom);
      });
      box.appendChild(btn);
    }
  }

  selectTopic(topicId, customObj = null) {
    if (!this.currentNpc) return;
    const p = this.currentNpc.profile;
    const mood = getNpcMood(p.id, p.baseMood, this.isKitPlay);

    if (customObj) {
      this._addLog(p.name, customObj.text);
      this._renderLog();
      return;
    }
    // Check if keyword matches a custom topic
    const matchCustom = (p.customTopics || []).find(
      (c) => c.title && c.title.toLowerCase() === topicId
    );
    if (matchCustom) {
      this._addLog(p.name, matchCustom.text);
      this._renderLog();
      return;
    }

    if (topicId === "background") {
      this._addLog(
        p.name,
        `I hail from ${p.birthplace}, ${p.family}. Years ago I ${p.pastEvent}. Today I work as ${/^[AEIOU]/i.test(p.trade) ? "an" : "a"} ${p.trade}—I ${p.hope}, though I ${p.fear}.`
      );
    } else if (topicId === "story") {
      this._addLog(
        p.name,
        `One of my favorite true tales is "${p.favoriteStory.title}": ${p.favoriteStory.text}`
      );
    } else if (topicId === "rumors") {
      this._addLog(p.name, p.rumor);
    } else if (topicId === "secret") {
      if (mood >= 70) {
        this._addLog(p.name, `Since we're good friends: ${p.secret}`);
      } else {
        this._addLog(
          p.name,
          `I'd rather know you a bit better first (Mood 70+ unlocks my secret—currently ${mood}/100). Try Persuasion!`
        );
      }
    } else if (topicId === "favor") {
      this._handleFavor(p);
    }
    this._renderLog();
  }

  _handleFavor(p) {
    const st = getPlayerState(this.isKitPlay);
    const status = st.quests[p.id];
    if (status === "done") {
      this._addLog(p.name, "You already helped me with my favor, friend. Thank you again!");
      return;
    }
    if (status === "ready") {
      st.quests[p.id] = "done";
      st.coins = safeInt(st.coins + p.favor.coins);
      st.xp = safeInt(st.xp + p.favor.xp);
      savePlayerState(st, this.isKitPlay);

      const newMood = setNpcMood(p.id, getNpcMood(p.id, p.baseMood, this.isKitPlay) + 12, this.isKitPlay);
      this.cb.onMoodChanged?.(p.id, newMood);
      this._renderHeader();
      audio.playSfx("level_up_fanfare", 0.85);
      this._addLog(
        p.name,
        `${p.favor.doneText} (+${p.favor.coins} coins, +${p.favor.xp} XP, Mood +12)`
      );
      return;
    }
    if (status === "active") {
      this._addLog(p.name, `Still working on "${p.favor.label}"? ${p.favor.ask}`);
      return;
    }
    // Start favor quest
    st.quests[p.id] = "active";
    savePlayerState(st, this.isKitPlay);
    this._addLog(p.name, `Favor — ${p.favor.label}: ${p.favor.ask}`);
  }

  // ============================================================
  // Oblivion-Style Persuasion Wheel
  // ============================================================

  openWheel() {
    if (!this.currentNpc) return;
    this.mode = "wheel";
    this.wheel.round = 1;
    this.wheel.used = new Set();
    this.wheel.rotatedThisRound = false;
    this.wheel.sizes = [1, 2, 3, 4];
    this.wheel.feedback = "Round 1 of 3: Match big wedges to what they like, small wedges to what they dislike.";

    this.dom.talkPanel.classList.add("hidden");
    this.dom.wheelPanel.classList.remove("hidden");
    this._renderHeader();
    this._renderWheel();
  }

  rotateWheel() {
    if (this.wheel.rotatedThisRound) return;
    audio.playSfx("dice_roll", 0.85);
    const s = this.wheel.sizes;
    this.wheel.sizes = [s[3], s[0], s[1], s[2]];
    this.wheel.rotatedThisRound = true;
    this.wheel.feedback = "Rotated the wheel clockwise (once per round).";
    this._renderWheel();
  }

  offerCoins() {
    if (!this.currentNpc) return;
    const p = this.currentNpc.profile;
    const st = getPlayerState(this.isKitPlay);
    const cost = 10;
    if (st.coins < cost) {
      this.wheel.feedback = `You have ${st.coins} coins (10 coins needed to offer a gift).`;
      this._renderWheel();
      return;
    }
    st.coins = safeInt(st.coins - cost);
    savePlayerState(st, this.isKitPlay);
    audio.playSfx("coin", 0.9);

    const oldMood = getNpcMood(p.id, p.baseMood, this.isKitPlay);
    const newMood = setNpcMood(p.id, oldMood + 8, this.isKitPlay);
    this.cb.onMoodChanged?.(p.id, newMood);
    this.wheel.feedback = `Offered 10 coins. ${p.name} accepts the coins. Mood +8 (now ${newMood}/100).`;
    this._renderHeader();
    this._renderWheel();
  }

  pickWedge(actionId) {
    if (!this.currentNpc) return;
    if (this.wheel.used.has(actionId) || this.wheel.round > this.wheel.maxRounds) return;
    const idx = WHEEL_ACTIONS.findIndex((a) => a.id === actionId);
    if (idx < 0) return;

    const p = this.currentNpc.profile;
    const wedgeSize = this.wheel.sizes[idx]; // 1..4
    const pref = p.prefs[actionId] || 1;     // -2, -1, +1, +2
    const delta = safeInt(wedgeSize * pref * 2);

    const oldMood = getNpcMood(p.id, p.baseMood, this.isKitPlay);
    const newMood = setNpcMood(p.id, oldMood + delta, this.isKitPlay);
    this.cb.onMoodChanged?.(p.id, newMood);
    audio.playSfx(delta >= 0 ? "fairy_refill_chime" : "ui_click", 0.8);

    this.wheel.used.add(actionId);
    // Rotate sizes automatically after every pick (Oblivion feel!)
    const s = this.wheel.sizes;
    this.wheel.sizes = [s[3], s[0], s[1], s[2]];

    const reaction =
      pref === 2 ? "loved" : pref === 1 ? "liked" : pref === -1 ? "disliked" : "really disliked";
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    this.wheel.feedback = `${p.name} ${reaction} ${WHEEL_ACTIONS[idx].label} (wedge ${wedgeSize}): Mood ${sign} -> ${newMood}/100.`;

    if (this.wheel.used.size >= 4) {
      this.wheel.round++;
      this.wheel.used.clear();
      this.wheel.rotatedThisRound = false;
      if (this.wheel.round > this.wheel.maxRounds) {
        this.wheel.feedback += " All 3 rounds complete!";
      } else {
        this.wheel.feedback += ` Starting Round ${this.wheel.round} of ${this.wheel.maxRounds}.`;
      }
    }

    this._renderHeader();
    this._renderWheel();
  }

  _renderWheel() {
    if (!this.currentNpc) return;
    const p = this.currentNpc.profile;
    const st = getPlayerState(this.isKitPlay);

    this.dom.wheelRound.textContent =
      this.wheel.round <= this.wheel.maxRounds
        ? `Round ${this.wheel.round} / ${this.wheel.maxRounds}`
        : "Persuasion Complete";
    this.dom.wheelFeedback.textContent = safeText(this.wheel.feedback);
    this.dom.btnRotate.disabled = this.wheel.rotatedThisRound || this.wheel.round > this.wheel.maxRounds;
    this.dom.btnBribe.textContent = `Bribe (10c · You: ${st.coins}c)`;

    // Draw crisp 4-quadrant SVG wheel with sized pie wedges (1..4)
    const svg = this.dom.wheelSvg;
    svg.innerHTML = "";
    const cx = 90;
    const cy = 90;
    const maxR = 76;

    // Outer backing circle
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    bg.setAttribute("cx", cx);
    bg.setAttribute("cy", cy);
    bg.setAttribute("r", maxR + 4);
    bg.setAttribute("fill", "#2a2018");
    bg.setAttribute("stroke", "#d8b464");
    bg.setAttribute("stroke-width", "3");
    svg.appendChild(bg);

    const angles = [
      [-135, -45], // Top: Admire
      [-45, 45],   // Right: Joke
      [45, 135],   // Bottom: Coerce
      [135, 225],  // Left: Boast
    ];

    WHEEL_ACTIONS.forEach((act, i) => {
      const size = this.wheel.sizes[i];
      const used = this.wheel.used.has(act.id);
      const r = (maxR * size) / 4;
      const [a0, a1] = angles[i];
      const rad0 = (a0 * Math.PI) / 180;
      const rad1 = (a1 * Math.PI) / 180;
      const x1 = cx + Math.cos(rad0) * r;
      const y1 = cy + Math.sin(rad0) * r;
      const x2 = cx + Math.cos(rad1) * r;
      const y2 = cy + Math.sin(rad1) * r;

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`);
      path.setAttribute("fill", used ? "#5c5348" : act.color);
      path.setAttribute("stroke", "#1c1510");
      path.setAttribute("stroke-width", "2");
      svg.appendChild(path);

      // Update action button state & wedge indicator
      const btn = this.dom.wheelButtons[act.id];
      btn.disabled = used || this.wheel.round > this.wheel.maxRounds;
      const pref = p.prefs[act.id];
      const hint = pref > 0 ? "+" : "-";
      btn.textContent = `${act.label} [W${size} ${hint}]`;
    });

    // Center hub
    const hub = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    hub.setAttribute("cx", cx);
    hub.setAttribute("cy", cy);
    hub.setAttribute("r", "12");
    hub.setAttribute("fill", "#d8b464");
    hub.setAttribute("stroke", "#1c1510");
    hub.setAttribute("stroke-width", "2");
    svg.appendChild(hub);
  }
}
