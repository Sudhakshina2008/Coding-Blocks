/**
 * Coding Blocks — Modular 2D Arcade Puzzle Game
 * Organized into clean, self-contained modules for audio, particles,
 * board state, rendering, and game loop management.
 */

const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 32;
const STORAGE_KEY = 'coding_blocks_high_score';

/**
 * Configurable per-level settings for independent timer, lives, and scoring.
 */
const LEVEL_CONFIGS = [
  { level: 1, timeLimit: 180, lives: 5, pointsPerSuccess: 150 },
  { level: 2, timeLimit: 240, lives: 5, pointsPerSuccess: 250 },
  { level: 3, timeLimit: 180, lives: 4, pointsPerSuccess: 400 },
  { level: 4, timeLimit: 150, lives: 4, pointsPerSuccess: 600 }
];

/**
 * Level 1: Green Training Environment (10x20)
 * 'grass' = green training ground, 'path' = walkable route,
 * 'wall' = static obstacle, 'destination' = goal flag
 */
function createLevel1Map() {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill('grass'));
  // Carve a clear training path from (1,16) -> (5,16) -> (5,12) -> (7,12)
  for (let x = 1; x <= 5; x++) map[16][x] = 'path';
  for (let y = 12; y <= 16; y++) map[y][5] = 'path';
  for (let x = 5; x <= 7; x++) map[12][x] = 'path';
  map[12][7] = 'destination';

  // Static wall obstacles
  const walls = [
    [3, 15], [3, 14], [4, 14],
    [6, 15], [6, 14], [6, 13],
    [2, 12], [3, 12], [4, 11]
  ];
  for (const [wx, wy] of walls) {
    map[wy][wx] = 'wall';
  }
  return map;
}

/**
 * Level 2: Futuristic Blue Tech Arena (10x20)
 * Features techFloor, techPath, techWall, switch, gate, and destination.
 */
function createLevel2Map() {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill('techFloor'));
  // Path from start (1,17) -> switch (2,14) -> gate (5,12) -> destination (8,10)
  for (let x = 1; x <= 5; x++) map[17][x] = 'techPath';
  for (let y = 14; y <= 17; y++) map[y][2] = 'techPath';
  map[14][2] = 'switch';

  for (let y = 12; y <= 17; y++) map[y][5] = 'techPath';
  for (let x = 5; x <= 8; x++) map[12][x] = 'techPath';
  for (let y = 10; y <= 12; y++) map[y][8] = 'techPath';

  map[12][6] = 'gate'; // Controlled by switch at (2,14)
  map[10][8] = 'destination';

  // Futuristic tech walls
  const walls = [
    [4, 15], [4, 14], [4, 13],
    [6, 13], [6, 11], [7, 11],
    [1, 12], [2, 12], [3, 12]
  ];
  for (const [wx, wy] of walls) {
    map[wy][wx] = 'techWall';
  }
  return map;
}

/**
 * Moving Hazard (Cyber-Drone) patrolling between two grid coordinates.
 */
class MovingHazard {
  constructor(x1, y1, x2, y2, speed = 1.6) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.speed = speed;
    this.t = 0;
    this.dir = 1;
    this.gridX = x1;
    this.gridY = y1;
  }

  update(dt) {
    this.t += dt * this.speed * this.dir;
    if (this.t >= 1) { this.t = 1; this.dir = -1; }
    else if (this.t <= 0) { this.t = 0; this.dir = 1; }

    this.gridX = Math.round(this.x1 + (this.x2 - this.x1) * this.t);
    this.gridY = Math.round(this.y1 + (this.y2 - this.y1) * this.t);
  }

  draw(ctx, size) {
    const cx = (this.x1 + (this.x2 - this.x1) * this.t + 0.5) * size;
    const cy = (this.y1 + (this.y2 - this.y1) * this.t + 0.5) * size;
    const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.15;
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.36 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

const BLOCK_TYPES = [
  {
    name: 'var',
    label: 'var',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.45)',
    shape: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ]
  },
  {
    name: 'obj',
    label: '{}',
    color: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.45)',
    shape: [
      [1, 1],
      [1, 1]
    ]
  },
  {
    name: 'if',
    label: 'if',
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.45)',
    shape: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0]
    ]
  },
  {
    name: 'for',
    label: 'for',
    color: '#10b981',
    glow: 'rgba(16, 185, 129, 0.45)',
    shape: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0]
    ]
  },
  {
    name: 'err',
    label: '!',
    color: '#f43f5e',
    glow: 'rgba(244, 63, 94, 0.45)',
    shape: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0]
    ]
  },
  {
    name: 'fn',
    label: 'fn',
    color: '#6366f1',
    glow: 'rgba(99, 102, 241, 0.45)',
    shape: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0]
    ]
  },
  {
    name: 'ret',
    label: 'ret',
    color: '#ec4899',
    glow: 'rgba(236, 72, 153, 0.45)',
    shape: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0]
    ]
  }
];

/**
 * Procedural Web Audio API sound effects (zero external dependencies).
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensureContext() {
    if (!this.ctx && !this.muted) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, duration, type = 'sine', volume = 0.08) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  startMusic() {
    if (this.muted || this.bgmTimer) return;
    this.ensureContext();
    const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
    this.bgmTimer = setInterval(() => {
      if (this.muted) return;
      const freq = notes[this.bgmStep % notes.length];
      this.playTone(freq, 0.22, 'sine', 0.025);
      this.bgmStep++;
    }, 320);
  }

  stopMusic() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  move() { this.playTone(260, 0.05, 'triangle', 0.05); }
  rotate() { this.playTone(420, 0.07, 'sine', 0.07); }
  drop() { this.playTone(150, 0.1, 'square', 0.06); }
  placeBlock() { this.playTone(520, 0.08, 'triangle', 0.08); }
  robotMove() { this.playTone(340, 0.06, 'sine', 0.06); }
  collision() { this.playTone(140, 0.22, 'sawtooth', 0.09); }
  switchActivated() {
    this.playTone(587.33, 0.1, 'triangle', 0.09);
    setTimeout(() => this.playTone(880, 0.14, 'triangle', 0.09), 70);
  }
  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.1), idx * 90);
    });
  }
  compile(lines) {
    const base = 440;
    for (let i = 0; i < lines; i++) {
      setTimeout(() => this.playTone(base + i * 110, 0.14, 'triangle', 0.1), i * 55);
    }
  }
  gameOver() {
    [300, 240, 180].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.18, 'sawtooth', 0.07), idx * 120);
    });
  }
}

/**
 * Lightweight 2D particle & floating-text system for visual feedback.
 */
class ParticleSystem {
  constructor() {
    this.particles = [];
    this.popups = [];
  }

  emitRowBurst(rowY, color) {
    for (let i = 0; i < 24; i++) {
      this.particles.push({
        x: Math.random() * COLS * BLOCK_SIZE,
        y: rowY + BLOCK_SIZE / 2,
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.7) * 180,
        size: 3 + Math.random() * 4,
        alpha: 1,
        color
      });
    }
  }

  addPopup(text, x, y, color = '#38bdf8') {
    this.popups.push({ text, x, y, alpha: 1, vy: -42, color });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.alpha -= dt * 1.8;
      if (p.alpha <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.alpha -= dt * 1.1;
      if (pop.alpha <= 0) this.popups.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
      ctx.restore();
    }

    for (const pop of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.alpha);
      ctx.font = 'bold 14px "Cascadia Code", monospace';
      ctx.fillStyle = pop.color;
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}

/**
 * 2D Grid Board managing locked blocks, collisions, and line clearing.
 */
class Board {
  constructor() {
    this.grid = this.createEmptyGrid();
  }

  createEmptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  reset() {
    this.grid = this.createEmptyGrid();
  }

  isValid(piece, offsetX = 0, offsetY = 0, shape = piece.shape) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const x = piece.x + c + offsetX;
        const y = piece.y + r + offsetY;
        if (x < 0 || x >= COLS || y >= ROWS) return false;
        if (y >= 0 && this.grid[y][x]) return false;
      }
    }
    return true;
  }

  lockPiece(piece) {
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[r].length; c++) {
        if (!piece.shape[r][c]) continue;
        const x = piece.x + c;
        const y = piece.y + r;
        if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
          this.grid[y][x] = { color: piece.color, label: piece.label };
        }
      }
    }
  }

  clearFullLines(particles) {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (this.grid[r].every(cell => cell !== null)) {
        const sampleColor = this.grid[r][0].color;
        particles.emitRowBurst(r * BLOCK_SIZE, sampleColor);
        this.grid.splice(r, 1);
        this.grid.unshift(Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }
    return cleared;
  }
}

/**
 * Modular 2D Tile Renderer for arena terrain and object types:
 * grass, floor, wall, path, destination, and blocked areas.
 */
class TileRenderer {
  static PALETTE = {
    grass: { base: '#15803d', light: '#22c55e', dark: '#14532d' },
    floor: { base: '#1e293b', light: '#334155', dark: '#0f172a' },
    wall: { base: '#475569', light: '#64748b', dark: '#334155' },
    path: { base: '#d97706', light: '#fbbf24', dark: '#92400e' },
    destination: { base: '#0284c7', light: '#38bdf8', dark: '#0369a1' },
    blocked: { base: '#be123c', light: '#fb7185', dark: '#881337' },
    techFloor: { base: '#0c1e38', light: '#1e3a5f', dark: '#071324' },
    techPath: { base: '#0e7490', light: '#22d3ee', dark: '#155e75' },
    techWall: { base: '#1d4ed8', light: '#60a5fa', dark: '#1e3a8a' },
    switch: { base: '#7c3aed', light: '#c4b5fd', dark: '#4c1d95' },
    gate: { base: '#b45309', light: '#fbbf24', dark: '#78350f' }
  };

  static drawTile(ctx, type, gx, gy, size) {
    const pad = 2;
    const x = gx * size + pad;
    const y = gy * size + pad;
    const s = size - pad * 2;
    const r = Math.max(4, Math.floor(size * 0.16));
    const colors = this.PALETTE[type] || this.PALETTE.floor;

    ctx.save();

    // Soft drop shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    // Base rounded tile
    ctx.fillStyle = colors.base;
    ctx.beginPath();
    ctx.roundRect(x, y, s, s, r);
    ctx.fill();

    ctx.shadowColor = 'transparent';

    // Top highlight bevel
    ctx.fillStyle = colors.light;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, s - 4, Math.max(3, s * 0.18), r / 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Distinct visual motif per tile type
    if (type === 'grass') {
      ctx.strokeStyle = colors.light;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const bx = x + s * (0.28 + i * 0.22);
        const by = y + s * 0.72;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 2, by - s * 0.24);
        ctx.stroke();
      }
    } else if (type === 'wall') {
      ctx.strokeStyle = colors.dark;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
      ctx.beginPath();
      ctx.moveTo(x + 3, y + s * 0.5);
      ctx.lineTo(x + s - 3, y + s * 0.5);
      ctx.stroke();
    } else if (type === 'path') {
      ctx.fillStyle = colors.light;
      ctx.beginPath();
      ctx.arc(x + s * 0.5, y + s * 0.5, Math.max(2.5, s * 0.12), 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'destination') {
      const glowPulse = 6 + Math.sin(performance.now() * 0.006) * 4;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = glowPulse;
      ctx.strokeStyle = colors.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (type === 'blocked') {
      ctx.strokeStyle = colors.light;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + s * 0.28, y + s * 0.28);
      ctx.lineTo(x + s * 0.72, y + s * 0.72);
      ctx.moveTo(x + s * 0.72, y + s * 0.28);
      ctx.lineTo(x + s * 0.28, y + s * 0.72);
      ctx.stroke();
    } else if (type === 'switch') {
      ctx.fillStyle = colors.light;
      ctx.beginPath();
      ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'gate') {
      ctx.strokeStyle = colors.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + s * 0.25, y + s * 0.2);
      ctx.lineTo(x + s * 0.25, y + s * 0.8);
      ctx.moveTo(x + s * 0.5, y + s * 0.2);
      ctx.lineTo(x + s * 0.5, y + s * 0.8);
      ctx.moveTo(x + s * 0.75, y + s * 0.2);
      ctx.lineTo(x + s * 0.75, y + s * 0.8);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Cute animated 2D Robot Character with friendly face, glowing eyes,
 * directional appearance, and smooth visual interpolation between grid cells.
 */
class RobotCharacter {
  constructor(startGridX = 0, startGridY = 0) {
    this.gridX = startGridX;
    this.gridY = startGridY;
    this.visualX = startGridX;
    this.visualY = startGridY;
    this.direction = 'down'; // 'up' | 'down' | 'left' | 'right'
    this.animTime = 0;
    this.moveSpeed = 12; // interpolation speed between cells
    this.collisionTimer = 0;
    this.execPulseTimer = 0;
  }

  triggerCollision() {
    this.collisionTimer = 0.4;
  }

  triggerExecutePulse() {
    this.execPulseTimer = 0.25;
  }

  setGridPosition(gx, gy) {
    if (gx > this.gridX) this.direction = 'right';
    else if (gx < this.gridX) this.direction = 'left';
    else if (gy > this.gridY) this.direction = 'down';
    else if (gy < this.gridY) this.direction = 'up';

    this.gridX = gx;
    this.gridY = gy;
  }

  step(dx, dy) {
    this.setGridPosition(this.gridX + dx, this.gridY + dy);
  }

  turnLeft() {
    const order = ['up', 'left', 'down', 'right'];
    this.direction = order[(order.indexOf(this.direction) + 1) % 4];
  }

  turnRight() {
    const order = ['up', 'right', 'down', 'left'];
    this.direction = order[(order.indexOf(this.direction) + 1) % 4];
  }

  moveForward(cols = COLS, rows = ROWS, levelMap = null) {
    const delta = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    }[this.direction];
    const nx = this.gridX + delta[0];
    const ny = this.gridY + delta[1];
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
      return false; // Blocked by arena boundary
    }
    if (levelMap && (levelMap[ny][nx] === 'wall' || levelMap[ny][nx] === 'techWall' || levelMap[ny][nx] === 'blocked' || levelMap[ny][nx] === 'gate')) {
      return false; // Blocked by static wall or closed gate
    }
    this.gridX = nx;
    this.gridY = ny;
    return true;
  }

  update(dt) {
    this.animTime += dt;
    if (this.collisionTimer > 0) this.collisionTimer = Math.max(0, this.collisionTimer - dt);
    if (this.execPulseTimer > 0) this.execPulseTimer = Math.max(0, this.execPulseTimer - dt);

    const t = Math.min(1, dt * this.moveSpeed);
    this.visualX += (this.gridX - this.visualX) * t;
    this.visualY += (this.gridY - this.visualY) * t;
  }

  draw(ctx, tileSize) {
    const isMoving = Math.hypot(this.gridX - this.visualX, this.gridY - this.visualY) > 0.04;
    const bob = isMoving ? Math.abs(Math.sin(this.animTime * 16)) * -3 : Math.sin(this.animTime * 5) * 1.5;
    const shakeX = this.collisionTimer > 0 ? Math.sin(this.animTime * 55) * 3.5 : 0;
    const cx = (this.visualX + 0.5) * tileSize + shakeX;
    const cy = (this.visualY + 0.5) * tileSize + bob;
    const bodySize = tileSize * 0.72;
    const half = bodySize / 2;
    const eyeColor = this.collisionTimer > 0 ? '#f43f5e' : this.execPulseTimer > 0 ? '#10b981' : '#38bdf8';

    ctx.save();

    // Soft shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, (this.visualY + 0.88) * tileSize, half * 0.75, tileSize * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Antenna
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - half);
    ctx.lineTo(cx, cy - half - 5);
    ctx.stroke();

    ctx.fillStyle = eyeColor;
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = this.execPulseTimer > 0 ? 14 : 8;
    ctx.beginPath();
    ctx.arc(cx, cy - half - 6, this.execPulseTimer > 0 ? 3.5 : 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Rounded robot body
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - half, cy - half, bodySize, bodySize, 7);
    ctx.fill();
    ctx.stroke();

    // Dark visor screen
    const visorW = bodySize * 0.76;
    const visorH = bodySize * 0.44;
    const dirOffsetX = this.direction === 'left' ? -2.5 : this.direction === 'right' ? 2.5 : 0;
    const dirOffsetY = this.direction === 'up' ? -2.5 : this.direction === 'down' ? 1.5 : 0;

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(cx - visorW / 2 + dirOffsetX * 0.4, cy - visorH / 2 - 2 + dirOffsetY * 0.4, visorW, visorH, 4);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = eyeColor;
    ctx.shadowColor = eyeColor;
    ctx.shadowBlur = this.execPulseTimer > 0 ? 11 : 7;
    const eyeY = cy - 2 + dirOffsetY;
    const eyeSpread = visorW * 0.24;
    ctx.beginPath();
    ctx.arc(cx - eyeSpread + dirOffsetX, eyeY, 2.4, 0, Math.PI * 2);
    ctx.arc(cx + eyeSpread + dirOffsetX, eyeY, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Friendly smile (subtle, shifts slightly with direction)
    if (this.direction !== 'up') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx + dirOffsetX * 0.6, cy + 4 + dirOffsetY * 0.5, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Canvas Renderer for the main board, ghost piece, and preview canvases.
 */
class Renderer {
  constructor(mainCanvas, nextCanvas, holdCanvas) {
    this.ctx = mainCanvas.getContext('2d');
    this.nextCtx = nextCanvas ? nextCanvas.getContext('2d') : null;
    this.holdCtx = holdCanvas ? holdCanvas.getContext('2d') : null;
  }

  drawBlock(ctx, x, y, size, color, label, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const pad = 2;
    const bx = x * size + pad;
    const by = y * size + pad;
    const bw = size - pad * 2;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bw, 5);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(bx + 3, by + 3, bw - 6, 4);

    if (label && size >= 24) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw / 2, by + bw / 2 + 1);
    }
    ctx.restore();
  }

  drawGrid(level = 1) {
    const w = COLS * BLOCK_SIZE;
    const h = ROWS * BLOCK_SIZE;

    // Smooth multi-stop arena background per level
    const bgGrad = this.ctx.createLinearGradient(0, 0, 0, h);
    if (level === 2) {
      bgGrad.addColorStop(0, '#071226');
      bgGrad.addColorStop(0.55, '#0e2244');
      bgGrad.addColorStop(1, '#12183a');
    } else {
      bgGrad.addColorStop(0, '#071a12');
      bgGrad.addColorStop(0.55, '#0d2b1d');
      bgGrad.addColorStop(1, '#0f2419');
    }
    this.ctx.fillStyle = bgGrad;
    this.ctx.fillRect(0, 0, w, h);

    // Subtle colorful checkerboard cells
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if ((r + c) % 2 === 0) {
          this.ctx.fillStyle = 'rgba(56, 189, 248, 0.035)';
          this.ctx.fillRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
      }
    }

    // Crisp grid lines
    this.ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    this.ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      this.ctx.beginPath();
      this.ctx.moveTo(c * BLOCK_SIZE, 0);
      this.ctx.lineTo(c * BLOCK_SIZE, h);
      this.ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, r * BLOCK_SIZE);
      this.ctx.lineTo(w, r * BLOCK_SIZE);
      this.ctx.stroke();
    }

    // Clear inner arena boundary
    this.ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(1, 1, w - 2, h - 2);
  }

  renderMain(board, activePiece, ghostY, particles, robot = null, levelMap = null, hazards = [], level = 1) {
    this.ctx.clearRect(0, 0, COLS * BLOCK_SIZE, ROWS * BLOCK_SIZE);
    this.drawGrid(level);

    if (levelMap) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = levelMap[r][c];
          if (tile && tile !== 'floor') {
            TileRenderer.drawTile(this.ctx, tile, c, r, BLOCK_SIZE);
          }
        }
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = board.grid[r][c];
        if (cell) {
          this.drawBlock(this.ctx, c, r, BLOCK_SIZE, cell.color, cell.label);
        }
      }
    }

    if (activePiece) {
      // Ghost piece
      for (let r = 0; r < activePiece.shape.length; r++) {
        for (let c = 0; c < activePiece.shape[r].length; c++) {
          if (activePiece.shape[r][c]) {
            this.drawBlock(
              this.ctx,
              activePiece.x + c,
              ghostY + r,
              BLOCK_SIZE,
              activePiece.color,
              '',
              0.22
            );
          }
        }
      }

      // Active piece
      for (let r = 0; r < activePiece.shape.length; r++) {
        for (let c = 0; c < activePiece.shape[r].length; c++) {
          if (activePiece.shape[r][c]) {
            this.drawBlock(
              this.ctx,
              activePiece.x + c,
              activePiece.y + r,
              BLOCK_SIZE,
              activePiece.color,
              activePiece.label
            );
          }
        }
      }
    }

    if (hazards && hazards.length) {
      for (const h of hazards) h.draw(this.ctx, BLOCK_SIZE);
    }

    if (robot) {
      robot.draw(this.ctx, BLOCK_SIZE);
    }

    particles.draw(this.ctx);
  }

  renderPreview(ctx, piece) {
    if (!ctx) return;
    const size = 24;
    ctx.clearRect(0, 0, 120, 120);
    if (!piece) return;

    const cols = piece.shape[0].length;
    const rows = piece.shape.length;
    const offsetX = (120 - cols * size) / 2 / size;
    const offsetY = (120 - rows * size) / 2 / size;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (piece.shape[r][c]) {
          this.drawBlock(ctx, offsetX + c, offsetY + r, size, piece.color, piece.label);
        }
      }
    }
  }
}

/**
 * Main Game Controller
 */
class Game {
  constructor() {
    this.board = new Board();
    this.sound = new SoundManager();
    this.particles = new ParticleSystem();
    this.renderer = new Renderer(
      document.getElementById('game-canvas'),
      document.getElementById('next-canvas'),
      document.getElementById('hold-canvas')
    );

    this.ui = {
      overlay: document.getElementById('overlay'),
      overlayTitle: document.getElementById('overlay-title'),
      overlayMsg: document.getElementById('overlay-message'),
      overlayStats: document.getElementById('overlay-stats'),
      finalScore: document.getElementById('final-score'),
      finalLines: document.getElementById('final-lines'),
      finalBest: document.getElementById('final-best'),
      score: document.getElementById('score-val'),
      best: document.getElementById('best-val'),
      level: document.getElementById('level-val'),
      lines: document.getElementById('lines-val'),
      timer: document.getElementById('timer-val'),
      lives: document.getElementById('lives-val'),
      progressText: document.getElementById('progress-text'),
      progressFill: document.getElementById('progress-fill'),
      btnStart: document.getElementById('btn-start'),
      pauseActions: document.getElementById('pause-actions'),
      btnResume: document.getElementById('btn-resume'),
      btnRestartLevel: document.getElementById('btn-restart-level'),
      btnMainMenu: document.getElementById('btn-main-menu'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute')
    };

    this.highScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
    this.ui.best.textContent = this.highScore;

    this.state = 'idle'; // idle | playing | paused | gameover | level2_intro | all_complete
    this.level2Unlocked = false;
    this.levelMap = createLevel1Map();
    this.hazards = [];
    this.robot = new RobotCharacter(1, 16);
    this.robot.direction = 'right';
    this.activePiece = null;
    this.nextPiece = null;
    this.holdPiece = null;
    this.canHold = true;

    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.lives = LEVEL_CONFIGS[0].lives;
    this.levelTimeRemaining = LEVEL_CONFIGS[0].timeLimit;
    this.dropTimer = 0;
    this.lastTime = 0;

    this.bindEvents();
    this.renderer.renderMain(this.board, null, 0, this.particles);
  }

  createPiece() {
    const template = BLOCK_TYPES[Math.floor(Math.random() * BLOCK_TYPES.length)];
    const shape = template.shape.map(row => [...row]);
    return {
      ...template,
      shape,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0
    };
  }

  getLevelConfig(levelNum) {
    return LEVEL_CONFIGS[Math.min(levelNum - 1, LEVEL_CONFIGS.length - 1)];
  }

  loadLevel(levelNum) {
    this.level = levelNum;
    const cfg = this.getLevelConfig(this.level);
    this.lives = cfg.lives;
    this.levelTimeRemaining = cfg.timeLimit;

    if (levelNum === 2) {
      this.levelMap = createLevel2Map();
      this.hazards = [
        new MovingHazard(3, 15, 3, 17, 0.65),
        new MovingHazard(7, 12, 7, 14, 0.75)
      ];
      this.robot.gridX = 1;
      this.robot.gridY = 17;
      this.robot.visualX = 1;
      this.robot.visualY = 17;
      this.robot.direction = 'right';
    } else {
      this.levelMap = createLevel1Map();
      this.hazards = [];
      this.robot.gridX = 1;
      this.robot.gridY = 16;
      this.robot.visualX = 1;
      this.robot.visualY = 16;
      this.robot.direction = 'right';
    }
  }

  start() {
    this.board.reset();
    this.particles = new ParticleSystem();
    this.score = 0;
    this.lines = 0;
    this.loadLevel(1);
    this.holdPiece = null;
    if (this.workspace) {
      this.workspace.blocks = [];
      this.workspace.selectedIndex = -1;
      this.workspace.runningIndex = -1;
      this.workspace.isRunning = false;
      this.workspace.render();
    }
    this.canHold = true;
    this.nextPiece = this.createPiece();
    this.spawnNext();

    this.state = 'playing';
    this.sound.stopMusic();
    this.sound.startMusic();
    this.ui.overlay.classList.add('hidden');
    this.ui.overlayStats.classList.add('hidden');
    this.updateHUD();
    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  spawnNext() {
    this.activePiece = this.nextPiece;
    this.nextPiece = this.createPiece();
    this.canHold = true;
    this.renderer.renderPreview(this.renderer.nextCtx, this.nextPiece);
    this.renderer.renderPreview(this.renderer.holdCtx, this.holdPiece);

    if (!this.board.isValid(this.activePiece)) {
      this.triggerGameOver();
    }
  }

  getDropInterval() {
    return Math.max(0.1, 0.8 - (this.level - 1) * 0.07);
  }

  move(dx) {
    if (this.state !== 'playing') return;
    if (this.board.isValid(this.activePiece, dx, 0)) {
      this.activePiece.x += dx;
      this.sound.move();
    }
  }

  rotate() {
    if (this.state !== 'playing') return;
    const oldShape = this.activePiece.shape;
    const N = oldShape.length;
    const rotated = Array.from({ length: N }, (_, r) =>
      Array.from({ length: N }, (__, c) => oldShape[N - 1 - c][r])
    );

    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (this.board.isValid(this.activePiece, kick, 0, rotated)) {
        this.activePiece.shape = rotated;
        this.activePiece.x += kick;
        this.sound.rotate();
        return;
      }
    }
  }

  softDrop() {
    if (this.state !== 'playing') return;
    if (this.board.isValid(this.activePiece, 0, 1)) {
      this.activePiece.y++;
      this.dropTimer = 0;
    } else {
      this.lockAndAdvance();
    }
  }

  hardDrop() {
    if (this.state !== 'playing') return;
    let dropped = 0;
    while (this.board.isValid(this.activePiece, 0, 1)) {
      this.activePiece.y++;
      dropped++;
    }
    this.score += dropped * 2;
    this.sound.drop();
    this.lockAndAdvance();
  }

  hold() {
    if (this.state !== 'playing' || !this.canHold) return;
    const current = {
      name: this.activePiece.name,
      label: this.activePiece.label,
      color: this.activePiece.color,
      glow: this.activePiece.glow,
      shape: BLOCK_TYPES.find(b => b.name === this.activePiece.name).shape.map(r => [...r])
    };

    if (!this.holdPiece) {
      this.holdPiece = current;
      this.spawnNext();
    } else {
      const temp = this.holdPiece;
      this.holdPiece = current;
      this.activePiece = {
        ...temp,
        x: Math.floor((COLS - temp.shape[0].length) / 2),
        y: 0
      };
    }

    this.canHold = false;
    this.renderer.renderPreview(this.renderer.holdCtx, this.holdPiece);
    this.sound.rotate();
  }

  lockAndAdvance() {
    this.board.lockPiece(this.activePiece);
    const cleared = this.board.clearFullLines(this.particles);
    if (cleared > 0) {
      const points = [0, 100, 300, 500, 800][cleared] * this.level;
      this.score += points;
      this.lines += cleared;
      this.level = Math.floor(this.lines / 10) + 1;
      this.sound.compile(cleared);
      this.particles.addPopup(
        `+${points} COMPILE!`,
        (COLS * BLOCK_SIZE) / 2,
        Math.max(40, this.activePiece.y * BLOCK_SIZE),
        '#10b981'
      );
    }

    this.updateHUD();
    this.spawnNext();
  }

  getGhostY() {
    let y = this.activePiece.y;
    while (this.board.isValid(this.activePiece, 0, y - this.activePiece.y + 1)) {
      y++;
    }
    return y;
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.sound.stopMusic();
      this.ui.overlayTitle.textContent = 'PAUSED';
      this.ui.overlayMsg.textContent = 'Game frozen. Choose an option below:';
      this.ui.btnStart.classList.add('hidden');
      this.ui.pauseActions.classList.remove('hidden');
      this.ui.overlay.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.sound.startMusic();
      this.ui.pauseActions.classList.add('hidden');
      this.ui.btnStart.classList.remove('hidden');
      this.ui.overlay.classList.add('hidden');
      this.lastTime = performance.now();
      requestAnimationFrame(t => this.loop(t));
    }
  }

  restartCurrentLevel() {
    this.board.reset();
    this.particles = new ParticleSystem();
    this.score = 0;
    this.lines = 0;
    this.loadLevel(this.level);
    if (this.workspace) {
      this.workspace.blocks = [];
      this.workspace.selectedIndex = -1;
      this.workspace.runningIndex = -1;
      this.workspace.isRunning = false;
      this.workspace.render();
    }
    this.state = 'playing';
    this.sound.stopMusic();
    this.sound.startMusic();
    this.ui.pauseActions.classList.add('hidden');
    this.ui.btnStart.classList.remove('hidden');
    this.ui.overlay.classList.add('hidden');
    this.updateHUD();
    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  triggerGameOver() {
    this.state = 'gameover';
    this.sound.stopMusic();
    this.sound.gameOver();
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(STORAGE_KEY, String(this.highScore));
    }
    this.updateHUD();

    this.ui.overlayTitle.textContent = 'GAME OVER';
    this.ui.overlayMsg.textContent = this.lives <= 0
      ? 'Out of lives! Ready to try again?'
      : 'Time ran out! Ready to try again?';
    this.ui.finalScore.textContent = this.score;
    this.ui.finalLines.textContent = this.lines;
    this.ui.finalBest.textContent = this.highScore;
    this.ui.overlayStats.classList.remove('hidden');
    this.ui.btnStart.textContent = '↻ Restart';
    this.ui.overlay.classList.remove('hidden');
  }

  awardProgrammingSuccess(blockCount) {
    if (this.state !== 'playing') return;
    const cfg = this.getLevelConfig(this.level);
    const earned = cfg.pointsPerSuccess + blockCount * 20;
    this.score += earned;
    this.sound.compile(2);
    this.particles.addPopup(
      `+${earned} PROGRAM!`,
      (COLS * BLOCK_SIZE) / 2,
      Math.max(40, this.robot.gridY * BLOCK_SIZE),
      '#38bdf8'
    );
    this.updateHUD();
  }

  handleFailedAttempt(reason = 'Failed attempt!') {
    if (this.state !== 'playing') return;
    if (this.robot) this.robot.triggerCollision();
    this.lives = Math.max(0, this.lives - 1);
    this.sound.collision();
    this.particles.addPopup(
      reason,
      (COLS * BLOCK_SIZE) / 2,
      Math.max(40, this.robot.gridY * BLOCK_SIZE),
      '#f43f5e'
    );
    this.updateHUD();
    if (this.lives <= 0) {
      this.triggerGameOver();
    }
  }

  triggerLevelComplete() {
    this.sound.stopMusic();
    this.sound.victory();
    this.particles.emitRowBurst(this.robot.gridY * BLOCK_SIZE, '#10b981');
    this.particles.emitRowBurst((this.robot.gridY - 1) * BLOCK_SIZE, '#38bdf8');

    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(STORAGE_KEY, String(this.highScore));
    }
    this.updateHUD();

    this.ui.finalScore.textContent = this.score;
    this.ui.finalLines.textContent = this.lines;
    this.ui.finalBest.textContent = this.highScore;
    this.ui.overlayStats.classList.remove('hidden');

    if (this.level === 1) {
      this.state = 'completed';
      this.level2Unlocked = true;
      this.ui.overlayTitle.textContent = 'LEVEL 1 COMPLETE!';
      this.ui.overlayMsg.textContent = '✓ Objective Completed: Robot reached the Green Training destination! Level 2 is now unlocked.';
      this.ui.btnStart.textContent = '▶ Continue to Level 2';
    } else {
      this.state = 'all_complete';
      this.ui.overlayTitle.textContent = 'ALL LEVELS COMPLETE!';
      this.ui.overlayMsg.textContent = '✓ Final Victory: Switch activated, hazards avoided, and Cyber Arena conquered!';
      this.ui.btnStart.textContent = '↻ Play Again';
    }
    this.ui.overlay.classList.remove('hidden');
  }

  updateHUD() {
    this.ui.score.textContent = this.score;
    this.ui.best.textContent = Math.max(this.highScore, this.score);
    this.ui.level.textContent = this.level;
    this.ui.lines.textContent = this.lines;

    const t = Math.max(0, Math.ceil(this.levelTimeRemaining));
    const mins = String(Math.floor(t / 60)).padStart(2, '0');
    const secs = String(t % 60).padStart(2, '0');
    this.ui.timer.textContent = `${mins}:${secs}`;

    this.ui.lives.textContent = '❤️'.repeat(Math.max(0, this.lives)) || '💔';

    const pct = (this.lines % 10) * 10;
    this.ui.progressText.textContent = `${pct}%`;
    this.ui.progressFill.style.width = `${pct}%`;
  }

  loop(now) {
    if (this.state !== 'playing') return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.levelTimeRemaining = Math.max(0, this.levelTimeRemaining - dt);
    if (this.levelTimeRemaining <= 0) {
      this.updateHUD();
      this.triggerGameOver();
      return;
    }

    this.dropTimer += dt;
    if (this.dropTimer >= this.getDropInterval()) {
      this.dropTimer = 0;
      this.softDrop();
    }

    this.updateHUD();

    this.particles.update(dt);
    this.robot.update(dt);
    for (const h of this.hazards) {
      h.update(dt);
      if (h.gridX === this.robot.gridX && h.gridY === this.robot.gridY) {
        this.handleFailedAttempt('Hit moving hazard!');
        this.robot.gridX = 1;
        this.robot.gridY = this.level === 2 ? 17 : 16;
      }
    }
    const ghostY = this.activePiece ? this.getGhostY() : 0;
    this.renderer.renderMain(this.board, this.activePiece, ghostY, this.particles, this.robot, this.levelMap, this.hazards, this.level);

    requestAnimationFrame(t => this.loop(t));
  }

  bindEvents() {
    this.ui.btnStart.addEventListener('click', () => {
      if (this.state === 'paused') {
        this.togglePause();
      } else if (this.state === 'completed' && this.level2Unlocked) {
        this.state = 'level2_intro';
        this.loadLevel(2);
        this.updateHUD();
        this.ui.overlayTitle.textContent = 'LEVEL 2: CYBER ARENA';
        this.ui.overlayMsg.textContent = 'Objective: Step on the purple switch to open the gate, avoid moving red hazards, and reach the exit within 180s!';
        this.ui.overlayStats.classList.add('hidden');
        this.ui.btnStart.textContent = '▶ Start Level 2';
      } else if (this.state === 'level2_intro') {
        this.state = 'playing';
        this.sound.startMusic();
        this.ui.overlay.classList.add('hidden');
        this.lastTime = performance.now();
        requestAnimationFrame(t => this.loop(t));
      } else {
        this.start();
      }
    });

    this.ui.btnPause.addEventListener('click', () => this.togglePause());
    this.ui.btnResume.addEventListener('click', () => this.togglePause());
    this.ui.btnRestartLevel.addEventListener('click', () => this.restartCurrentLevel());
    this.ui.btnMainMenu.addEventListener('click', () => {
      this.state = 'idle';
      this.sound.stopMusic();
      this.ui.pauseActions.classList.add('hidden');
      this.ui.btnStart.classList.remove('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
    });

    this.ui.btnMute.addEventListener('click', () => {
      this.sound.muted = !this.sound.muted;
      this.ui.btnMute.textContent = this.sound.muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
      if (this.sound.muted) {
        this.sound.stopMusic();
      } else if (this.state === 'playing') {
        this.sound.startMusic();
      }
    });

    document.addEventListener('keydown', e => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
        if (this.state === 'playing') e.preventDefault();
      }
      if (e.key === 'Enter') {
        if (this.state === 'idle' || this.state === 'gameover') this.start();
        else if (this.state === 'paused') this.togglePause();
        else if (this.workspace) this.workspace.execute();
      } else if (e.key === ' ') {
        this.togglePause();
      } else if (e.key === 'r' || e.key === 'R') {
        this.start();
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.move(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.move(1);
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.rotate();
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.softDrop();
      else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') this.hold();
      else if (e.key === 'p' || e.key === 'P') this.togglePause();
      else if (e.key === 'm' || e.key === 'M') this.ui.btnMute.click();
    });

    document.querySelectorAll('.touch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'left') this.move(-1);
        else if (action === 'right') this.move(1);
        else if (action === 'rotate') this.rotate();
        else if (action === 'down') this.softDrop();
        else if (action === 'drop') this.hardDrop();
      });
    });
  }
}

/**
 * Drag-and-Drop Program Workspace for building and reordering coding blocks.
 */
class ProgramWorkspace {
  static VALID_COMMANDS = {
    forward: { label: 'moveForward()', icon: '→', cls: 'block-forward' },
    right: { label: 'turnRight()', icon: '↻', cls: 'block-right' },
    left: { label: 'turnLeft()', icon: '↺', cls: 'block-left' },
    repeat: { label: 'repeat(n) { }', icon: '⟳', cls: 'block-repeat' }
  };

  constructor(robot = null, game = null) {
    this.robot = robot;
    this.game = game;
    this.container = document.getElementById('program-workspace');
    this.hintBtn = document.getElementById('btn-hint-workspace');
    this.runBtn = document.getElementById('btn-run-workspace');
    this.clearBtn = document.getElementById('btn-clear-workspace');
    this.blocks = [];
    this.selectedIndex = -1;
    this.runningIndex = -1;
    this.isRunning = false;
    this.dragSourceIndex = null;
    this.bindEvents();
    this.render();
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async runInstruction(cmd) {
    if (!this.robot) return;
    this.robot.triggerExecutePulse();
    if (this.game) this.game.sound.robotMove();
    const map = this.game ? this.game.levelMap : null;
    if (cmd === 'forward') {
      const moved = this.robot.moveForward(COLS, ROWS, map);
      if (!moved && this.game) {
        this.game.handleFailedAttempt('Hit a wall!');
      }
      if (map && map[this.robot.gridY][this.robot.gridX] === 'switch' && this.game) {
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (map[r][c] === 'gate') map[r][c] = 'techPath';
          }
        }
        map[this.robot.gridY][this.robot.gridX] = 'techPath';
        this.game.sound.switchActivated();
        this.game.particles.addPopup('GATE OPENED!', (COLS * BLOCK_SIZE) / 2, this.robot.gridY * BLOCK_SIZE, '#c4b5fd');
      }
      if (map && map[this.robot.gridY][this.robot.gridX] === 'destination' && this.game) {
        this.game.awardProgrammingSuccess(this.blocks.length);
        this.game.triggerLevelComplete();
      }
    } else if (cmd === 'left') this.robot.turnLeft();
    else if (cmd === 'right') this.robot.turnRight();
  }

  async execute() {
    if (this.isRunning) return;
    if (this.blocks.length === 0) {
      if (this.game) this.game.handleFailedAttempt('Empty program!');
      return;
    }
    this.isRunning = true;

    for (let i = 0; i < this.blocks.length; i++) {
      while (this.game && this.game.state === 'paused') {
        await this.delay(100);
      }
      if (this.game && this.game.state !== 'playing') break;
      this.runningIndex = i;
      this.render();

      const cmd = this.blocks[i];
      if (cmd === 'repeat') {
        const prevCmd = i > 0 ? this.blocks[i - 1] : null;
        if (prevCmd && prevCmd !== 'repeat') {
          for (let r = 0; r < 2; r++) {
            await this.runInstruction(prevCmd);
            await this.delay(450);
          }
        }
      } else {
        await this.runInstruction(cmd);
        await this.delay(450);
      }
    }

    this.runningIndex = -1;
    this.isRunning = false;
    this.render();

    if (this.game) {
      this.game.awardProgrammingSuccess(this.blocks.length);
    }
  }

  bindEvents() {
    document.querySelectorAll('.code-block[draggable="true"]').forEach(btn => {
      btn.title = `Click or drag to add ${btn.dataset.cmd} block`;
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.cmd;
        if (ProgramWorkspace.VALID_COMMANDS[cmd]) {
          this.blocks.push(cmd);
          this.selectedIndex = this.blocks.length - 1;
          if (this.game) this.game.sound.placeBlock();
          this.render();
        }
      });
      btn.addEventListener('dragstart', e => {
        const cmd = btn.dataset.cmd;
        if (!ProgramWorkspace.VALID_COMMANDS[cmd]) {
          e.preventDefault();
          return;
        }
        this.dragSourceIndex = null;
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'palette', cmd }));
      });
    });

    this.container.addEventListener('dragover', e => {
      e.preventDefault();
      this.container.classList.add('drag-over');
    });

    this.container.addEventListener('dragleave', e => {
      if (!this.container.contains(e.relatedTarget)) {
        this.container.classList.remove('drag-over');
      }
    });

    this.container.addEventListener('drop', e => {
      e.preventDefault();
      this.container.classList.remove('drag-over');
      this.clearDropIndicators();

      let payload = null;
      try {
        payload = JSON.parse(e.dataTransfer.getData('text/plain'));
      } catch {
        return; // Prevent invalid non-block drops
      }

      if (!payload || !ProgramWorkspace.VALID_COMMANDS[payload.cmd]) return;

      if (payload.type === 'palette') {
        this.blocks.push(payload.cmd);
        if (this.game) this.game.sound.placeBlock();
        this.render();
      } else if (payload.type === 'workspace' && typeof payload.index === 'number') {
        const [moved] = this.blocks.splice(payload.index, 1);
        this.blocks.push(moved);
        this.render();
      }
    });

    if (this.hintBtn) {
      this.hintBtn.addEventListener('click', () => {
        const lvl = this.game ? this.game.level : 1;
        this.blocks = lvl === 2
          ? ['forward', 'left', 'forward', 'repeat']
          : ['forward', 'repeat', 'forward', 'left', 'forward', 'repeat', 'forward', 'right', 'forward', 'forward'];
        this.selectedIndex = -1;
        if (this.game) this.game.sound.placeBlock();
        this.render();
      });
    }

    if (this.runBtn) {
      this.runBtn.addEventListener('click', () => {
        this.execute();
      });
    }

    this.clearBtn.addEventListener('click', () => {
      this.blocks = [];
      this.selectedIndex = -1;
      this.render();
    });

    document.addEventListener('keydown', e => {
      if (this.selectedIndex < 0 || this.selectedIndex >= this.blocks.length) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        this.blocks.splice(this.selectedIndex, 1);
        this.selectedIndex = Math.min(this.selectedIndex, this.blocks.length - 1);
        this.render();
      } else if (e.altKey && e.key === 'ArrowUp' && this.selectedIndex > 0) {
        e.preventDefault();
        const [m] = this.blocks.splice(this.selectedIndex, 1);
        this.selectedIndex--;
        this.blocks.splice(this.selectedIndex, 0, m);
        this.render();
      } else if (e.altKey && e.key === 'ArrowDown' && this.selectedIndex < this.blocks.length - 1) {
        e.preventDefault();
        const [m] = this.blocks.splice(this.selectedIndex, 1);
        this.selectedIndex++;
        this.blocks.splice(this.selectedIndex, 0, m);
        this.render();
      }
    });
  }

  clearDropIndicators() {
    this.container.querySelectorAll('.workspace-block').forEach(el => {
      el.classList.remove('drop-before', 'drop-after');
    });
  }

  render() {
    this.container.innerHTML = '';
    if (this.blocks.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'workspace-empty';
      empty.textContent = 'Drag blocks here';
      this.container.appendChild(empty);
      return;
    }

    this.blocks.forEach((cmd, idx) => {
      const meta = ProgramWorkspace.VALID_COMMANDS[cmd];
      const item = document.createElement('div');
      const selCls = idx === this.selectedIndex ? ' selected' : '';
      const runCls = idx === this.runningIndex ? ' running' : '';
      item.className = `workspace-block ${meta.cls}${selCls}${runCls}`;
      item.draggable = true;
      item.title = 'Click to select • Drag or Alt+↑/↓ to reorder • Del to remove';
      item.innerHTML = `<span>${meta.icon} ${meta.label}</span>`;

      item.addEventListener('click', e => {
        if (e.target.closest('.btn-remove-block')) return;
        this.selectedIndex = idx;
        this.render();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-remove-block';
      removeBtn.title = 'Remove block';
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        this.blocks.splice(idx, 1);
        this.render();
      });
      item.appendChild(removeBtn);

      item.addEventListener('dragstart', e => {
        this.dragSourceIndex = idx;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'workspace', cmd, index: idx }));
      });

      item.addEventListener('dragover', e => {
        e.preventDefault();
        e.stopPropagation();
        this.clearDropIndicators();
        const rect = item.getBoundingClientRect();
        const isBefore = e.clientY < rect.top + rect.height / 2;
        item.classList.add(isBefore ? 'drop-before' : 'drop-after');
      });

      item.addEventListener('dragleave', () => {
        item.classList.remove('drop-before', 'drop-after');
      });

      item.addEventListener('drop', e => {
        e.preventDefault();
        e.stopPropagation();
        this.container.classList.remove('drag-over');

        let payload = null;
        try {
          payload = JSON.parse(e.dataTransfer.getData('text/plain'));
        } catch {
          this.clearDropIndicators();
          return;
        }

        if (!payload || !ProgramWorkspace.VALID_COMMANDS[payload.cmd]) {
          this.clearDropIndicators();
          return;
        }

        const rect = item.getBoundingClientRect();
        const isBefore = e.clientY < rect.top + rect.height / 2;
        let targetIdx = isBefore ? idx : idx + 1;

        if (payload.type === 'palette') {
          this.blocks.splice(targetIdx, 0, payload.cmd);
        } else if (payload.type === 'workspace' && typeof payload.index === 'number') {
          if (payload.index === idx) {
            this.clearDropIndicators();
            return; // Prevent dropping onto itself
          }
          const [moved] = this.blocks.splice(payload.index, 1);
          if (payload.index < targetIdx) targetIdx--;
          this.blocks.splice(targetIdx, 0, moved);
        }

        this.clearDropIndicators();
        this.render();
      });

      this.container.appendChild(item);
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.workspace = new ProgramWorkspace(game.robot, game);

  // Main Menu & Animated Robot Background
  const mainMenu = document.getElementById('main-menu');
  const btnMenuPlay = document.getElementById('btn-menu-play');
  const btnMenuInst = document.getElementById('btn-menu-instructions');
  const btnMenuSound = document.getElementById('btn-menu-sound');
  const instBox = document.getElementById('menu-instructions-box');
  const bgCanvas = document.getElementById('menu-bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const bgRobot = new RobotCharacter(4, 3);
  bgRobot.direction = 'right';

  let menuActive = true;
  let lastBgTime = performance.now();

  function animateMenuBg(now) {
    if (!menuActive) return;
    const dt = Math.min(0.05, (now - lastBgTime) / 1000);
    lastBgTime = now;

    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    bgRobot.visualX = 4 + Math.sin(now * 0.0012) * 3.2;
    bgRobot.visualY = 3 + Math.cos(now * 0.0015) * 1.4;
    bgRobot.direction = Math.cos(now * 0.0012) >= 0 ? 'right' : 'left';
    bgRobot.update(dt);
    bgRobot.draw(bgCtx, 56);

    requestAnimationFrame(animateMenuBg);
  }
  requestAnimationFrame(animateMenuBg);

  btnMenuPlay.addEventListener('click', () => {
    menuActive = false;
    mainMenu.classList.add('hidden');
    // Ensure Level 1 introduction screen is shown
    game.ui.overlayTitle.textContent = 'LEVEL 1: GREEN TRAINING';
    game.ui.overlayMsg.textContent = 'Arrange coding blocks in the Workspace to guide the robot from the start tile to the destination flag—avoiding static walls!';
    game.ui.overlayStats.classList.add('hidden');
    game.ui.btnStart.textContent = '▶ Start Compiling';
    game.ui.overlay.classList.remove('hidden');
  });

  const helpModal = document.getElementById('help-modal');
  const btnCloseHelp = document.getElementById('btn-close-help');
  const btnPauseHelp = document.getElementById('btn-pause-help');

  btnMenuInst.addEventListener('click', () => {
    helpModal.classList.remove('hidden');
  });

  if (btnPauseHelp) {
    btnPauseHelp.addEventListener('click', () => {
      helpModal.classList.remove('hidden');
    });
  }

  btnCloseHelp.addEventListener('click', () => {
    helpModal.classList.add('hidden');
  });

  btnMenuSound.addEventListener('click', () => {
    game.ui.btnMute.click();
    btnMenuSound.textContent = game.sound.muted ? '🔇 Sound: OFF' : '🔊 Sound: ON';
  });
});
