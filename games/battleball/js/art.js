/* Battleball art helpers. Only files listed in the generated manifest are loaded. */
(function (global) {
  'use strict';
  const M = global.BATTLEBALL_ASSETS || { teams: {}, league: {} };
  const images = new Map();
  const failed = new Set();
  const listeners = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function team(id) { return (M.teams && M.teams[id]) || {}; }
  function league(key) {
    const p = M.league && M.league[key];
    return p && !failed.has(p) ? p : '';
  }
  function idOf(t) { return t && typeof t === 'object' ? (t.id || t.teamId) : t; }
  function findTeam(t) {
    if (t && typeof t === 'object') return t;
    const d = global.LEAGUE_DATA;
    return d && d.teams.find(x => x.id === t || x.abbr === t);
  }
  function block(t, cls) {
    t = findTeam(t);
    const color = t && /^#[0-9a-f]{3,8}$/i.test(t.primary || '') ? t.primary : '#536071';
    return '<span class="art-block ' + esc(cls || '') + '" style="background:' + color + '" aria-hidden="true"></span>';
  }
  function crest(t, cls = '') {
    const info = findTeam(t);
    if (!info) return '';
    const a = team(idOf(info));
    const candidates = cls.includes('large') ? [a.crest256, a.crest64] : [a.crest64, a.crest256];
    const src = candidates.find(p => p && !failed.has(p));
    if (!src) return block(info, cls);
    return '<img class="pixel-art team-crest ' + esc(cls) + '" src="' + esc(src) + '" alt="" data-fallback="' + esc(block(info, cls)) + '" onerror="window.BattleArt.imageError(this)">';
  }
  function label(id, cls = '') {
    const t = findTeam(id);
    return t ? '<span class="art-label">' + crest(t, cls) + esc(t.abbr || id) + '</span>' : esc(id);
  }
  function slug(s) {
    return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function aliases(name) {
    const n = String(name || '');
    const out = [slug(n)];
    const m = n.match(/["“]([^"”]+)["”]/) || n.match(/(?:^|\s)'([^']+)'(?=\s|$)/);
    if (m) {
      const at = m.index + m[0].lastIndexOf(m[1]);
      const before = n.slice(0, at - 1).trim();
      const after = n.slice(at + m[1].length + 1).trim();
      const nick = m[1].trim();
      out.push(slug(before + ' ' + after), slug(nick + ' ' + after), slug(before + ' ' + nick));
      const first = nick.split(/\s+/)[0];
      if (first !== nick) out.push(slug(first + ' ' + after));
      if (!before && after) {
        const parts = after.split(/\s+/);
        if (parts.length > 1) out.push(slug(nick + ' ' + parts.slice(1).join(' ')));
      }
    }
    return Array.from(new Set(out.filter(Boolean)));
  }
  function card(p, t, isCoach = false) {
    if (!p || !p.name) return '';
    const keys = aliases(p.name);
    const own = idOf(t) || p.teamId;
    const search = id => {
      const cards = team(id).cards || {};
      for (const k of keys) {
        if (Object.prototype.hasOwnProperty.call(cards, k) && !failed.has(cards[k])) return cards[k];
      }
      return '';
    };
    const local = search(own);
    if (local) return local;
    if (isCoach) return '';
    // Keep a known player's portrait if that player moves to another team.
    const d = global.LEAGUE_DATA;
    const known = d && [...(d.legends || []), ...(d.featuredStars || [])].find(x => x.name === p.name && x.teamId !== own);
    if (known) return search(known.teamId);
    if (!own) {
      const matches = Object.keys(M.teams || {}).map(search).filter(Boolean);
      if (matches.length === 1) return matches[0];
    }
    return '';
  }
  function portrait(p, t, fallback, opts = {}) {
    const src = card(p, t, !!opts.isCoach);
    const original = '<img src="' + fallback + '" alt="' + esc(p.name) + '" class="pixel-art" />';
    if (!src) return original;
    return '<img src="' + esc(src) + '" alt="' + esc(p.name) + '" class="pixel-art card-portrait" data-fallback="' + esc(original) + '" onerror="window.BattleArt.imageError(this)" />';
  }
  function imageError(img) {
    const src = img.getAttribute('src');
    if (src) failed.add(src);
    const holder = document.createElement('template');
    holder.innerHTML = img.getAttribute('data-fallback') || '';
    img.replaceWith(holder.content);
  }
  function leagueImage(key, cls, alt) {
    let src = league(key);
    if (!src && key === 'logo256') src = league('logo64');
    if (!src && key === 'logo64') src = league('logo256');
    if (!src) return '';
    return '<img class="pixel-art ' + cls + '" src="' + esc(src) + '" alt="' + esc(alt) + '" data-fallback="" onerror="window.BattleArt.imageError(this)">';
  }
  function load(src) {
    if (!src || typeof Image === 'undefined' || failed.has(src)) return null;
    let img = images.get(src);
    if (!img) {
      img = new Image();
      images.set(src, img);
      img.onload = () => listeners.forEach(fn => fn());
      img.onerror = () => { failed.add(src); listeners.forEach(fn => fn()); };
      img.src = src;
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }
  const icon = league('logo64') || league('logo256');
  const iconLink = document.querySelector('link[rel="icon"]');
  if (icon && iconLink) {
    iconLink.type = 'image/png';
    iconLink.href = icon;
  }
  global.BattleArt = {
    team, league, crest, label, block, slug, aliases, card, portrait,
    imageError, leagueImage, load,
    onLoad(fn) { listeners.push(fn); }
  };
})(window);
