// Casa O'Faydin — World Map, Textures, NPCs, Quests, Pickups & Friendly Foes
window.CasaWorld = (function () {
  // Tile legend:
  // 0 = Open Cobble / Town Square (Safe zone)
  // 1 = Timber Cottage Wall (warm matte plaster & beams)
  // 2 = Stone Garden Wall (cobble blocks)
  // 3 = Pine Forest Wall (chunky pixel trees)
  // 4 = Harbor Water Edge (sparkling blue water)
  // 5 = Cottage Wall with Warm Window
  // 6 = Wooden Fence / Gate Post
  // 7 = Open Grass Meadow (Outskirts - East)
  // 8 = Open Woodland Trail (Outskirts - North)
  // 9 = Wooden Pier Planks (South Harbor)

  const MAP_W = 24;
  const MAP_H = 22;

  // prettier-ignore
  const RAW_MAP = [
    "333333333333333333333333",
    "388888888888833777777773",
    "388388888388833777777773",
    "388888888888866777777773",
    "388888888888877777777773",
    "222228882222266777777773",
    "151120000000277777777773",
    "100000000000077777777773",
    "500000000000077777777773",
    "100000000000077777777773",
    "100000000000077777777773",
    "500000000000077777777773",
    "100000000000277777777773",
    "151120000000266777777773",
    "222220000000222777777773",
    "444429999992444666666663",
    "444449999994444444444444",
    "444449999994444444444444",
    "444449999994444444444444",
    "444449999994444444444444",
    "444444444444444444444444",
    "444444444444444444444444",
  ];

  const MAP = RAW_MAP.map((row) => row.split("").map((ch) => parseInt(ch, 10)));

  function isSolid(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    const t = MAP[ty][tx];
    return t === 1 || t === 2 || t === 3 || t === 4 || t === 5 || t === 6;
  }

  function getZoneName(x, y) {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return "Town Square";
    const t = MAP[ty][tx];
    if (t === 9) return "Sunhaven Pier";
    if (t === 7) return "Sunny Meadow";
    if (t === 8) return "North Woods";
    return "Town Square";
  }

  // Procedural 32x32 blocky pixel-art wall textures (Minecraft + Daggerfall matte feel)
  function createWallTextures() {
    const textures = {};

    function makeTex(drawFn) {
      const c = document.createElement("canvas");
      c.width = 32;
      c.height = 32;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx);
      return c;
    }

    // 1: Timber-framed cottage wall
    textures[1] = makeTex((ctx) => {
      ctx.fillStyle = "#e6d8bc";
      ctx.fillRect(0, 0, 32, 32);
      // subtle plaster speckles
      ctx.fillStyle = "#d9c8a7";
      for (let i = 0; i < 18; i++) {
        ctx.fillRect((i * 7) % 28 + 2, (i * 11) % 26 + 3, 2, 2);
      }
      // timber beams
      ctx.fillStyle = "#6e4a2b";
      ctx.fillRect(0, 0, 32, 4);
      ctx.fillRect(0, 28, 32, 4);
      ctx.fillRect(0, 0, 4, 32);
      ctx.fillRect(28, 0, 4, 32);
      ctx.fillRect(14, 0, 4, 32);
      // stone base
      ctx.fillStyle = "#8a857a";
      ctx.fillRect(0, 25, 32, 7);
      ctx.fillStyle = "#6d685e";
      ctx.fillRect(0, 25, 32, 2);
    });

    // 2: Stone garden wall
    textures[2] = makeTex((ctx) => {
      ctx.fillStyle = "#8c8b82";
      ctx.fillRect(0, 0, 32, 32);
      const colors = ["#9e9d93", "#7d7c73", "#a8a599", "#87867c"];
      for (let row = 0; row < 4; row++) {
        const y = row * 8;
        const off = (row % 2) * 8;
        for (let col = -1; col < 3; col++) {
          const x = col * 16 + off;
          ctx.fillStyle = colors[(row + col + 4) % colors.length];
          ctx.fillRect(x + 1, y + 1, 14, 6);
        }
      }
      // moss cap
      ctx.fillStyle = "#568249";
      ctx.fillRect(0, 0, 32, 4);
      ctx.fillStyle = "#6e9e5d";
      ctx.fillRect(4, 2, 8, 3);
      ctx.fillRect(20, 2, 7, 3);
    });

    // 3: Pine Forest Wall
    textures[3] = makeTex((ctx) => {
      ctx.fillStyle = "#2b4d37";
      ctx.fillRect(0, 0, 32, 32);
      // tree trunks
      ctx.fillStyle = "#5c3d26";
      ctx.fillRect(5, 16, 6, 16);
      ctx.fillRect(21, 18, 6, 14);
      // blocky foliage
      ctx.fillStyle = "#3a6e47";
      ctx.fillRect(1, 2, 14, 16);
      ctx.fillRect(16, 4, 15, 16);
      ctx.fillStyle = "#4d8c57";
      ctx.fillRect(3, 4, 10, 8);
      ctx.fillRect(18, 6, 11, 8);
      ctx.fillStyle = "#68ab6c";
      ctx.fillRect(5, 5, 5, 4);
      ctx.fillRect(20, 7, 6, 4);
    });

    // 4: Harbor Water Barrier (sparkling blue waves)
    textures[4] = makeTex((ctx) => {
      ctx.fillStyle = "#3a7ca5";
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#4d94bd";
      ctx.fillRect(0, 0, 32, 12);
      ctx.fillStyle = "#8bc8e6";
      ctx.fillRect(4, 6, 10, 2);
      ctx.fillRect(18, 14, 10, 2);
      ctx.fillRect(6, 22, 12, 2);
      // wooden pier rail hint on top
      ctx.fillStyle = "#805836";
      ctx.fillRect(0, 27, 32, 5);
    });

    // 5: Cottage wall with cozy glowing window
    textures[5] = makeTex((ctx) => {
      ctx.drawImage(textures[1], 0, 0);
      // wooden window frame
      ctx.fillStyle = "#54361e";
      ctx.fillRect(8, 8, 16, 14);
      // warm cozy matte panes
      ctx.fillStyle = "#f7d47c";
      ctx.fillRect(10, 10, 5, 4);
      ctx.fillRect(17, 10, 5, 4);
      ctx.fillRect(10, 16, 5, 4);
      ctx.fillRect(17, 16, 5, 4);
      // flower box
      ctx.fillStyle = "#7a4a27";
      ctx.fillRect(7, 21, 18, 4);
      ctx.fillStyle = "#4a8c4a";
      ctx.fillRect(9, 19, 14, 3);
      ctx.fillStyle = "#d95b43";
      ctx.fillRect(10, 18, 3, 2);
      ctx.fillRect(19, 18, 3, 2);
    });

    // 6: Wooden Fence / Gate Post
    textures[6] = makeTex((ctx) => {
      ctx.fillStyle = "#5b8a55";
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#8c5d36";
      ctx.fillRect(2, 6, 6, 26);
      ctx.fillRect(24, 6, 6, 26);
      ctx.fillRect(0, 11, 32, 4);
      ctx.fillRect(0, 21, 32, 4);
      ctx.fillStyle = "#a87447";
      ctx.fillRect(2, 6, 6, 2);
      ctx.fillRect(24, 6, 6, 2);
    });

    return textures;
  }

  // 5 Diverse, Friendly Townsfolk NPCs with Morrowind-style topics, shared disposition (0-100), and 1 quest each
  function createInitialNPCs() {
    return [
      {
        id: "maren",
        name: "Maren",
        role: "Lantern Keeper",
        x: 9.2,
        y: 6.8,
        disposition: 55,
        likes: { admire: 14, joke: 8, help: 12, song: 10 },
        face: { skin: 0, hair: 3, hat: 5, outfit: 1, eyes: 1 },
        greeting: "Welcome, little pilgrim! Sunhaven Square is always safer when neighbors share a kind word.",
        about: "I light the town lanterns every dusk so travelers can find their way home.",
        rumors: [
          "They say two sweet rescue puppies named Gracie and Willow love playing near the pier!",
          "Our Town Square is a safe haven. Silly Spark-Bugs stay out in the Sunny Meadow.",
          "Tap the Light button anytime if you want to see the lanterns glow at dusk.",
        ],
        quest: {
          id: "q_cheer",
          title: "Brighten the Square",
          summary: "Cheer up Maren to mood 70+ using the Persuasion Wheel!",
          state: "available", // available | active | ready | done
          rewardCoins: 15,
          checkReady: (npc) => npc.disposition >= 70,
          offerText: "Would you help me test our Pilgrim Cheer? Use Admire, Joke, Help, or Hum Song until my mood reaches 70!",
          activeText: "Try the Persuasion Wheel buttons below until my mood reaches 70 or higher!",
          readyText: "Oh, what a warm heart you have! My lantern feels twice as bright. Here are 15 coins!",
          doneText: "Thank you again, friend! You brought real sunshine to the square.",
        },
      },
      {
        id: "tariq",
        name: "Tariq",
        role: "Village Baker",
        x: 5.5,
        y: 10.6,
        disposition: 50,
        likes: { admire: 10, joke: 12, help: 15, song: 8 },
        face: { skin: 2, hair: 0, hat: 4, outfit: 3, eyes: 0 },
        greeting: "Peace be with you, traveler! Fresh honey buns are cooling on the sill.",
        about: "I bake bread for the whole harbor and keep a small market stall right here.",
        rumors: [
          "Golden Berries grow in the Sunny Meadow just east of the town gate!",
          "A giant friendly blue whale was spotted swimming far past Sunhaven Pier this morning.",
          "If you ever get booped by a bug, come back to town—your hearts refill gently!",
        ],
        hasShop: true,
        shopItems: [
          { id: "bun", name: "Warm Honey Bun (+All Hearts)", price: 5, effect: "heal" },
          { id: "charm", name: "Pilgrim Star Charm (+Speed)", price: 15, effect: "speed" },
        ],
        quest: {
          id: "q_berries",
          title: "Three Meadow Berries",
          summary: "Pick up 3 Golden Berries in the Sunny Meadow (east).",
          state: "available",
          rewardCoins: 20,
          targetKind: "berry",
          targetCount: 3,
          offerText: "I am baking a berry pie for Odin and Fae! Could you gather 3 Golden Berries from the Sunny Meadow to the east?",
          activeText: "Head east through the gate into the Sunny Meadow and walk over 3 Golden Berries.",
          readyText: "Golden, sweet, and sun-ripened! You are a wonderful helper. Take these 20 coins!",
          doneText: "The berry pie smells amazing! Stop by the market anytime, friend.",
        },
      },
      {
        id: "sora",
        name: "Sora",
        role: "Harbor Guide",
        x: 8.2,
        y: 16.5,
        disposition: 52,
        likes: { admire: 8, joke: 14, help: 12, song: 14 },
        face: { skin: 1, hair: 4, hat: 1, outfit: 2, eyes: 2 },
        greeting: "Ahoy from Sunhaven Pier! Hear the waves lapping the planks?",
        about: "I guide boats into port and keep an eye on the sunny meadow trails.",
        rumors: [
          "Aim your center crosshair at a Spark-Bug and tap ZAP to send it home in a puff of light!",
          "Nobody ever loses coins here—even if you tumble, you keep every coin you earned.",
          "Nana Bea up by the north path has the best stories in the whole valley.",
        ],
        quest: {
          id: "q_bugs",
          title: "Bug Boop Patrol",
          summary: "Zap 3 Spark-Bugs or Buzzy Beetles in the Sunny Meadow.",
          state: "available",
          rewardCoins: 25,
          targetStat: "foesZapped",
          targetCount: 3,
          offerText: "A few bouncy Spark-Bugs are buzzing near our picnic spot in the Sunny Meadow. Can you zap 3 of them so they puff home?",
          activeText: "Head east to the Sunny Meadow, line up a bug in your crosshair, and tap ZAP!",
          readyText: "Splendid aiming! The meadow picnic is peaceful again. Here are 25 coins for your trouble!",
          doneText: "Smooth sailing, pilgrim! You are a natural harbor scout.",
        },
      },
      {
        id: "bea",
        name: "Nana Bea",
        role: "Storyteller",
        x: 7.4,
        y: 6.2,
        disposition: 60,
        likes: { admire: 12, joke: 15, help: 10, song: 15 },
        face: { skin: 4, hair: 3, hat: 0, outfit: 4, eyes: 2 },
        greeting: "Well hello there, sweet pilgrim! Pull up a cobblestone and rest a moment.",
        about: "I collect happy stories from kids and grandparents alike so no good tale is forgotten.",
        rumors: [
          "Gracie the little puppy dropped her favorite blue ribbon up in the North Woods!",
          "Kofi the carpenter is mending the pier benches if you want to lend him a hand.",
          "Humming a song on the Persuasion Wheel always makes me smile.",
        ],
        quest: {
          id: "q_ribbon",
          title: "Find Gracie's Ribbon",
          summary: "Find the lost Blue Ribbon in the North Woods.",
          state: "available",
          rewardCoins: 20,
          targetKind: "ribbon",
          targetCount: 1,
          offerText: "Little Gracie dropped her bright blue ribbon while chasing butterflies in the North Woods. Would you fetch it for me?",
          activeText: "Walk north through the stone arch into the North Woods and look for a bright blue ribbon!",
          readyText: "You found Gracie's blue ribbon! Oh, she and Willow will be wagging their tails all day. Here are 20 coins!",
          doneText: "Thank you, dear! Keep sharing kindness everywhere you wander.",
        },
      },
      {
        id: "kofi",
        name: "Kofi",
        role: "Master Carpenter",
        x: 10.6,
        y: 11.4,
        disposition: 48,
        likes: { admire: 15, joke: 9, help: 14, song: 11 },
        face: { skin: 3, hair: 1, hat: 3, outfit: 0, eyes: 0 },
        greeting: "Good day, builder! Solid timber and honest work make a happy town.",
        about: "I craft wooden piers, cottage beams, and cozy benches for grandparents to sit and watch the boats.",
        rumors: [
          "Fallen Pine Logs are easy to spot along the North Woods trail.",
          "Tariq's Star Charm makes your pilgrim boots extra zippy!",
          "Try switching between Day and Starlight with the Light button—the whole town glows!",
        ],
        quest: {
          id: "q_logs",
          title: "Woodland Timber",
          summary: "Collect 3 Fallen Pine Logs in the North Woods.",
          state: "available",
          rewardCoins: 25,
          targetKind: "log",
          targetCount: 3,
          offerText: "I'm building a new bench on Sunhaven Pier. Could you gather 3 Fallen Pine Logs from the North Woods?",
          activeText: "Walk north through the arch into the North Woods and pick up 3 Fallen Pine Logs.",
          readyText: "Fine sturdy pine! That pier bench will last a hundred years. Take these 25 coins, friend!",
          doneText: "The new bench is ready for anyone who wants to watch the harbor waves.",
        },
      },
    ];
  }

  function createInitialPickups() {
    return [
      // Golden Berries in Sunny Meadow (East)
      { id: "b1", kind: "berry", name: "Golden Berry", x: 16.5, y: 7.5, collected: false },
      { id: "b2", kind: "berry", name: "Golden Berry", x: 19.5, y: 9.8, collected: false },
      { id: "b3", kind: "berry", name: "Golden Berry", x: 17.8, y: 12.2, collected: false },
      // Fallen Pine Logs in North Woods
      { id: "l1", kind: "log", name: "Pine Log", x: 4.5, y: 3.5, collected: false },
      { id: "l2", kind: "log", name: "Pine Log", x: 9.5, y: 2.2, collected: false },
      { id: "l3", kind: "log", name: "Pine Log", x: 11.2, y: 4.2, collected: false },
      // Gracie's Blue Ribbon in North Woods
      { id: "r1", kind: "ribbon", name: "Gracie's Blue Ribbon", x: 6.5, y: 1.8, collected: false },
    ];
  }

  function createInitialProps() {
    return [
      { kind: "fountain", x: 8.5, y: 9.2 },
      { kind: "lantern", x: 5.5, y: 7.2, light: true },
      { kind: "lantern", x: 11.2, y: 7.2, light: true },
      { kind: "lantern", x: 11.2, y: 11.8, light: true },
      { kind: "lantern", x: 6.5, y: 15.5, light: true },
      { kind: "lantern", x: 9.5, y: 15.5, light: true },
      { kind: "lantern", x: 6.5, y: 5.2, light: true },
    ];
  }

  function createInitialFoes() {
    return [
      { id: "f1", kind: "sparkbug", name: "Spark-Bug", x: 15.8, y: 8.8, homeX: 16.0, homeY: 8.8, hp: 2, maxHp: 2, bob: 0, alive: true, respawnTimer: 0, hitFlash: 0 },
      { id: "f2", kind: "beetle", name: "Buzzy Beetle", x: 18.2, y: 7.2, homeX: 18.2, homeY: 7.2, hp: 2, maxHp: 2, bob: 1.5, alive: true, respawnTimer: 0, hitFlash: 0 },
      { id: "f3", kind: "sparkbug", name: "Spark-Bug", x: 20.2, y: 11.2, homeX: 20.2, homeY: 11.2, hp: 2, maxHp: 2, bob: 3.1, alive: true, respawnTimer: 0, hitFlash: 0 },
      { id: "f4", kind: "beetle", name: "Buzzy Beetle", x: 16.8, y: 13.0, homeX: 16.8, homeY: 13.0, hp: 2, maxHp: 2, bob: 4.2, alive: true, respawnTimer: 0, hitFlash: 0 },
    ];
  }

  return {
    MAP_W,
    MAP_H,
    MAP,
    isSolid,
    getZoneName,
    createWallTextures,
    createInitialNPCs,
    createInitialPickups,
    createInitialProps,
    createInitialFoes,
  };
})();
