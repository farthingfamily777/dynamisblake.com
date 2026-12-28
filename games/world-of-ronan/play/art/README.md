# A World of Ronan — Swappable Pixel Art Folder

Every texture, 2D sprite, and modular character face in A World of Ronan loads directly from this folder as a plain PNG file. You can repaint or replace any PNG (keep the same filename and pixel size, or any power-of-two/matching aspect ratio) and reload the page to see your new art in the game immediately.

## 1. `art/textures/` (32x32 tileable pixel-art blocks)
- `grass.png` — Grass top
- `meadow.png` — Flowering meadow grass
- `grass_side.png` — Grass overhang + dirt side
- `dirt.png` — Dirt / earth
- `cobble.png` — Cobblestone road
- `stone.png` — Castle / shrine stone bricks
- `brick.png` — Red clay masonry brick
- `timber.png` — Wooden planks
- `plaster.png` — Half-timbered medieval plaster wall
- `roof.png` — Shingled roof tiles
- `sand.png` — Golden sand path / shore
- `water.png` — Pond & river water
- `door.png` — Oak & iron medieval door

## 2. `art/sprites/` (2D pixel-art billboard sprites with transparent background)
- The playable hero is built at runtime from the saved **Customize Hero** choices. Front and back views use the same hair, skin, and tunic colors. The front view and all citizen faces use the sheets in `art/faces/`, so repainting those sheets also changes the customized hero.
- `hero.png` (32x48) — Earlier standalone hero picture, retained as a reference. The customized hero does not use this file.
- `sword_fp.png` (48x48) — First-person broadsword
- `staff_fp.png` (48x48) — First-person pilgrim magic staff
- `foe_slime.png` (32x32), `foe_goblin.png` (32x36), `foe_beetle.png` (32x32), `foe_skeleton.png` (32x44) — Eye-level foes
- `prop_tree.png` (40x56), `prop_pine.png` (36x56), `prop_bush.png` (32x24), `prop_flower.png` (24x24) — Nature props
- `prop_crate.png` (32x32), `prop_barrel.png` (32x32), `prop_lamp.png` (24x48), `prop_well.png` (44x48), `prop_bench.png` (36x24), `prop_shrine.png` (40x56), `prop_stall.png` (48x48) — Town & shrine props
- `fx_spark.png` (16x16), `fx_magic.png` (24x24), `fx_hit.png` (24x24), `fx_dust.png` (16x16) — Combat, jump, and persuasion particles

## 3. `art/faces/` (100 styles x 3 moods each)
Each sheet has **3 columns** (Column 0 = Happy, Column 1 = Neutral, Column 2 = Angry) and **100 rows** (Styles 0–99):
- `eyes.png` — 72x1200 (24x12 per cell)
- `noses.png` — 48x1200 (16x12 per cell)
- `mouths.png` — 72x1200 (24x12 per cell)

Citizen portraits and overworld sprites combine a seeded skin tone, hair style, tunic color, and one row from each sheet, switching columns automatically when a citizen's mood changes (Happy >= 70, Neutral 40–69, Angry < 40).

Licensed under CC BY-NC-SA 4.0 — Setting: Later Earth.
