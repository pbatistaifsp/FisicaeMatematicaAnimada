import { seed, subdivide, MAX_GENERATION, MAX_TRIANGLES } from './geometry.mjs';

const canvas = document.querySelector('#tiling');
const ctx = canvas.getContext('2d', { alpha: false });
const generationText = document.querySelector('#generation');
const countText = document.querySelector('#count');
const stepText = document.querySelector('#stage-step');
const statusText = document.querySelector('#status');
const nextButton = document.querySelector('#next');
const resetButton = document.querySelector('#reset');
const fitButton = document.querySelector('#fit');
const frame = document.querySelector('.canvas-wrap');

let triangles = seed();
let generation = 0;
let zoom = 1;
let pan = { x: 0, y: 0 };
let size = { width: 1, height: 1 };
let queued = false;
let dragging = null;

function requestDraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; draw(); });
}
function updateUI(message) {
  generationText.innerHTML = `${generation} <small>/ ${MAX_GENERATION}</small>`;
  countText.textContent = new Intl.NumberFormat('pt-BR').format(triangles.length);
  stepText.textContent = generation === 0 ? 'SEMENTE / 00' : `GERAÇÃO / ${String(generation).padStart(2, '0')}`;
  nextButton.disabled = generation >= MAX_GENERATION;
  resetButton.disabled = generation === 0;
  statusText.textContent = message || (generation === MAX_GENERATION ? 'Limite seguro atingido. Reinicie para rever a construção.' : 'Cada novo triângulo ocupa exatamente a área de seu antecessor.');
}
function draw() {
  const { width, height } = size;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2 + pan.x, height / 2 + pan.y);
  const radius = Math.min(width, height) * 0.435 * zoom;
  ctx.scale(radius, radius);

  // Construction guide: ten equal sectors and the original boundary.
  ctx.strokeStyle = 'rgba(185,211,219,.20)';
  ctx.lineWidth = 1 / radius;
  ctx.setLineDash([4 / radius, 6 / radius]);
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(angle), Math.sin(angle)); ctx.stroke();
  }
  ctx.setLineDash([]);
  const colors = { C: '#e9b33a', D: '#f3c655', X: '#187f88', Y: '#30a1a4' };
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(.42, 1.05 - generation * .085) / radius;
  ctx.strokeStyle = 'rgba(25,45,53,.75)';
  for (const t of triangles) {
    ctx.beginPath();
    ctx.moveTo(t.p.x, t.p.y);
    ctx.lineTo(t.q.x, t.q.y);
    ctx.lineTo(t.r.x, t.r.y);
    ctx.closePath();
    ctx.fillStyle = colors[t.type];
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function resize() {
  const rect = frame.getBoundingClientRect();
  const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  size = { width, height };
  requestDraw();
}
function advance() {
  if (generation >= MAX_GENERATION) return;
  nextButton.disabled = true;
  // Geometry is generated once on demand, never inside the rendering loop.
  try {
    const next = subdivide(triangles);
    if (next.length > MAX_TRIANGLES) throw new RangeError();
    triangles = next;
    generation++;
    updateUI(generation === MAX_GENERATION ? 'Limite seguro atingido: 6.100 triângulos.' : `Subdivisão ${generation} concluída.`);
    requestDraw();
  } catch (error) {
    updateUI('Não foi possível avançar com segurança. Reinicie a construção.');
    nextButton.disabled = true;
  }
}
function reset() {
  triangles = seed(); generation = 0; zoom = 1; pan = { x: 0, y: 0 };
  updateUI('Configuração inicial: dez triângulos agudos, sem sobreposição.');
  requestDraw();
}
function fit() { zoom = 1; pan = { x: 0, y: 0 }; requestDraw(); }
nextButton.addEventListener('click', advance);
resetButton.addEventListener('click', reset);
fitButton.addEventListener('click', fit);
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const cursor = { x: event.clientX - rect.left - size.width / 2, y: event.clientY - rect.top - size.height / 2 };
  const newZoom = Math.min(16, Math.max(1, zoom * (event.deltaY < 0 ? 1.17 : 1 / 1.17)));
  const scale = newZoom / zoom;
  pan.x = cursor.x - (cursor.x - pan.x) * scale;
  pan.y = cursor.y - (cursor.y - pan.y) * scale;
  zoom = newZoom;
  requestDraw();
}, { passive: false });
canvas.addEventListener('pointerdown', (event) => {
  dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', (event) => {
  if (!dragging || event.pointerId !== dragging.id) return;
  pan.x += event.clientX - dragging.x;
  pan.y += event.clientY - dragging.y;
  dragging.x = event.clientX; dragging.y = event.clientY;
  requestDraw();
});
function stopDragging(event) {
  if (dragging?.id !== event.pointerId) return;
  dragging = null;
  canvas.classList.remove('dragging');
}
canvas.addEventListener('pointerup', stopDragging);
canvas.addEventListener('pointercancel', stopDragging);
new ResizeObserver(resize).observe(frame);
updateUI('Configuração inicial: dez triângulos agudos, sem sobreposição.');

// The same controls can be used by an agent when the browser supports WebMCP.
if (document.modelContext?.registerTool) {
  const lifecycle = new AbortController();
  window.addEventListener('pagehide', () => lifecycle.abort(), { once: true });
  try {
    Promise.resolve(document.modelContext.registerTool({
      name: 'set_penrose_generation',
      title: 'Selecionar geração da tesselação',
      description: 'Mostra a geração solicitada, de 0 a 7, e devolve a contagem visível de triângulos.',
      inputSchema: {
        type: 'object',
        properties: { generation: { type: 'integer', minimum: 0, maximum: MAX_GENERATION } },
        required: ['generation'], additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      async execute(input) {
        const target = input?.generation;
        if (!input || !Number.isInteger(target) || target < 0 || target > MAX_GENERATION || Object.keys(input).some(k => k !== 'generation')) {
          throw new RangeError('A geração deve ser um inteiro de 0 a 7.');
        }
        if (target < generation) reset();
        while (generation < target) advance();
        await new Promise(resolve => requestAnimationFrame(resolve));
        return { generation, triangles: triangles.length, limit: MAX_GENERATION };
      },
    }, { signal: lifecycle.signal })).catch(() => {});
  } catch { /* Browsers without this optional API still use the visible buttons. */ }
}
