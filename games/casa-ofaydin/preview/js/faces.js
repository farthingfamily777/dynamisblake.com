// Casa O'Faydin — Modular Cartoon Face & Blocky Pixel Sprite System
// Clean matte pixel art. Diverse world cultures. Friendly non-glowing oval/dot eyes as a normal module.
window.CasaFaces = (function () {
  const SKINS = [
    { name: "Warm Peach", base: "#f2c6a0", shade: "#d9a37a", cheek: "#e5988b" },
    { name: "Golden Tan", base: "#d89f6e", shade: "#b87f50", cheek: "#cc7d68" },
    { name: "Olive Warm", base: "#d4b083", shade: "#b08c60", cheek: "#c98b78" },
    { name: "Chestnut", base: "#9c623e", shade: "#7b4829", cheek: "#9e5544" },
    { name: "Deep Umber", base: "#6b412b", shade: "#4f2d1c", cheek: "#7a3f34" },
    { name: "Bronze", base: "#be8152", shade: "#99633a", cheek: "#b86b58" },
  ];

  const HAIRS = [
    { name: "Short Bob", style: "bob", color: "#3d281a" },
    { name: "Curly Puff", style: "puff", color: "#261c17" },
    { name: "Golden Waves", style: "waves", color: "#c9973e" },
    { name: "Silver Bun", style: "bun", color: "#d8dce0" },
    { name: "Twin Braids", style: "braids", color: "#4a2c1c" },
    { name: "Auburn Crop", style: "crop", color: "#8f3d24" },
  ];

  const HATS = [
    { name: "No Hat", style: "none", color: "#000000" },
    { name: "Straw Sunhat", style: "straw", color: "#dfc06d", band: "#b23a00" },
    { name: "Pilgrim Hood", style: "hood", color: "#2e5d4b", band: "#1e3f32" },
    { name: "Woven Cap", style: "woven", color: "#c45a28", band: "#f2c14e" },
    { name: "Headscarf", style: "scarf", color: "#3c6e8c", band: "#e8d5b7" },
    { name: "Knit Beanie", style: "beanie", color: "#7c4d79", band: "#d9c2d7" },
  ];

  const OUTFITS = [
    { name: "Forest Tunic", main: "#2e5d4b", trim: "#d99b26" },
    { name: "Burnt Orange Cloak", main: "#b23a00", trim: "#faf3e0" },
    { name: "Harbor Blue Coat", main: "#325f85", trim: "#e6c36a" },
    { name: "Baker Apron", main: "#c46b3b", trim: "#faf3e0" },
    { name: "Berry Shawl", main: "#7a3b5e", trim: "#e8c87d" },
    { name: "Meadow Green Robe", main: "#4c7a45", trim: "#f0dfa8" },
  ];

  // Simple friendly non-glowing eyes (dots or small ovals)
  const EYES = [
    { name: "Friendly Dots", style: "dots", color: "#261d17" },
    { name: "Soft Ovals", style: "ovals", color: "#232a35" },
    { name: "Happy Arcs", style: "happy", color: "#261d17" },
  ];

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
  }

  /**
   * Draw a crisp 32x32 modular cartoon portrait onto any canvas context (scaled to size).
   * mood: "happy" (>=70), "neutral" (35..69), "grumpy" (<35)
   */
  function drawPortrait(ctx, cfg, size, mood = "neutral") {
    const s = size / 32;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const skin = SKINS[cfg.skin % SKINS.length];
    const hair = HAIRS[cfg.hair % HAIRS.length];
    const hat = HATS[cfg.hat % HATS.length];
    const outfit = OUTFITS[cfg.outfit % OUTFITS.length];
    const eyeSpec = EYES[(cfg.eyes ?? 0) % EYES.length];
    const showEyes = cfg.showEyes !== false;

    // Matte sky/parchment backdrop
    px(ctx, 0, 0, 32 * s, 32 * s, "#d8ead9");
    px(ctx, 0, 22 * s, 32 * s, 10 * s, "#c2dcc5");

    // Modest shoulders & tunic
    px(ctx, 6 * s, 23 * s, 20 * s, 9 * s, outfit.main);
    px(ctx, 13 * s, 23 * s, 6 * s, 9 * s, outfit.trim);
    px(ctx, 12 * s, 22 * s, 8 * s, 2 * s, outfit.trim);

    // Neck
    px(ctx, 13 * s, 19 * s, 6 * s, 4 * s, skin.shade);

    // Back hair layer
    if (hair.style === "waves" || hair.style === "braids" || hair.style === "bob") {
      px(ctx, 8 * s, 9 * s, 16 * s, 13 * s, hair.color);
    }
    if (hair.style === "braids") {
      px(ctx, 7 * s, 18 * s, 3 * s, 8 * s, hair.color);
      px(ctx, 22 * s, 18 * s, 3 * s, 8 * s, hair.color);
      px(ctx, 7 * s, 24 * s, 3 * s, 1 * s, outfit.trim);
      px(ctx, 22 * s, 24 * s, 3 * s, 1 * s, outfit.trim);
    }
    if (hair.style === "bun") {
      px(ctx, 12 * s, 3 * s, 8 * s, 5 * s, hair.color);
    }
    if (hair.style === "puff") {
      px(ctx, 7 * s, 5 * s, 18 * s, 9 * s, hair.color);
    }

    // Headscarf drape behind head if chosen
    if (hat.style === "scarf") {
      px(ctx, 7 * s, 7 * s, 18 * s, 17 * s, hat.color);
    }

    // Blocky cartoon head (low-poly / pixel feel)
    px(ctx, 9 * s, 8 * s, 14 * s, 12 * s, skin.base);
    px(ctx, 10 * s, 20 * s, 12 * s, 1 * s, skin.shade);
    // Ears
    px(ctx, 8 * s, 13 * s, 1 * s, 3 * s, skin.shade);
    px(ctx, 23 * s, 13 * s, 1 * s, 3 * s, skin.shade);

    // Warm cheeks
    px(ctx, 10 * s, 15 * s, 2 * s, 1.5 * s, skin.cheek);
    px(ctx, 20 * s, 15 * s, 2 * s, 1.5 * s, skin.cheek);

    // Top hair bangs (if not covered by hood/scarf)
    if (hat.style !== "scarf" && hat.style !== "hood") {
      px(ctx, 9 * s, 7 * s, 14 * s, 3 * s, hair.color);
      if (hair.style === "crop") {
        px(ctx, 10 * s, 6 * s, 12 * s, 2 * s, hair.color);
      }
    }

    // Friendly non-glowing eyes module (optional layer, enabled by default per Blake's confirmation)
    if (showEyes) {
      if (eyeSpec.style === "dots") {
        px(ctx, 12 * s, 12.5 * s, 2 * s, 2 * s, eyeSpec.color);
        px(ctx, 18 * s, 12.5 * s, 2 * s, 2 * s, eyeSpec.color);
      } else if (eyeSpec.style === "ovals") {
        px(ctx, 12 * s, 12 * s, 2 * s, 2.5 * s, eyeSpec.color);
        px(ctx, 18 * s, 12 * s, 2 * s, 2.5 * s, eyeSpec.color);
      } else {
        // Happy gentle arcs
        px(ctx, 11.5 * s, 13 * s, 3 * s, 1 * s, eyeSpec.color);
        px(ctx, 17.5 * s, 13 * s, 3 * s, 1 * s, eyeSpec.color);
      }
    }

    // Mouth reacts to disposition mood
    if (mood === "happy") {
      px(ctx, 13 * s, 16.5 * s, 6 * s, 1 * s, "#4d271c");
      px(ctx, 14 * s, 17.5 * s, 4 * s, 1 * s, "#ffffff");
      px(ctx, 12 * s, 16 * s, 1 * s, 1 * s, "#4d271c");
      px(ctx, 19 * s, 16 * s, 1 * s, 1 * s, "#4d271c");
    } else if (mood === "grumpy") {
      px(ctx, 13 * s, 17.5 * s, 6 * s, 1 * s, "#4d271c");
      px(ctx, 12 * s, 18 * s, 1 * s, 1 * s, "#4d271c");
      px(ctx, 19 * s, 18 * s, 1 * s, 1 * s, "#4d271c");
    } else {
      // Friendly neutral smile
      px(ctx, 13 * s, 17 * s, 6 * s, 1 * s, "#4d271c");
      px(ctx, 12.5 * s, 16.5 * s, 1 * s, 0.8 * s, "#4d271c");
      px(ctx, 18.5 * s, 16.5 * s, 1 * s, 0.8 * s, "#4d271c");
    }

    // Hats (matte pixel blocks)
    if (hat.style === "straw") {
      px(ctx, 5 * s, 7 * s, 22 * s, 2 * s, hat.color);
      px(ctx, 9 * s, 4 * s, 14 * s, 3 * s, hat.color);
      px(ctx, 9 * s, 6 * s, 14 * s, 1 * s, hat.band);
    } else if (hat.style === "hood") {
      px(ctx, 7 * s, 5 * s, 18 * s, 4 * s, hat.color);
      px(ctx, 7 * s, 8 * s, 2 * s, 13 * s, hat.color);
      px(ctx, 23 * s, 8 * s, 2 * s, 13 * s, hat.color);
    } else if (hat.style === "woven") {
      px(ctx, 9 * s, 5 * s, 14 * s, 4 * s, hat.color);
      px(ctx, 9 * s, 7 * s, 14 * s, 1 * s, hat.band);
    } else if (hat.style === "scarf") {
      px(ctx, 8 * s, 6 * s, 16 * s, 3 * s, hat.color);
      px(ctx, 8 * s, 8 * s, 16 * s, 1 * s, hat.band);
    } else if (hat.style === "beanie") {
      px(ctx, 9 * s, 4 * s, 14 * s, 4 * s, hat.color);
      px(ctx, 8 * s, 7 * s, 16 * s, 2 * s, hat.band);
      px(ctx, 14 * s, 2 * s, 4 * s, 2 * s, hat.band);
    }

    ctx.restore();
  }

  /**
   * Build a 32x48 offscreen canvas sprite for an NPC (Roblox Pixel Zombie Defense / Minecraft blocky pixel villager look)
   */
  function createCharacterSprite(cfg, mood = "neutral") {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 48;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const skin = SKINS[cfg.skin % SKINS.length];
    const hair = HAIRS[cfg.hair % HAIRS.length];
    const hat = HATS[cfg.hat % HATS.length];
    const outfit = OUTFITS[cfg.outfit % OUTFITS.length];
    const eyeSpec = EYES[(cfg.eyes ?? 0) % EYES.length];

    // Subtle ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(8, 44, 16, 3);

    // Boots & modest legs
    px(ctx, 10, 35, 5, 10, "#4a382b");
    px(ctx, 17, 35, 5, 10, "#4a382b");
    px(ctx, 9, 42, 6, 3, "#2b1f17");
    px(ctx, 17, 42, 6, 3, "#2b1f17");

    // Torso (blocky tunic)
    px(ctx, 9, 20, 14, 16, outfit.main);
    px(ctx, 14, 20, 4, 16, outfit.trim);
    px(ctx, 9, 31, 14, 2, "#3b2818"); // belt

    // Arms
    px(ctx, 5, 21, 4, 11, outfit.main);
    px(ctx, 23, 21, 4, 11, outfit.main);
    px(ctx, 5, 31, 4, 3, skin.base);
    px(ctx, 23, 31, 4, 3, skin.base);

    // Back hair / headscarf
    if (hat.style === "scarf") {
      px(ctx, 8, 7, 16, 14, hat.color);
    } else if (hair.style === "waves" || hair.style === "braids" || hair.style === "bob") {
      px(ctx, 9, 9, 14, 11, hair.color);
    }

    // Blocky Head
    px(ctx, 10, 8, 12, 11, skin.base);
    px(ctx, 10, 18, 12, 1, skin.shade);

    // Hair bangs
    if (hat.style !== "scarf" && hat.style !== "hood") {
      px(ctx, 10, 7, 12, 3, hair.color);
    }

    // Friendly non-glowing eyes
    px(ctx, 12, 12, 2, 2, eyeSpec.color);
    px(ctx, 18, 12, 2, 2, eyeSpec.color);

    // Smile
    if (mood === "happy") {
      px(ctx, 13, 15, 6, 2, "#4d271c");
      px(ctx, 14, 15, 4, 1, "#ffffff");
    } else if (mood === "grumpy") {
      px(ctx, 13, 16, 6, 1, "#4d271c");
    } else {
      px(ctx, 13, 15, 6, 1, "#4d271c");
    }

    // Hat
    if (hat.style === "straw") {
      px(ctx, 6, 7, 20, 2, hat.color);
      px(ctx, 10, 4, 12, 3, hat.color);
      px(ctx, 10, 6, 12, 1, hat.band);
    } else if (hat.style === "hood") {
      px(ctx, 8, 5, 16, 4, hat.color);
      px(ctx, 8, 8, 2, 11, hat.color);
      px(ctx, 22, 8, 2, 11, hat.color);
    } else if (hat.style === "woven") {
      px(ctx, 10, 5, 12, 4, hat.color);
      px(ctx, 10, 7, 12, 1, hat.band);
    } else if (hat.style === "scarf") {
      px(ctx, 9, 6, 14, 3, hat.color);
      px(ctx, 9, 8, 14, 1, hat.band);
    } else if (hat.style === "beanie") {
      px(ctx, 10, 4, 12, 4, hat.color);
      px(ctx, 9, 7, 14, 2, hat.band);
    }

    return c;
  }

  /**
   * Create friendly cartoon foe sprites (Spark-Bug & Buzzy Beetle) — cute, non-scary, non-glowing friendly eyes.
   */
  function createFoeSprite(kind) {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (kind === "sparkbug") {
      // Cute teal & warm-gold cartoon firefly-bug
      // Wings
      px(ctx, 4, 8, 8, 6, "#d9f0ee");
      px(ctx, 20, 8, 8, 6, "#d9f0ee");
      // Body shell
      px(ctx, 9, 10, 14, 14, "#2f8f83");
      px(ctx, 11, 8, 10, 4, "#3ca89a");
      // Warm belly stripe (matte gold)
      px(ctx, 10, 18, 12, 4, "#e6b44c");
      // Little antennae
      px(ctx, 12, 5, 2, 3, "#254a44");
      px(ctx, 18, 5, 2, 3, "#254a44");
      // Friendly non-glowing dot eyes + cute smile
      px(ctx, 12, 12, 2, 2, "#1f1d1b");
      px(ctx, 18, 12, 2, 2, "#1f1d1b");
      px(ctx, 14, 15, 4, 1, "#1f1d1b");
    } else {
      // Buzzy Beetle (mossy plum & warm orange shell)
      px(ctx, 7, 11, 18, 14, "#7a4d8b");
      px(ctx, 9, 9, 14, 4, "#9462a6");
      px(ctx, 9, 19, 14, 4, "#d98236");
      // Little legs
      px(ctx, 9, 25, 3, 3, "#3b2838");
      px(ctx, 20, 25, 3, 3, "#3b2838");
      // Friendly non-glowing dot eyes + grin
      px(ctx, 12, 13, 2, 2, "#1f1d1b");
      px(ctx, 18, 13, 2, 2, "#1f1d1b");
      px(ctx, 13, 16, 6, 1, "#1f1d1b");
    }
    return c;
  }

  /**
   * Create pickup / prop sprites (Golden Berry, Pine Log, Blue Ribbon, Town Lantern, Fountain)
   */
  function createPropSprite(kind) {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (kind === "berry") {
      px(ctx, 14, 8, 4, 4, "#3b7a3e");
      px(ctx, 10, 12, 12, 12, "#e8a825");
      px(ctx, 12, 14, 4, 4, "#fae08c");
      px(ctx, 12, 24, 8, 2, "#b57d14");
    } else if (kind === "log") {
      px(ctx, 6, 15, 20, 9, "#7d512d");
      px(ctx, 6, 15, 20, 2, "#9c693d");
      px(ctx, 22, 16, 4, 7, "#cfa472");
      px(ctx, 10, 19, 8, 2, "#59381d");
    } else if (kind === "ribbon") {
      // Gracie's bright blue ribbon
      px(ctx, 9, 12, 14, 5, "#2f7ec4");
      px(ctx, 13, 11, 6, 7, "#59a7eb");
      px(ctx, 10, 17, 4, 8, "#2f7ec4");
      px(ctx, 18, 17, 4, 8, "#2f7ec4");
    } else if (kind === "lantern") {
      px(ctx, 14, 14, 4, 18, "#453b34");
      px(ctx, 11, 6, 10, 9, "#362e28");
      px(ctx, 13, 8, 6, 6, "#ffe184");
      px(ctx, 10, 4, 12, 2, "#362e28");
    } else if (kind === "fountain") {
      px(ctx, 4, 20, 24, 10, "#8f948e");
      px(ctx, 6, 18, 20, 4, "#5ba8d6");
      px(ctx, 13, 9, 6, 11, "#7b807a");
      px(ctx, 12, 6, 8, 4, "#7cc7f0");
    }
    return c;
  }

  return {
    SKINS,
    HAIRS,
    HATS,
    OUTFITS,
    EYES,
    drawPortrait,
    createCharacterSprite,
    createFoeSprite,
    createPropSprite,
  };
})();
