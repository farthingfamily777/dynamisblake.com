// A World of Ronan — Soundtrack & SFX Manager (crossfade + mobile unlock)
import { storageGet, storageSet } from "./utils.js";

const MUSIC_TRACKS = {
  main_theme: "audio/music/main_theme.ogg",
  town_day: "audio/music/town_day.ogg",
  town_night: "audio/music/town_night.ogg",
  overworld: "audio/music/overworld.ogg",
  tavern: "audio/music/tavern.ogg",
  combat: "audio/music/combat.ogg",
  dungeon: "audio/music/dungeon.ogg",
};

const SFX_FILES = {
  sword_swing: "audio/sfx/sword_swing.ogg",
  sword_hit: "audio/sfx/sword_hit.ogg",
  lightning: "audio/sfx/lightning.ogg",
  fairy_health_hum: "audio/sfx/fairy_health_hum.ogg",
  lux_spell: "audio/sfx/lux_spell.ogg",
  jump: "audio/sfx/jump.ogg",
  land: "audio/sfx/land.ogg",
  ui_click: "audio/sfx/ui_click.ogg",
  coin: "audio/sfx/coin.ogg",
  dice_roll: "audio/sfx/dice_roll.ogg",
  level_up_fanfare: "audio/sfx/level_up_fanfare.ogg",
  door_open: "audio/sfx/door_open.ogg",
  door_close: "audio/sfx/door_close.ogg",
  bug_hiss: "audio/sfx/bug_hiss.ogg",
  camera_flip_whoosh: "audio/sfx/camera_flip_whoosh.ogg",
  fairy_refill_chime: "audio/sfx/fairy_refill_chime.ogg",
  footstep_stone: "audio/sfx/footstep_stone.ogg",
  footstep_dirt: "audio/sfx/footstep_dirt.ogg",
};

class AudioManager {
  constructor() {
    this.muted = Boolean(storageGet("casa_remake_muted_v1", false));
    this.unlocked = false;
    this.currentTrack = null;
    this.pendingTrack = "main_theme";
    this.activeEl = null;
    this.fadingEl = null;
    this.musicVol = 0.42;
    this.sfxVol = 0.55;
    this.sfxCache = new Map();
    this._fadeTimer = null;
  }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.pendingTrack && !this.muted) {
      this._startTrack(this.pendingTrack);
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    storageSet("casa_remake_muted_v1", this.muted);
    if (this.muted) {
      if (this.activeEl) this.activeEl.pause();
      if (this.fadingEl) this.fadingEl.pause();
    } else if (this.unlocked) {
      if (this.activeEl && this.currentTrack === this.pendingTrack) {
        this.activeEl.volume = this.musicVol;
        this.activeEl.play().catch(() => {});
      } else if (this.pendingTrack) {
        this._startTrack(this.pendingTrack);
      }
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playMusic(name) {
    if (!MUSIC_TRACKS[name]) return;
    this.pendingTrack = name;
    if (this.currentTrack === name && this.activeEl && !this.activeEl.paused) return;
    if (!this.unlocked || this.muted) return;
    this._startTrack(name);
  }

  _startTrack(name) {
    const src = MUSIC_TRACKS[name];
    if (!src) return;
    if (this.currentTrack === name && this.activeEl) {
      this.activeEl.play().catch(() => {});
      return;
    }
    const nextEl = new Audio(src);
    nextEl.loop = true;
    nextEl.volume = 0;
    nextEl.preload = "auto";

    const prevEl = this.activeEl;
    if (this.fadingEl) {
      this.fadingEl.pause();
      this.fadingEl = null;
    }
    this.fadingEl = prevEl;
    this.activeEl = nextEl;
    this.currentTrack = name;

    nextEl.play().catch(() => {});

    if (this._fadeTimer) clearInterval(this._fadeTimer);
    let step = 0;
    const steps = 16;
    this._fadeTimer = setInterval(() => {
      step++;
      const t = step / steps;
      if (!this.muted && this.activeEl === nextEl) {
        nextEl.volume = Math.min(this.musicVol, this.musicVol * t);
      }
      if (prevEl) {
        prevEl.volume = Math.max(0, this.musicVol * (1 - t));
      }
      if (step >= steps) {
        clearInterval(this._fadeTimer);
        this._fadeTimer = null;
        if (prevEl) {
          prevEl.pause();
          if (this.fadingEl === prevEl) this.fadingEl = null;
        }
      }
    }, 50);
  }

  playSfx(name, volumeScale = 1) {
    if (this.muted || !this.unlocked) return;
    const src = SFX_FILES[name];
    if (!src) return;
    try {
      let cached = this.sfxCache.get(name);
      if (!cached) {
        cached = fetch(src)
          .then(r => {
            if (!r.ok) throw new Error("Sound unavailable: " + src);
            return r.blob();
          })
          .then(blob => URL.createObjectURL(blob));
        this.sfxCache.set(name, cached);
      }
      const requested = performance.now();
      cached.then(url => {
        if (this.muted || performance.now() - requested > 1200) return;
        const inst = new Audio(url);
        inst.volume = Math.min(1, this.sfxVol * volumeScale);
        inst.play().catch(() => {});
      }).catch(() => {
        this.sfxCache.delete(name);
      });
    } catch {
      // ignore playback errors
    }
  }
}

export const audio = new AudioManager();
