/* ============================================================================
   ICBL BATTLEBALL v3 — SURGE POWERS, STAR PERKS, d20 STATS & CARD BOOSTS
   10 SURGE Powers (activate after 2 straight successful d20 rolls, last 3 turns)
   16 STAR Perks (always active)
   ============================================================================ */
(function (global) {
  'use strict';

  const SURGE_POWERS = {
    rail_cannon:  { id: 'rail_cannon',  name: 'Rail Cannon',  icon: '⚡', kind: 'surge', desc: '2x throw & shot range and +3 throw accuracy while active.' },
    juggernaut:   { id: 'juggernaut',   name: 'Juggernaut',   icon: '🛡️', kind: 'surge', desc: 'Auto-win next blade strike or tackle; crits on 18-20.' },
    ghost_step:   { id: 'ghost_step',   name: 'Ghost Step',   icon: '👻', kind: 'surge', desc: 'Automatically dodge the next incoming blade strike or tackle.' },
    vulture:      { id: 'vulture',      name: 'Vulture',      icon: '🦅', kind: 'surge', desc: 'Snatch any loose or carried gold ball within 3 squares for 1 AP.' },
    overclock:    { id: 'overclock',    name: 'Overclock',    icon: '🚀', kind: 'surge', desc: 'Free Jetpack Knight-Jump (0 fuel, 0 AP) once per turn.' },
    avalanche:    { id: 'avalanche',    name: 'Avalanche',    icon: '❄️', kind: 'surge', desc: 'Blade hits & tackles force automatic fumbles and +1 bonus damage.' },
    sure_hands:   { id: 'sure_hands',   name: 'Sure Hands',   icon: '🧤', kind: 'surge', desc: 'Cannot fumble gold balls; rerolls natural 1s on catches & scoops.' },
    lockdown:     { id: 'lockdown',     name: 'Lockdown',     icon: '🔒', kind: 'surge', desc: 'Adjacent enemies suffer -3 to catch, scoop, and throw rolls.' },
    blood_frenzy: { id: 'blood_frenzy', name: 'Blood Frenzy', icon: '🩸', kind: 'surge', desc: '+3 to blade hits and +2 MP after landing a hit or KO.' },
    crown_focus:  { id: 'crown_focus',  name: 'Crown Focus',  icon: '👑', kind: 'surge', desc: '+3 to all d20 rolls and +1 bonus AP per turn.' }
  };

  const STAR_PERKS = {
    iron_hands:    { id: 'iron_hands',    name: 'Iron Hands',    icon: '🧲', kind: 'star', desc: '+3 to Catch and Scoop d20 rolls.' },
    bladedancer:   { id: 'bladedancer',   name: 'Bladedancer',   icon: '⚔️', kind: 'star', desc: '+2 to Blade Hit rolls and +1 bleed damage on crits.' },
    rocket_arm:    { id: 'rocket_arm',    name: 'Rocket Arm',    icon: '🚀', kind: 'star', desc: '+4 squares of Throw and Goal Shot range.' },
    spin_cycle:    { id: 'spin_cycle',    name: 'Spin Cycle',    icon: '🌀', kind: 'star', desc: 'Reroll one failed Dodge roll per turn.' },
    ball_hawk:     { id: 'ball_hawk',     name: 'Ball Hawk',     icon: '🦅', kind: 'star', desc: '+3 to Interceptions and loose gold-ball scoops.' },
    iron_wall:     { id: 'iron_wall',     name: 'Iron Wall',     icon: '🧱', kind: 'star', desc: 'Goalie +2 Armor Class (AC) and +2 to Goal Save rolls.' },
    acrobat:       { id: 'acrobat',       name: 'Acrobat',       icon: '🤸', kind: 'star', desc: '+2 to diving catches and Jetpack landing rolls.' },
    jet_jockey:    { id: 'jet_jockey',    name: 'Jet Jockey',    icon: '🔥', kind: 'star', desc: '+1 Jetpack Fuel capacity per match.' },
    crusher:       { id: 'crusher',       name: 'Crusher',       icon: '💥', kind: 'star', desc: '+2 to Tackle rolls and knockback distance.' },
    quick_step:    { id: 'quick_step',    name: 'Quick Step',    icon: '💨', kind: 'star', desc: '+1 Movement Point (MP) every turn.' },
    sharpshooter:  { id: 'sharpshooter',  name: 'Sharpshooter',  icon: '🎯', kind: 'star', desc: '+2 to Goal Shot d20 rolls.' },
    kevlar_plate:  { id: 'kevlar_plate',  name: 'Kevlar Plate',  icon: '🦾', kind: 'star', desc: '+2 Armor Class (AC) against blade strikes.' },
    field_general: { id: 'field_general', name: 'Field General', icon: '📣', kind: 'star', desc: 'Adjacent teammates gain +1 to all d20 rolls.' },
    pickpocket:    { id: 'pickpocket',    name: 'Pickpocket',    icon: '🖐️', kind: 'star', desc: '+2 to Steal rolls against ball carriers.' },
    medic_gel:     { id: 'medic_gel',     name: 'Medic Gel',     icon: '💉', kind: 'star', desc: '+1 Max HP and resists stun on tackles.' },
    clutch_gene:   { id: 'clutch_gene',   name: 'Clutch Gene',   icon: '⭐', kind: 'star', desc: '+2 to all d20 rolls in Round 4+ or Crown Clash.' }
  };

  const POS_SURGES = {
    G: ['juggernaut', 'lockdown', 'sure_hands', 'crown_focus'],
    D: ['juggernaut', 'avalanche', 'lockdown', 'blood_frenzy'],
    F: ['vulture', 'crown_focus', 'sure_hands', 'overclock'],
    W: ['ghost_step', 'overclock', 'vulture', 'rail_cannon'],
    S: ['rail_cannon', 'blood_frenzy', 'ghost_step', 'avalanche']
  };

  const POS_STARS = {
    G: ['iron_wall', 'iron_hands', 'kevlar_plate', 'medic_gel', 'clutch_gene'],
    D: ['crusher', 'kevlar_plate', 'bladedancer', 'medic_gel', 'field_general'],
    F: ['field_general', 'ball_hawk', 'iron_hands', 'pickpocket', 'quick_step', 'jet_jockey'],
    W: ['quick_step', 'jet_jockey', 'acrobat', 'spin_cycle', 'rocket_arm', 'pickpocket'],
    S: ['sharpshooter', 'bladedancer', 'rocket_arm', 'spin_cycle', 'acrobat', 'clutch_gene']
  };

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function statToMod(val) {
    // Maps 50..99 rating into Baldur's Gate-style d20 modifier -1..+6
    return Math.max(-1, Math.min(6, Math.floor((val - 58) / 7)));
  }

  function ensurePlayerV3(p, isCollected) {
    if (!p) return p;
    const h = hashStr((p.id || '') + '|' + (p.name || ''));
    const r = p.ratings || { spd: p.ovr || 78, pwr: p.ovr || 78, skl: p.ovr || 78, iq: p.ovr || 78 };
    const ovr = p.ovr || 78;
    const pos = p.pos || 'F';

    if (!p.v3Init) {
      // Featured legend Nason Matlock gets signature loadout
      const isMatlock = (p.name || '').toLowerCase().includes('matlock');
      let surge = null;
      const stars = [];

      if (isMatlock) {
        surge = 'rail_cannon';
        stars.push('bladedancer', 'rocket_arm');
      } else {
        // Rare cards (OVR >= 83 / Gold+) earn a SURGE power
        if (ovr >= 83) {
          const pool = POS_SURGES[pos] || POS_SURGES.F;
          surge = pool[h % pool.length];
        }
        // Star perks: 1 for 74+, 2 for 86+
        const sPool = POS_STARS[pos] || POS_STARS.F;
        if (ovr >= 74) {
          stars.push(sPool[(h >>> 3) % sPool.length]);
        }
        if (ovr >= 86) {
          const s2 = sPool[((h >>> 7) + 1) % sPool.length];
          if (!stars.includes(s2)) stars.push(s2);
        }
      }

      const hasStar = id => stars.includes(id);
      const baseMp = pos === 'W' ? 5 : pos === 'S' ? 4 : pos === 'F' ? 4 : pos === 'D' ? 3 : 3;
      const spdBonus = r.spd >= 88 ? 1 : 0;
      const mp = Math.min(6, baseMp + spdBonus + (hasStar('quick_step') ? 1 : 0));
      const ap = (ovr >= 91 || isMatlock) ? 3 : 2;
      const baseAc = 11 + Math.floor((r.pwr - 60) / 10) + (pos === 'D' || pos === 'G' ? 1 : 0);
      const ac = Math.min(18, baseAc + (hasStar('kevlar_plate') ? 2 : 0) + (pos === 'G' && hasStar('iron_wall') ? 2 : 0));
      const hp = (pos === 'D' || pos === 'G' ? 4 : 3) + (ovr >= 88 ? 1 : 0) + (hasStar('medic_gel') ? 1 : 0);
      const fuel = 2 + (pos === 'W' || pos === 'S' ? 1 : 0) + (hasStar('jet_jockey') ? 1 : 0);

      p.mp = mp;
      p.ap = ap;
      p.ac = ac;
      p.hp = hp;
      p.fuel = fuel;
      p.surge = surge;
      p.stars = stars;
      p.mods = {
        thr: statToMod(Math.round(r.skl * 0.65 + r.pwr * 0.35)),
        cat: statToMod(Math.round(r.skl * 0.7 + r.spd * 0.3)) + (hasStar('iron_hands') ? 3 : 0),
        bld: statToMod(Math.round(r.pwr * 0.6 + r.skl * 0.4)) + (hasStar('bladedancer') ? 2 : 0),
        tkl: statToMod(Math.round(r.pwr * 0.75 + r.spd * 0.25)) + (hasStar('crusher') ? 2 : 0),
        ddg: statToMod(Math.round(r.spd * 0.7 + r.iq * 0.3)),
        sav: statToMod(Math.round(r.skl * 0.55 + r.iq * 0.45)) + (pos === 'G' && hasStar('iron_wall') ? 2 : 0)
      };
      if (!Array.isArray(p.gameLogs)) p.gameLogs = [];
      p.v3Init = true;
    }

    // Apply card collection bonus cleanly as computed getters/fields
    if (isCollected && !p.cardBoosted) {
      p.cardBoosted = true;
      p.mp = Math.min(7, (p.mp || 4) + 1);
      if (p.mods) {
        p.mods.thr += 1;
        p.mods.bld += 1;
      }
    }
    return p;
  }

  function getPower(id) {
    return SURGE_POWERS[id] || STAR_PERKS[id] || null;
  }

  const BattlePowers = {
    SURGE_POWERS,
    STAR_PERKS,
    ensurePlayerV3,
    getPower,
    allSurges: () => Object.values(SURGE_POWERS),
    allStars: () => Object.values(STAR_PERKS)
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = BattlePowers;
  else global.BattlePowers = BattlePowers;
})(typeof window !== 'undefined' ? window : globalThis);
