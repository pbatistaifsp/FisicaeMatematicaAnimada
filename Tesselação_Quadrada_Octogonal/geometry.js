export const HALF_WIDTH = 450;
export const HALF_HEIGHT = 420;
export const INITIAL_SEED = 10;

const PALETTE = [[150, 10, 200], [10, 255, 250], [250, 60, 20]];

export function grid(radius, arrangement) {
  const pieces = [];
  const side = 2 * radius * Math.sin(Math.PI / 8);
  const apothem = radius * Math.cos(Math.PI / 8);
  const regular = arrangement === "regular";
  const spacing = 2 * apothem + (regular ? 0 : side);
  const columns = Math.ceil(HALF_WIDTH / spacing) + 1;
  const rows = Math.ceil(HALF_HEIGHT / spacing) + 1;

  function add(cx, cy, sides, r, rotation) {
    const vertices = Array.from({length: sides}, (_, k) => {
      const angle = rotation + 2 * Math.PI * k / sides;
      return {x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle)};
    });
    if (vertices.every(point => Math.abs(point.x) <= HALF_WIDTH && Math.abs(point.y) <= HALF_HEIGHT)) {
      pieces.push(vertices);
    }
  }

  for (let j = -rows; j <= rows; j++) {
    for (let i = -columns; i <= columns; i++) {
      const x = i * spacing;
      const y = j * spacing;
      add(x, y, 8, radius, Math.PI / 8);
      if (regular) {
        // Um quadrado ocupa o vão entre quatro octógonos.
        add(x + spacing / 2, y + spacing / 2, 4, side / Math.sqrt(2), 0);
      } else {
        // Preserva os deslocamentos e as orientações do sketch de origem.
        add(x + 1.3 * radius, y + 1.3 * radius, 8, radius, Math.PI / 8);
        add(x + spacing / 2, y, 4, side / Math.sqrt(2), Math.PI / 4);
        add(x, y + spacing / 2, 4, side / Math.sqrt(2), Math.PI / 4);
      }
    }
  }
  return pieces;
}

export function toDisk({ x, y }, scale) {
  const distance = Math.hypot(x, y);
  if (distance === 0) return {x: 0, y: 0};
  const radius = Math.tanh(scale * distance / (2 * HALF_WIDTH));
  return {x: x * radius / distance, y: y * radius / distance};
}

export function toPlane({ x, y }, scale) {
  const radius = Math.hypot(x, y);
  if (radius >= 1) return null;
  if (radius === 0) return {x: 0, y: 0};
  const distance = 2 * HALF_WIDTH * Math.atanh(radius) / scale;
  return {x: x * distance / radius, y: y * distance / radius};
}

export function projectBoundary(vertices, scale) {
  const points = [];
  for (let k = 0; k < vertices.length; k++) {
    const start = vertices[k];
    const end = vertices[(k + 1) % vertices.length];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const samples = Math.max(2, Math.ceil(Math.hypot(dx, dy) * scale / (HALF_WIDTH * 0.025)));

    for (let i = 0; i < samples; i++) {
      const t = i / samples;
      points.push(toDisk({x: start.x + t * dx, y: start.y + t * dy}, scale));
    }
  }
  return points;
}

export function bauhausColors(count, seed) {
  let state = seed >>> 0;
  let spare;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  function gaussian() {
    if (spare !== undefined) {
      const value = spare;
      spare = undefined;
      return value;
    }
    let x, y, norm;
    do {
      x = 2 * random() - 1;
      y = 2 * random() - 1;
      norm = x * x + y * y;
    } while (norm === 0 || norm >= 1);
    const factor = Math.sqrt(-2 * Math.log(norm) / norm);
    spare = y * factor;
    return x * factor;
  }

  return Array.from({length: count}, () => {
    const paletteIndex = random() < 0.5 ? 0 : 1;
    const t = random();
    const first = PALETTE[paletteIndex];
    const last = PALETTE[paletteIndex + 1];
    const rgb = first.map((channel, i) => Math.round(channel + (last[i] - channel) * t));
    const alpha = Math.min(255, Math.max(50, 200 + 25 * gaussian())) / 255;
    return `rgba(${rgb.join(",")},${alpha})`;
  });
}
