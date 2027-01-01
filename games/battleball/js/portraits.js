/* ============================================================================
   ICBL BATTLEBALL v4 — 90s COMIC / ANIMATED-SERIES PROCEDURAL SVG PORTRAITS
   Jim Lee / 90s X-Men TAS style · Thick Black Ink · 3-Tone Cel Shading
   Futuristic Halo/Stormtrooper Battle Armor · Visor-Up / Helmet-Off · Cybernetics
   ============================================================================ */
(function (global) {
  'use strict';

  const svgCache = new Map();

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // 6 rich 3-tone comic skin palettes [base, shadow, highlight, lip]
  const SKINS = [
    { base: '#F5C9A6', sh: '#D1936B', hi: '#FFE5CE', lip: '#C47A64' },
    { base: '#E4AE84', sh: '#B87A50', hi: '#F6CCA8', lip: '#A9664E' },
    { base: '#C98A5B', sh: '#985C34', hi: '#E0AA7E', lip: '#8E4E38' },
    { base: '#A6693E', sh: '#784421', hi: '#C2855A', lip: '#6E3B25' },
    { base: '#7B492A', sh: '#542D16', hi: '#9B6542', lip: '#4E2918' },
    { base: '#59341F', sh: '#3A1E0F', hi: '#784C32', lip: '#381E12' }
  ];

  // Hair palettes [base, highlight, shadow]
  const HAIRS = [
    { base: '#181A22', hi: '#3B4259', sh: '#090A0F' }, // Jet comic black w/ blue sheen
    { base: '#3A2315', hi: '#6B4229', sh: '#201109' }, // Deep chestnut
    { base: '#6E3B1E', hi: '#A65F33', sh: '#42200E' }, // Auburn / russet
    { base: '#C89B42', hi: '#F2D27A', sh: '#8C6621' }, // Heroic blonde
    { base: '#9A2E1F', hi: '#D4553E', sh: '#5E180F' }, // Fiery red
    { base: '#94A3B8', hi: '#E2E8F0', sh: '#475569' }  // Veteran silver-steel
  ];

  const EYE_COLORS = ['#3B2618', '#2563EB', '#16A34A', '#B45309', '#0EA5E9', '#65A30D'];

  function renderComicPortraitDataURL(p, team, opts = {}) {
    const id = (p && (p.id || p.name)) || 'hero';
    const pri = (team && team.primary) || '#1C8C43';
    const sec = (team && team.secondary) || '#1A202C';
    const acc = (team && team.accent) || '#FACC15';
    const num = (p && p.num !== undefined) ? String(p.num) : (opts.isCoach ? 'HC' : '00');
    const age = (p && p.age) || 25;
    const isBandit = (team && team.id === 'BND');
    const key = [id, pri, sec, acc, num, age, opts.isCoach ? 1 : 0, opts.isHof ? 1 : 0].join('|');
    if (svgCache.has(key)) return svgCache.get(key);

    const svg = buildComicSVG({
      seedStr: String(id) + '|' + ((p && p.name) || ''),
      pri, sec, acc, num, age,
      isCoach: !!opts.isCoach,
      isHof: !!opts.isHof,
      isBandit,
      isMatlock: !!((p && p.name || '').toLowerCase().includes('matlock'))
    });
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    svgCache.set(key, url);
    return url;
  }

  function buildComicSVG(cfg) {
    const seed = hashStr(cfg.seedStr);
    const rng = mulberry32(seed);
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    const INK = '#0A0D14';
    const uid = 'p' + (seed % 999999);

    const skin = pick(SKINS);
    let hair = pick(HAIRS.slice(0, 5));
    if (cfg.age >= 31 && rng() < 0.48) hair = HAIRS[5]; // Silver fox vet
    const eyeCol = pick(EYE_COLORS);

    const jawType = Math.floor(rng() * 3);       // 0 square, 1 tapered, 2 broad
    const hairStyle = cfg.isMatlock ? 0 : Math.floor(rng() * 10);
    const browStyle = Math.floor(rng() * 4);
    const mouthStyle = Math.floor(rng() * 4);
    const facialHair = Math.floor(rng() * 6);    // 0-1 clean, 2 goatee, 3 beard, 4 stubble, 5 mustache
    const scarType = rng() < 0.28 ? (1 + Math.floor(rng() * 3)) : 0; // 1 cheek, 2 brow, 3 nose tape
    const visorUp = !cfg.isCoach && rng() < 0.34;

    // Cybernetics (higher rate for Bandits cyborg outlaws!)
    const cyberChance = cfg.isBandit ? 0.62 : 0.20;
    const cyberEye = rng() < cyberChance;
    const cyberJaw = rng() < (cyberChance * 0.65);
    const cyberArm = rng() < (cyberChance * 0.85);
    const cyberGlow = cfg.isBandit ? '#EF4444' : '#38BDF8';

    // Jaw contour path (center X = 120, head center Y = 104)
    const jawPaths = [
      // 0: Chiseled square comic hero
      'M74,84 C73,62 90,46 120,46 C150,46 167,62 166,84 L164,116 L148,144 C138,153 102,153 92,144 L76,116 Z',
      // 1: Athletic tapered jaw
      'M76,84 C75,62 92,46 120,46 C148,46 165,62 164,84 L160,115 L140,146 C130,154 110,154 100,146 L80,115 Z',
      // 2: Broad bruiser jaw
      'M72,84 C71,61 89,45 120,45 C151,45 169,61 168,84 L166,118 L152,146 C140,154 100,154 88,146 L74,118 Z'
    ];
    const headPath = jawPaths[jawType];

    // Background: College Football diagonal slash + comic halftone + rim burst
    const bg = [
      '<defs>',
      '<linearGradient id="' + uid + '_bg" x1="0" y1="0" x2="1" y2="1">',
      '<stop offset="0%" stop-color="#0B1120"/>',
      '<stop offset="55%" stop-color="' + cfg.sec + '"/>',
      '<stop offset="100%" stop-color="#090D16"/>',
      '</linearGradient>',
      '<radialGradient id="' + uid + '_glow" cx="50%" cy="44%" r="54%">',
      '<stop offset="0%" stop-color="' + cfg.acc + '" stop-opacity="0.55"/>',
      '<stop offset="55%" stop-color="' + cfg.pri + '" stop-opacity="0.22"/>',
      '<stop offset="100%" stop-color="#000000" stop-opacity="0"/>',
      '</radialGradient>',
      '<linearGradient id="' + uid + '_chrome" x1="0" y1="0" x2="1" y2="1">',
      '<stop offset="0%" stop-color="#F8FAFC"/>',
      '<stop offset="35%" stop-color="#94A3B8"/>',
      '<stop offset="70%" stop-color="#475569"/>',
      '<stop offset="100%" stop-color="#CBD5E1"/>',
      '</linearGradient>',
      '<clipPath id="' + uid + '_headClip"><path d="' + headPath + '"/></clipPath>',
      '</defs>',
      '<rect width="240" height="240" fill="url(#' + uid + '_bg)"/>',
      // Diagonal team-color slashes (College Football player-intro look!)
      '<polygon points="-10,165 185,-10 250,-10 45,250 -10,250" fill="' + cfg.pri + '" opacity="0.88"/>',
      '<polygon points="15,250 235,10 255,35 55,250" fill="' + cfg.acc + '" opacity="0.92"/>',
      '<polygon points="165,-10 180,-10 -10,152 -10,138" fill="#FFFFFF" opacity="0.22"/>',
      // Dramatic rim glow behind hero
      '<rect width="240" height="240" fill="url(#' + uid + '_glow)"/>',
      // Comic speed lines
      '<g stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="2">',
      '<line x1="0" y1="30" x2="55" y2="60"/><line x1="240" y1="22" x2="185" y2="55"/>',
      '<line x1="0" y1="95" x2="45" y2="105"/><line x1="240" y1="92" x2="195" y2="104"/>',
      '</g>'
    ].join('');

    // Futuristic Halo / Stormtrooper Battle Armor Torso & Pauldrons
    const leftShoulderFill = cyberArm ? ('url(#' + uid + '_chrome)') : cfg.pri;
    const armor = [
      '<g stroke="' + INK + '" stroke-width="3.4" stroke-linejoin="round">',
      // Back armored collar / open-helmet neck ring
      '<path d="M72,158 C80,136 160,136 168,158 L176,184 L64,184 Z" fill="' + cfg.sec + '"/>',
      '<path d="M84,152 C96,142 144,142 156,152" fill="none" stroke="' + cfg.acc + '" stroke-width="3"/>',
      // Left & Right broad angular Halo/Stormtrooper pauldrons
      '<path d="M4,242 L12,180 L36,150 L78,154 L88,184 L68,242 Z" fill="' + leftShoulderFill + '"/>',
      '<path d="M236,242 L228,180 L204,150 L162,154 L152,184 L172,242 Z" fill="' + cfg.pri + '"/>',
      // Shoulder cel highlight + accent stripe
      '<path d="M24,186 C28,169 46,160 70,162 L73,171 C52,169 36,176 32,190 Z" fill="' + cfg.acc + '" stroke="none"/>',
      '<path d="M216,186 C212,169 194,160 170,162 L167,171 C188,169 204,176 208,190 Z" fill="' + cfg.acc + '" stroke="none"/>',
      cyberArm ? '<line x1="34" y1="195" x2="62" y2="215" stroke="' + cyberGlow + '" stroke-width="3"/>' : '',
      // Main futuristic chest plate
      '<path d="M62,172 L94,162 L146,162 L178,172 L186,242 L54,242 Z" fill="' + cfg.pri + '"/>',
      // Right-side dramatic cel shadow on chest armor
      '<path d="M132,164 L178,172 L184,242 L136,242 Z" fill="#000000" opacity="0.24" stroke="none"/>',
      // Center chest gorget / sternum panel
      '<polygon points="84,166 156,166 164,194 148,228 92,228 76,194" fill="' + cfg.sec + '" stroke="' + INK + '" stroke-width="3"/>',
      // Bright rim highlight on left chest bevel
      '<polyline points="66,175 94,165 144,165" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2.5"/>',
      // Collar tech clasps
      '<rect x="78" y="168" width="14" height="8" rx="2" fill="' + cfg.acc + '" stroke-width="2"/>',
      '<rect x="148" y="168" width="14" height="8" rx="2" fill="' + cfg.acc + '" stroke-width="2"/>',
      '</g>',
      // BIG crisp jersey number on chest plate!
      '<text x="120" y="213" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-style="italic" font-weight="900" font-size="34" fill="#FFFFFF" stroke="' + INK + '" stroke-width="5" paint-order="stroke">' + esc(cfg.num) + '</text>'
    ].join('');

    // Muscular neck + crisp comic chin shadow
    const neck = [
      '<path d="M98,136 L142,136 L148,172 C136,180 104,180 92,172 Z" fill="' + skin.base + '" stroke="' + INK + '" stroke-width="3.2"/>',
      '<path d="M98,138 L142,138 L144,160 C128,166 112,162 96,154 Z" fill="' + skin.sh + '"/>',
      '<path d="M126,142 L142,142 L146,172 L130,176 Z" fill="#000000" opacity="0.16"/>'
    ].join('');

    // Ears
    const ears = [
      '<path d="M74,96 C66,96 65,114 73,120 L78,118 Z" fill="' + skin.base + '" stroke="' + INK + '" stroke-width="3"/>',
      '<path d="M166,96 C174,96 175,114 167,120 L162,118 Z" fill="' + skin.sh + '" stroke="' + INK + '" stroke-width="3"/>'
    ].join('');

    // Head base + 3-tone cel shading clipped cleanly inside jaw contour
    const headBase = [
      '<path d="' + headPath + '" fill="' + skin.base + '"/>',
      '<g clip-path="url(#' + uid + '_headClip)">',
      // Iconic 90s comic cheekbone ink hatch
      '<path d="M154,108 L142,126 L150,126 Z" fill="' + INK + '" opacity="0.38"/>',
      // Dramatic comic shadow sweeping down right cheek & jawline
      '<path d="M138,44 L175,44 L175,160 L114,160 C132,146 144,126 144,102 C144,82 140,62 138,44 Z" fill="' + skin.sh + '"/>',
      // Left cheekbone & forehead cel highlight
      '<path d="M78,86 C80,68 92,56 108,54 C96,66 90,82 90,104 C90,122 96,136 106,144 C88,136 78,116 78,86 Z" fill="' + skin.hi + '" opacity="0.72"/>',
      // Subtle age lines for 30+ veterans
      cfg.age >= 30 ? '<g stroke="' + skin.sh + '" stroke-width="2" fill="none" opacity="0.8"><path d="M92,118 Q95,126 99,130"/><path d="M148,118 Q145,126 141,130"/><line x1="104" y1="74" x2="136" y2="74"/></g>' : '',
      // Optional chrome cybernetic jaw plate!
      cyberJaw ? [
        '<path d="M132,116 L168,112 L166,154 L126,154 L130,134 Z" fill="url(#' + uid + '_chrome)" stroke="' + INK + '" stroke-width="2.6"/>',
        '<line x1="138" y1="128" x2="158" y2="126" stroke="' + cyberGlow + '" stroke-width="2.5"/>',
        '<circle cx="144" cy="142" r="2.6" fill="' + INK + '"/><circle cx="154" cy="140" r="2.6" fill="' + INK + '"/>'
      ].join('') : '',
      // Optional facial hair (rendered cleanly inside head clip)
      buildFacialHair(facialHair, hair, INK, skin),
      '</g>',
      // Bold outer ink line for head
      '<path d="' + headPath + '" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linejoin="round"/>'
    ].join('');

    // Expressive, non-creepy 90s comic eyes & brows
    const leftEye = [
      // White sclera almond
      '<path d="M88,97 Q99,91 110,97 Q99,103 88,97 Z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>',
      // Rich iris + pupil + bright catchlight
      '<circle cx="100" cy="97" r="4.3" fill="' + eyeCol + '"/>',
      '<circle cx="100" cy="97" r="2.1" fill="' + INK + '"/>',
      '<circle cx="98.3" cy="95.4" r="1.4" fill="#FFFFFF"/>',
      // Heavy 90s comic upper lash ink
      '<path d="M86,96 Q99,89 112,96" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>'
    ].join('');

    const rightEye = cyberEye ? [
      // Sleek cybernetic ocular implant (chrome housing + glowing tactical lens!)
      '<path d="M126,90 L156,88 L158,104 L128,105 Z" fill="url(#' + uid + '_chrome)" stroke="' + INK + '" stroke-width="2.6"/>',
      '<circle cx="142" cy="97" r="5.5" fill="#0F172A" stroke="' + INK + '" stroke-width="2"/>',
      '<circle cx="142" cy="97" r="3.4" fill="' + cyberGlow + '"/>',
      '<circle cx="140.5" cy="95.5" r="1.3" fill="#FFFFFF"/>',
      '<line x1="156" y1="96" x2="165" y2="96" stroke="' + cyberGlow + '" stroke-width="2.5"/>'
    ].join('') : [
      '<path d="M130,97 Q141,91 152,97 Q141,103 130,97 Z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2"/>',
      '<circle cx="140" cy="97" r="4.3" fill="' + eyeCol + '"/>',
      '<circle cx="140" cy="97" r="2.1" fill="' + INK + '"/>',
      '<circle cx="138.3" cy="95.4" r="1.4" fill="#FFFFFF"/>',
      '<path d="M128,96 Q141,89 154,96" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>'
    ].join('');

    // Bold comic eyebrows
    const browPaths = [
      // 0: Heroic determined slant
      ['M84,88 L113,91 L112,86 L85,83 Z', 'M156,88 L127,91 L128,86 L155,83 Z'],
      // 1: Intense furrowed V
      ['M85,84 L113,92 L113,87 L87,80 Z', 'M155,84 L127,92 L127,87 L153,80 Z'],
      // 2: Confident asymmetric smirk brow
      ['M84,87 Q99,81 113,89 L112,85 Q99,77 84,83 Z', 'M128,89 L156,85 L155,81 L128,85 Z'],
      // 3: Thick straight veteran brow
      ['M84,87 L113,88 L113,83 L84,82 Z', 'M127,88 L156,87 L156,82 L127,83 Z']
    ][browStyle];

    const brows = '<g fill="' + hair.base + '" stroke="' + INK + '" stroke-width="1.6">'
      + '<path d="' + browPaths[0] + '"/>'
      + '<path d="' + browPaths[1] + '"/>'
      + '</g>';

    // Clean comic nose (angled cel shadow + sharp bridge + underside)
    const nose = [
      '<path d="M120,94 L124,114 L114,116 Z" fill="' + skin.sh + '"/>',
      '<path d="M119,95 L123,113 Q119,117 113,115" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    ].join('');

    // Heroic comic mouth (4 expressive non-creepy styles)
    const mouths = [
      // 0: Confident asymmetric comic smirk
      '<path d="M106,129 Q120,134 136,126" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/><path d="M114,135 Q121,137 127,134" fill="none" stroke="' + skin.sh + '" stroke-width="2.2" stroke-linecap="round"/>',
      // 1: Determined heroic set jaw
      '<path d="M106,130 Q120,128 134,130" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/><path d="M113,135 L127,135" stroke="' + skin.sh + '" stroke-width="2.4" stroke-linecap="round"/>',
      // 2: Fierce comic battle grin (white teeth flash!)
      '<path d="M105,127 Q120,138 136,126 Q120,130 105,127 Z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>',
      // 3: Calm confident half-smile
      '<path d="M107,128 Q120,134 133,128" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><path d="M115,135 Q120,137 125,135" fill="none" stroke="' + skin.lip + '" stroke-width="2"/>'
    ];
    const mouth = mouths[mouthStyle];

    // Optional battle scar / bridge tape
    let scar = '';
    if (scarType === 1) {
      scar = '<path d="M84,108 L98,124" stroke="#991B1B" stroke-width="2.4" stroke-linecap="round"/><path d="M86,108 L100,124" stroke="' + skin.hi + '" stroke-width="1.2" opacity="0.7"/>';
    } else if (scarType === 2) {
      scar = '<path d="M96,76 L101,92" stroke="#991B1B" stroke-width="2.4" stroke-linecap="round"/>';
    } else if (scarType === 3) {
      scar = '<rect x="108" y="102" width="24" height="7" rx="2" transform="rotate(-6 120 105)" fill="#F1F5F9" stroke="' + INK + '" stroke-width="1.8"/>';
    }

    // Hair (10 bold 90s comic styles!)
    const hairSvg = buildHairStyle(hairStyle, hair, INK, cfg.pri, cfg.acc);

    // Optional Raised Battle Helmet Visor resting on forehead!
    const raisedVisor = visorUp ? [
      '<g stroke="' + INK + '" stroke-width="2.8" stroke-linejoin="round">',
      '<path d="M71,72 C80,48 160,48 169,72 L166,80 C148,68 92,68 74,80 Z" fill="' + cfg.pri + '"/>',
      '<path d="M82,66 C98,58 142,58 158,66 L154,73 C140,66 100,66 86,73 Z" fill="' + cfg.acc + '"/>',
      '<line x1="92" y1="64" x2="112" y2="62" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>',
      '</g>'
    ].join('') : '';

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">'
      + bg + armor + neck + ears + headBase
      + leftEye + rightEye + brows + nose + mouth + scar
      + hairSvg + raisedVisor
      + '</svg>';
  }

  function buildFacialHair(type, hair, INK, skin) {
    if (type <= 1) return ''; // Clean shaven
    if (type === 2) {
      // Heroic comic goatee
      return '<path d="M104,132 C104,146 112,153 120,153 C128,153 136,146 136,132 L131,134 C129,144 111,144 109,134 Z" fill="' + hair.base + '" stroke="' + INK + '" stroke-width="1.6"/>';
    }
    if (type === 3) {
      // Full heroic comic beard
      return '<path d="M76,108 L82,112 L88,128 C98,132 108,126 120,126 C132,126 142,132 152,128 L158,112 L164,108 L164,146 L146,156 L94,156 L76,146 Z" fill="' + hair.base + '"/>'
        + '<path d="M98,140 Q120,148 142,140" fill="none" stroke="' + hair.hi + '" stroke-width="2.2" opacity="0.5"/>';
    }
    if (type === 4) {
      // Rugged 5-o-clock stubble shadow
      return '<path d="M78,116 L162,116 L156,154 L84,154 Z" fill="' + hair.sh + '" opacity="0.22"/>';
    }
    // 5: Bold comic mustache
    return '<path d="M102,126 Q112,119 120,123 Q128,119 138,126 Q128,125 120,126 Q112,125 102,126 Z" fill="' + hair.base + '" stroke="' + INK + '" stroke-width="1.4"/>';
  }

  function buildHairStyle(style, hair, INK, pri, acc) {
    const H = hair.base, HI = hair.hi;
    // Dynamic 90s X-Men / Jim Lee comic hair silhouettes with sideburns & parted strands
    if (style === 0) {
      // 0: Jim Lee Swept-Back Hero with iconic forehead lock & sideburns
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M72,102 L66,70 C64,38 90,22 126,22 C164,22 180,46 174,78 L168,102 L162,84 C156,64 138,54 120,56 L112,72 L106,56 C90,58 78,70 76,88 Z" fill="' + H + '"/>'
        + '<path d="M88,42 Q122,28 156,44" fill="none" stroke="' + HI + '" stroke-width="4.5" stroke-linecap="round"/>'
        + '<path d="M98,52 Q124,42 148,54" fill="none" stroke="' + HI + '" stroke-width="2.5" stroke-linecap="round"/>'
        + '</g>';
    }
    if (style === 1) {
      // 1: 90s Flat-Top Athletic Fade with sharp temple steps
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M74,98 L71,62 L76,32 L88,26 L152,26 L164,32 L169,62 L166,98 L160,76 L152,64 L88,64 L80,76 Z" fill="' + H + '"/>'
        + '<line x1="88" y1="36" x2="152" y2="36" stroke="' + HI + '" stroke-width="4.5" stroke-linecap="round"/>'
        + '<line x1="94" y1="48" x2="146" y2="48" stroke="' + HI + '" stroke-width="2" opacity="0.6" stroke-linecap="round"/>'
        + '</g>';
    }
    if (style === 2) {
      // 2: Spiky 90s Action Hero Crop (dynamic jagged silhouette)
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M72,98 L65,64 L78,44 L84,22 L104,36 L122,16 L138,36 L160,24 L164,48 L175,64 L168,98 L160,74 L142,60 L122,68 L104,58 L80,74 Z" fill="' + H + '"/>'
        + '<path d="M94,46 L122,30 L148,46" fill="none" stroke="' + HI + '" stroke-width="3.5" stroke-linecap="round"/>'
        + '</g>';
    }
    if (style === 3) {
      // 3: Classic Quarterback Side-Part with dramatic wave & sideburns
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M72,100 L68,66 C68,36 92,24 128,24 C162,24 176,48 172,76 L168,100 L162,76 C146,60 112,56 92,66 L98,50 C84,56 76,70 76,86 Z" fill="' + H + '"/>'
        + '<path d="M102,38 Q132,30 158,46" fill="none" stroke="' + HI + '" stroke-width="4" stroke-linecap="round"/>'
        + '</g>';
    }
    if (style === 4) {
      // 4: Wild Windswept 90s Comic Mane (flowing past ears!)
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M62,126 L58,76 C60,36 86,22 120,22 C154,22 180,36 182,76 L178,126 L166,108 L164,70 C146,56 128,62 120,54 C112,62 94,56 76,70 L74,108 Z" fill="' + H + '"/>'
        + '<path d="M84,42 Q120,28 156,42" fill="none" stroke="' + HI + '" stroke-width="4" stroke-linecap="round"/>'
        + '</g>';
    }
    if (style === 5) {
      // 5: Textured Caesar Crop with jagged comic bangs & sharp temples
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M73,96 L70,64 C72,38 92,28 120,28 C148,28 168,38 170,64 L167,96 L161,76 L148,66 L136,72 L124,64 L110,72 L96,65 L79,76 Z" fill="' + H + '"/>'
        + '<path d="M90,44 Q120,34 150,44" fill="none" stroke="' + HI + '" stroke-width="3.5" stroke-linecap="round"/>'
        + '</g>';
    }
    if (style === 6) {
      // 6: Bold Inked Comic Locs / Dreadlocks
      return '<g stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" fill="' + H + '">'
        + '<path d="M60,134 L58,78 C60,38 84,24 120,24 C156,24 180,38 182,78 L180,134 L166,120 L164,72 C148,58 92,58 76,72 L74,120 Z"/>'
        + '<path d="M84,40 Q120,30 156,40" fill="none" stroke="' + HI + '" stroke-width="3.5"/>'
        + '<path d="M72,58 Q120,48 168,58" fill="none" stroke="' + INK + '" stroke-width="2.4"/>'
        + '</g>';
    }
    if (style === 7) {
      // 7: Futuristic Battle Mohawk with sharp crest
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M104,66 L98,20 L120,12 L142,20 L136,66 L120,58 Z" fill="' + H + '"/>'
        + '<path d="M110,54 L112,24 L128,24 L130,54" fill="none" stroke="' + HI + '" stroke-width="3.2"/>'
        + '</g>';
    }
    if (style === 8) {
      // 8: Voluminous 90s Pompadour Wave (dramatic swoop!)
      return '<g stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round">'
        + '<path d="M72,98 L68,62 C64,30 88,16 128,18 C164,20 180,40 172,76 L168,98 L161,74 C146,56 102,52 78,74 Z" fill="' + H + '"/>'
        + '<path d="M86,34 Q124,20 158,38" fill="none" stroke="' + HI + '" stroke-width="4.8" stroke-linecap="round"/>'
        + '</g>';
    }
    // 9: Shaved Warrior + Team Tactical Headband with trailing knot!
    return '<g stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">'
      + '<path d="M90,56 Q110,46 130,52" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>'
      + '<path d="M72,74 C94,63 146,63 168,74 L167,85 C146,74 94,74 73,85 Z" fill="' + pri + '"/>'
      + '<path d="M167,76 L184,86 L178,94 L165,83 Z" fill="' + pri + '"/>'
      + '<path d="M90,70 C108,65 132,65 150,70" fill="none" stroke="' + acc + '" stroke-width="2.6"/>'
      + '</g>';
  }

  const BattlePortraits = { renderComicPortraitDataURL };
  if (typeof module !== 'undefined' && module.exports) module.exports = BattlePortraits;
  else global.BattlePortraits = BattlePortraits;
})(typeof window !== 'undefined' ? window : globalThis);
