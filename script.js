const canvas = document.getElementById("tetris-canvas");
const ctx = canvas.getContext("2d");

// Классические 4-блочные тетромино (ровно по 4 кубика)
const TETROMINOES = {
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

// Неоновая палитра из предпросмотра
const PALETTE = {
  I: "#22e3ff", // голубой неон
  O: "#eab308", // тёплый янтарь
  T: "#8b5cf6", // фиолетовый неон
  S: "#10b981", // изумрудный неон
  Z: "#f43f5e", // малиново-розовый
  J: "#3b82f6", // электрик-синий
  L: "#f97316"  // оранжевый
};

const TYPES = Object.keys(TETROMINOES);

let width = 0;
let height = 0;
let cell = 42;
let cols = 0;
let rows = 0;
let offsetX = 0;
let offsetY = 0;

let board = [];
let falling = [];
let particles = [];
let stars = [];

let mouse = { x: -9999, y: -9999, active: false };
let dragged = null;
let dragOffset = { x: 0, y: 0 };
let wasDragged = false;

function initStars() {
  stars = [];
  const count = Math.floor((width * height) / 26000);
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.4,
      alpha: 0.15 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2
    });
  }
}

function seedBottomStack() {
  // Небольшой декоративный фундамент внизу экрана, как на предпросмотре
  const stackHeight = Math.min(3, Math.floor(rows * 0.22));
  for (let r = rows - stackHeight; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.random() < 0.42) {
        const t = TYPES[Math.floor(Math.random() * TYPES.length)];
        board[r][c] = PALETTE[t];
      }
    }
    // Гарантируем, что ряд не заполнен на 100% при старте
    const emptyCol = Math.floor(Math.random() * cols);
    board[r][emptyCol] = null;
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cell = Math.max(34, Math.min(46, Math.floor(width / 32)));
  cols = Math.ceil(width / cell);
  rows = Math.ceil(height / cell);
  offsetX = Math.floor((width - cols * cell) / 2);
  offsetY = Math.floor((height - rows * cell) / 2);

  const prevBoard = board;
  board = Array.from({ length: rows }, () => Array(cols).fill(null));

  if (prevBoard.length) {
    for (let r = 0; r < Math.min(rows, prevBoard.length); r++) {
      for (let c = 0; c < Math.min(cols, prevBoard[0].length); c++) {
        board[rows - 1 - r][c] = prevBoard[prevBoard.length - 1 - r][c];
      }
    }
  } else {
    seedBottomStack();
  }

  initStars();
}

function spawnPiece(customCol = null, customY = null) {
  const type = TYPES[Math.floor(Math.random() * TYPES.length)];
  const rotations = TETROMINOES[type];
  const rot = Math.floor(Math.random() * rotations.length);
  const matrix = rotations[rot];
  const pieceCols = matrix[0].length;

  const col =
    customCol !== null
      ? Math.max(0, Math.min(cols - pieceCols, customCol))
      : Math.floor(Math.random() * Math.max(1, cols - pieceCols + 1));

  return {
    type,
    color: PALETTE[type],
    rotations,
    rot,
    matrix,
    x: offsetX + col * cell,
    y: customY !== null ? customY : offsetY - cell * (1 + Math.random() * 4),
    speed: 32 + Math.random() * 24,
    glow: 0
  };
}

function rotatePiece(piece) {
  const nextRot = (piece.rot + 1) % piece.rotations.length;
  const nextMatrix = piece.rotations[nextRot];
  const maxX = offsetX + (cols - nextMatrix[0].length) * cell;
  piece.rot = nextRot;
  piece.matrix = nextMatrix;
  piece.x = Math.max(offsetX, Math.min(maxX, piece.x));
}

function collides(matrix, gridCol, gridRow) {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;
      const targetR = gridRow + r;
      const targetC = gridCol + c;
      if (targetC < 0 || targetC >= cols || targetR >= rows) return true;
      if (targetR >= 0 && board[targetR][targetC] !== null) return true;
    }
  }
  return false;
}

function getDropRow(piece) {
  const col = Math.round((piece.x - offsetX) / cell);
  let row = Math.floor((piece.y - offsetY) / cell);
  while (!collides(piece.matrix, col, row + 1)) {
    row++;
  }
  return row;
}

function emitParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 120;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 2.5,
      color,
      life: 0.45 + Math.random() * 0.35
    });
  }
}

function lockPiece(piece) {
  const col = Math.round((piece.x - offsetX) / cell);
  const row = Math.round((piece.y - offsetY) / cell);
  const m = piece.matrix;

  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const br = row + r;
      const bc = col + c;
      if (br >= 0 && br < rows && bc >= 0 && bc < cols) {
        board[br][bc] = piece.color;
        emitParticles(
          offsetX + bc * cell + cell / 2,
          offsetY + br * cell + cell / 2,
          piece.color,
          5
        );
      }
    }
  }

  // Очистка заполненных линий
  for (let r = rows - 1; r >= 0; r--) {
    if (board[r].every((v) => v !== null)) {
      for (let c = 0; c < cols; c++) {
        emitParticles(
          offsetX + c * cell + cell / 2,
          offsetY + r * cell + cell / 2,
          board[r][c],
          10
        );
      }
      board.splice(r, 1);
      board.unshift(Array(cols).fill(null));
      r++;
    }
  }

  // Если стакан заполнился слишком высоко — мягко очищаем верхние слои
  const topFilled = board.slice(0, 4).some((rowArr) => rowArr.some((v) => v !== null));
  if (topFilled) {
    board.splice(rows - 4, 4);
    for (let i = 0; i < 4; i++) {
      board.unshift(Array(cols).fill(null));
    }
  }
}

// Отрисовка фирменного стеклянного неонового блока с внутренним контуром и точкой-ядром
function drawNeonBlock(x, y, size, color, intensity = 0.75, ghost = false) {
  const pad = 2.5;
  const rx = x + pad;
  const ry = y + pad;
  const rw = size - pad * 2;
  const rh = size - pad * 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 6);

  if (ghost) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Полупрозрачная заливка
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.08 + intensity * 0.09;
  ctx.fill();

  // Внешняя неоновая рамка
  ctx.globalAlpha = 0.55 + intensity * 0.45;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10 + intensity * 10;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Внутренняя рамка
  const inset = 6.5;
  if (rw > inset * 2 + 4) {
    ctx.globalAlpha = 0.32 + intensity * 0.3;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rx + inset, ry + inset, rw - inset * 2, rh - inset * 2, 3);
    ctx.stroke();
  }

  // Светящийся пиксель-ядро в центре
  ctx.globalAlpha = 0.75 + intensity * 0.25;
  ctx.fillStyle = color;
  ctx.fillRect(x + size / 2 - 2, y + size / 2 - 2, 4, 4);

  ctx.restore();
}

function drawGridAndStars(now) {
  // Мерцающие фоновые частицы
  for (const s of stars) {
    const twinkle = 0.65 + 0.35 * Math.sin(now * 0.002 + s.phase);
    ctx.fillStyle = `rgba(148, 190, 255, ${s.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Тонкая сетка
  ctx.strokeStyle = "rgba(92, 134, 255, 0.055)";
  ctx.lineWidth = 1;

  for (let c = 0; c <= cols; c++) {
    const x = offsetX + c * cell;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let r = 0; r <= rows; r++) {
    const y = offsetY + r * cell;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Перекрестия в узлах сетки
  ctx.fillStyle = "rgba(120, 175, 255, 0.14)";
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const x = offsetX + c * cell;
      const y = offsetY + r * cell;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  // Интерактивное свечение вокруг курсора мыши
  if (mouse.active) {
    const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, cell * 4.5);
    grad.addColorStop(0, "rgba(45, 226, 255, 0.10)");
    grad.addColorStop(1, "rgba(45, 226, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const mc = Math.floor((mouse.x - offsetX) / cell);
    const mr = Math.floor((mouse.y - offsetY) / cell);
    if (mc >= 0 && mc < cols && mr >= 0 && mr < rows) {
      ctx.strokeStyle = "rgba(45, 226, 255, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(offsetX + mc * cell + 1, offsetY + mr * cell + 1, cell - 2, cell - 2);
    }
  }
}

function hitTest(piece, px, py) {
  const m = piece.matrix;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const bx = piece.x + c * cell;
      const by = piece.y + r * cell;
      if (px >= bx && px <= bx + cell && py >= by && py <= by + cell) {
        return true;
      }
    }
  }
  return false;
}

function update(dt) {
  const targetPieces = Math.max(6, Math.floor(cols / 4));
  while (falling.length < targetPieces) {
    falling.push(spawnPiece());
  }

  for (let i = falling.length - 1; i >= 0; i--) {
    const p = falling[i];
    const hovered = mouse.active && hitTest(p, mouse.x, mouse.y);
    p.glow += ((hovered || p === dragged ? 1 : 0.35) - p.glow) * Math.min(1, dt * 10);

    if (p === dragged) continue;

    // Лёгкое магнитное смещение от курсора при пролёте рядом
    if (mouse.active) {
      const cx = p.x + (p.matrix[0].length * cell) / 2;
      const cy = p.y + (p.matrix.length * cell) / 2;
      const dx = cx - mouse.x;
      const dy = cy - mouse.y;
      const dist = Math.hypot(dx, dy);
      const zone = cell * 3.2;
      if (dist > 1 && dist < zone) {
        const push = ((zone - dist) / zone) * 65;
        p.x += (dx / dist) * push * dt;
      }
    }

    const maxX = offsetX + (cols - p.matrix[0].length) * cell;
    p.x = Math.max(offsetX, Math.min(maxX, p.x));
    p.y += p.speed * dt;

    const gridCol = Math.round((p.x - offsetX) / cell);
    const nextRow = Math.floor((p.y + cell * 0.25 - offsetY) / cell);

    if (collides(p.matrix, gridCol, nextRow + 1)) {
      p.x = offsetX + gridCol * cell;
      p.y = offsetY + nextRow * cell;
      lockPiece(p);
      falling.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }
}

function render(now) {
  ctx.clearRect(0, 0, width, height);
  drawGridAndStars(now);

  // Закреплённые блоки внизу
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r][c]) {
        drawNeonBlock(offsetX + c * cell, offsetY + r * cell, cell, board[r][c], 0.45, false);
      }
    }
  }

  // Падающие фигуры + призрак посадки при наведении или перетаскивании
  for (const p of falling) {
    const m = p.matrix;
    if (p === dragged || (mouse.active && hitTest(p, mouse.x, mouse.y))) {
      const snapCol = Math.round((p.x - offsetX) / cell);
      const dropRow = getDropRow(p);
      for (let r = 0; r < m.length; r++) {
        for (let c = 0; c < m[r].length; c++) {
          if (!m[r][c]) continue;
          drawNeonBlock(
            offsetX + (snapCol + c) * cell,
            offsetY + (dropRow + r) * cell,
            cell,
            p.color,
            0.3,
            true
          );
        }
      }
    }

    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        drawNeonBlock(p.x + c * cell, p.y + r * cell, cell, p.color, p.glow, false);
      }
    }
  }

  // Частицы при посадке и сборе линий
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life * 1.4);
    ctx.fillStyle = pt.color;
    ctx.shadowColor = pt.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }
}

window.addEventListener("resize", resize);

window.addEventListener("pointermove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;

  if (dragged) {
    wasDragged = true;
    const maxX = offsetX + (cols - dragged.matrix[0].length) * cell;
    const maxY = offsetY + (rows - dragged.matrix.length) * cell;
    const rawX = e.clientX - dragOffset.x;
    const snappedCol = Math.round((rawX - offsetX) / cell);
    dragged.x = Math.max(offsetX, Math.min(maxX, offsetX + snappedCol * cell));
    dragged.y = Math.max(offsetY - cell * 2, Math.min(maxY, e.clientY - dragOffset.y));
  }
});

window.addEventListener("pointerdown", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
  wasDragged = false;

  for (let i = falling.length - 1; i >= 0; i--) {
    if (hitTest(falling[i], e.clientX, e.clientY)) {
      dragged = falling[i];
      dragOffset.x = e.clientX - dragged.x;
      dragOffset.y = e.clientY - dragged.y;
      falling.splice(i, 1);
      falling.push(dragged);
      break;
    }
  }
});

window.addEventListener("pointerup", () => {
  if (dragged && !wasDragged) {
    rotatePiece(dragged);
  }
  dragged = null;
});

window.addEventListener(
  "wheel",
  (e) => {
    for (let i = falling.length - 1; i >= 0; i--) {
      if (hitTest(falling[i], mouse.x, mouse.y)) {
        rotatePiece(falling[i]);
        e.preventDefault();
        break;
      }
    }
  },
  { passive: false }
);

resize();
// Сразу размещаем несколько фигур в разных зонах экрана при загрузке
for (let i = 0; i < 6; i++) {
  falling.push(spawnPiece(null, offsetY + cell * (1 + i * 1.4)));
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  update(dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
