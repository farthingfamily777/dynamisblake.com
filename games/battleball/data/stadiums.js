/* ============================================================================
   ICBL BATTLEBALL — 24 UNIQUE HOME STADIUMS (PS1 NCAA 98/2000 PERSPECTIVE VIEW)
   Each team has its own sky, turf pattern, wall & seat palette, crowd mix,
   end-wall banner, and signature skyline architecture.
   ============================================================================ */
(function (global) {
  'use strict';

  const STADIUM_CONFIGS = {
    // ================= IRONWORKS =================
    HAM: {
      name: 'The Mortar Yard',
      city: 'Ironvale',
      banner: 'THE MORTAR YARD • IRONVALE',
      sky: 'dusk',
      turf: 'worn',
      turfA: '#246B34',
      turfB: '#1D572A',
      wall: '#7F2921',
      wallTrim: '#E2E8F0',
      seats: ['#8C2D23', '#4A5568', '#2D3748'],
      crowdColors: ['#A63429', '#E2E8F0', '#F59E0B', '#CBD5E1', '#64748B', '#FDE047'],
      crowdDensity: 0.92,
      prop: 'smokestacks',
      lights: true
    },
    ANV: {
      name: 'The Foundry Square',
      city: 'Ironhaven',
      banner: 'THE FOUNDRY SQUARE • RING THE ANVIL',
      sky: 'night',
      turf: 'stripes',
      turfA: '#1F6B36',
      turfB: '#175429',
      wall: '#2D333B',
      wallTrim: '#E05A1E',
      seats: ['#2D333B', '#E05A1E', '#1A1E24'],
      crowdColors: ['#E05A1E', '#F4C95D', '#F8FAFC', '#94A3B8', '#FB923C', '#CBD5E1'],
      crowdDensity: 0.94,
      prop: 'foundry',
      lights: true
    },
    FRG: {
      name: 'Slag Heap Arena',
      city: 'Millgate',
      banner: 'SLAG HEAP ARENA • MILLGATE',
      sky: 'overcast',
      turf: 'snow',
      turfA: '#2C6A44',
      turfB: '#235737',
      wall: '#1E2229',
      wallTrim: '#D98218',
      seats: ['#1E2229', '#D98218', '#334155'],
      crowdColors: ['#D98218', '#CBD5E1', '#F8FAFC', '#475569', '#FBBF24', '#E2E8F0'],
      crowdDensity: 0.90,
      prop: 'milltowers',
      lights: true
    },
    RST: {
      name: 'Switchyard Square',
      city: 'Riverton',
      banner: 'SWITCHYARD SQUARE • RIVERTON',
      sky: 'day',
      turf: 'stripes',
      turfA: '#287A3B',
      turfB: '#1F632F',
      wall: '#8F381C',
      wallTrim: '#F2E5C6',
      seats: ['#3E6B89', '#B84A27', '#2B4A60'],
      crowdColors: ['#B84A27', '#3E6B89', '#F2E5C6', '#FFFFFF', '#F59E0B', '#CBD5E1'],
      crowdDensity: 0.84,
      prop: 'railyard',
      lights: false
    },

    // ================= HARBOR =================
    BAR: {
      name: 'Sovereign Wharf',
      city: 'Brightwater',
      banner: 'SOVEREIGN WHARF • EST. 1927',
      sky: 'day',
      turf: 'checker',
      turfA: '#1E7A3E',
      turfB: '#186332',
      wall: '#162B4E',
      wallTrim: '#C8A24A',
      seats: ['#162B4E', '#C8A24A', '#0F1E38'],
      crowdColors: ['#162B4E', '#C8A24A', '#F8F4E6', '#FFFFFF', '#60A5FA', '#FDE047'],
      crowdDensity: 0.95,
      prop: 'harbor_cranes',
      lights: false
    },
    DOC: {
      name: 'Barnacle Basin',
      city: 'Dismal Harbor',
      banner: 'BARNACLE BASIN • DISMAL HARBOR',
      sky: 'overcast',
      turf: 'worn',
      turfA: '#226334',
      turfB: '#1B502A',
      wall: '#4A3222',
      wallTrim: '#B85324',
      seats: ['#5A3E2B', '#B85324', '#3B281B'],
      crowdColors: ['#B85324', '#E6D3B3', '#F59E0B', '#CBD5E1', '#94A3B8', '#FFFFFF'],
      crowdDensity: 0.86,
      prop: 'lighthouse',
      lights: true
    },
    PEN: {
      name: 'Cannery Park',
      city: 'Tin Harbor',
      banner: 'CANNERY PARK • TIN HARBOR',
      sky: 'day',
      turf: 'stripes',
      turfA: '#247E42',
      turfB: '#1C6835',
      wall: '#1E6B47',
      wallTrim: '#B86B35',
      seats: ['#1E6B47', '#B86B35', '#154D32'],
      crowdColors: ['#B86B35', '#1E6B47', '#F3E9D2', '#FFFFFF', '#FBBF24', '#A7F3D0'],
      crowdDensity: 0.85,
      prop: 'cannery',
      lights: false
    },
    ROK: {
      name: 'Belfry Grounds',
      city: 'Bellhaven',
      banner: 'BELFRY GROUNDS • BELLHAVEN',
      sky: 'dusk',
      turf: 'checker',
      turfA: '#1D6333',
      turfB: '#164E27',
      wall: '#181B22',
      wallTrim: '#C27438',
      seats: ['#222630', '#C27438', '#111318'],
      crowdColors: ['#C27438', '#E8D5B7', '#FFFFFF', '#94A3B8', '#F59E0B', '#CBD5E1'],
      crowdDensity: 0.89,
      prop: 'belfry',
      lights: true
    },

    // ================= BAYOU =================
    LAN: {
      name: 'Seawall Memorial',
      city: 'Galveston',
      banner: 'SEAWALL MEMORIAL • GALVESTON',
      sky: 'dusk',
      turf: 'stripes',
      turfA: '#257B3E',
      turfB: '#1D6431',
      wall: '#4B423B',
      wallTrim: '#CC5500',
      seats: ['#CC5500', '#2E231C', '#8C3B00'],
      crowdColors: ['#CC5500', '#F4ECD8', '#FFFFFF', '#FB923C', '#FDE047', '#CBD5E1'],
      crowdDensity: 0.91,
      prop: 'palms_beacon',
      lights: true
    },
    CRN: {
      name: 'The Midway Square',
      city: 'Port Calliope',
      banner: 'THE MIDWAY SQUARE • PORT CALLIOPE',
      sky: 'night',
      turf: 'checker',
      turfA: '#1C784A',
      turfB: '#15603B',
      wall: '#0E8A8A',
      wallTrim: '#F2C12E',
      seats: ['#0E8A8A', '#8E24AA', '#F2C12E'],
      crowdColors: ['#0E8A8A', '#F2C12E', '#C084FC', '#FFFFFF', '#FB7185', '#38BDF8'],
      crowdDensity: 0.93,
      prop: 'ferris',
      lights: true
    },
    PEA: {
      name: 'Boardwalk Palace',
      city: 'Port Lumina',
      banner: 'BOARDWALK PALACE • PORT LUMINA',
      sky: 'dusk',
      turf: 'stripes',
      turfA: '#1E7E4B',
      turfB: '#17663C',
      wall: '#0B7A75',
      wallTrim: '#E5B82E',
      seats: ['#0B7A75', '#12263A', '#E5B82E'],
      crowdColors: ['#0B7A75', '#E5B82E', '#FFFFFF', '#5EEAD4', '#FDE047', '#E2E8F0'],
      crowdDensity: 0.90,
      prop: 'palms_arch',
      lights: true
    },
    BRD: {
      name: 'Amphitheater Square',
      city: 'Port Verity',
      banner: 'AMPHITHEATER SQUARE • PORT VERITY',
      sky: 'night',
      turf: 'checker',
      turfA: '#206E38',
      turfB: '#18572C',
      wall: '#47225E',
      wallTrim: '#D8A832',
      seats: ['#47225E', '#D8A832', '#2E1440'],
      crowdColors: ['#A855F7', '#D8A832', '#F5EFE6', '#FFFFFF', '#FDE047', '#E9D5FF'],
      crowdDensity: 0.91,
      prop: 'colonnade',
      lights: true
    },

    // ================= PRAIRIE =================
    STM: {
      name: 'Bullion Colosseum',
      city: 'Aurum Bay',
      banner: 'BULLION COLOSSEUM • AURUM BAY',
      sky: 'night',
      turf: 'checker',
      turfA: '#1F7A3B',
      turfB: '#17612E',
      wall: '#141418',
      wallTrim: '#D4AF37',
      seats: ['#1B1B22', '#D4AF37', '#2B2514'],
      crowdColors: ['#D4AF37', '#FFF8DC', '#FFFFFF', '#FACC15', '#94A3B8', '#FDE047'],
      crowdDensity: 0.97,
      prop: 'colosseum',
      lights: true
    },
    PLG: {
      name: 'Prairie Wagon Field',
      city: 'Harrow Crossing',
      banner: 'PRAIRIE WAGON FIELD • HARROW CROSSING',
      sky: 'day',
      turf: 'stripes',
      turfA: '#2E8238',
      turfB: '#256B2D',
      wall: '#26538D',
      wallTrim: '#C9972B',
      seats: ['#26538D', '#C9972B', '#1A3A63'],
      crowdColors: ['#26538D', '#C9972B', '#F7F1E3', '#FFFFFF', '#60A5FA', '#FDE047'],
      crowdDensity: 0.87,
      prop: 'silo_windmill',
      lights: false
    },
    SOV: {
      name: 'Gilded Crown Dome',
      city: 'Lakeport',
      banner: 'GILDED CROWN DOME • LAKEPORT',
      sky: 'dome',
      turf: 'turf_indoor',
      turfA: '#1B8246',
      turfB: '#166E3B',
      wall: '#7B1E5C',
      wallTrim: '#F4D03F',
      seats: ['#7B1E5C', '#D8DCE3', '#4E123B'],
      crowdColors: ['#C026D3', '#F4D03F', '#FFFFFF', '#E2E8F0', '#FDE047', '#F9A8D4'],
      crowdDensity: 0.94,
      prop: 'dome_ribs',
      lights: true
    },
    INS: {
      name: 'Compliance Field',
      city: 'Ravenport',
      banner: 'COMPLIANCE FIELD • RAVENPORT',
      sky: 'overcast',
      turf: 'stripes',
      turfA: '#22723B',
      turfB: '#1B5E30',
      wall: '#3A4E6C',
      wallTrim: '#B52B36',
      seats: ['#3A4E6C', '#B52B36', '#253348'],
      crowdColors: ['#3A4E6C', '#EF4444', '#E8EDF2', '#FFFFFF', '#94A3B8', '#CBD5E1'],
      crowdDensity: 0.83,
      prop: 'pressbox',
      lights: true
    },

    // ================= FRONTIER =================
    BSX: {
      name: 'Northspan Square',
      city: 'Twinbridge',
      banner: 'NORTHSPAN SQUARE • BLUE SOCKS',
      sky: 'day',
      turf: 'stripes',
      turfA: '#23823D',
      turfB: '#1B6B31',
      wall: '#1B56B8',
      wallTrim: '#F2F5FA',
      seats: ['#1B56B8', '#93C5FD', '#123A7D'],
      crowdColors: ['#2563EB', '#F2F5FA', '#93C5FD', '#FFFFFF', '#FDE047', '#CBD5E1'],
      crowdDensity: 0.92,
      prop: 'bridge',
      lights: false
    },
    GSX: {
      name: 'Southspan Park',
      city: 'Twinbridge',
      banner: 'SOUTHSPAN PARK • GREEN SOCKS',
      sky: 'day',
      turf: 'checker',
      turfA: '#23863F',
      turfB: '#1B6D32',
      wall: '#146B32',
      wallTrim: '#F5F1E3',
      seats: ['#1C8C43', '#F5F1E3', '#0F4D24'],
      crowdColors: ['#22C55E', '#F5F1E3', '#FACC15', '#FFFFFF', '#A7F3D0', '#E2E8F0'],
      crowdDensity: 0.93,
      prop: 'bridge',
      lights: false
    },
    BKN: {
      name: 'The Endgame Arena',
      city: 'Kingsport',
      banner: 'THE ENDGAME ARENA • KINGSPORT',
      sky: 'night',
      turf: 'checker',
      turfA: '#1C6E36',
      turfB: '#135227',
      wall: '#161820',
      wallTrim: '#D4CFC2',
      seats: ['#161820', '#9A7B4F', '#292D3A'],
      crowdColors: ['#D4CFC2', '#9A7B4F', '#FFFFFF', '#94A3B8', '#FDE047', '#CBD5E1'],
      crowdDensity: 0.92,
      prop: 'castle',
      lights: true
    },
    GMB: {
      name: 'High Roller Dome',
      city: 'Mirage City',
      banner: 'HIGH ROLLER DOME • MIRAGE CITY',
      sky: 'dome',
      turf: 'turf_indoor',
      turfA: '#188044',
      turfB: '#136836',
      wall: '#9E1B32',
      wallTrim: '#E6B83E',
      seats: ['#9E1B32', '#1A1114', '#E6B83E'],
      crowdColors: ['#EF4444', '#E6B83E', '#FFFFFF', '#FDE047', '#FCA5A5', '#E2E8F0'],
      crowdDensity: 0.95,
      prop: 'neon_dome',
      lights: true
    },

    // ================= BORDER =================
    BND: {
      name: 'Wanted Gulch',
      city: 'Tumbleweed Junction',
      banner: 'WANTED GULCH • TUMBLEWEED JCT',
      sky: 'desert',
      turf: 'worn',
      turfA: '#357434',
      turfB: '#2A5E29',
      wall: '#3A2B1D',
      wallTrim: '#C7A977',
      seats: ['#4A3726', '#B8332A', '#1A1A1D'],
      crowdColors: ['#C7A977', '#B8332A', '#FFFFFF', '#F59E0B', '#FDE047', '#E2E8F0'],
      crowdDensity: 0.88,
      prop: 'water_tower',
      lights: true
    },
    OUT: {
      name: 'Canyon Dust Square',
      city: 'Red Mesa',
      banner: 'CANYON DUST SQUARE • RED MESA',
      sky: 'desert',
      turf: 'worn',
      turfA: '#327034',
      turfB: '#275928',
      wall: '#8A251B',
      wallTrim: '#DFC99B',
      seats: ['#8A251B', '#DFC99B', '#4A1812'],
      crowdColors: ['#EF4444', '#DFC99B', '#FFFFFF', '#F59E0B', '#FDE047', '#FED7AA'],
      crowdDensity: 0.86,
      prop: 'mesa',
      lights: true
    },
    BTO: {
      name: 'Estadio del Bravo',
      city: 'Rio Bravo',
      banner: 'ESTADIO DEL BRAVO • RIO BRAVO',
      sky: 'dusk',
      turf: 'stripes',
      turfA: '#248240',
      turfB: '#1C6A33',
      wall: '#178582',
      wallTrim: '#C7522A',
      seats: ['#178582', '#C7522A', '#0F5A58'],
      crowdColors: ['#14B8A6', '#F97316', '#F7E7CE', '#FFFFFF', '#FDE047', '#FB7185'],
      crowdDensity: 0.91,
      prop: 'fiesta_arch',
      lights: true
    },
    FED: {
      name: 'Badge & Star Square',
      city: 'Del Sol',
      banner: 'BADGE & STAR SQUARE • DEL SOL',
      sky: 'night',
      turf: 'stripes',
      turfA: '#1F763B',
      turfB: '#185E2F',
      wall: '#1B2A4A',
      wallTrim: '#E0B84C',
      seats: ['#1B2A4A', '#9AA8B8', '#0F192E'],
      crowdColors: ['#60A5FA', '#E0B84C', '#FFFFFF', '#CBD5E1', '#FDE047', '#93C5FD'],
      crowdDensity: 0.90,
      prop: 'star_tower',
      lights: true
    }
  };

  function getStadiumForMatch(match) {
    if (!match || !match.teams || !match.teams.length) {
      return Object.assign({ teamId: 'GSX' }, STADIUM_CONFIGS.GSX);
    }
    let homeTeam = null;
    if (match.homeTeamId) {
      homeTeam = match.teams.find(t => t.id === match.homeTeamId) || null;
    }
    if (!homeTeam && match.isCrownClash) {
      homeTeam = match.teams.slice().sort((a, b) => (a.rank || 99) - (b.rank || 99))[0];
    }
    if (!homeTeam) {
      homeTeam = match.teams[0];
    }
    const cfg = STADIUM_CONFIGS[homeTeam.id] || STADIUM_CONFIGS.GSX;
    return Object.assign({ teamId: homeTeam.id, homeTeam }, cfg);
  }

  const Stadiums = { STADIUM_CONFIGS, getStadiumForMatch };
  if (typeof module !== 'undefined' && module.exports) module.exports = Stadiums;
  else global.BattleStadiums = Stadiums;
})(typeof window !== 'undefined' ? window : globalThis);
