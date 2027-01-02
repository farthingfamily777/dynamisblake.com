// Casa O'Faydin — Utilities & Audio Manager (Farthing Finds Trading Company)
window.CasaUtils = (function () {
  // House rule: never display the forbidden number anywhere (coins, scores, IDs, timers)
  function safeNum(n) {
    let v = Math.round(Number(n) || 0);
    while (String(Math.abs(v)).includes("666")) {
      v += 1;
    }
    return v;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // Audio manager using the existing synthesized .ogg soundtrack and SFX
  const AudioMgr = {
    enabled: true,
    unlocked: false,
    currentTrackName: null,
    currentAudio: null,
    tracks: {},
    sfxCache: {},
    musicList: {
      main_theme: "audio/music/main_theme.ogg",
      town_day: "audio/music/town_day.ogg",
      town_night: "audio/music/town_night.ogg",
      overworld: "audio/music/overworld.ogg",
      combat: "audio/music/combat.ogg",
      tavern: "audio/music/tavern.ogg",
    },
    sfxList: {
      click: "audio/sfx/ui_click.ogg",
      coin: "audio/sfx/coin.ogg",
      step_stone: "audio/sfx/footstep_stone.ogg",
      step_dirt: "audio/sfx/footstep_dirt.ogg",
      zap: "audio/sfx/lux_spell.ogg",
      hit: "audio/sfx/sword_hit.ogg",
      chime: "audio/sfx/fairy_refill_chime.ogg",
      fanfare: "audio/sfx/level_up_fanfare.ogg",
      bug: "audio/sfx/bug_hiss.ogg",
    },

    unlock() {
      this.unlocked = true;
      if (this.enabled && this.currentTrackName && this.currentAudio && this.currentAudio.paused) {
        this.currentAudio.play().catch(() => {});
      }
    },

    playMusic(name) {
      if (!this.musicList[name]) return;
      if (this.currentTrackName === name) {
        if (this.enabled && this.unlocked && this.currentAudio && this.currentAudio.paused) {
          this.currentAudio.play().catch(() => {});
        }
        return;
      }
      if (this.currentAudio) {
        this.currentAudio.pause();
      }
      if (!this.tracks[name]) {
        const a = new Audio(this.musicList[name]);
        a.loop = true;
        a.volume = 0.42;
        this.tracks[name] = a;
      }
      this.currentTrackName = name;
      this.currentAudio = this.tracks[name];
      if (this.enabled && this.unlocked) {
        this.currentAudio.currentTime = 0;
        this.currentAudio.play().catch(() => {});
      }
    },

    playSfx(name, volume = 0.55) {
      if (!this.enabled || !this.unlocked || !this.sfxList[name]) return;
      try {
        const src = this.sfxList[name];
        const a = new Audio(src);
        a.volume = clamp(volume, 0, 1);
        a.play().catch(() => {});
      } catch (_e) {
        // ignore audio errors in headless environments
      }
    },

    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled && this.currentAudio) {
        this.currentAudio.pause();
      } else if (this.enabled && this.currentAudio && this.unlocked) {
        this.currentAudio.play().catch(() => {});
      }
      return this.enabled;
    },
  };

  return { safeNum, clamp, AudioMgr };
})();
