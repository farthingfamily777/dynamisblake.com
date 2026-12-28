// Casa O'Faydin — One Global Morrowind-Style Boxed Talk Window & Oblivion Persuasion Wheel
import { audio } from "./audio.js";
import { drawPortrait, moodLabel } from "./faces.js";
import { getNpcMood, getPlayerState, savePlayerState, setNpcMood } from "./backstories.js";
import { clamp, safeInt, safeText } from "./utils.js";

const WHEEL_ACTIONS = [
  { id: "admire", label: "Admire", color: "#4e9a51" },
  { id: "joke", label: "Joke", color: "#d49b2a" },
  { id: "boast", label: "Boast", color: "#4a78b8" },
  { id: "coerce", label: "Coerce", color: "#c24b3d" },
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

    drawPortrait(this.dom.portraitCanvas, p.seed, mood, p.look || null);

    // Sync wheel header too
    this.dom.wheelNpcName.textContent = safeText(p.name);
    this.dom.wheelMoodText.textContent = `${lbl} · Mood ${mood}/100`;
    this.dom.wheelMoodFill.style.width = `${mood}%`;
    this.dom.wheelMoodFill.style.background = this.dom.moodFill.style.background;
    drawPortrait(this.dom.wheelPortraitCanvas, p.seed, mood, p.look || null);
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
    this.cb.onRenderTalk?.();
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
      if (!this.isKitPlay) window.__CASA__?.engine?.addReputation?.(2);
      st.coins = safeInt(st.coins + p.favor.coins);
      st.xp = safeInt(st.xp + p.favor.xp);
      savePlayerState(st, this.isKitPlay);

      const newMood = setNpcMood(p.id, getNpcMood(p.id, p.baseMood, this.isKitPlay) + 12, this.isKitPlay);
      this.cb.onMoodChanged?.(p.id, newMood);
      this._renderHeader();
      this.cb.onRenderTalk?.();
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
    this.wheel.feedback = "Tap Admire, Joke, Coerce, or Boast on the wheel.";
    this.wheel.animate = false;

    this.dom.talkPanel.classList.add("hidden");
    this.dom.wheelPanel.classList.remove("hidden");
    this._renderHeader();
    this._renderWheel();
  }

  rotateWheel() {
    if (this.wheel.rotatedThisRound) return;
    audio.playSfx("dice_roll", 0.85);
    this._turnWheel();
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
    this._turnWheel();

    const reaction =
      pref === 2 ? "loved" : pref === 1 ? "liked" : pref === -1 ? "disliked" : "really disliked";
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    this.wheel.feedback = p.name + " " + reaction + " " + WHEEL_ACTIONS[idx].label + ". Mood " + sign + " (" + newMood + "/100).";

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


  // Admire: top; Joke: right; Boast: bottom; Coerce: left.
  _turnWheel() {
    const s = this.wheel.sizes;
    this.wheel.sizes = [s[3], s[0], s[1], s[2]];
    this.wheel.animate = true;
  }

  _previewWedge(actionId) {
    if (!this.currentNpc || this.mode !== "wheel") return;
    const p = this.currentNpc.profile;
    const svg = this.dom.wheelSvg;
    for (const g of svg.querySelectorAll(".wheel-quadrant")) {
      g.classList.toggle("preview", g.dataset.action === actionId);
    }
    const cue = document.getElementById("wheel-cue");
    if (!actionId) {
      this._renderHeader();
      if (cue) cue.textContent = "Tap a part of the wheel. Smiles mean they like it; frowns mean they don't.";
      return;
    }
    const idx = WHEEL_ACTIONS.findIndex(a => a.id === actionId);
    const pref = p.prefs[actionId];
    const liked = pref > 0;
    drawPortrait(this.dom.wheelPortraitCanvas, p.seed, liked ? 100 : 0);
    const delta = this.wheel.sizes[idx] * pref * 2;
    if (cue) {
      cue.textContent = p.name + (pref === 2 ? " loves " : liked ? " likes " : " dislikes ") +
        WHEEL_ACTIONS[idx].label + " (" + (delta > 0 ? "+" : "") + delta + " mood).";
    }
  }

  _renderWheel() {
    if (!this.currentNpc) return;
    const p = this.currentNpc.profile;
    const st = getPlayerState(this.isKitPlay);
    const mood = getNpcMood(p.id, p.baseMood, this.isKitPlay);

    this.dom.wheelRound.textContent =
      this.wheel.round <= this.wheel.maxRounds
        ? "Round " + this.wheel.round + " / " + this.wheel.maxRounds
        : "Persuasion Complete";
    this.dom.wheelFeedback.textContent = safeText(this.wheel.feedback);
    this.dom.btnRotate.disabled = this.wheel.rotatedThisRound || this.wheel.round > this.wheel.maxRounds;
    this.dom.btnBribe.textContent = "Bribe (10c)";
    const coins = document.getElementById("wheel-coins");
    if (coins) coins.textContent = "Bribe: 10 coins for +8 mood. You have " + st.coins + " coins.";

    const svg = this.dom.wheelSvg;
    svg.innerHTML = "";
    const NS = "http://www.w3.org/2000/svg";
    const add = (parent, tag, attrs, text) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      if (text !== undefined) e.textContent = text;
      parent.appendChild(e);
      return e;
    };
    const cx = 240, cy = 205;
    const pt = (r, deg) => {
      const a = deg * Math.PI / 180;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    const sector = (r0, r1, a0, a1) => {
      const [x0,y0] = pt(r1,a0), [x1,y1] = pt(r1,a1);
      const [x2,y2] = pt(r0,a1), [x3,y3] = pt(r0,a0);
      return "M " + x0 + " " + y0 + " A " + r1 + " " + r1 + " 0 0 1 " + x1 + " " + y1 +
        " L " + x2 + " " + y2 + " A " + r0 + " " + r0 + " 0 0 0 " + x3 + " " + y3 + " Z";
    };

    add(svg,"circle",{cx,cy,r:158,fill:"#30251b",stroke:"#8c6528","stroke-width":3});
    add(svg,"circle",{cx,cy,r:151,fill:"none",stroke:"#e2b957","stroke-width":12});
    add(svg,"circle",{cx,cy,r:143,fill:"#3b2d20",stroke:"#6e4c20","stroke-width":3});
    for (const a of [-135,-45,45,135]) {
      const [x0,y0]=pt(150,a-7), [x1,y1]=pt(174,a), [x2,y2]=pt(150,a+7);
      add(svg,"path",{d:"M "+x0+" "+y0+" L "+x1+" "+y1+" L "+x2+" "+y2+" Z",
        fill:"#d9ad4d",stroke:"#6e4c20","stroke-width":2});
    }

    const angles = [[-135,-45],[ -45,45],[45,135],[135,225]];
    const labels = [
      {x:240,y:30}, {x:438,y:205}, {x:240,y:382}, {x:43,y:205}
    ];
    const wedges = add(svg,"g",{class:this.wheel.animate ? "wheel-wedges turning" : "wheel-wedges"});
    this.wheel.animate = false;

    WHEEL_ACTIONS.forEach((act,i) => {
      const [a0,a1] = angles[i];
      const size = this.wheel.sizes[i];
      const used = this.wheel.used.has(act.id);
      const disabled = used || this.wheel.round > this.wheel.maxRounds;
      for (let b=0;b<4;b++) {
        const r0=30+b*27, r1=r0+23;
        const filled=b<size;
        add(wedges,"path",{
          d:sector(r0,r1,a0+2,a1-2),
          fill:filled ? (used ? "#756b5b" : ["#f6d875","#efc653","#e5b13d","#d99c2e"][b]) : "#49392a",
          stroke:filled ? (used ? "#51483c" : "#ffe9a3") : "#554331",
          "stroke-width":1.5,
          "pointer-events":"none"
        });
      }
    });

    WHEEL_ACTIONS.forEach((act,i) => {
      const [a0,a1]=angles[i];
      const used=this.wheel.used.has(act.id);
      const disabled=used || this.wheel.round>this.wheel.maxRounds;
      const pref=p.prefs[act.id];
      const liked=pref>0;
      const g=add(svg,"g",{
        class:"wheel-quadrant "+(liked?"likes":"dislikes")+(disabled?" used":""),
        id:"wheel-q-"+act.id,
        "data-action":act.id,
        "data-size":this.wheel.sizes[i],
        role:"button",
        tabindex:disabled?"-1":"0",
        "aria-disabled":disabled?"true":"false",
        "aria-label":act.label+", "+this.wheel.sizes[i]+" of 4, "+(liked?"likes":"dislikes")+(used?", already used":"")
      });
      add(g,"path",{class:"wheel-hit",d:sector(25,158,a0,a1)});
      const [x,y]=pt(151,a0);
      add(svg,"line",{x1:pt(25,a0)[0],y1:pt(25,a0)[1],x2:x,y2:y,stroke:"#e2b957","stroke-width":3,"pointer-events":"none"});

      // Small expression badge near the outer edge of the quadrant.
      const [bx,by]=pt(126,(a0+a1)/2);
      add(g,"circle",{cx:bx,cy:by,r:13,fill:used?"#5b5349":liked?"#d8efb5":"#f3c4b5",stroke:"#2b1d12","stroke-width":2,"pointer-events":"none"});
      if(used) {
        add(g,"path",{d:"M "+(bx-5)+" "+by+" l 4 4 l 7 -8",fill:"none",stroke:"#eee3c8","stroke-width":2.5,"pointer-events":"none"});
      } else {
        add(g,"circle",{cx:bx-4,cy:by-3,r:1.7,fill:"#2b1d12","pointer-events":"none"});
        add(g,"circle",{cx:bx+4,cy:by-3,r:1.7,fill:"#2b1d12","pointer-events":"none"});
        add(g,"path",{
          d:liked ? "M "+(bx-6)+" "+(by+2)+" Q "+bx+" "+(by+10)+" "+(bx+6)+" "+(by+2)
                  : "M "+(bx-6)+" "+(by+7)+" Q "+bx+" "+(by-1)+" "+(bx+6)+" "+(by+7),
          fill:"none",stroke:"#2b1d12","stroke-width":2,"pointer-events":"none"
        });
      }

      const lab=labels[i];
      const width=act.label.length*11+18;
      add(g,"rect",{class:"wheel-label-bg",x:lab.x-width/2,y:lab.y-17,width,height:34,rx:5,
        fill:used?"#51483d":"#3b2b1b",stroke:used?"#756956":"#e2b957","stroke-width":2});
      add(g,"text",{x:lab.x,y:lab.y+1,class:"wheel-label","text-anchor":"middle","dominant-baseline":"middle",
        fill:used?"#c4b8a5":"#ffe9a8"},act.label);

      g.addEventListener("click",()=>{ if(!disabled)this.pickWedge(act.id); });
      g.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse" && !disabled)this._previewWedge(act.id); });
      g.addEventListener("pointerleave",e=>{ if(e.pointerType==="mouse")this._previewWedge(null); });
      g.addEventListener("focus",()=>{ if(!disabled)this._previewWedge(act.id); });
      g.addEventListener("blur",()=>this._previewWedge(null));
      g.addEventListener("keydown",e=>{
        if((e.key==="Enter" || e.key===" ") && !disabled){e.preventDefault();this.pickWedge(act.id);}
      });
    });

    add(svg,"circle",{cx,cy,r:27,fill:"#2b2118",stroke:"#e2b957","stroke-width":4,"pointer-events":"none"});
    add(svg,"text",{x:cx,y:cy+1,class:"wheel-center","text-anchor":"middle","dominant-baseline":"middle",
      fill:"#fff3ce","pointer-events":"none"},String(mood));
    const cue=document.getElementById("wheel-cue");
    if(cue)cue.textContent="Tap a part of the wheel. Smiles mean they like it; frowns mean they don't.";
  }
}
