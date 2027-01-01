/* ============================================================================
   IRON CROWN BATTLEBALL LEAGUE (ICBL) — CANONICAL DATA FILE
   24 Teams · 6 Divisions · 100-Year Lore (1927-2026) · Council + CFB Legends
   ============================================================================ */
(function (global) {
  'use strict';

  const LEAGUE = {
    name: 'Iron Crown Battleball League',
    abbr: 'ICBL',
    tagline: '100 Years of Iron, Hooks, Four-Goal Intrigue & Scandal',
    founded: 1927,
    startSeason: 2027,
    championshipGame: 'Crown Clash',
    trophyName: 'Anvil Crown',
    mvpAwardName: 'Kettleman Hammer',
    heartAwardName: 'Odin & Fae Heart & Hustle Award',
    rosterSize: 21,
    regularSeasonRounds: 12,
    foundingStory: 'Forged on a stormy October night in 1927 in the back room of the Bellwether Hotel in Galveston. Owners of barnstorming mill, rail, and dock clubs nailed a railroad spike into the oak table as the league charter. That spike still hangs at ICBL headquarters.',
    divisions: ['Ironworks', 'Harbor', 'Bayou', 'Prairie', 'Frontier', 'Border'],
    conferences: [
      { id: 'IRON', name: 'Iron Conference', color: '#D98218', divisions: ['Ironworks', 'Harbor', 'Bayou'] },
      { id: 'CROWN', name: 'Crown Conference', color: '#D4AF37', divisions: ['Prairie', 'Frontier', 'Border'] }
    ]
  };

  const FORMATIONS = {
    Balanced: { id: 'Balanced', label: 'Balanced (2D-1F-2W-1S)', counts: { G: 1, D: 2, F: 1, W: 2, S: 1 }, atkMod: 1.0, defMod: 1.0, midMod: 1.0, desc: 'Steady two-way gridiron spacing.' },
    Attack:   { id: 'Attack',   label: 'Attack (1D-1F-2W-2S)',   counts: { G: 1, D: 1, F: 1, W: 2, S: 2 }, atkMod: 1.16, defMod: 0.86, midMod: 1.0, desc: 'Twin Strikers flood the enemy crease.' },
    Fortress: { id: 'Fortress', label: 'Fortress (3D-1F-1W-1S)', counts: { G: 1, D: 3, F: 1, W: 1, S: 1 }, atkMod: 0.86, defMod: 1.18, midMod: 0.96, desc: 'Three armored Defenders lock down your goal.' },
    Midfield: { id: 'Midfield', label: 'Midfield (1D-2F-2W-1S)', counts: { G: 1, D: 1, F: 2, W: 2, S: 1 }, atkMod: 1.04, defMod: 0.94, midMod: 1.16, desc: 'Dominate faceoffs, steals, and hook passing.' }
  };

  const ERAS = [
    { id: 'founders', name: 'Founders Era', start: 1927, end: 1940, desc: '8 founding clubs battle on mud squares; Brightwater Barons rule the early iron.' },
    { id: 'empty', name: 'Empty Benches', start: 1941, end: 1945, desc: 'Wartime rosters thin out; the ICBL Women\'s Auxiliary keeps stadiums open and schedules running.' },
    { id: 'homecoming', name: 'Homecoming Boom', start: 1946, end: 1959, desc: 'Radio stars pack brick arenas as postwar crowds swell across harbor and prairie towns.' },
    { id: 'rivalwars', name: 'Rival League Wars', start: 1960, end: 1969, desc: 'The 1962 Seven Iron Rule walkout locks Battleball into 7-a-side squads with 21-man rosters.' },
    { id: 'merger', name: 'Great Merger', start: 1970, end: 1979, desc: 'The 16-team map locks in, the 1971 Open Field Act unleashes Blitz crushes, and 4-goal drama explodes.' },
    { id: 'strike', name: 'Strike & Expansion', start: 1980, end: 1984, desc: 'The 1982 57-day strike brings four chaotic rounds of replacement "scab squads."' },
    { id: 'relocation', name: 'Relocation Saga', start: 1985, end: 1995, desc: 'Riverton\'s club sneaks out at midnight in moving trucks to become Lakeport, igniting a 10-year courtroom war.' },
    { id: 'clean', name: 'Clean Game Era', start: 1996, end: 2008, desc: 'Thermos tonics, drug testing, cap-cheating probes, and collusion scandals rock the square.' },
    { id: 'spread', name: 'Hook & Wings Era', start: 2009, end: 2019, desc: 'High-speed Wing attacks culminate in the 2019 Hot Hand Rule: three straight goals puts a team ON FIRE.' },
    { id: 'centennial', name: 'Centennial Era', start: 2020, end: 2027, desc: 'The 24-team modern ICBL enters its 100th season in 2027 — brick by brick, horn by horn.' }
  ];

  const COMMISSIONERS = [
    { name: 'Cornelius "Big Corn" Haverly', years: '1927-1951', note: 'Ran the first ICBL Draft out of a tavern using a shuffled deck of playing cards.' },
    { name: 'Harlan "Iron Gavel" Boone', years: '1951-1958', note: 'Standardized the 64×64 square and banned railroad-spike studs on cleats.' },
    { name: 'Mabel Ashcroft-Rhine', years: '1958-1979', note: 'First woman commissioner; brought TV, opened rosters to all, and oversaw the 1970 Great Merger.' },
    { name: 'August "Dutch" Valance', years: '1979-1994', note: 'Resigned in disgrace after the 1988 Midnight Ledger referee betting scandal.' },
    { name: 'Lorraine Vance-Kerr', years: '1994-2003', note: 'Oversaw the 1995 & 2002 expansions and instituted random sideline thermos inspections.' },
    { name: 'Teodoro "Teddy" Quintanilla', years: '2003-2024', note: 'Took Battleball global and authored the 2019 Hot Hand ON FIRE Rule.' },
    { name: 'Remy Lafitte', years: '2024-Present', note: 'Keeper of the Bellwether railroad spike and commissioner of the 2027 Centennial Season.' }
  ];

  const RULE_MOMENTS = [
    { year: 1934, name: 'The Hook Pass War', desc: 'Deadlocked 4-4 on allowing forward hook passes across midfield, owners settled it with a silver dollar coin flip.' },
    { year: 1962, name: 'The Seven Iron Rule', desc: 'A players\' walkout forced 7-a-side play (1 Goalie + 6 outfielders, 21-man rosters) — and the fast, brutal format stayed forever.' },
    { year: 1971, name: 'Open Field Act', desc: 'Most ticky-tack fouls erased except crease interference, unleashing bone-rattling crushes.' },
    { year: 1988, name: 'Midnight Ledger Scandal', desc: 'A referee betting ledger surfaced in a Galveston pawn shop, throwing three Crown Clashes into dispute.' },
    { year: 2019, name: 'Hot Hand Rule (ON FIRE)', desc: 'Three consecutive goals ignite a team ON FIRE — boosting speed and shooting accuracy until stopped.' }
  ];

  const TEAMS = [
    // IRONWORKS
    { id: 'HAM', city: 'Ironvale', name: 'Hammerhands', abbr: 'HAM', conference: 'IRON', division: 'Ironworks', founded: 1934, primary: '#A63429', secondary: '#4A5568', accent: '#E2E8F0', stadium: 'The Mortar Yard', motto: 'Lunch pail, hard hat, four tiles at a time.', tier: 'contender', baseOvr: 82, defaultForm: 'Fortress', identity: 'Blue-collar Texas mill bruisers whose fans laid the bricks of The Mortar Yard by hand.', titles: [1951, 1978, 2008], famousGame: '1951 Flood Bowl: won the Crown Clash 4-3 in ankle-deep water.', scandal: '1986 Rebar Affair: Owner skimmed the brick fund; fans occupied the stadium 9 days.' },
    { id: 'ANV', city: 'Ironhaven', name: 'Anvils', abbr: 'ANV', conference: 'IRON', division: 'Ironworks', founded: 1934, primary: '#E05A1E', secondary: '#2D333B', accent: '#F4C95D', stadium: 'The Foundry Square', motto: 'We don\'t sit out. We get hammered, and we ring.', tier: 'solid', baseOvr: 79, defaultForm: 'Fortress', identity: 'River-town iron-men famous for toughness, retired #0 for Doc Phil, and "check the thermos!"', titles: [1986], famousGame: '1986 Frostbite Clash: -9°F ice storm, won on Tad Okonkwo-Reyes\'s one-shoe goal.', scandal: '1974 Blacksmith\'s Brew: Trainer\'s thermos of pep pills, liniment & grape soda cost 6 wins.' },
    { id: 'FRG', city: 'Millgate', name: 'Forgemen', abbr: 'FRG', conference: 'IRON', division: 'Ironworks', founded: 1927, primary: '#D98218', secondary: '#1E2229', accent: '#CBD5E1', stadium: 'Slag Heap Arena', motto: 'Tempered in fire, feared in January.', tier: 'contender', baseOvr: 83, defaultForm: 'Balanced', identity: 'Gritty 1927 steel-town powerhouse and the league\'s most hated rival across five trophy series.', titles: [1942, 1956, 1973, 1994], famousGame: '1973 Blast Furnace Clash: blanked Aurum Bay in freezing soot.', scandal: '1991 Slag-Weight Cleats: Equipment crew poured lead shot into Defenders\' heels.' },
    { id: 'RST', city: 'Riverton', name: 'Rustlers', abbr: 'RST', conference: 'IRON', division: 'Ironworks', founded: 2002, primary: '#B84A27', secondary: '#3E6B89', accent: '#F2E5C6', stadium: 'Switchyard Square', motto: 'They took our trucks. They couldn\'t take our town.', tier: 'rebuilding', baseOvr: 75, defaultForm: 'Midfield', identity: '2002 expansion rebirth of Riverton after their original club snuck out in midnight moving trucks.', titles: [], famousGame: '2004 Moving Van Revenge: stunned Lakeport while fans waved cardboard moving boxes.', scandal: '2016 Freight Train Delay: Scheduled a freight train to block Lakeport\'s team bus for 47 minutes.' },

    // HARBOR
    { id: 'BAR', city: 'Brightwater', name: 'Barons', abbr: 'BAR', conference: 'IRON', division: 'Harbor', founded: 1927, primary: '#162B4E', secondary: '#C8A24A', accent: '#F8F4E6', stadium: 'Sovereign Wharf', motto: 'Old money, older trophies.', tier: 'contender', baseOvr: 81, defaultForm: 'Balanced', identity: 'Founding 1927 blue-bloods whose 1961 secret payroll triggered "The Long Winter" (47-year drought).', titles: [1927, 1928, 1929, 1946, 2009], famousGame: '1934 Harbor Fog Bowl: Barons 5, Millgate 4 — fans only heard the winning kick hit the net.', scandal: '1961 Silver Ledger: Secret off-book payroll cost 10 years of draft picks.' },
    { id: 'DOC', city: 'Dismal Harbor', name: 'Dockhounds', abbr: 'DOC', conference: 'IRON', division: 'Harbor', founded: 1931, primary: '#B85324', secondary: '#5A3E2B', accent: '#E6D3B3', stadium: 'Barnacle Basin', motto: 'Losing since the Depression, and the Depression was their best year.', tier: 'cursed', baseOvr: 68, defaultForm: 'Fortress', identity: 'THE CURSED CELLAR-DWELLER. 0 titles since 1931. Haunted by Madame Zofia Pell\'s 1947 Ledger Curse.', titles: [], famousGame: '1974 Fog Bowl of Sorrow: led 5-0 at halftime, lost 6-5 after a clearance bounced off a seagull.', scandal: '1988 Tollbooth Gate: Owner Mortimer Grubb put an illegal tollbooth at the visitors\' lot.' },
    { id: 'PEN', city: 'Tin Harbor', name: 'Pennywhistles', abbr: 'PEN', conference: 'IRON', division: 'Harbor', founded: 1934, primary: '#B86B35', secondary: '#1E6B47', accent: '#F3E9D2', stadium: 'Cannery Park', motto: 'Always under the cap, always over their heads.', tier: 'solid', baseOvr: 77, defaultForm: 'Midfield', identity: 'Thrifty Moneyball franchise founded by a canning magnate who once paid rookies in grocery coupons.', titles: [1988], famousGame: '1988 Penny Clash: upset billionaire Lakeport on backup Eddie Farrow\'s buzzer kick.', scandal: '1963 Thermostat Affair: Killed visitors\' locker room heat; paid the $5,000 fine in loose nickels.' },
    { id: 'ROK', city: 'Bellhaven', name: 'Rooks', abbr: 'ROK', conference: 'IRON', division: 'Harbor', founded: 1946, primary: '#181B22', secondary: '#C27438', accent: '#E8D5B7', stadium: 'Belfry Grounds', motto: 'Nobody knows what the Rooks will run. That includes the Rooks.', tier: 'solid', baseOvr: 79, defaultForm: 'Attack', identity: 'Foggy harbor tricksters and inventors of "The Bell Tower" triple-hook lateral strike.', titles: [1963, 1968], famousGame: '1963 Bell Fog Game: beat Millgate on a hidden-Stone trick goal in pea-soup mist.', scandal: '1974 Copper Pennies Affair: Glued copper pennies inside the Stone to bend kicks in harbor wind.' },

    // BAYOU
    { id: 'LAN', city: 'Galveston', name: 'Lanterns', abbr: 'LAN', conference: 'IRON', division: 'Bayou', founded: 1946, primary: '#CC5500', secondary: '#2E231C', accent: '#F4ECD8', stadium: 'Seawall Memorial', motto: 'The light in the storm.', tier: 'contender', baseOvr: 82, defaultForm: 'Balanced', identity: 'Dockworkers & church league roots; redeemed from a 1979 betting scandal by fan ownership and "No Shortcuts."', titles: [1971, 1985], strippedTitles: [1978], famousGame: 'Jan 1986 Storm Bowl: beat Millgate 6-5 on a final-second crease stand in tropical rain.', scandal: '1979 Crane Bet: Owner bet against his own club; 1978 Crown stripped before fans bought the team.' },
    { id: 'CRN', city: 'Port Calliope', name: 'Carnivals', abbr: 'CRN', conference: 'IRON', division: 'Bayou', founded: 1946, primary: '#0E8A8A', secondary: '#F2C12E', accent: '#8E24AA', stadium: 'The Midway Square', motto: '300 brass horns and zero chill.', tier: 'solid', baseOvr: 78, defaultForm: 'Attack', identity: 'Gulf Coast party juggernaut with a 300-piece marching band and a Ferris wheel behind the North Goal.', titles: [1997], famousGame: '1997 Mardi Midnight Clash: won in triple-OT on a hook-and-ladder at 12:41 AM.', scandal: '1983 Confetti Cannon Affair: Blasted 400 lbs of glitter into the visitors\' crease; lost a draft pick.' },
    { id: 'PEA', city: 'Port Lumina', name: 'Peacocks', abbr: 'PEA', conference: 'IRON', division: 'Bayou', founded: 1961, primary: '#0B7A75', secondary: '#E5B82E', accent: '#12263A', stadium: 'Boardwalk Palace', motto: 'Win pretty or don\'t bother.', tier: 'contender', baseOvr: 80, defaultForm: 'Attack', identity: 'Neon casino-boardwalk showstoppers of gold cleats and backflip goal celebrations.', titles: [1975, 1984], famousGame: '1984 Midnight Bowl: played during a blackout lit by 60 parked cars\' headlights.', scandal: '1978 Sequin Cleats Affair: Rhinestone cleats caused 19 slips on wet turf and a $50,000 fine.' },
    { id: 'BRD', city: 'Port Verity', name: 'Bards', abbr: 'BRD', conference: 'IRON', division: 'Bayou', founded: 1931, primary: '#47225E', secondary: '#D8A832', accent: '#F5EFE6', stadium: 'Amphitheater Square', motto: 'Every goal a verse we write.', tier: 'solid', baseOvr: 78, defaultForm: 'Midfield', identity: 'Harbor poets who call rhyming-couplet tactics and trash-talk opponents into turnovers.', titles: [1962], famousGame: '1962 Midnight Encore: rallied while 42,000 fans sang "Sing It Bards" for 41 straight minutes.', scandal: '1984 Ghostwriter Affair: Backup Fielder paid a greeting-card poet $400/week for sideline roasts.' },

    // PRAIRIE
    { id: 'STM', city: 'Aurum Bay', name: 'Stampede', abbr: 'STM', conference: 'CROWN', division: 'Prairie', founded: 1927, primary: '#D4AF37', secondary: '#141418', accent: '#FFF8DC', stadium: 'Bullion Colosseum', motto: 'Brick by brick, horn by horn.', tier: 'dynasty', baseOvr: 87, defaultForm: 'Balanced', identity: 'THE DYNASTY (6 Anvil Crowns). Texas ranchers pooled cattle money in 1927. Gold charging bull & pickle brine.', titles: [1958, 1961, 1979, 2004, 2016, 2022], famousGame: '1979 Gold Rush Clash: trailed by 4 in pounding hail, rallied to win at 0:03.', scandal: '1988 Horn Juice Affair: Bo Kettleman\'s failed test proved to be grandma\'s pickle brine; now official sideline drink.' },
    { id: 'PLG', city: 'Harrow Crossing', name: 'Pilgrims', abbr: 'PLG', conference: 'CROWN', division: 'Prairie', founded: 1931, primary: '#26538D', secondary: '#C9972B', accent: '#F7F1E3', stadium: 'Prairie Wagon Field', motto: 'Small town, long road, faithful heart.', tier: 'solid', baseOvr: 78, defaultForm: 'Balanced', identity: 'Fan-owned Texas plains club funded in 1931 when a grain co-op sold 1,200 shares at $5 each.', titles: [1976], famousGame: '1976 Mud Bowl: won on Jubal Okonkwo-Reyes\'s full-field "Sower\'s Strike" with 4 seconds left.', scandal: '1958 Silo Ledger: Treasurer borrowed $800 from the grain fund for pads — forgiven at church supper.' },
    { id: 'SOV', city: 'Lakeport', name: 'Sovereigns', abbr: 'SOV', conference: 'CROWN', division: 'Prairie', founded: 1952, primary: '#7B1E5C', secondary: '#D8DCE3', accent: '#F4D03F', stadium: 'Gilded Crown Dome', motto: 'If you can\'t beat them, buy their lease.', tier: 'contender', baseOvr: 84, defaultForm: 'Attack', identity: 'Flashy billionaire empire formerly of Riverton (snuck out in midnight moving trucks in 1989).', titles: [1992, 2001, 2018], famousGame: '1992 Yacht Club Classic: scored 11 goals in a dome shootout while Riverton protested outside.', scandal: '2006 Ghost Yacht-Wax Endorsements: Bypassed the cap with $12M in fake yacht-wax commercials.' },
    { id: 'INS', city: 'Ravenport', name: 'Inspectors', abbr: 'INS', conference: 'CROWN', division: 'Prairie', founded: 1970, primary: '#3A4E6C', secondary: '#B52B36', accent: '#E8EDF2', stadium: 'Compliance Field', motto: 'Celebrate on your own time.', tier: 'solid', baseOvr: 79, defaultForm: 'Fortress', identity: 'Buttoned-up, by-the-book Fun Police who fine their own players for smiling after a goal.', titles: [2011], famousGame: '2011 Red-Tape Shutout: beat the Carnivals 5-0 with zero fouls and zero celebrations.', scandal: '2014 Clipboard Gate: Filed 312 pre-game rulebook protests to stall the Bandits\' kickoff by 2 hours.' },

    // FRONTIER
    { id: 'BSX', city: 'Twinbridge', name: 'Blue Socks', abbr: 'BSX', conference: 'CROWN', division: 'Frontier', founded: 1976, primary: '#1B56B8', secondary: '#F2F5FA', accent: '#93C5FD', stadium: 'Northspan Square', motto: 'North side of the river, true blue to the bone.', tier: 'solid', baseOvr: 80, defaultForm: 'Midfield', identity: '1976 expansion club on Twinbridge\'s north bank, locked in a fierce crosstown feud with the Green Socks.', titles: [1999, 2014], famousGame: '1999 Bridge Freeze: beat the Green Socks in icy gusts on a 40-tile buzzer kick.', scandal: '2007 Laundry Swap: Prankster intern dyed the Green Socks\' away kits pastel pink before kickoff.' },
    { id: 'GSX', city: 'Twinbridge', name: 'Green Socks', abbr: 'GSX', conference: 'CROWN', division: 'Frontier', founded: 1976, primary: '#1C8C43', secondary: '#F5F1E3', accent: '#A7F3D0', stadium: 'Southspan Park', motto: 'Same city. Better socks.', tier: 'solid', baseOvr: 79, defaultForm: 'Fortress', identity: 'South-bank Twinbridge scrapper club founded alongside the Blue Socks in 1976.', titles: [2005], famousGame: '2005 Emerald Miracle: deflected a Blue Socks kick and sprinted 55 tiles for the Crown Clash winner.', scandal: '2012 Turf Dye Gate: Groundskeeper painted fake crease lines two tiles short to confuse Blue Socks shooters.' },
    { id: 'BKN', city: 'Kingsport', name: 'Black Knights', abbr: 'BKN', conference: 'CROWN', division: 'Frontier', founded: 1995, primary: '#161820', secondary: '#D4CFC2', accent: '#9A7B4F', stadium: 'The Endgame Arena', motto: 'Three moves ahead before the faceoff.', tier: 'contender', baseOvr: 83, defaultForm: 'Midfield', identity: '1995 expansion tacticians bearing a black knight chess piece crest; masters of formation chess.', titles: [2013, 2021], famousGame: '2013 Gambit Clash: swapped formations four times in the final bout to checkmate Aurum Bay.', scandal: '2017 Brass Pocket Mirror: Assistant flashed opponent targeting tells from the press box.' },
    { id: 'GMB', city: 'Mirage City', name: 'Gamblers', abbr: 'GMB', conference: 'CROWN', division: 'Frontier', founded: 1995, primary: '#9E1B32', secondary: '#E6B83E', accent: '#1A1114', stadium: 'High Roller Dome', motto: 'Double down on every faceoff.', tier: 'solid', baseOvr: 78, defaultForm: 'Attack', identity: 'Neon desert high-rollers who play reckless Attack formations and keep ICBL investigators busy.', titles: [2017], famousGame: '2017 Snake Eyes Clash: pulled their Goalie for an extra Striker and scored twice in 30 seconds.', scandal: '2003 Point-Shave Panic: Reserve Goalie caught letting in a soft shot to hit the over; banned for life.' },

    // BORDER
    { id: 'BND', city: 'Tumbleweed Junction', name: 'Bandits', abbr: 'BND', conference: 'CROWN', division: 'Border', founded: 1958, primary: '#C7A977', secondary: '#1A1A1D', accent: '#B8332A', stadium: 'Wanted Gulch', motto: 'Franchise application still pending since 1958. Parole applications too.', tier: 'solid', baseOvr: 79, defaultForm: 'Attack', identity: 'The league\'s prison-pipeline outlaws: most of the roster is drafted straight out of Tumbleweed Junction State Penitentiary on work release, half of it runs on bootleg chrome limbs nobody ever permitted, and they have been fined every season since 1958.', titles: [1987], famousGame: '1987 Unlicensed Clash: won from a secretly moved kick spot; the Anvil Crown is still impounded.', scandal: '1999 Midfield Fish Fry: Entire defense suspended 1 game for frying catfish on tile (32,32) without a permit.' },
    { id: 'OUT', city: 'Red Mesa', name: 'Outlaws', abbr: 'OUT', conference: 'CROWN', division: 'Border', founded: 2002, primary: '#B53024', secondary: '#DFC99B', accent: '#261C15', stadium: 'Canyon Dust Square', motto: 'The Bandits stole our name. We\'ll steal their division.', tier: 'solid', baseOvr: 78, defaultForm: 'Balanced', identity: '2002 desert expansion squad forged out of pure spite toward Tumbleweed Junction.', titles: [2019], famousGame: '2019 High Noon Shootout: first team to trigger ON FIRE in a Crown Clash, scoring 5 straight.', scandal: '2015 Branded Stones: Equipment crew scorched the Outlaws\' spur logo onto the Bandits\' match Stones.' },
    { id: 'BTO', city: 'Rio Bravo', name: 'Banditos', abbr: 'BTO', conference: 'CROWN', division: 'Border', founded: 2024, primary: '#178582', secondary: '#C7522A', accent: '#F7E7CE', stadium: 'Estadio del Bravo', motto: 'Fast hands, faster boots, pride of the border.', tier: 'rising', baseOvr: 77, defaultForm: 'Attack', identity: '2024 Centennial-wave Tex-Mex border club with blistering Wings, mariachi horns, and Border Classic fire.', titles: [], famousGame: '2025 Rio Grande Classic: upset defending powerhouse Aurum Bay in front of 65,000 roaring fans.', scandal: '2025 Mariachi Decibel Fine: Fined $40,000 when the brass section hit 121 dB during the Federales\' final bout.' },
    { id: 'FED', city: 'Del Sol', name: 'Federales', abbr: 'FED', conference: 'CROWN', division: 'Border', founded: 2024, primary: '#1B2A4A', secondary: '#9AA8B8', accent: '#E0B84C', stadium: 'Badge & Star Square', motto: 'Law, order, and iron defense.', tier: 'rising', baseOvr: 77, defaultForm: 'Fortress', identity: '2024 Centennial-wave lawman franchise built on suffocating Defenders and the Rio Grande Bell rivalry.', titles: [], famousGame: '2026 Border Bowl Debut: crushed the Banditos for 28 tackles to claim the inaugural Rio Grande Bell.', scandal: '2026 Jurisdiction Dispute: Coach handed a referee a mock "citation" for spotting a faceoff one tile off.' }
  ];

  const RIVALRIES = [
    { a: 'STM', b: 'FRG', name: 'The Brass Bowl', trophy: 'Brass Bull Horn', desc: 'Stampede vs Forgemen — ranchers against steel mills.' },
    { a: 'PEA', b: 'ANV', name: 'Glitter vs. Grit', trophy: 'Hammer & Glass Cup', desc: 'Port Lumina\'s rhinestone flair against Ironhaven\'s bone-rattling crushers.' },
    { a: 'LAN', b: 'FRG', name: 'Gulf Coast Crusade', trophy: 'Storm Lantern', desc: 'Galveston\'s Lanterns against relentless Millgate.' },
    { a: 'PLG', b: 'BAR', name: 'The Ledger War', trophy: 'Co-op Grain Share', desc: 'Harrow Crossing\'s $5-share co-op vs the Barons who tried to buy them.' },
    { a: 'CRN', b: 'INS', name: 'Fun Police Bowl', trophy: 'The Golden Kazoo', desc: '300-piece marching band chaos vs Ravenport\'s no-celebration rulebook.' },
    { a: 'BND', b: 'INS', name: 'The Permit Classic', trophy: 'Giant Rubber Stamp', desc: 'Unlicensed Bandits vs the league\'s strictest Inspectors.' },
    { a: 'HAM', b: 'SOV', name: 'The Lunch Pail Game', trophy: 'Lunch Pail Trophy', desc: 'Ironvale millworkers vs Lakeport\'s yacht billionaires.' },
    { a: 'PEN', b: 'SOV', name: 'Balance Sheet Bowl', trophy: 'Copper Abacus', desc: 'Tin Harbor cheapskates vs the biggest spenders in ICBL history.' },
    { a: 'DOC', b: 'SOV', name: 'Fog Rights Feud', trophy: 'Rusty Anchor', desc: 'Cursed Dismal Harbor vs the rich neighbors who claim to own the fog.' },
    { a: 'ROK', b: 'FRG', name: 'Rook and Anvil', trophy: 'Iron Bell', desc: 'Bellhaven tricksters vs Millgate steel.' },
    { a: 'BRD', b: 'FRG', name: 'The Anvil and the Ink', trophy: 'Quill & Tongs', desc: 'Port Verity poets vs Millgate bruisers.' },
    { a: 'BAR', b: 'FRG', name: 'The Collar Game', trophy: 'Founders Spike', desc: 'Two 1927 founding titans — blue blazers vs blast furnaces.' },
    { a: 'BSX', b: 'GSX', name: 'Twinbridge Crosstown Classic', trophy: 'The Bridge Spikes', desc: 'Blue Socks vs Green Socks — same city, bitter blood.' },
    { a: 'BND', b: 'OUT', name: 'High Noon Showdown', trophy: 'Wanted Poster Plaque', desc: 'Tumbleweed Junction Bandits vs Red Mesa Outlaws.' },
    { a: 'BTO', b: 'FED', name: 'The Border Classic', trophy: 'Rio Grande Bell', desc: 'Rio Bravo Banditos vs Del Sol Federales — speed meets iron law.' },
    { a: 'RST', b: 'SOV', name: 'Moving Van Grudge', trophy: 'Golden Padlock', desc: 'Riverton never forgave Lakeport for the midnight moving trucks.' },
    { a: 'BKN', b: 'GMB', name: 'Chess vs. Chance', trophy: 'Ivory King & Die', desc: 'Kingsport\'s grandmaster tactics vs Mirage City\'s high-roller chaos.' }
  ];

  // Featured Current Superstars imported from Blake's fictional game-generated CFB Dynasty CSV (real people excluded!)
  // NASON MATLOCK is the headline superstar of the 2027 Centennial Season!
  const FEATURED_STARS = [
    { name: 'Nason Matlock', pos: 'S', teamId: 'STM', num: 6, age: 23, ovr: 97, kicker: true, hometown: 'Aurum Bay, TX', trait: 'Matlock Truck', bio: 'Headline superstar of the 2027 Centennial Season. Famous for "The Matlock Truck" — bowling through two Defenders on a goal-line charge. Two-time college legend now chasing the Anvil Crown.', story: ['2027: Enters the Centennial Season as the face of the ICBL and favorite for the Kettleman Hammer.'] },
    { name: 'Barry Biggers', pos: 'W', teamId: 'LAN', num: 5, age: 22, ovr: 94, kicker: false, hometown: 'Hattiesburg, MS', trait: 'Record Breaker', bio: 'Blistering record-shattering Wing carrier who set single-season yardage marks before joining Galveston.', story: ['2027: Arrived in Galveston as the most feared open-square Wing in the Bayou Division.'] },
    { name: 'Paul Perkins', pos: 'F', teamId: 'PLG', num: 13, age: 22, ovr: 91, kicker: false, hometown: 'Harrow Crossing, TX', trait: 'Clutch General', bio: 'Succeeded Nason Matlock in college and led an undefeated championship run; master Fielder distributor.', story: ['2027: Signed to lead Harrow Crossing\'s fan-owned Pilgrims into the Centennial Season.'] },
    { name: 'Emanuel Strange', pos: 'F', teamId: 'BKN', num: 7, age: 23, ovr: 93, kicker: false, hometown: 'Havelock, NC', trait: 'Chess Master', bio: '99-rated college prodigy whose surgical hook passes fit Kingsport\'s grandmaster identity like a glove.', story: ['2027: Named Black Knights captain as Kingsport hunts a third Anvil Crown.'] },
    { name: 'Kameel Cadet', pos: 'S', teamId: 'PEA', num: 9, age: 23, ovr: 93, kicker: false, hometown: 'Teachey, NC', trait: 'Showstopper', bio: 'Electric aerial Striker who turns Boardwalk Palace into a highlight reel every bout.', story: ['2027: Vowed to win the Golden Boot in gold cleats.'] },
    { name: 'Evan "The Craftsman" Craft', pos: 'W', teamId: 'HAM', num: 0, age: 23, ovr: 91, kicker: false, hometown: 'Ironvale, TX', trait: 'Brick by Brick', bio: 'Nicknamed "The Craftsman" — crisp route cuts and blue-collar toughness tailored for The Mortar Yard.', story: ['2027: Fan favorite in Ironvale before playing a single bout.'] },
    { name: 'Damion Massey', pos: 'S', teamId: 'SOV', num: 33, age: 23, ovr: 92, kicker: false, hometown: 'Florence, SC', trait: 'Big Money', bio: 'Power Striker signed to a massive Lakeport contract to keep the Sovereigns on top.', story: ['2027: Arrived at Gilded Crown Dome via helicopter.'] },
    { name: 'Alex Hendrix', pos: 'W', teamId: 'BTO', num: 18, age: 24, ovr: 90, kicker: false, hometown: 'San Saba, TX', trait: 'Hot Hand Spark', bio: '9.6-yards-per-carry college terror bringing explosive speed to Rio Bravo\'s Border attack.', story: ['2027: Spearheads Rio Bravo\'s quest for a first playoff berth.'] },
    { name: 'Garrison Bradbury', pos: 'S', teamId: 'GMB', num: 0, age: 24, ovr: 89, kicker: false, hometown: 'Pensacola, FL', trait: 'Gambler', bio: 'Fearless high-volume Striker who thrives in Mirage City\'s chaotic Attack sets.', story: ['2027: Leads the Gamblers\' high-roller front line.'] },
    { name: 'LaShawn Waddy', pos: 'W', teamId: 'BSX', num: 17, age: 23, ovr: 88, kicker: false, hometown: 'Minneapolis, MN', trait: 'River Clutch', bio: 'Slick Northspan Wing with soft hook hands in freezing river wind.', story: ['2027: Already circle-marked both Crosstown Classics on his locker.'] },
    { name: 'Zion Elee', pos: 'D', teamId: 'FRG', num: 99, age: 24, ovr: 94, kicker: false, hometown: 'Millgate, PA', trait: 'Blitz Enforcer', bio: 'Record-setting college pass-rusher turned terrifying Millgate Defender — 29-sack pedigree.', story: ['2027: Opposing Strikers lose sleep before facing Millgate\'s crease.'] },
    { name: 'Salesi Cloud', pos: 'D', teamId: 'FED', num: 94, age: 23, ovr: 91, kicker: false, hometown: 'Del Sol, TX', trait: 'Iron Law', bio: 'Multi-award college defensive destroyer anchoring Del Sol\'s lockdown Fortress.', story: ['2027: Swore to keep the Rio Grande Bell locked inside Badge & Star Square.'] },
    { name: 'Kyle York', pos: 'G', teamId: 'INS', num: 24, age: 23, ovr: 91, kicker: false, hometown: 'Ravenport, MD', trait: 'Rule Enforcer', bio: 'Ballhawk college defensive back converted into the ICBL\'s sharpest young Goalie.', story: ['2027: Refuses to celebrate saves — simply hands the Stone to the official.'] },
    { name: 'Deshawn Burress', pos: 'S', teamId: 'OUT', num: 28, age: 24, ovr: 91, kicker: false, hometown: 'Red Mesa, NM', trait: 'Goal Machine', bio: 'Scored 39 TDs in a single legendary college season; now terrorizing the Border Division.', story: ['2027: Promised 30+ goals in the Centennial Season.'] },
    { name: 'Keke Okorafor', pos: 'F', teamId: 'CRN', num: 11, age: 21, ovr: 89, kicker: false, hometown: 'Port Calliope, LA', trait: 'Crowd Favorite', bio: 'Freshman phenomenon with 81% passing precision directing Port Calliope\'s Mardi Gras attack.', story: ['2027: Youngest starting Fielder in the ICBL.'] },
    { name: 'Mike Landry', pos: 'D', teamId: 'ANV', num: 54, age: 22, ovr: 89, kicker: false, hometown: 'Saline, MI', trait: 'Iron Man', bio: '5-star tackling machine built for Ironhaven\'s bone-rattling Foundry Square.', story: ['2027: Already yelled "check the thermos!" at his introductory presser.'] },
    { name: 'Rico Kenyon', pos: 'W', teamId: 'BND', num: 21, age: 22, ovr: 88, kicker: false, hometown: 'Tuscaloosa, AL', trait: 'Rule Bender', bio: 'Elusive outlaw Wing who fits Tumbleweed Junction\'s chaos like a tailored bandana.', story: ['2027: Fined $5,000 in preseason for wearing mismatched socks.'] },
    { name: 'Dom Gammon', pos: 'S', teamId: 'PEN', num: 3, age: 24, ovr: 87, kicker: true, hometown: 'Tin Harbor, RI', trait: 'Moneyball Boot', bio: 'Dead-eye long-range Kicker specialist signed by Tin Harbor for pennies on the dollar.', story: ['2027: Can drill 38-tile Moon-arc strikes straight through the crease.'] },
    { name: 'Quincy Bayer', pos: 'D', teamId: 'GSX', num: 55, age: 23, ovr: 88, kicker: false, hometown: 'Twinbridge, IL', trait: 'Foundation Stone', bio: 'Award-winning college anchor locking down Southspan Park\'s goal approach.', story: ['2027: Anchors the Green Socks\' Fortress package.'] },
    { name: 'Chauncey Pettis', pos: 'D', teamId: 'BAR', num: 52, age: 23, ovr: 89, kicker: false, hometown: 'Brightwater Harbor, CT', trait: 'Blue Blood', bio: 'Hard-hitting middle enforcer restoring Brightwater\'s championship swagger.', story: ['2027: Leads the Barons\' Harbor title push.'] },
    { name: 'Jimmie Stablein', pos: 'W', teamId: 'ROK', num: 16, age: 23, ovr: 88, kicker: false, hometown: 'Bellhaven, MA', trait: 'Trickster', bio: 'Shifty Bellhaven Wing who perfected "The Bell Tower" triple-lateral.', story: ['2027: Nobody knows where Stablein is cutting next.'] },
    { name: 'Manny Slye', pos: 'S', teamId: 'BRD', num: 13, age: 23, ovr: 88, kicker: false, hometown: 'Port Verity, VA', trait: 'Poet Laureate', bio: 'Smooth Port Verity finisher who recites haikus after top-corner strikes.', story: ['2027: Leading the Bards\' Bayou resurgence.'] },
    { name: 'George Monday', pos: 'G', teamId: 'RST', num: 1, age: 22, ovr: 86, kicker: false, hometown: 'Royse City, TX', trait: 'Hometown Hero', bio: 'Fearless young Riverton Goalie carrying Switchyard Square\'s playoff dreams.', story: ['2027: Shut down Lakeport in his very first exhibition bout.'] },
    { name: 'Nico Cannida', pos: 'D', teamId: 'DOC', num: 90, age: 22, ovr: 86, kicker: false, hometown: 'Hutto, TX', trait: 'Curse Breaker', bio: 'Relentless young Defender trying to single-handedly break Dismal Harbor\'s 1947 Ledger Curse.', story: ['2027: Told OSN "Madame Zofia never met my shoulder pads."'] }
  ];

  // Hall of Fame Legends (Council Canon!)
  const LEGENDS = [
    { id: 'hof_kettleman', name: 'Ezra "Iron Ez" Kettleman', pos: 'D', teamId: 'FRG', num: 50, era: '1930s', ovr: 99, hometown: 'Millgate, PA', trait: 'Iron Jaw', bio: 'Played an entire Crown Clash with a broken jaw. The ICBL MVP Kettleman Hammer bears his name.', stats: { seasons: 13, titles: 2, goals: 44, crushes: 980, steals: 142 } },
    { id: 'hof_radke', name: 'Hollis "Iron Hoof" Radke', pos: 'F', teamId: 'STM', num: 7, era: '1950s-60s', ovr: 98, hometown: 'Aurum Bay, TX', trait: 'Clutch General', bio: 'Delivered Aurum Bay\'s first two Anvil Crowns; played the 1961 Clash with his jaw wired shut.', stats: { seasons: 14, titles: 2, goals: 118, assists: 244, crushes: 310 } },
    { id: 'hof_vasquez', name: 'Teo "Red Flag" Vasquez', pos: 'D', teamId: 'STM', num: 55, era: '1970s-80s', ovr: 96, hometown: 'Corpus Christi, TX', trait: 'Blitz Enforcer', bio: 'Led the ICBL in both crushes and personal fouls in the same season three times.', stats: { seasons: 13, titles: 1, goals: 22, crushes: 1120, steals: 168 } },
    { id: 'hof_mercer', name: 'Dash Mercer', pos: 'W', teamId: 'STM', num: 22, era: '2000s', ovr: 99, hometown: 'Bay City, TX', trait: 'Heart & Hustle', bio: 'All-time yardage king, inventor of the "Stampede Spin," hands every goal Stone to a kid.', stats: { seasons: 14, titles: 1, goals: 214, assists: 132, yards: 16840 } },
    { id: 'hof_quill', name: 'Barnaby "Butterfingers" Quill', pos: 'W', teamId: 'DOC', num: 33, era: '1930s-40s', ovr: 82, hometown: 'Dismal Harbor, ME', trait: 'Cursed Legend', bio: 'Dropped the Stone 11 times in the crease in 1939 — once directly into the harbor.', stats: { seasons: 10, titles: 0, goals: 41, yards: 5420, drops: 64 } },
    { id: 'hof_vantz', name: 'Leopold "Lucky" Vantz', pos: 'F', teamId: 'DOC', num: 13, era: '1970s', ovr: 89, hometown: 'Dismal Harbor, ME', trait: 'One-Year Wonder', bio: 'Carried cursed Dismal Harbor to the 1974 final before the seagull deflection; retired to sell leaky boats.', stats: { seasons: 9, titles: 0, goals: 68, assists: 148, steals: 92 } },
    { id: 'hof_valcourt', name: '"Silk" Teddy Valcourt', pos: 'S', teamId: 'PEA', num: 12, era: '1970s', ovr: 97, hometown: 'Port Lumina, FL', trait: 'Pocket Artist', bio: 'Scored 40 goals in 1975 without getting a single grass stain on his white-and-gold jersey.', stats: { seasons: 13, titles: 1, goals: 268, assists: 94, shots: 610 } },
    { id: 'hof_beaumont', name: 'Jaylo "Prism" Beaumont', pos: 'W', teamId: 'PEA', num: 81, era: '1990s', ovr: 96, hometown: 'Port Lumina, FL', trait: 'Showstopper', bio: 'Son of 1984 Midnight Bowl hero Rocky Beaumont; his backflip celebration was banned Tuesday and copied Friday.', stats: { seasons: 12, titles: 0, goals: 174, assists: 162, yards: 13980 } },
    { id: 'hof_marlowe', name: 'Ezekiel "Zeke" Marlowe', pos: 'F', teamId: 'BRD', num: 10, era: '1950s-60s', ovr: 95, hometown: 'Port Verity, VA', trait: 'Poet Laureate', bio: 'Called tactics in rhyming couplets and delivered his 1962 Kettleman Hammer speech as a sonnet.', stats: { seasons: 13, titles: 1, goals: 96, assists: 221, steals: 118 } },
    { id: 'hof_mabry', name: 'Cyrus "Deacon" Mabry', pos: 'F', teamId: 'LAN', num: 9, era: '1961-74', ovr: 96, hometown: 'Galveston, TX', trait: 'Storm Calmer', bio: 'Sparked the 1971 comeback and led the Lantern Huddle prayer at tile (32,32) before every bout.', stats: { seasons: 14, titles: 1, goals: 109, assists: 215, steals: 124 } },
    { id: 'hof_reyes', name: 'Tobias "The Lighthouse" Reyes', pos: 'G', teamId: 'LAN', num: 58, era: '1983-96', ovr: 97, hometown: 'Galveston, TX', trait: 'Brick by Brick', bio: 'Iron-wall Goalie of Coach Elena Duarte\'s 1985 Storm Bowl champions.', stats: { seasons: 14, titles: 1, saves: 1180, ga: 342, crushes: 110 } },
    { id: 'hof_jubal', name: 'Jubal Okonkwo-Reyes', pos: 'S', teamId: 'PLG', num: 14, era: '1970s', ovr: 95, hometown: 'Harrow Crossing, TX', trait: 'Walk-On Legend', bio: 'Walk-on who launched the full-field "Sower\'s Strike" with 4 seconds left to win the 1976 Mud Bowl.', stats: { seasons: 10, titles: 1, goals: 158, assists: 86, yards: 9400 } },
    { id: 'hof_obadiah', name: 'Marcus "Big Top" Obadiah', pos: 'F', teamId: 'CRN', num: 1, era: '1990s', ovr: 95, hometown: 'Port Calliope, LA', trait: 'Showman', bio: 'Won the 1997 Mardi Midnight Clash in triple-OT and conducted the 300-piece band afterward.', stats: { seasons: 12, titles: 1, goals: 114, assists: 208, steals: 96 } },
    { id: 'hof_bramble', name: 'Tito Vasquez Bramble', pos: 'D', teamId: 'HAM', num: 77, era: '2001-14', ovr: 98, hometown: 'Ironvale, TX', trait: 'Load-Bearing Wall', bio: 'Anchored Ironvale\'s 2008 Fortress — nicknamed "The Load-Bearing Wall."', stats: { seasons: 14, titles: 1, goals: 18, crushes: 1040, steals: 152 } },
    { id: 'hof_quillfeather', name: 'Ezra Quillfeather', pos: 'F', teamId: 'ROK', num: 11, era: '1958-70', ovr: 96, hometown: 'Bellhaven, MA', trait: 'Trickster', bio: 'Lefty wizard who mastered Tobias Vale\'s napkin-drawn "Bell Tower" triple-lateral.', stats: { seasons: 13, titles: 2, goals: 104, assists: 238, steals: 112 } },
    { id: 'hof_rosco', name: 'Rosco "Bargain Bin" Pruitt', pos: 'S', teamId: 'PEN', num: 28, era: '1970s', ovr: 95, hometown: 'Tin Harbor, RI', trait: 'Moneyball', bio: 'Claimed off waivers for $1 and won two Golden Boots. Father of Bandits legend Dez Pruitt.', stats: { seasons: 11, titles: 0, goals: 186, assists: 72, yards: 11940 } },
    { id: 'hof_whitcombe', name: 'Cornelius "Duke" Whitcombe', pos: 'F', teamId: 'BAR', num: 3, era: '1927-39', ovr: 97, hometown: 'Brightwater Harbor, CT', trait: 'Founding Father', bio: 'Wore a wool cap under his leather helmet and captained Brightwater to the first three Crowns (1927-29).', stats: { seasons: 13, titles: 3, goals: 112, assists: 194, steals: 130 } },
    { id: 'hof_tad', name: 'Thaddeus "Tad the Tank" Okonkwo-Reyes', pos: 'S', teamId: 'ANV', num: 32, era: '1980s', ovr: 96, hometown: 'Ironhaven, OH', trait: 'Sure Hands', bio: 'Zero drops in 9 brutal seasons and scored the 1986 Frostbite winner wearing one cleat.', stats: { seasons: 9, titles: 1, goals: 162, assists: 64, yards: 10880 } },
    { id: 'hof_mcgurk', name: '"Red Tape" Rusty McGurk', pos: 'F', teamId: 'BND', num: 0, era: '1958-71', ovr: 93, hometown: 'Tumbleweed Junction, TX', trait: 'Outlaw', bio: 'Served a 6-game suspension in 1966 for building a cash-only tollbooth at the visitors\' tunnel.', stats: { seasons: 14, titles: 0, goals: 94, assists: 188, crushes: 412 } },
    { id: 'hof_novak', name: 'Viktor "Grandmaster" Novak', pos: 'F', teamId: 'BKN', num: 8, era: '2010s-20s', ovr: 97, hometown: 'Kingsport, NY', trait: 'Chess Master', bio: 'Two-time Crown Clash MVP who revolutionized 4-goal targeting math.', stats: { seasons: 12, titles: 2, goals: 126, assists: 264, steals: 144 } },
    { id: 'hof_pendleton', name: 'Arthur "By-The-Book" Pendleton', pos: 'G', teamId: 'INS', num: 24, era: '2000s-10s', ovr: 96, hometown: 'Ravenport, MD', trait: 'Rule Enforcer', bio: 'Shut out Port Calliope in the 2011 Crown Clash and politely handed every saved Stone to the ref.', stats: { seasons: 13, titles: 1, saves: 1245, ga: 318, crushes: 74 } }
  ];

  const SCANDALS = [
    { year: 1947, teamId: 'DOC', title: 'The Ledger Curse', severity: 'Curse', desc: 'Owner Mortimer Grubb stiffed fortune teller Madame Zofia Pell on a $15 reading. "You will never close the books in the black." 0 titles since.' },
    { year: 1961, teamId: 'BAR', title: 'The Silver Ledger', severity: 'Major', desc: 'Brightwater\'s secret payroll cost 10 years of draft picks and sparked a 47-year title drought.' },
    { year: 1963, teamId: 'PEN', title: 'The Thermostat Affair', severity: 'Comedy', desc: 'Tin Harbor killed visitors\' locker room heat in December and paid their $5,000 fine in loose nickels.' },
    { year: 1966, teamId: 'BND', title: 'Visitors\' Tunnel Tollbooth I', severity: 'Suspension', desc: 'Rusty McGurk suspended 6 games for erecting a cash-only tollbooth at the visitors\' entrance.' },
    { year: 1974, teamId: 'ANV', title: 'Blacksmith\'s Brew', severity: 'Major', desc: 'Trainer\'s thermos of pep pills, liniment & grape soda cost Ironhaven 6 forfeited wins. Fans still yell "check the thermos!"' },
    { year: 1978, teamId: 'PEA', title: 'Sequin Cleats Affair', severity: 'Fine', desc: 'Port Lumina wore rhinestone cleats on wet turf, slipped 19 times, and ate a $50,000 uniform fine.' },
    { year: 1979, teamId: 'LAN', title: 'Virgil Crane Bet & Stripped Crown', severity: 'Major', desc: 'Galveston owner bet against his own club; the 1978 Anvil Crown was stripped before fans bought the team.' },
    { year: 1983, teamId: 'CRN', title: 'Confetti Cannon Affair', severity: 'Major', desc: 'Port Calliope blasted 400 lbs of glitter into the visitors\' crease; band director banned and pick lost.' },
    { year: 1988, teamId: 'STM', title: 'Horn Juice Affair', severity: 'Cleared', desc: 'Bo Kettleman\'s failed drug test proved to be grandma\'s pickle brine; cleared, now official sideline drink.' },
    { year: 1988, teamId: 'DOC', title: 'Tollbooth Gate II', severity: 'Comedy', desc: 'Dismal Harbor revived the Bandits\' tollbooth gag in the visitors\' lot to pay the light bill.' },
    { year: 1989, teamId: 'SOV', title: 'Midnight Moving Trucks', severity: 'Relocation', desc: 'The original Riverton club snuck out at 2:14 AM in 18 moving vans to become Lakeport.' },
    { year: 1999, teamId: 'BND', title: '50-Yard Line Fish Fry', severity: 'Suspension', desc: 'Tumbleweed Junction\'s defense suspended 1 game for frying catfish on tile (32,32) without a permit.' },
    { year: 2003, teamId: 'GMB', title: 'Point-Shave Panic', severity: 'Ban', desc: 'Mirage City reserve Goalie caught letting in a soft shot to hit the over; banned for life.' },
    { year: 2006, teamId: 'SOV', title: 'Ghost Yacht-Wax Endorsements', severity: 'Cap Cheat', desc: 'Lakeport bypassed the cap with $12M in fake yacht-wax ads; docked two 1st-round picks.' },
    { year: 2017, teamId: 'BKN', title: 'Brass Pocket Mirror', severity: 'Fine', desc: 'Kingsport assistant flashed enemy targeting tells from the press box; $250K fine.' }
  ];

  const OSN_CAST = [
    { id: 'dia', name: 'Dia Gratias', icon: '🙏✨🎤', role: 'OSN Lead Reporter' },
    { id: 'dragon', name: 'Dragon', icon: '🐉🔥🎤', role: 'Dragon at Noon' },
    { id: 'silas', name: 'Silas Forgewright', icon: '📜⚜️', role: 'ICBL Historian' },
    { id: 'corvin', name: 'Corvin Blackbridge', icon: '🐦‍⬛📜', role: 'Black Flag Ledger' },
    { id: 'lafitte', name: 'Comm. Remy Lafitte', icon: '⚜️', role: 'ICBL Commissioner' }
  ];

  const CANON_TITLES = {
    1927: { champ: 'BAR', runner: 'FRG', score: '6-4', mvp: 'Cornelius "Duke" Whitcombe (F, BAR)', note: 'Inaugural ICBL Crown Clash after the Bellwether Hotel charter.' },
    1928: { champ: 'BAR', runner: 'STM', score: '5-3', mvp: 'Cornelius "Duke" Whitcombe (F, BAR)', note: 'Barons repeat in coastal sleet.' },
    1929: { champ: 'BAR', runner: 'FRG', score: '7-5', mvp: 'Cornelius "Duke" Whitcombe (F, BAR)', note: 'Founders Era three-peat.' },
    1934: { champ: 'BAR', runner: 'FRG', score: '5-4', mvp: 'Ezra "Iron Ez" Kettleman (D, FRG)', note: 'Original Harbor Fog Bowl — fans only heard the winning kick.' },
    1942: { champ: 'FRG', runner: 'HAM', score: '6-5', mvp: 'Ezra "Iron Ez" Kettleman (D, FRG)', note: 'Empty Benches wartime classic.' },
    1946: { champ: 'BAR', runner: 'STM', score: '7-4', mvp: 'Otis Pembridge (D, BAR)', note: 'Homecoming Boom triumph.' },
    1951: { champ: 'HAM', runner: 'BAR', score: '4-3', mvp: 'Amos "Anvil" Kettering (D, HAM)', note: 'The Flood Bowl in ankle-deep water.' },
    1956: { champ: 'FRG', runner: 'CRN', score: '8-5', mvp: 'Stanko Novak Sr. (S, FRG)', note: 'Millgate smothers Port Calliope.' },
    1958: { champ: 'STM', runner: 'FRG', score: '9-6', mvp: 'Hollis "Iron Hoof" Radke (F, STM)', note: 'First Anvil Crown for Aurum Bay — the Dynasty begins.' },
    1961: { champ: 'STM', runner: 'BAR', score: '7-6', mvp: 'Hollis "Iron Hoof" Radke (F, STM)', note: 'Radke played with his jaw wired shut.' },
    1962: { champ: 'BRD', runner: 'FRG', score: '8-7', mvp: 'Ezekiel "Zeke" Marlowe (F, BRD)', note: 'Midnight Encore — crowd sang for 41 straight minutes.' },
    1963: { champ: 'ROK', runner: 'FRG', score: '6-5', mvp: 'Ezra Quillfeather (F, ROK)', note: 'Bell Fog Game — hidden-Stone trick winner.' },
    1968: { champ: 'ROK', runner: 'STM', score: '9-8', mvp: 'Ezra Quillfeather (F, ROK)', note: 'The Bell Tower triple-lateral seals Crown #2.' },
    1971: { champ: 'LAN', runner: 'PEA', score: '8-7', mvp: 'Cyrus "Deacon" Mabry (F, LAN)', note: 'Galveston rallies under the Open Field Act.' },
    1973: { champ: 'FRG', runner: 'STM', score: '6-2', mvp: 'Stanko "Blast Furnace" Kovacs (D, FRG)', note: 'Blast Furnace Clash in freezing soot.' },
    1974: { champ: 'STM', runner: 'DOC', score: '6-5', mvp: 'Leopold "Lucky" Vantz (F, DOC)', note: 'Fog Bowl of Sorrow — Dockhounds led 5-0 before the seagull deflection.' },
    1975: { champ: 'PEA', runner: 'HAM', score: '10-6', mvp: '"Silk" Teddy Valcourt (S, PEA)', note: 'Valcourt\'s 40-goal season ends spotless.' },
    1976: { champ: 'PLG', runner: 'BAR', score: '5-4', mvp: 'Jubal Okonkwo-Reyes (S, PLG)', note: '1976 Mud Bowl — full-field Sower\'s Strike with 4 seconds left!' },
    1978: { champ: 'HAM', runner: 'LAN', score: '7-6', mvp: 'Dutch Rourke (S, HAM)', note: 'Galveston\'s 1978 title later stripped in the Crane scandal; Hammerhands awarded Crown.' },
    1979: { champ: 'STM', runner: 'FRG', score: '9-8', mvp: 'Teo "Red Flag" Vasquez (D, STM)', note: 'Gold Rush Clash — Stampede rally from 4 down in hail at 0:03.' },
    1984: { champ: 'PEA', runner: 'ANV', score: '8-7', mvp: 'Rocky Beaumont (W, PEA)', note: 'Midnight Bowl played by car headlights during a blackout.' },
    1985: { champ: 'LAN', runner: 'FRG', score: '6-5', mvp: 'Tobias "The Lighthouse" Reyes (G, LAN)', note: 'Storm Bowl redemption — Coach Elena Duarte\'s "No Shortcuts" stand.' },
    1986: { champ: 'ANV', runner: 'PEA', score: '5-4', mvp: 'Thaddeus "Tad the Tank" Okonkwo-Reyes (S, ANV)', note: 'Frostbite Clash (-9°F) — Tad\'s one-shoe winner.' },
    1987: { champ: 'BND', runner: 'FRG', score: '9-8', mvp: 'Boone "No Vacancy" Thibodeaux (D, BND)', note: 'Unlicensed Clash — kick from a moved spot; trophy still impounded.' },
    1988: { champ: 'PEN', runner: 'SOV', score: '5-4', mvp: 'Eddie Farrow (F, PEN)', note: 'Penny Clash — Tin Harbor stuns billionaire Lakeport.' },
    1992: { champ: 'SOV', runner: 'HAM', score: '11-7', mvp: 'Preston "Platinum" Vance (S, SOV)', note: 'Yacht Club Classic — Lakeport\'s first Crown after the Riverton move.' },
    1994: { champ: 'FRG', runner: 'PEA', score: '7-5', mvp: 'Dante Kowalski (D, FRG)', note: 'Millgate grinds out a fourth Anvil Crown.' },
    1997: { champ: 'CRN', runner: 'INS', score: '10-9', mvp: 'Marcus "Big Top" Obadiah (F, CRN)', note: 'Mardi Midnight Clash — triple-OT hook-and-ladder at 12:41 AM.' },
    1999: { champ: 'BSX', runner: 'LAN', score: '7-6', mvp: 'Seamus "Northbank" Callahan (F, BSX)', note: 'Blue Socks ride the Bridge Freeze to their first Crown.' },
    2001: { champ: 'SOV', runner: 'ROK', score: '10-6', mvp: 'Preston "Platinum" Vance (S, SOV)', note: 'Lakeport claims a second Anvil Crown.' },
    2004: { champ: 'STM', runner: 'BAR', score: '8-5', mvp: 'Dash Mercer (W, STM)', note: 'Mercer spins for a hat trick and gives every Stone to kids in row 1.' },
    2005: { champ: 'GSX', runner: 'HAM', score: '6-5', mvp: 'Rory "Emerald" McNally (D, GSX)', note: 'Emerald Miracle — 55-tile counterattack winner.' },
    2008: { champ: 'HAM', runner: 'SOV', score: '7-4', mvp: 'Tito Vasquez Bramble (D, HAM)', note: '"The Load-Bearing Wall" locks down Lakeport.' },
    2009: { champ: 'BAR', runner: 'STM', score: '8-7', mvp: 'Julian Ashford (F, BAR)', note: 'End of The Long Winter — Brightwater\'s first title in 47 years!' },
    2011: { champ: 'INS', runner: 'CRN', score: '5-0', mvp: 'Arthur "By-The-Book" Pendleton (G, INS)', note: 'Red-Tape Shutout — zero fouls, zero goals allowed, zero dances.' },
    2013: { champ: 'BKN', runner: 'STM', score: '8-7', mvp: 'Viktor "Grandmaster" Novak (F, BKN)', note: 'Gambit Clash — four formation swaps in the final bout.' },
    2014: { champ: 'BSX', runner: 'FRG', score: '8-6', mvp: 'Declan Shaw (S, BSX)', note: 'Blue Socks claim Crown #2.' },
    2016: { champ: 'STM', runner: 'LAN', score: '9-7', mvp: 'Caleb "Iron Spur" Vance (F, STM)', note: 'Aurum Bay reaches five Anvil Crowns.' },
    2017: { champ: 'GMB', runner: 'BKN', score: '11-10', mvp: 'Rico "High Stakes" Vega (S, GMB)', note: 'Snake Eyes Clash — pulled their Goalie to win at the horn!' },
    2018: { champ: 'SOV', runner: 'PEA', score: '9-7', mvp: 'Sterling Mercer-Cole (S, SOV)', note: 'Lakeport buys a third Anvil Crown.' },
    2019: { champ: 'OUT', runner: 'BSX', score: '10-8', mvp: 'Hank "Canyon" Morales (S, OUT)', note: 'First Crown Clash swung by the new ON FIRE Hot Hand Rule.' },
    2021: { champ: 'BKN', runner: 'HAM', score: '7-5', mvp: 'Viktor "Grandmaster" Novak (F, BKN)', note: 'Kingsport checkmates Ironvale in the 1v1 square.' },
    2022: { champ: 'STM', runner: 'FRG', score: '9-8', mvp: 'Beau Radke III (F, STM)', note: 'Stampede capture their record 6th Anvil Crown — Dynasty cemented!' }
  };

  function build100YearHistory() {
    const history = [];
    const mvpFirst = ['Hollis', 'Ezra', 'Cyrus', 'Dutch', 'Tobias', 'Marcus', 'Boone', 'Rosco', 'Tito', 'Rafael', 'Otis', 'Viktor', 'Declan', 'Gideon', 'Bram', 'Nolan'];
    const mvpLast = ['Callahan', 'Kowalski', 'Mendoza', 'Vance', 'Kettering', 'Mercer', 'Reyes', 'Broussard', 'Whitcombe', 'Thibodeaux', 'Dune', 'Valcourt', 'Marlowe', 'Pruitt', 'Ashford', 'Kovacs'];
    const mvpPos = ['S', 'F', 'W', 'D', 'G'];
    const titleCap = { STM: 6, DOC: 0, RST: 0, BTO: 0, FED: 0, PLG: 1, PEN: 1, BND: 1, CRN: 1, ANV: 1, BRD: 1, GSX: 1, INS: 1, GMB: 1, OUT: 1, LAN: 2, PEA: 2, ROK: 2, BSX: 2, BKN: 2, HAM: 3, SOV: 3, FRG: 5, BAR: 5 };
    const counts = {};
    Object.values(CANON_TITLES).forEach(c => { counts[c.champ] = (counts[c.champ] || 0) + 1; });

    for (let y = 1927; y <= 2026; y++) {
      if (CANON_TITLES[y]) {
        const c = CANON_TITLES[y];
        history.push({ year: y, champ: c.champ, runner: c.runner, score: c.score, mvp: c.mvp, note: c.note });
        continue;
      }
      const eligible = TEAMS.filter(t => t.founded <= y && t.id !== 'DOC' && t.id !== 'RST' && t.id !== 'BTO' && t.id !== 'FED');
      const underCap = eligible.filter(t => (counts[t.id] || 0) < (titleCap[t.id] || 2));
      const pool = underCap.length ? underCap : eligible.filter(t => t.id !== 'STM');
      const champTeam = pool[(y * 7 + 13) % pool.length];
      counts[champTeam.id] = (counts[champTeam.id] || 0) + 1;
      const runners = eligible.filter(t => t.id !== champTeam.id);
      const runnerTeam = runners[(y * 11 + 5) % runners.length];
      const wG = 5 + ((y * 3) % 6);
      const lG = Math.max(2, wG - 1 - (y % 3));
      const mvpName = mvpFirst[(y * 3) % mvpFirst.length] + ' ' + mvpLast[(y * 7) % mvpLast.length];
      const era = ERAS.find(e => y >= e.start && y <= e.end);
      history.push({
        year: y, champ: champTeam.id, runner: runnerTeam.id, score: wG + '-' + lG,
        mvp: mvpName + ' (' + mvpPos[y % mvpPos.length] + ', ' + champTeam.abbr + ')',
        note: (era ? era.name : 'ICBL') + ' Crown Clash — ' + champTeam.city + ' hoists the Anvil Crown.'
      });
    }
    return history;
  }

  const SEEDED_RECORDS = {
    singleGame: {
      goals:   { val: 6, player: '"Silk" Teddy Valcourt', teamId: 'PEA', year: 1975 },
      assists: { val: 5, player: 'Viktor "Grandmaster" Novak', teamId: 'BKN', year: 2015 },
      saves:   { val: 16, player: 'Arthur "By-The-Book" Pendleton', teamId: 'INS', year: 2011 },
      crushes: { val: 11, player: 'Teo "Red Flag" Vasquez', teamId: 'STM', year: 1979 },
      yards:   { val: 218, player: 'Dash Mercer', teamId: 'STM', year: 2004 }
    },
    singleSeason: {
      goals:   { val: 40, player: '"Silk" Teddy Valcourt', teamId: 'PEA', year: 1975 },
      assists: { val: 29, player: 'Viktor "Grandmaster" Novak', teamId: 'BKN', year: 2015 },
      saves:   { val: 128, player: 'Tobias "The Lighthouse" Reyes', teamId: 'LAN', year: 1985 },
      crushes: { val: 94, player: 'Teo "Red Flag" Vasquez', teamId: 'STM', year: 1979 },
      yards:   { val: 1680, player: 'Dash Mercer', teamId: 'STM', year: 2004 }
    },
    career: {
      goals:   { val: 268, player: '"Silk" Teddy Valcourt', teamId: 'PEA', year: 1982 },
      assists: { val: 264, player: 'Viktor "Grandmaster" Novak', teamId: 'BKN', year: 2023 },
      saves:   { val: 1245, player: 'Arthur "By-The-Book" Pendleton', teamId: 'INS', year: 2016 },
      crushes: { val: 1120, player: 'Teo "Red Flag" Vasquez', teamId: 'STM', year: 1985 },
      yards:   { val: 16840, player: 'Dash Mercer', teamId: 'STM', year: 2012 }
    }
  };

  const FIRST_NAMES = [
    'Marcus', 'Bo', 'Tito', 'Hollis', 'Cyrus', 'Jubal', 'Micah', 'Dash', 'Viktor', 'Declan',
    'Rico', 'Caleb', 'Hank', 'Seamus', 'Rory', 'Preston', 'Dante', 'Gideon', 'Bram', 'Nolan',
    'Beau', 'Mateo', 'Diego', 'Hector', 'Carlos', 'Rafael', 'Luis', 'Javier', 'Tomas', 'Elias',
    'Darius', 'Malik', 'Devon', 'Trey', 'Kendrick', 'Jalen', 'Rashad', 'Terrell', 'Lamar', 'Xavier',
    'Colt', 'Wyatt', 'Sawyer', 'Garrett', 'Tucker', 'Cody', 'Shane', 'Brett', 'Wade', 'Travis',
    'Connor', 'Liam', 'Owen', 'Finn', 'Gavin', 'Kieran', 'Ewan', 'Callum', 'Bodie', 'Sutton'
  ];

  const LAST_NAMES = [
    'Radke', 'Mercer', 'Vasquez', 'Kettleman', 'Mabry', 'Reyes', 'Bramble', 'Pruitt', 'Quill', 'Marlowe',
    'Beaumont', 'Valcourt', 'Broussard', 'Delacroix', 'Obadiah', 'Kettering', 'Dune', 'Whitcombe', 'Montalvo', 'Brannigast',
    'McGurk', 'Thibodeaux', 'Kovacs', 'Pendleton', 'Callahan', 'McNally', 'Novak', 'Vega', 'Boone', 'Morales',
    'Castillo', 'Herrera', 'Salazar', 'Navarro', 'Delgado', 'Vargas', 'Ortega', 'Mendoza', 'Guerrero', 'Cisneros',
    'Hawkins', 'Caldwell', 'Thornton', 'Whitaker', 'Prescott', 'Galloway', 'Holloway', 'McAllister', 'Strickland', 'Pritchard',
    'Booker', 'Singleton', 'Freeman', 'Coleman', 'Simmons', 'Jenkins', 'Henderson', 'Patterson', 'Kowalski', 'Okafor'
  ];

  const HOMETOWNS = [
    'Bay City, TX', 'Galveston, TX', 'Ironvale, TX', 'Harrow Crossing, TX', 'Aurum Bay, TX',
    'Tumbleweed Junction, TX', 'Rio Bravo, TX', 'Del Sol, TX', 'Port Calliope, LA', 'Port Lumina, FL',
    'Port Verity, VA', 'Bellhaven, MA', 'Brightwater Harbor, CT', 'Tin Harbor, RI', 'Dismal Harbor, ME',
    'Millgate, PA', 'Ironhaven, OH', 'Riverton, OH', 'Lakeport, MI', 'Twinbridge, IL',
    'Kingsport, NY', 'Ravenport, MD', 'Mirage City, NV', 'Red Mesa, NM'
  ];

  const TRAITS = [
    { id: 'brick', name: 'Brick by Brick', desc: 'Steady two-way consistency & locker-room anchor' },
    { id: 'clutch', name: 'Bout 4 Ice', desc: '+6 rating in the final bout & Crown Clash' },
    { id: 'hothand', name: 'Hot Hand Spark', desc: 'Deadly shooting & speed when ON FIRE' },
    { id: 'ironman', name: 'Iron Man', desc: 'Tough armored frame, rarely drops the Stone' },
    { id: 'chess', name: 'Film Junkie', desc: 'Reads 4-goal intrigue & passes with precision' },
    { id: 'party', name: 'Midway Regular', desc: 'Electric playmaker, 2x scandal risk' },
    { id: 'outlaw', name: 'Rule Bender', desc: 'Heavy crusher, higher collusion & fine risk' },
    { id: 'showman', name: 'Crowd Favorite', desc: 'Ignites the arena on every goal & save' }
  ];

  const LEAGUE_DATA = {
    league: LEAGUE,
    formations: FORMATIONS,
    eras: ERAS,
    commissioners: COMMISSIONERS,
    ruleMoments: RULE_MOMENTS,
    teams: TEAMS,
    rivalries: RIVALRIES,
    featuredStars: FEATURED_STARS,
    legends: LEGENDS,
    scandals: SCANDALS,
    osnCast: OSN_CAST,
    history100: build100YearHistory(),
    seededRecords: SEEDED_RECORDS,
    firstNames: FIRST_NAMES,
    lastNames: LAST_NAMES,
    hometowns: HOMETOWNS,
    traits: TRAITS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LEAGUE_DATA;
  else global.LEAGUE_DATA = LEAGUE_DATA;
})(typeof window !== 'undefined' ? window : globalThis);
