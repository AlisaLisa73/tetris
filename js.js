const canvas = document.getElementById("tetris-canvas");
const ctx = canvas.getContext("2d");

// Классические 4-клеточные фигуры тетромино (строго по 4 блока)
const SHAPES = {
  I: [
    [[1, 1, 1, 1]],
    [[1], [1], [1], [1]]
  ],
  O: [
    [
      [1, 1],
      [1, 1]
    ]
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1]
    ],
    [
      [1, 0],
      [1, 1],
      [1, 0]
    ],
    [
      [1, 1, 1],
      [0, 1, 0]
    ],
    [
      [0, 1],
      [1, 1],
      [0, 1]
    ]
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0]
    ],
    [
      [1, 0],
      [1, 1],
      [0, 1]
    ]
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1]
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0]
    ]
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1]
    ],
    [
      [1, 1],
      [1, 0],
      [1, 0]
    ],
    [
      [1, 1, 1],
      [0, 0, 1]
    ],
    [
      [0, 1],
      [0, 1],
      [1, 1]
    ]
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1]
    ],
    [
      [1, 0],
      [1, 0],
      [1, 1]
    ],
    [
      [1, 1, 1],
      [1, 0, 0]
    ],
    [
      [1, 1],
      [0, 1],
      [0, 1]
    ]
  ]
};

const COLORS = {
  I: "#5ce1e6",
  O: "#ffd166",
  T: "#b57bff",
  S: "#4ade80",
  Z: "#ff5c8a",
  J: "#60a5fa",
  L: "#fb923c"
};

const KEYS = Object.keys(SHAPES);

let width = 0;
let height = 0;
let cellSize = 36;
let cols = 10;
let rows = 16;
let boardOffsetX = 0;
let boardOffsetY = 0;

let grid = [];
let pieces = [];
let particles = [];
let mouse = { x: -9999, y: -9999, active: false };
let draggingPiece = null;
let dragOffset = { x: 0, y: 0 };
let pointerMoved = false;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cellSize = Math.max(28, Math.min(44, Math.floor(Math.min(width, height) / 18)));
  cols = Math.max(8, Math.floor((width * 0.72) / cellSize));
  rows = Math.max(10, Math.floor((height * 0.86) / cellSize));
  boardOffsetX = Math.floor((width - cols * cellSize) / 2);
  boardOffsetY = Math.floor((height - rows * cellSize) / 2);

  if (!grid.length) {
    grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  }
}

function createPiece(x = null, y = null) {
  const type = KEYS[Math.floor(Math.random() * KEYS.length)];
  const rotations = SHAPES[type];
  const rotIndex = Math.floor(Math.random() * rotations.length);
  const matrix = rotations[rotIndex];

  const startX =
    x !== null
      ? x
      : boardOffsetX +
        cellSize * 2 +
        Math.random() * Math.max(cellSize * 2, cols * cellSize - cellSize * 6);
  const startY = y !== null ? y : boardOffsetY - cellSize * 3;

  return {
    type,
    color: COLORS[type],
    rotations,
    rotIndex,
    matrix,
    x: startX,
    y: startY,
    vx: (Math.random() - 0.5) * 18,
    vy: 26 + Math.random() * 14,
    hoverGlow: 0
  };
}

function rotatePiece(piece) {
  piece.rotIndex = (piece.rotIndex + 1) % piece.rotations.length;
  piece.matrix = piece.rotations[piece.rotIndex];
}

function spawnParticles(px, py, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 40 + Math.random() * 130;
    particles.push({
      x: px,
      y: py,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 3,
      color,
      alpha: 1,
      life: 0.5 + Math.random() * 0.35
    });
  }
}

function lockPieceToGrid(piece) {
  const m = piece.matrix;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const cellX = piece.x + c * cellSize + cellSize * 0.5;
      const cellY = piece.y + r * cellSize + cellSize * 0.5;
      const col = Math.floor((cellX - boardOffsetX) / cellSize);
      const row = Math.floor((cellY - boardOffsetY) / cellSize);

      if (col >= 0 && col < cols && row >= 0 && row < rows) {
        grid[row][col] = piece.color;
        spawnParticles(
          boardOffsetX + col * cellSize + cellSize * 0.5,
          boardOffsetY + row * cellSize + cellSize * 0.5,
          piece.color,
          6
        );
      }
    }
  }
  clearFullRows();
}

function clearFullRows() {
  for (let r = rows - 1; r >= 0; r--) {
    if (grid[r].every((cell) => cell !== null)) {
      for (let c = 0; c < cols; c++) {
        spawnParticles(
          boardOffsetX + c * cellSize + cellSize * 0.5,
          boardOffsetY + r * cellSize + cellSize * 0.5,
          grid[r][c],
          10
        );
      }
      grid.splice(r, 1);
      grid.unshift(Array(cols).fill(null));
      r++;
    }
  }
}

function drawCell(x, y, size, color, alpha = 0.85, isGhost = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const pad = 2;
  const radius = 5;
  const rx = x + pad;
  const ry = y + pad;
  const rw = size - pad * 2;
  const rh = size - pad * 2;

  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, radius);

  if (isGhost) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(rx + 2, ry + 2, rw - 4, 4);
  }
  ctx.restore();
}

function drawBoard() {
  ctx.save();
  ctx.strokeStyle = "rgba(148, 175, 255, 0.06)";
  ctx.lineWidth = 1;

  for (let r = 0; r <= rows; r++) {
    const y = boardOffsetY + r * cellSize;
    ctx.beginPath();
    ctx.moveTo(boardOffsetX, y);
    ctx.lineTo(boardOffsetX + cols * cellSize, y);
    ctx.stroke();
  }

  for (let c = 0; c <= cols; c++) {
    const x = boardOffsetX + c * cellSize;
    ctx.beginPath();
    ctx.moveTo(x, boardOffsetY);
    ctx.lineTo(x, boardOffsetY + rows * cellSize);
    ctx.stroke();
  }

  // Подсветка ячейки под курсором
  if (mouse.active) {
    const mc = Math.floor((mouse.x - boardOffsetX) / cellSize);
    const mr = Math.floor((mouse.y - boardOffsetY) / cellSize);
    if (mc >= 0 && mc < cols && mr >= 0 && mr < rows) {
      ctx.fillStyle = "rgba(92, 225, 230, 0.08)";
      ctx.fillRect(
        boardOffsetX + mc * cellSize,
        boardOffsetY + mr * cellSize,
        cellSize,
        cellSize
      );
    }
  }

  // Закреплённые блоки сетки
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) {
        drawCell(
          boardOffsetX + c * cellSize,
          boardOffsetY + r * cellSize,
          cellSize,
          grid[r][c],
          0.72
        );
      }
    }
  }
  ctx.restore();
}

function hitTestPiece(piece, px, py) {
  const m = piece.matrix;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const bx = piece.x + c * cellSize;
      const by = piece.y + r * cellSize;
      if (px >= bx && px <= bx + cellSize && py >= by && py <= by + cellSize) {
        return true;
      }
    }
  }
  return false;
}

function update(dt) {
  while (pieces.length < 4) {
    pieces.push(createPiece());
  }

  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    const hovered = mouse.active && hitTestPiece(p, mouse.x, mouse.y);
    p.hoverGlow += ((hovered ? 1 : 0) - p.hoverGlow) * Math.min(1, dt * 10);

    if (p === draggingPiece) continue;

    // Лёгкое отталкивание от курсора
    if (mouse.active) {
      const centerX = p.x + (p.matrix[0].length * cellSize) / 2;
      const centerY = p.y + (p.matrix.length * cellSize) / 2;
      const dx = centerX - mouse.x;
      const dy = centerY - mouse.y;
      const dist = Math.hypot(dx, dy);
      const radius = cellSize * 3.5;

      if (dist > 1 && dist < radius) {
        const force = ((radius - dist) / radius) * 140;
        p.x += (dx / dist) * force * dt;
        p.y += (dy / dist) * force * dt;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const pieceWidth = p.matrix[0].length * cellSize;
    const pieceHeight = p.matrix.length * cellSize;
    const minX = boardOffsetX;
    const maxX = boardOffsetX + cols * cellSize - pieceWidth;
    const bottomY = boardOffsetY + rows * cellSize - pieceHeight;

    if (p.x < minX) {
      p.x = minX;
      p.vx = Math.abs(p.vx);
    } else if (p.x > maxX) {
      p.x = maxX;
      p.vx = -Math.abs(p.vx);
    }

    if (p.y >= bottomY) {
      p.y = bottomY;
      lockPieceToGrid(p);
      pieces.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    pt.alpha = Math.max(0, pt.life / 0.7);
    if (pt.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  drawBoard();

  for (const p of pieces) {
    const m = p.matrix;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        drawCell(
          p.x + c * cellSize,
          p.y + r * cellSize,
          cellSize,
          p.color,
          0.86 + p.hoverGlow * 0.14
        );
      }
    }
  }

  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

window.addEventListener("resize", resize);

window.addEventListener("pointermove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;

  if (draggingPiece) {
    pointerMoved = true;
    const pieceWidth = draggingPiece.matrix[0].length * cellSize;
    const pieceHeight = draggingPiece.matrix.length * cellSize;
    const minX = boardOffsetX;
    const maxX = boardOffsetX + cols * cellSize - pieceWidth;
    const minY = boardOffsetY - cellSize * 2;
    const maxY = boardOffsetY + rows * cellSize - pieceHeight;

    draggingPiece.x = Math.max(minX, Math.min(maxX, e.clientX - dragOffset.x));
    draggingPiece.y = Math.max(minY, Math.min(maxY, e.clientY - dragOffset.y));
  }
});

window.addEventListener("pointerdown", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
  pointerMoved = false;

  for (let i = pieces.length - 1; i >= 0; i--) {
    if (hitTestPiece(pieces[i], e.clientX, e.clientY)) {
      draggingPiece = pieces[i];
      dragOffset.x = e.clientX - draggingPiece.x;
      dragOffset.y = e.clientY - draggingPiece.y;
      pieces.splice(i, 1);
      pieces.push(draggingPiece);
      break;
    }
  }
});

window.addEventListener("pointerup", () => {
  if (draggingPiece && !pointerMoved) {
    rotatePiece(draggingPiece);
  }
  draggingPiece = null;
});

window.addEventListener(
  "wheel",
  (e) => {
    for (let i = pieces.length - 1; i >= 0; i--) {
      if (hitTestPiece(pieces[i], mouse.x, mouse.y)) {
        rotatePiece(pieces[i]);
        e.preventDefault();
        break;
      }
    }
  },
  { passive: false }
);

resize();
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);