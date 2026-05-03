# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the game

No build step. Open `index.html` directly in a browser:

```
open index.html
```

Or drag the file into any browser. There is no dev server, bundler, or package manager.

## Architecture

All game logic lives in a single file: **`game.js`**. `index.html` is a minimal shell with one `<canvas>` element; `style.css` centers the canvas on a dark background.

### Game loop & states

`requestAnimationFrame` drives the loop. The global `gameState` string (`'start'` → `'playing'` → `'gameover'`) gates which code runs each frame — no update logic runs outside `'playing'`.

### Coordinate system

The canvas has a fixed logical size of **480 × 640 px**. CSS scales it to fit the viewport via `canvas.style.width/height`; all game coordinates are in logical pixels.

### Kuromi object

A plain object (not a class). `kuromi.x` is the only mutable property — `kuromi.y` is fixed near the bottom. `kuromi.draw()` redraws the entire character from scratch each frame using canvas 2D shapes. The bucket collision boundary is computed from `kuromi.x` via `bucketLeft()`, `bucketRight()`, and `bucketTop()` methods.

### Flower class

Each `Flower` instance owns its own `x`, `y`, `speed`, `size`, `rotation`, `rotSpeed`, `type` (0–3), and `colors` palette. `update()` advances position and rotation. Collision is checked in `isCaught()` against the Kuromi bucket boundary. Flowers are spliced out of the `flowers` array on catch or when off-screen.

### Particle & popup systems

`Particle` and `ScorePopup` instances are pushed into `particles` / `popups` arrays on each catch and spliced out once their `life` reaches 0. No pooling.

### Input

Only `ArrowLeft` / `ArrowRight` are used. A `keys` object tracks held-down state. Movement is applied in `kuromi.update()` each frame, clamped to canvas bounds.

### Difficulty scaling

Spawn interval = `max(30, 90 - floor(score / 4))` frames. Flower fall speed = `1.5 + random()*2 + score*0.02`.
