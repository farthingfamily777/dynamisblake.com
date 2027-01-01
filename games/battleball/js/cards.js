/* ============================================================================
   BATTLEBALL TRADING CARDS & PROCEDURAL SNES PIXEL-ART PORTRAIT GENERATOR
   Positions: G (Goalie), D (Defender), F (Fielder), W (Wing), S (Striker)
   ============================================================================ */
(function (global) {
  'use strict';

  const POS_NAMES = { G: 'Goalie', D: 'Defender', F: 'Fielder', W: 'Wing', S: 'Striker' };

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0);
  }

  function getRarity(ovr, isHof) {
    if (isHof) return { id: 'mythic', label: 'HOF MYTHIC', color: '#F5C542', bg: 'linear-gradient(135deg,#3b2806,#1a1204,#4a3208)' };
    if (ovr >= 91) return { id: 'diamond', label: 'DIAMOND', color: '#5EEAD4', bg: 'linear-gradient(135deg,#0c2e38,#091926,#134e5e)' };
    if (ovr >= 83) return { id: 'gold', label: 'GOLD', color: '#F2C94C', bg: 'linear-gradient(135deg,#332506,#1a150a,#42310c)' };
    if (ovr >= 75) return { id: 'silver', label: 'SILVER', color: '#CBD5E1', bg: 'linear-gradient(135deg,#1e2530,#11161f,#2d3748)' };
    return { id: 'bronze', label: 'BRONZE', color: '#CD7F32', bg: 'linear-gradient(135deg,#2b180a,#160e08,#3b2210)' };
  }

  const portraitCache = new Map();
  function renderPixelPortrait(seedStr, primary = '#D4AF37', secondary = '#1A202C', isCoach = false, isHof = false) {
    const key = seedStr + '|' + primary + '|' + secondary + '|' + (isCoach ? 1 : 0) + '|' + (isHof ? 1 : 0);
    if (portraitCache.has(key)) return portraitCache.get(key);
    if (typeof document === 'undefined') return '';

    const h = hashStr(seedStr);
    const skins = ['#F5CFA8', '#E6B48A', '#D09567', '#A66E44', '#7C4B2B', '#5A331C'];
    const hairs = ['#1A1614', '#3B2618', '#6B4226', '#B3803C', '#9E3D22', '#C5CBD3', '#2B2B2B'];
    const skin = skins[h % skins.length];
    const hair = isHof ? (h % 3 === 0 ? '#D8DDE6' : hairs[(h >>> 4) % hairs.length]) : hairs[(h >>> 4) % hairs.length];
    const hairStyle = (h >>> 8) % 5;
    const hasBeard = ((h >>> 12) % 3) === 0;
    const hasStache = ((h >>> 14) % 4) === 0;
    const hasEyeBlack = !isCoach && ((h >>> 16) % 3) === 0;

    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const px = (x, y, w, ht, col) => { ctx.fillStyle = col; ctx.fillRect(x * 4, y * 4, w * 4, ht * 4); };

    ctx.fillStyle = isHof ? '#2A1D08' : '#111927';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 16; i += 2) px(i, 0, 1, 16, primary + '22');
    px(0, 12, 16, 4, secondary);

    // Armored pads / jersey
    px(1, 11, 14, 5, primary);
    px(6, 11, 4, 2, secondary);
    px(7, 11, 2, 1, skin);
    if (isCoach) {
      px(5, 11, 1, 5, secondary); px(10, 11, 1, 5, secondary); px(7, 13, 2, 1, '#F2C94C');
    } else {
      px(1, 11, 2, 2, secondary); px(13, 11, 2, 2, secondary); // shoulder armor
      px(6, 13, 4, 2, '#FFFFFF');
    }

    px(6, 9, 4, 2, skin);
    px(4, 3, 8, 7, skin);
    px(5, 10, 6, 1, skin);
    px(3, 5, 1, 2, skin); px(12, 5, 1, 2, skin);

    px(5, 5, 2, 1, '#FFFFFF'); px(9, 5, 2, 1, '#FFFFFF');
    px(6, 5, 1, 1, '#111111'); px(9, 5, 1, 1, '#111111');
    px(5, 4, 2, 1, hair); px(9, 4, 2, 1, hair);
    if (hasEyeBlack) { px(5, 6, 2, 1, '#111111'); px(9, 6, 2, 1, '#111111'); }

    px(6, 8, 4, 1, '#7A3E36');
    if (hasStache) px(6, 7, 4, 1, hair);
    if (hasBeard) { px(4, 8, 1, 2, hair); px(11, 8, 1, 2, hair); px(5, 9, 6, 2, hair); }

    if (isCoach) {
      px(4, 1, 8, 2, primary); px(3, 3, 10, 1, secondary);
    } else if (hairStyle === 0) {
      px(4, 2, 8, 2, hair); px(4, 3, 1, 2, hair); px(11, 3, 1, 2, hair);
    } else if (hairStyle === 1) {
      px(4, 1, 8, 3, hair);
    } else if (hairStyle === 2) {
      px(3, 2, 10, 2, hair); px(3, 4, 1, 3, hair); px(12, 4, 1, 3, hair);
    } else if (hairStyle === 4) {
      px(4, 2, 8, 1, hair); px(4, 3, 8, 1, primary);
    }
    if (isHof) { px(1, 1, 1, 1, '#F5C542'); px(14, 2, 1, 1, '#F5C542'); }

    const url = c.toDataURL();
    portraitCache.set(key, url);
    return url;
  }

  function formatBattleballStats(p) {
    const s = p.seasonStats || {};
    const c = p.careerStats || {};
    if (p.pos === 'G') {
      const sPct = (s.saves + s.ga) ? Math.round((s.saves / (s.saves + s.ga)) * 100) + '%' : '-';
      const cPct = (c.saves + c.ga) ? Math.round((c.saves / (c.saves + c.ga)) * 100) + '%' : '-';
      return [
        ['GAMES', s.games || 0, c.games || 0],
        ['SAVES / GA', (s.saves || 0) + ' / ' + (s.ga || 0), (c.saves || 0) + ' / ' + (c.ga || 0)],
        ['SAVE %', sPct, cPct],
        ['CRUSHES / STL', (s.crushes || 0) + ' / ' + (s.steals || 0), (c.crushes || 0) + ' / ' + (c.steals || 0)]
      ];
    }
    return [
      ['GOALS / AST', (s.goals || 0) + ' / ' + (s.assists || 0), (c.goals || 0) + ' / ' + (c.assists || 0)],
      ['SHOTS / CARRIES', (s.shots || 0) + ' / ' + (s.carries || 0), (c.shots || 0) + ' / ' + (c.carries || 0)],
      ['YARDS', s.yards || 0, c.yards || 0],
      ['CRUSHES / STL', (s.crushes || 0) + ' / ' + (s.steals || 0), (c.crushes || 0) + ' / ' + (c.steals || 0)]
    ];
  }

  function getHeroPortrait(p, team, opts = {}) {
    if (global.BattlePortraits && global.BattlePortraits.renderComicPortraitDataURL) {
      return global.BattlePortraits.renderComicPortraitDataURL(p, team, opts);
    }
    return renderPixelPortrait((p.id || p.name), team ? team.primary : '#D4AF37', team ? team.secondary : '#1E293B', !!opts.isCoach, !!opts.isHof);
  }
  function splitName(full) {
    const parts = String(full || 'Hero').trim().split(/\s+/);
    const last = parts.length > 1 ? parts[parts.length - 1] : parts[0];
    const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
    return { first, last };
  }
  function renderCardTileHTML(p, team, opts = {}) {
    const isHof = !!opts.isHof;
    const isCoach = !!opts.isCoach;
    const rarity = getRarity(p.ovr || 80, isHof);
    const primary = team ? team.primary : '#D4AF37';
    const secondary = team ? team.secondary : '#1E293B';
    const portrait = getHeroPortrait(p, team, { isCoach, isHof });
    const kickerTag = p.kicker ? '<span class="tc-kicker-dot" title="Kicker Specialist">⚡K</span>' : '';
    const statusBadge = p.suspended > 0
      ? '<span class="tc-stamp susp">SUSP ' + p.suspended + 'G</span>'
      : p.starter
        ? '<span class="tc-stamp start">START</span>'
        : '';

    return `
      <div class="tc-mini tc-${rarity.id}" data-card-id="${p.id}" data-card-type="${isHof ? 'hof' : isCoach ? 'coach' : 'player'}" style="--tc-pri:${primary};--tc-sec:${secondary};--tc-rim:${rarity.color}">
        <div class="tc-mini-top">
          <span class="tc-pos">${p.pos || p.role}${kickerTag}</span>
          <span class="tc-ovr">${p.ovr}</span>
        </div>
        <div class="tc-mini-art">
          ${global.BattleArt ? global.BattleArt.portrait(p, team, portrait, { isCoach }) : '<img src="' + portrait + '" alt="' + p.name + '" class="pixel-art" />'}
          ${statusBadge}
        </div>
        <div class="tc-mini-name">${p.name}</div>
        <div class="tc-mini-sub">${team ? (global.BattleArt ? global.BattleArt.crest(team, 'tiny') : '') + team.abbr : ''} ${p.num !== undefined ? '#' + p.num : ''} · ${isHof ? p.era : isCoach ? 'Coach' : ('Age ' + p.age)}</div>
      </div>
    `;
  }

  function renderFullCardHTML(p, team, opts = {}) {
    const isHof = !!opts.isHof;
    const isCoach = !!opts.isCoach;
    const rarity = getRarity(p.ovr || 80, isHof);
    const primary = team ? team.primary : '#D4AF37';
    const secondary = team ? team.secondary : '#1E293B';
    const portrait = getHeroPortrait(p, team, { isCoach, isHof });
    const statsRows = isHof
      ? Object.entries(p.stats || {}).map(([k, v]) => [k.toUpperCase(), '-', v])
      : isCoach
        ? [['WINS (1ST)', p.firsts || 0, p.careerFirsts || 0], ['TITLES', p.titles || 0, p.titles || 0], ['STYLE', p.style || 'Balanced', p.tree || 'ICBL']]
        : formatBattleballStats(p);

    const ratings = p.ratings || {};
    const keyRatings = isCoach
      ? [['ATK', p.atk || p.ovr], ['DEF', p.def || p.ovr], ['MID', p.mid || p.ovr], ['EXP', p.years || 4]]
      : [['SPD', ratings.spd || p.ovr], ['PWR', ratings.pwr || p.ovr], ['SKL', ratings.skl || p.ovr], ['IQ', ratings.iq || p.ovr]];

    const story = (p.story || []).slice(-6).reverse();
    const awards = (p.awards || []);
    const posFull = POS_NAMES[p.pos] || p.pos || p.role || 'Player';

    return `
      <div class="tc-flip-wrap" id="tc-flip-wrap" onclick="this.classList.toggle('flipped'); if(window.SFX) SFX.flip();">
        <div class="tc-flip-inner">
          <div class="tc-face tc-front tc-${rarity.id}" style="--tc-pri:${primary};--tc-sec:${secondary};--tc-rim:${rarity.color};background:${rarity.bg}">
            <div class="tc-header">
              <div>
                <div class="tc-tier-badge" style="color:${rarity.color}">${rarity.label}${p.kicker ? ' · ⚡ KICKER' : ''}</div>
                <div class="tc-team-line">${team && global.BattleArt ? global.BattleArt.crest(team) : ''}${team ? (team.city + ' ' + team.name) : 'ICBL Legend'}</div>
              </div>
              <div class="tc-ovr-pill" style="border-color:${rarity.color}">
                <span class="tc-ovr-big">${p.ovr}</span>
                <span class="tc-ovr-lbl">${posFull}</span>
              </div>
            </div>
            <div class="tc-art-frame" style="border-color:${primary}">
              ${global.BattleArt ? global.BattleArt.portrait(p, team, portrait, { isCoach }) : '<img src="' + portrait + '" alt="' + p.name + '" class="pixel-art" />'}
              <div class="tc-jersey-num">${p.num !== undefined ? '#' + p.num : (isCoach ? 'HC' : 'HOF')}</div>
              ${p.suspended > 0 ? '<div class="tc-banner susp">SUSPENDED ' + p.suspended + 'G</div>' : ''}
            </div>
            ${(() => {
              const nm = splitName(p.name);
              const accCol = (team && team.accent) || rarity.color || '#FACC15';
              return '<div class="tc-splash-banner" style="--tc-acc:' + accCol + '">'
                + (nm.first ? '<div class="tc-splash-first">' + nm.first.toUpperCase() + '</div>' : '')
                + '<div class="tc-splash-last">' + nm.last.toUpperCase() + '</div>'
                + '<div class="tc-splash-sub">' + (p.num !== undefined ? '#' + p.num + ' · ' : '') + posFull.toUpperCase() + '</div>'
                + '</div>';
            })()}
            <div class="tc-meta-row">
              <span>${p.hometown || 'ICBL'}</span>
              <span>${isHof ? p.era : isCoach ? ('Age ' + (p.age || 46)) : ('Age ' + p.age + ' · Yr ' + (p.exp || 1))}</span>
            </div>
            <div class="tc-trait-chip">★ ${p.traitName || p.trait || 'ICBL Vet'}</div>
            ${!isCoach && !isHof ? (() => {
              if (global.BattlePowers) global.BattlePowers.ensurePlayerV3(p, false);
              const surgeObj = p.surge && global.BattlePowers ? global.BattlePowers.getPower(p.surge) : null;
              const starObjs = (p.stars || []).map(id => global.BattlePowers && global.BattlePowers.getPower(id)).filter(Boolean);
              return '<div class="tc-v3-bar"><span>MP <b>' + (p.mp || 4) + '</b></span><span>AP <b>' + (p.ap || 2) + '</b></span><span>AC <b>' + (p.ac || 12) + '</b></span><span>HP <b>' + (p.hp || 3) + '</b></span><span>⛽ <b>' + (p.fuel || 2) + '</b></span></div>'
                + '<div class="tc-powers-row">'
                + (surgeObj ? '<span class="tc-pwr surge" title="' + surgeObj.desc + '">⚡ ' + surgeObj.name + '</span>' : '')
                + starObjs.map(s => '<span class="tc-pwr star" title="' + s.desc + '">' + s.icon + ' ' + s.name + '</span>').join('')
                + '</div>';
            })() : ''}
            <div class="tc-ratings-grid">
              ${keyRatings.map(([k, v]) => '<div class="tc-rat"><span>' + k + '</span><strong>' + v + '</strong></div>').join('')}
            </div>
            <div class="tc-flip-hint">↻ Tap card to flip for Stats & Career Story</div>
          </div>

          <div class="tc-face tc-back tc-${rarity.id}" style="--tc-pri:${primary};--tc-sec:${secondary};--tc-rim:${rarity.color}">
            <div class="tc-back-head">
              <strong>${p.name}</strong>
              <span>${posFull} ${p.num !== undefined ? '#' + p.num : ''} · OVR ${p.ovr}</span>
            </div>
            <div class="tc-bio">${p.bio || (p.name + ' out of ' + (p.hometown || 'the heartland') + '.')}</div>
            <table class="tc-stat-table">
              <thead><tr><th>STAT</th><th>SEASON</th><th>CAREER</th></tr></thead>
              <tbody>
                ${statsRows.map(([k, sv, cv]) => '<tr><td>' + k + '</td><td>' + sv + '</td><td>' + cv + '</td></tr>').join('')}
              </tbody>
            </table>
            ${awards.length ? '<div class="tc-awards">🏆 ' + awards.join(' · ') + '</div>' : ''}
            ${!isCoach && !isHof ? (() => {
              const surgeObj = p.surge && global.BattlePowers ? global.BattlePowers.getPower(p.surge) : null;
              const starObjs = (p.stars || []).map(id => global.BattlePowers && global.BattlePowers.getPower(id)).filter(Boolean);
              const logs = (p.gameLogs || []).slice(0, 5);
              return '<div class="tc-story-box" style="margin-bottom:6px;">'
                + '<div class="tc-story-title">⚡ POWERS & CARD BOOST</div>'
                + (surgeObj ? '<div class="tc-story-item"><b>⚡ SURGE — ' + surgeObj.name + ':</b> ' + surgeObj.desc + '</div>' : '')
                + starObjs.map(s => '<div class="tc-story-item"><b>' + s.icon + ' STAR — ' + s.name + ':</b> ' + s.desc + '</div>').join('')
                + '<div style="margin-top:5px;" onclick="event.stopPropagation();">'
                + (p.cardBoosted
                  ? '<span class="tc-pwr surge">✅ COLLECTED & BOOSTED (+1 MP, +1 THR/BLD)</span>'
                  : '<button class="btn btn-gold btn-sm" onclick="window.ICBL && window.ICBL.collectCard(\'' + p.id + '\')">🃏 Collect Card (+1 MP, +1 d20)</button>')
                + '</div></div>'
                + (logs.length ? '<div class="tc-story-box" style="margin-bottom:6px;"><div class="tc-story-title">📋 PER-GAME LOGS</div>' + logs.map(l => '<div class="tc-story-item">• ' + l + '</div>').join('') + '</div>' : '');
            })() : ''}
            <div class="tc-story-box">
              <div class="tc-story-title">CAREER STORY & NEWS LOG</div>
              ${story.length ? story.map(s => '<div class="tc-story-item">• ' + s + '</div>').join('') : '<div class="tc-story-item">• Ready to battle on the 16×16 armored grid.</div>'}
            </div>
            <div class="tc-flip-hint">↻ Tap to flip back</div>
          </div>
        </div>
      </div>
    `;
  }

  const Cards = { POS_NAMES, getRarity, renderPixelPortrait, renderCardTileHTML, renderFullCardHTML, formatBattleballStats };
  if (typeof module !== 'undefined' && module.exports) module.exports = Cards;
  else global.Cards = Cards;
})(typeof window !== 'undefined' ? window : globalThis);
