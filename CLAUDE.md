# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Browser-based pixel art game. Kuromi (Sanrio character) holds a basket and catches falling flowers. No build step, no dependencies — pure HTML/CSS/JS.

**GitHub:** `https://github.com/akashbhat00/kuromi-catcher`
**Live:** `https://akashbhat00.github.io/kuromi-catcher/`

## Running

```
open index.html
```

No server needed. Drag into any browser or use the `open` command.

## Files

- `index.html` — shell with a single `<canvas id="gameCanvas">`
- `style.css` — dark `#1a0030` background, canvas centered, cursor hidden
- `game.js` — all game logic (~500 lines)
- `kuromi.png` — 1360×1190px pixel art sprite (white background, flood-fill removed at runtime)

## Architecture

### Canvas & sizing
Fixed logical size **480 × 640 px**. CSS scales to fit viewport. All coordinates are in logical pixels.

### Game states
`'start'` → `'playing'` → `'gameover'`. `requestAnimationFrame` drives the loop. No update logic runs outside `'playing'`.

### Kuromi object (`kuromi`)
Plain object, not a class. `kuromi.x` is the only property that changes during play — `kuromi.y` is fixed at `canvas.height - 90`.

**Sprite loading:** `loadKuromiSprite()` runs once at startup. It draws `kuromi.png` to an offscreen canvas, then does a **flood-fill from all border pixels** to make the white background transparent while preserving white pixels inside the character outline. Result stored in `kuromiSprite`.

**Rendering is split into two methods** intentionally:
- `drawBody()` — draws the sprite. Called first so flowers render on top of the character body.
- `drawBucket()` — draws the pixel-art trapezoid basket. Called last (after flowers) so it appears in front of falling flowers, making them look like they drop in.

**Collision boundary:**
- `bucketLeft()` → `x - 30`
- `bucketRight()` → `x + 30`
- `bucketTop()` → `y + 35` (top of rim)

**Sprite draw position:** `tuck = 52` in `drawBody()` — this value was tuned so the character's visible feet land exactly on the basket rim. Changing `kuromi.y` requires re-tuning `tuck`.

### Basket (drawBucket)
Pixel-art trapezoid using `P = 5` (5px per pixel unit):
- Rim: 12P wide × 2P tall at `y + 35`
- Body: stepped — rows 0-1 are 12P wide, rows 2-3 are 10P, row 4 is 8P
- Basketweave fill: alternating `DARK`/`MED` blocks with global column alignment so the pattern doesn't shift between rows
- Pink (`#f9a8c9`) crosshatch lines at weave junctions
- Stepped pixel-art outline path (not a simple rect)
- Colors match Kuromi's palette: `#1e1e28` (dark), `#2e2e44` (mid), `#f9a8c9` (pink), `#111` (ink)

### Flower class
4 types (0=cherry blossom, 1=sunflower, 2=daisy, 3=tulip). All drawn as pixel-art `fillRect` blocks using `P = 4`. No rotation. Speed formula:
```
speed = 1.5 + random()*0.8 + min(score * 0.04, 4)
```
Score 0 → ~1.5–2.3 px/frame. Capped bonus of 4 kicks in around score 100.

### Game loop draw order
```
drawBackground()
kuromi.drawBody()       ← character behind flowers
flowers.forEach(draw)   ← flowers in front of body
particles/popups
kuromi.drawBucket()     ← bucket in front of everything
drawHUD()
```

### Meadow ground (drawBackground)
Pixel-art ground, 32px tall:
- Dirt base (`#6b4226`) at `canvas.height - 16`, 16px tall
- Grass base (`#3d7a1e`) above dirt
- Irregular blade tips using `P=4` with 12-entry height pattern
- 8 small pixel-art cross-petal flowers spaced across the width

### Particles & popups
On catch: 8 `Particle` instances (drawn as pixel squares, not circles) burst from catch point. `ScorePopup` floats a `+1` upward. Both splice out when `life <= 0`.

### Input
`ArrowLeft` / `ArrowRight` only. `keys` object tracks held state, applied each frame in `kuromi.update()`.

### Difficulty
Spawn interval: `max(30, 90 - floor(score / 4))` frames. Double-spawn chance (30%) after score 20.

### HUD
Score + best score top-left. 3 heart symbols (`♥`) top-right, pink when alive, grey when lost.

## Key decisions & constraints

- **Flood-fill not color-key** for sprite transparency — the character has white areas inside the outline that a simple color-key would erase.
- **`tuck = 52`** in `drawBody` is a magic number tuned to the specific sprite dimensions (1360×1190, feet at ~85% height). If the sprite is replaced, this needs re-tuning.
- **Draw order split** (body/bucket) is intentional — don't merge back into a single `draw()` call or flowers will render behind the basket rim.
- **No rotation on flowers** — pixel-art blocks look bad when rotated.
- **`imageSmoothingEnabled = false`** everywhere — required to keep pixel art crisp when CSS-scaled.
