// A World of Ronan — Kingdom of Ronan v1 interface: door prompts, place banner, guilds, services
import { audio } from "./audio.js";
import { getPlayerState, savePlayerState } from "./backstories.js";
import { safeInt, safeText } from "./utils.js";
import { COUNCIL_SEATS, GUILDS, KINGDOM } from "./ronan.js";
import { SHOP_GOODS } from "./ronanEngine.js";

const $ = (id) => document.getElementById(id);
function el(tag, cls = "", text = "", id = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== "") e.textContent = safeText(text);
  if (id) e.id = id;
  return e;
}
function button(text, cls, fn, id = "") {
  const b = el("button", cls, text, id);
  b.type = "button";
  b.addEventListener("click", () => { audio.playSfx("ui_click", 0.5); fn(); });
  return b;
}

export const ronanUIMethods = {
  buildRonanUI() {
    const e = this.e;
    const prompts = $("interaction-prompts");
    this.doorBtn = button("Enter", "talk-prompt door-prompt hidden", () => {
      e.useDoor();
      this.refreshHud();
    }, "btn-door");
    prompts.prepend(this.doorBtn);
    this.serviceBtn = button("Trade", "talk-prompt service-prompt hidden", () => this.openService(), "btn-service");
    prompts.appendChild(this.serviceBtn);

    this.placeBanner = el("div", "place-banner hidden", "", "place-banner");
    this.placeTitle = el("strong", "", KINGDOM, "place-kingdom");
    this.placeSub = el("span", "", "", "place-settlement");
    this.placeBanner.append(this.placeTitle, this.placeSub);
    $("hud-layer").appendChild(this.placeBanner);

    const left = $("hud-left-extra");
    this.guildBtn = button("Guilds", "hud-btn", () => this.openGuilds(), "btn-guilds");
    left.appendChild(this.guildBtn);

    const menu = $("btn-menu-customize");
    menu.after(button("Guilds & Contracts", "btn-gold", () => this.openGuilds(), "btn-menu-guilds"));

    e.cb.onDoor = (door) => {
      this.doorBtn.classList.toggle("hidden", !door);
      if (door) this.doorBtn.textContent = door.label + " (E)";
    };

    // Talk prompt: when a door is preferred, E uses the door; the talk button still talks.
    const talk = $("btn-talk-prompt");
    this._talkObserver = new MutationObserver(() => this.refreshDoorPrompt());
    this._talkObserver.observe(talk, { attributes: true, childList: true, characterData: true, subtree: true });
  },

  refreshDoorPrompt() {
    const e = this.e;
    if (!this.doorBtn) return;
    const door = e.nearDoor;
    this.doorBtn.classList.toggle("hidden", !door || !e.running);
    if (door) {
      const preferred = !e.nearestNpc || e._doorPreferred();
      const label = door.label + (preferred ? " (E)" : "");
      if (this.doorBtn.textContent !== label) this.doorBtn.textContent = label;
    }
    const svc = e.interiorService?.();
    const labels = { trade: "Trade with Merchant", bless: "Receive Blessing", rest: "Rest at the Inn", guild: "Guilds & Contracts" };
    this.serviceBtn.classList.toggle("hidden", !svc);
    if (svc && this.serviceBtn.textContent !== labels[svc]) this.serviceBtn.textContent = labels[svc];

    const banner = this.placeBanner;
    const show = Boolean(e.openWorld && !e.isKitPlay && e.running);
    banner.classList.toggle("hidden", !show);
    if (show) {
      const s = e.currentSettlement();
      const sub = s.inside ? s.inside + " · " + s.name : s.name + " · " + s.alignment.label;
      if (this.placeSub.textContent !== sub) this.placeSub.textContent = safeText(sub);
    }
  },

  openService() {
    const e = this.e;
    const svc = e.interiorService();
    if (!svc) return;
    if (svc === "guild") { this.openGuilds(); return; }
    this.show("service", svc === "trade" ? e.interior.name : svc === "rest" ? "Rest at the Inn" : "Ronan Temple Blessing");
    this.serviceMessage = "";
    this.renderService(svc);
  },

  renderService(svc) {
    const e = this.e;
    while (this.panel.children.length > 1) this.panel.lastElementChild.remove();
    const st = getPlayerState(e.isKitPlay);
    if (svc === "trade") {
      this.box("Your coins: " + safeInt(st.coins) + "c. Fair prices for every traveler.", "info-box", "trade-coins");
      const list = el("div", "stack", "", "shop-goods");
      SHOP_GOODS.forEach((g, i) => {
        const b = button("Buy " + g.name + " · " + g.price + " coins", "btn-gold", () => {
          const cur = getPlayerState(e.isKitPlay);
          if (cur.coins < g.price) { this.serviceMessage = "You need " + g.price + " coins for " + g.name + "."; this.renderService(svc); return; }
          cur.coins = safeInt(cur.coins - g.price);
          cur.pack ||= [];
          cur.pack.push({ name: g.name, value: Math.max(1, Math.floor(g.price / 2)) });
          if (g.name === "Healing Tonic") e.player.hp = Math.min(e.player.maxHp, e.player.hp + 30);
          savePlayerState(cur, e.isKitPlay);
          audio.playSfx("coin", 0.7);
          this.serviceMessage = "You bought " + g.name + ". Enjoy it!";
          this.save();
          this.renderService(svc);
        }, "shop-buy-" + i);
        list.appendChild(b);
      });
      this.panel.appendChild(list);
      const pack = st.pack || [];
      if (pack.length) {
        this.box("Sell from your pack", "section-label");
        const sells = el("div", "stack");
        pack.forEach((it, i) => {
          sells.appendChild(button("Sell " + it.name + " · " + safeInt(it.value) + " coins", "btn-stone", () => {
            const cur = getPlayerState(e.isKitPlay);
            const [sold] = cur.pack.splice(i, 1);
            if (sold) cur.coins = safeInt(cur.coins + safeInt(sold.value));
            savePlayerState(cur, e.isKitPlay);
            this.serviceMessage = "Sold " + (sold?.name || "item") + ".";
            this.save();
            this.renderService(svc);
          }));
        });
        this.panel.appendChild(sells);
      }
    } else if (svc === "rest") {
      this.box("A warm bed and a hot meal restore your Health, Magic, and Stamina.", "info-box");
      this.panel.appendChild(button("Rest Until Morning", "btn-gold", () => {
        e.player.hp = e.player.maxHp; e.player.mp = e.player.maxMp; e.player.stamina = e.player.maxStamina;
        audio.playSfx("fairy_refill_chime", 0.7);
        const rumors = [
          "Rumor: The RCC Navy escorted three grain ships past the Bloodmoon coast.",
          "Rumor: House SableWind and House Gratia debated road tolls in the Council.",
          "Rumor: The Ronan Legion drove bandits off the northern road.",
        ];
        this.serviceMessage = "You rested well. HP, MP, and ST are full! " + rumors[Math.floor(Math.random() * rumors.length)];
        this.renderService(svc);
      }, "btn-rest"));
    } else if (svc === "bless") {
      this.box("The priest offers a blessing of the golden flame.", "info-box");
      this.panel.appendChild(button("Receive Blessing", "btn-gold", () => {
        e.player.hp = Math.min(e.player.maxHp, e.player.hp + 40);
        e.player.mp = Math.min(e.player.maxMp, e.player.mp + 40);
        audio.playSfx("fairy_refill_chime", 0.7);
        this.serviceMessage = "The Temple blesses you. Health and Magic restored.";
        this.renderService(svc);
      }, "btn-bless"));
    }
    this.addSurvivalServices?.(svc);
    if (this.serviceMessage) this.box(this.serviceMessage, "info-box", "service-message");
    this.panel.appendChild(button("Close", "btn-wood", () => this.close(), "extra-close"));
  },

  openGuilds(tab = this.guildTab || "guilds") {
    const e = this.e;
    this.guildTab = tab;
    this.show("guilds", "Guilds & Contracts");
    const st = e.guildState();
    const tabs = el("div", "two-cols");
    tabs.append(
      button("Guilds", tab === "guilds" ? "btn-gold" : "btn-stone", () => this.openGuilds("guilds"), "guild-tab-guilds"),
      button("Contracts (" + st.contracts.active.length + ")", tab === "contracts" ? "btn-gold" : "btn-stone", () => this.openGuilds("contracts"), "guild-tab-contracts"),
    );
    this.panel.appendChild(tabs);
    if (this.guildMessage) this.box(this.guildMessage, "info-box", "guild-message");

    if (tab === "guilds") {
      const council = el("div", "skill-box", "", "council-seats");
      council.appendChild(el("div", "section-label", "9-Seat Constitutional Council"));
      COUNCIL_SEATS.forEach((s, i) => council.appendChild(el("div", "council-row", (i + 1) + ". " + s.name + " · " + s.kind)));
      this.panel.appendChild(council);
      for (const [id, g] of Object.entries(GUILDS)) {
        const card = el("div", "guild-card", "", "guild-card-" + id);
        const rank = st.guilds[id] || 0;
        card.appendChild(el("strong", "guild-name", g.name));
        card.appendChild(el("div", "guild-rank", rank ? "Member · Rank: " + g.ranks[rank - 1] : "Not a member yet"));
        card.appendChild(el("div", "guild-about", g.about));
        if (!rank) {
          card.appendChild(button("Join " + g.short, "btn-gold", () => {
            e.joinGuild(id);
            this.guildMessage = "You joined the " + g.name + ". Welcome!";
            this.save();
            this.openGuilds("guilds");
          }, "guild-join-" + id));
        } else if (id !== "legion" || true) {
          card.appendChild(button("View " + g.short + " Contracts", "btn-wood", () => { this.guildFocus = id; this.openGuilds("contracts"); }, "guild-contracts-" + id));
        }
        this.panel.appendChild(card);
      }
    } else {
      if (st.contracts.active.length) {
        this.box("Active Contracts", "section-label");
        for (const c of st.contracts.active) {
          const card = el("div", "guild-card", "", "contract-active-" + c.guild);
          card.appendChild(el("strong", "", c.title));
          card.appendChild(el("div", "", GUILDS[c.guild].short + " · Reward: " + c.reward + " gold · " + (c.progress === "ready" ? "Ready to collect!" : "Marker shown on the map")));
          if (c.progress === "ready") {
            card.appendChild(button("Collect " + c.reward + " Gold", "btn-gold", () => {
              e.completeContract(c.id);
              this.guildMessage = "Reward collected: " + c.reward + " gold.";
              this.save();
              this.openGuilds("contracts");
            }, "contract-collect-" + c.guild));
          }
          this.panel.appendChild(card);
        }
      }
      for (const [id, g] of Object.entries(GUILDS)) {
        if (this.guildFocus && this.guildFocus !== id && false) continue;
        this.box(g.name, "section-label");
        if (!st.guilds[id]) {
          this.panel.appendChild(button("Join " + g.short + " to take contracts", "btn-stone", () => {
            e.joinGuild(id); this.save(); this.openGuilds("contracts");
          }, "contract-join-" + id));
          continue;
        }
        if (st.contracts.active.some((c) => c.guild === id)) {
          this.box("Your " + g.short + " contract is active.", "info-box");
          continue;
        }
        const offers = el("div", "stack", "", "contract-offers-" + id);
        for (const [i, offer] of e.guildOffers(id).entries()) {
          const card = el("div", "guild-card");
          card.appendChild(el("div", "", offer.title));
          card.appendChild(el("div", "", "Reward: " + offer.reward + " gold"));
          card.appendChild(button("Accept Contract", "btn-gold", () => {
            const r = e.acceptContract(offer);
            this.guildMessage = r.message;
            this.save();
            this.openGuilds("contracts");
          }, "contract-accept-" + id + "-" + i));
          offers.appendChild(card);
        }
        this.panel.appendChild(offers);
      }
      if (st.contracts.done.length) this.box("Contracts completed: " + st.contracts.done.length, "info-box", "contracts-done");
    }
    this.panel.appendChild(button("Close", "btn-wood", () => { this.guildMessage = ""; this.close(); }, "extra-close"));
  },
};
