const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 480;
canvas.height = 640;

let score = 0;
let highScore = 0;
let lives = 3;
let gameState = 'start';
let flowers = [];
let particles = [];
let popups = [];
let frameCount = 0;

// ─── Sprite ───────────────────────────────────────────────────────────────────

let kuromiSprite = null;

function loadKuromiSprite() {
  const img = new Image();
  img.onload = () => { kuromiSprite = img; };
  img.onerror = () => { console.warn('Could not load kuromi.png'); };
  img.src = 'kuromi.png';
}
loadKuromiSprite();

// ─── Input ────────────────────────────────────────────────────────────────────

const keys = {};

document.addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.preventDefault();
  if ((e.key === 'Enter' || e.key === ' ') && gameState !== 'playing') startGame();
});

document.addEventListener('keyup', e => { keys[e.key] = false; });

// ─── Kuromi ───────────────────────────────────────────────────────────────────

const kuromi = {
  x: canvas.width / 2,
  y: canvas.height - 90,
  speed: 5,

  bucketLeft()  { return this.x - 30; },
  bucketRight() { return this.x + 30; },
  bucketTop()   { return this.y + 35; },
  charTop()     { return this.y - 35; },

  update() {
    if (keys['ArrowLeft'])  this.x = Math.max(45, this.x - this.speed);
    if (keys['ArrowRight']) this.x = Math.min(canvas.width - 45, this.x + this.speed);
  },

  drawBody() {
    if (!kuromiSprite) return;
    const W = 100, H = Math.round(100 * (1190 / 1360));
    const tuck = 52;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(kuromiSprite, this.x - W / 2, this.y - H + tuck, W, H);
    ctx.restore();
  },

  drawBucket() {
    const P = 5;
    const x = this.x;
    const y = this.y;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const INK  = '#111111';
    const DARK = '#1e1e28';
    const MED  = '#2e2e44';
    const PINK = '#f9a8c9';

    const rimY  = y + 7 * P;
    const bodyY = rimY + 2 * P;

    // Stepped trapezoid body — rows narrow as we go down
    // rows 0-1: 12P wide (halfW=6), rows 2-3: 10P (halfW=5), row 4: 8P (halfW=4)
    const rowHW = [6, 6, 5, 5, 4];

    for (let row = 0; row < 5; row++) {
      const hw  = rowHW[row];
      const off = 6 - hw; // offset so weave aligns globally
      for (let c = 0; c < hw * 2; c++) {
        const gc  = c + off;
        const alt = ((Math.floor(row / 2) + Math.floor(gc / 2)) % 2) === 0;
        ctx.fillStyle = alt ? DARK : MED;
        ctx.fillRect(x - hw * P + c * P, bodyY + row * P, P, P);
      }
    }

    // Pink weave crosshatch
    ctx.fillStyle = PINK;
    for (let row = 2; row < 5; row += 2) {
      const hw = rowHW[row];
      ctx.fillRect(x - hw * P, bodyY + row * P, hw * 2 * P, 2);
    }
    for (let gc = 2; gc <= 10; gc += 2) {
      const lx = x - 6 * P + gc * P;
      for (let row = 0; row < 5; row++) {
        if (lx >= x - rowHW[row] * P && lx + 2 <= x + rowHW[row] * P)
          ctx.fillRect(lx, bodyY + row * P, 2, P);
      }
    }

    // Stepped pixel-art outline
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 6*P, bodyY);
    ctx.lineTo(x + 6*P, bodyY);
    ctx.lineTo(x + 6*P, bodyY + 2*P);
    ctx.lineTo(x + 5*P, bodyY + 2*P);
    ctx.lineTo(x + 5*P, bodyY + 4*P);
    ctx.lineTo(x + 4*P, bodyY + 4*P);
    ctx.lineTo(x + 4*P, bodyY + 5*P);
    ctx.lineTo(x - 4*P, bodyY + 5*P);
    ctx.lineTo(x - 4*P, bodyY + 4*P);
    ctx.lineTo(x - 5*P, bodyY + 4*P);
    ctx.lineTo(x - 5*P, bodyY + 2*P);
    ctx.lineTo(x - 6*P, bodyY + 2*P);
    ctx.closePath();
    ctx.stroke();

    // Rim (12P × 2P)
    ctx.fillStyle = DARK;
    ctx.fillRect(x - 6*P, rimY, 12*P, 2*P);
    ctx.fillStyle = PINK;
    ctx.fillRect(x - 6*P + P, rimY, 10*P, 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 6*P, rimY, 12*P, 2*P);

    ctx.restore();
  },

  draw() {
    this.drawBody();
    this.drawBucket();
  }
};

// ─── Flowers ──────────────────────────────────────────────────────────────────

const FLOWER_PALETTES = [
  ['#ffb7c5', '#ff8fa3', '#ffe4ec'],  // cherry blossom
  ['#ffd700', '#ff8c00', '#fffacd'],  // sunflower
  ['#ffffff', '#e8e8e8', '#fffacd'],  // daisy
  ['#ff69b4', '#ff1493', '#ffb6c1'],  // tulip
];

class Flower {
  constructor() {
    this.x = 24 + Math.random() * (canvas.width - 48);
    this.y = -20;
    this.speed = 1.5 + Math.random() * 0.8 + Math.min(score * 0.04, 4);
    this.type = Math.floor(Math.random() * 4);
    this.colors = FLOWER_PALETTES[this.type];
  }

  update() { this.y += this.speed; }

  isOffScreen() { return this.y > canvas.height + 30; }

  isCaught() {
    return (
      this.y >= kuromi.charTop() &&
      this.y <= kuromi.bucketTop() + 14 &&
      this.x >= kuromi.bucketLeft() &&
      this.x <= kuromi.bucketRight()
    );
  }

  draw() {
    const P = 4;
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const c0 = this.colors[0], c1 = this.colors[1], c2 = this.colors[2];

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const px = (dx, dy, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + dx * P, y + dy * P, w * P, h * P);
    };

    if (this.type === 0) {
      // Cherry blossom — pixel cross of petals
      px(-1, -3, 2, 2, c0); // top petal
      px(-1,  1, 2, 2, c0); // bottom petal
      px(-3, -1, 2, 2, c0); // left petal
      px( 1, -1, 2, 2, c0); // right petal
      px(-1, -1, 2, 2, c2); // center
      // Stamen dots
      ctx.fillStyle = c1;
      ctx.fillRect(x - P/2, y - P/2, P, P);
    } else if (this.type === 1) {
      // Sunflower — yellow petals, dark center
      px(-1, -3, 2, 2, c0); // top
      px(-1,  1, 2, 2, c0); // bottom
      px(-3, -1, 2, 2, c0); // left
      px( 1, -1, 2, 2, c0); // right
      px(-2, -2, 1, 1, c0); // top-left
      px( 1, -2, 1, 1, c0); // top-right
      px(-2,  1, 1, 1, c0); // bot-left
      px( 1,  1, 1, 1, c0); // bot-right
      px(-1, -1, 2, 2, '#5c3317'); // center
    } else if (this.type === 2) {
      // Daisy — white petals, gold center
      px(-1, -3, 2, 2, c0);
      px(-1,  1, 2, 2, c0);
      px(-3, -1, 2, 2, c0);
      px( 1, -1, 2, 2, c0);
      px(-2, -2, 1, 1, c0);
      px( 1, -2, 1, 1, c0);
      px(-2,  1, 1, 1, c0);
      px( 1,  1, 1, 1, c0);
      px(-1, -1, 2, 2, '#ffd700');
    } else {
      // Tulip — 3-column pixel bloom + stem
      px(-2, -3, 2, 3, c0); // left petal
      px( 0, -3, 2, 3, c1); // right petal
      px(-1, -4, 2, 2, c0); // top cap
      ctx.fillStyle = '#5d8a3c';
      ctx.fillRect(x - P/2, y + P, P, P * 3); // stem
    }

    ctx.restore();
  }
}

// ─── Particles & Popups ───────────────────────────────────────────────────────

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = (Math.random() - 0.5) * 5;
    this.vy = -(Math.random() * 3 + 1);
    this.life = 1;
    this.decay = 0.03 + Math.random() * 0.02;
    this.r = 3 + Math.random() * 4;
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.12;
    this.life -= this.decay;
  }
  draw() {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.color;
    const s = Math.round(this.r);
    ctx.fillRect(Math.round(this.x) - s, Math.round(this.y) - s, s * 2, s * 2);
    ctx.restore();
  }
}

class ScorePopup {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.life = 1;
  }
  update() { this.y -= 1.5; this.life -= 0.025; }
  draw() {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.font = 'bold 18px "Comic Sans MS", cursive';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.strokeText('+1', this.x, this.y);
    ctx.fillStyle = '#ff69b4';
    ctx.fillText('+1', this.x, this.y);
    ctx.restore();
  }
}

// ─── Game logic ───────────────────────────────────────────────────────────────

function startGame() {
  score = 0;
  lives = 3;
  flowers = [];
  particles = [];
  popups = [];
  frameCount = 0;
  kuromi.x = canvas.width / 2;
  gameState = 'playing';
}

function spawnFlower() {
  flowers.push(new Flower());
}

function updateGame() {
  frameCount++;
  const spawnRate = Math.max(30, 90 - Math.floor(score / 4));
  if (frameCount % spawnRate === 0) {
    spawnFlower();
    if (score > 20 && Math.random() < 0.3) spawnFlower();
  }

  kuromi.update();

  for (let i = flowers.length - 1; i >= 0; i--) {
    const f = flowers[i];
    f.update();

    if (f.isCaught()) {
      score++;
      if (score > highScore) highScore = score;
      for (let p = 0; p < 8; p++) particles.push(new Particle(f.x, f.y, f.colors[0]));
      popups.push(new ScorePopup(f.x, kuromi.bucketTop() - 10));
      flowers.splice(i, 1);
    } else if (f.isOffScreen()) {
      lives--;
      flowers.splice(i, 1);
      if (lives <= 0) gameState = 'gameover';
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].update();
    if (popups[i].life <= 0) popups.splice(i, 1);
  }
}

// ─── Drawing ──────────────────────────────────────────────────────────────────

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, '#ffe0f0');
  g.addColorStop(0.65, '#ffd6e8');
  g.addColorStop(1, '#e4c0f0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawCloud(70, 75, 0.85);
  drawCloud(300, 48, 1.05);
  drawCloud(410, 115, 0.65);

  // ── Pixel art meadow ground ──
  const GP = 4;
  const dirtY  = canvas.height - 16;
  const grassY = canvas.height - 32;

  // Dirt layer
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(0, dirtY, canvas.width, 16);
  // Dirt texture: darker horizontal stripe
  ctx.fillStyle = '#7d4f30';
  ctx.fillRect(0, dirtY + 4, canvas.width, 4);

  // Grass base
  ctx.fillStyle = '#3d7a1e';
  ctx.fillRect(0, grassY, canvas.width, dirtY - grassY);

  // Grass highlight row
  ctx.fillStyle = '#5aaa28';
  ctx.fillRect(0, grassY, canvas.width, GP);

  // Pixel art grass blades with irregular top edge
  const bladeHts = [3, 2, 4, 2, 3, 4, 1, 3, 2, 4, 3, 2];
  const bladeCols = ['#5aaa28', '#4a9018', '#6ac038', '#3a8010', '#5aaa28', '#4a9018'];
  for (let i = 0; i * GP < canvas.width; i++) {
    const h = bladeHts[i % bladeHts.length] * GP;
    ctx.fillStyle = bladeCols[i % bladeCols.length];
    ctx.fillRect(i * GP, grassY - h, GP, h + GP);
  }

  // Small pixel art meadow flowers
  const mf = [
    { x: 28,  c: '#ffb7c5' }, { x: 88,  c: '#ffd700' },
    { x: 148, c: '#cc88ff' }, { x: 218, c: '#ffb7c5' },
    { x: 288, c: '#ffd700' }, { x: 358, c: '#ff8fa3' },
    { x: 418, c: '#cc88ff' }, { x: 462, c: '#ffd700' },
  ];
  for (const f of mf) {
    const fy = grassY - GP * 3;
    ctx.fillStyle = '#3a6a10';
    ctx.fillRect(f.x + GP / 2, fy + GP, 2, GP * 2);
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x,      fy,      GP, GP);
    ctx.fillRect(f.x + GP, fy,      GP, GP);
    ctx.fillRect(f.x,      fy + GP, GP, GP);
    ctx.fillRect(f.x + GP, fy + GP, GP, GP);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(f.x + GP / 2 - 1, fy + GP / 2, 4, 4);
  }
}

function drawCloud(x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.arc(32, -5, 20, 0, Math.PI * 2);
  ctx.arc(-26, 5, 18, 0, Math.PI * 2);
  ctx.arc(56, 6, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHUD() {
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px "Comic Sans MS", cursive';
  ctx.fillStyle = '#4a0080';
  ctx.fillText(`Score: ${score}`, 14, 34);
  ctx.font = '14px "Comic Sans MS", cursive';
  ctx.fillStyle = '#7d3c98';
  ctx.fillText(`Best: ${highScore}`, 14, 54);

  ctx.textAlign = 'right';
  const heart = '♥';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lives ? '#d63384' : '#888';
    ctx.font = '22px Arial';
    ctx.fillText(heart, canvas.width - 10 - i * 28, 34);
  }
}

function drawStartScreen() {
  drawBackground();

  ctx.textAlign = 'center';
  ctx.font = 'bold 38px "Comic Sans MS", cursive';
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 5;
  ctx.strokeText("Kuromi's", canvas.width / 2, 118);
  ctx.fillStyle = '#4a0080';
  ctx.fillText("Kuromi's", canvas.width / 2, 118);
  ctx.strokeText('Flower Catcher!', canvas.width / 2, 164);
  ctx.fillText('Flower Catcher!', canvas.width / 2, 164);

  const savedX = kuromi.x, savedY = kuromi.y;
  kuromi.x = canvas.width / 2;
  kuromi.y = canvas.height / 2 + 20;
  kuromi.draw();
  kuromi.x = savedX;
  kuromi.y = savedY;

  ctx.fillStyle = '#6a0dad';
  ctx.font = '15px "Comic Sans MS", cursive';
  ctx.fillText('Use  ←  →  arrow keys to catch flowers!', canvas.width / 2, canvas.height / 2 + 165);

  drawPulseButton(canvas.width / 2, canvas.height / 2 + 210, 'Press Enter to Start');
}

function drawGameOverScreen() {
  drawBackground();
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  ctx.font = 'bold 44px "Comic Sans MS", cursive';
  ctx.strokeStyle = '#9b59b6';
  ctx.lineWidth = 5;
  ctx.strokeText('Game Over!', canvas.width / 2, canvas.height / 2 - 80);
  ctx.fillStyle = 'white';
  ctx.fillText('Game Over!', canvas.width / 2, canvas.height / 2 - 80);

  ctx.font = 'bold 28px "Comic Sans MS", cursive';
  ctx.fillStyle = '#ffd700';
  ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2 - 18);

  if (score > 0 && score === highScore) {
    ctx.fillStyle = '#ff69b4';
    ctx.font = '18px "Comic Sans MS", cursive';
    ctx.fillText('✨ New High Score! ✨', canvas.width / 2, canvas.height / 2 + 22);
  } else {
    ctx.fillStyle = '#ccc';
    ctx.font = '16px "Comic Sans MS", cursive';
    ctx.fillText(`Best: ${highScore}`, canvas.width / 2, canvas.height / 2 + 22);
  }

  drawPulseButton(canvas.width / 2, canvas.height / 2 + 100, 'Press Enter to Play Again');
}

function drawPulseButton(x, y, label) {
  const pulse = 0.92 + 0.08 * Math.sin(Date.now() / 280);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#9b59b6';
  ctx.beginPath();
  ctx.roundRect(-100, -24, 200, 48, 24);
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.font = 'bold 15px "Comic Sans MS", cursive';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 6);
  ctx.restore();
}

// ─── Loop ─────────────────────────────────────────────────────────────────────

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (gameState === 'start') {
    drawStartScreen();
  } else if (gameState === 'gameover') {
    drawGameOverScreen();
  } else {
    updateGame();
    drawBackground();
    kuromi.drawBody();
    flowers.forEach(f => f.draw());
    particles.forEach(p => p.draw());
    popups.forEach(p => p.draw());
    kuromi.drawBucket();
    drawHUD();
  }

  requestAnimationFrame(gameLoop);
}

// ─── Resize ───────────────────────────────────────────────────────────────────

function resizeCanvas() {
  const ratio = canvas.height / canvas.width;
  let w = Math.min(window.innerWidth, 480);
  let h = w * ratio;
  if (h > window.innerHeight) { h = window.innerHeight; w = h / ratio; }
  canvas.style.width  = w + 'px';
  canvas.style.height = h + 'px';
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
gameLoop();
