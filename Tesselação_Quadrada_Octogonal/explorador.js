import { HALF_WIDTH, HALF_HEIGHT, INITIAL_SEED, grid, toDisk, toPlane, projectBoundary, bauhausColors } from "./geometry.js";

const byId = id => document.getElementById(id);
const canvas = byId("drawing");
const stage = byId("stage");
const context = canvas.getContext("2d");
const pattern = byId("pattern");
const size = byId("size");
const scale = byId("scale");
const outlines = byId("outlines");
const guides = byId("guides");
const dark = byId("dark");
const viewControls = document.querySelectorAll('input[name="view"]');
const probeResult = byId("probe-result");
const clearProbe = byId("clear-probe");
const exportStatus = byId("export-status");
const oneDecimal = new Intl.NumberFormat("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1});
const planeNumber = new Intl.NumberFormat("pt-BR", {maximumFractionDigits: 1});
const diskNumber = new Intl.NumberFormat("pt-BR", {minimumFractionDigits: 3, maximumFractionDigits: 3});

let seed = INITIAL_SEED;
let pieces = [];
let colors = [];
let planePaths = [];
let diskPaths = [];
let probe = null;
let needsProjection = true;
let queued = false;

function view() {
  return document.querySelector('input[name="view"]:checked').value;
}

function pathFor(vertices) {
  const path = new Path2D();
  path.moveTo(vertices[0].x, -vertices[0].y);
  for (const point of vertices.slice(1)) path.lineTo(point.x, -point.y);
  path.closePath();
  return path;
}

function rebuild() {
  pieces = grid(size.valueAsNumber, pattern.value);
  planePaths = pieces.map(pathFor);
  needsProjection = true;
  const octagons = pieces.filter(piece => piece.length === 8).length;
  byId("counts").textContent = `${octagons} octógonos · ${pieces.length - octagons} quadrados`;
  byId("size-value").value = planeNumber.format(size.valueAsNumber);
  recolor();
}

function recolor() {
  colors = bauhausColors(pieces.length, seed);
  scheduleDraw();
}

function setScale() {
  byId("scale-value").value = oneDecimal.format(scale.valueAsNumber);
  needsProjection = true;
  showProbe();
  scheduleDraw();
}

function changeView() {
  const disk = view() === "disk";
  byId("stage-label").textContent = disk ? "DISCO UNITÁRIO" : "GRADE PLANA";
  canvas.setAttribute("aria-label", disk ? "Construção no disco unitário" : "Construção no plano");
  showProbe();
  scheduleDraw();
}

function layout(width, height) {
  const horizontal = width * 0.45;
  const vertical = height * 0.445;
  return {
    x: width / 2,
    y: height / 2 + 4,
    radius: Math.min(horizontal, vertical),
    planeScale: Math.min(horizontal / HALF_WIDTH, vertical / HALF_HEIGHT),
  };
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
}

function drawGuides(ctx, disk, area, theme) {
  const {x, y, radius, planeScale} = area;
  const w = disk ? radius : HALF_WIDTH * planeScale;
  const h = disk ? radius : HALF_HEIGHT * planeScale;
  ctx.strokeStyle = theme.guides;
  ctx.lineWidth = 0.85;
  ctx.setLineDash([4, 5]);
  if (disk) {
    for (const fraction of [0.25, 0.5, 0.75]) {
      circle(ctx, x, y, fraction * radius);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x + w, y);
  ctx.moveTo(x, y - h);
  ctx.lineTo(x, y + h);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawProbe(ctx, disk, area) {
  if (!probe) return;
  const point = disk ? toDisk(probe, scale.valueAsNumber) : probe;
  const factor = disk ? area.radius : area.planeScale;
  const x = area.x + point.x * factor;
  const y = area.y - point.y * factor;
  circle(ctx, x, y, 6);
  ctx.fillStyle = "#f8f6f2";
  ctx.fill();
  ctx.strokeStyle = "#1b1529";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  circle(ctx, x, y, 2);
  ctx.fillStyle = "#3427bc";
  ctx.fill();
}

function paint(ctx, width, height) {
  const disk = view() === "disk";
  const theme = dark.checked
    ? {background: "#000000", interior: "#202027", rim: "#e1dde9", outlines: "#f6f2ff73", guides: "#f4f1ffb0"}
    : {background: "#f1eee8", interior: "#e6e3de", rim: "#3d3849", outlines: "#22183376", guides: "#1c1520bc"};
  const area = layout(width, height);
  if (disk && needsProjection) {
    diskPaths = pieces.map(piece => pathFor(projectBoundary(piece, scale.valueAsNumber)));
    needsProjection = false;
  }
  const paths = disk ? diskPaths : planePaths;
  const factor = disk ? area.radius : area.planeScale;

  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  if (disk) {
    circle(ctx, area.x, area.y, area.radius);
    ctx.fillStyle = theme.interior;
    ctx.fill();
    ctx.clip();
  }
  ctx.translate(area.x, area.y);
  ctx.scale(factor, factor);
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.67 / factor;
  ctx.strokeStyle = theme.outlines;
  for (let i = 0; i < paths.length; i++) {
    ctx.fillStyle = colors[i];
    ctx.fill(paths[i]);
    if (outlines.checked) ctx.stroke(paths[i]);
  }
  ctx.restore();

  if (guides.checked) drawGuides(ctx, disk, area, theme);
  if (disk) {
    circle(ctx, area.x, area.y, area.radius);
    ctx.strokeStyle = theme.rim;
    ctx.lineWidth = 1.35;
    ctx.stroke();
  }
  drawProbe(ctx, disk, area);
}

function render() {
  queued = false;
  const { width, height } = canvas.getBoundingClientRect();
  if (width < 1 || height < 1) return;
  const ratio = Math.min(devicePixelRatio || 1, 2.5);
  const bitmapWidth = Math.round(width * ratio);
  const bitmapHeight = Math.round(height * ratio);
  if (canvas.width !== bitmapWidth) canvas.width = bitmapWidth;
  if (canvas.height !== bitmapHeight) canvas.height = bitmapHeight;
  context.setTransform(bitmapWidth / width, 0, 0, bitmapHeight / height, 0, 0);
  paint(context, width, height);
}

function scheduleDraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(render);
}

function selectProbe(clientX, clientY) {
  const bounds = canvas.getBoundingClientRect();
  const area = layout(bounds.width, bounds.height);
  const disk = view() === "disk";
  const factor = disk ? area.radius : area.planeScale;
  const point = {x: (clientX - bounds.left - area.x) / factor, y: (bounds.top + area.y - clientY) / factor};
  const candidate = disk ? toPlane(point, scale.valueAsNumber) : point;
  if (candidate && Math.abs(candidate.x) <= HALF_WIDTH && Math.abs(candidate.y) <= HALF_HEIGHT) {
    probe = candidate;
    showProbe();
    scheduleDraw();
  }
}

function showProbe() {
  probeResult.hidden = !probe;
  byId("probe-hint").hidden = Boolean(probe);
  clearProbe.hidden = !probe;
  if (!probe) {
    probeResult.textContent = "";
    return;
  }
  const disk = toDisk(probe, scale.valueAsNumber);
  const radius = Math.hypot(disk.x, disk.y);
  const planar = [probe.x, probe.y].map(value => planeNumber.format(value)).join(" / ");
  const projected = [disk.x, disk.y].map(value => diskNumber.format(value)).join(" / ");
  probeResult.textContent = `Plano (${planar}) · Disco (${projected}) · r = ${diskNumber.format(radius)}`;
}

function removeProbe() {
  probe = null;
  showProbe();
  scheduleDraw();
}

function probeWithKeyboard(event) {
  if (event.key === "Escape" && probe) {
    event.preventDefault();
    removeProbe();
    return;
  }
  const directions = {ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]};
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  const [dx, dy] = direction;
  const step = event.shiftKey ? 5 : 25;
  const origin = probe ?? {x: 0, y: 0};
  probe = {
    x: Math.max(-HALF_WIDTH, Math.min(HALF_WIDTH, origin.x + step * dx)),
    y: Math.max(-HALF_HEIGHT, Math.min(HALF_HEIGHT, origin.y + step * dy)),
  };
  showProbe();
  scheduleDraw();
}

function reset() {
  seed = INITIAL_SEED;
  pattern.value = "original";
  size.value = "40";
  scale.value = "4";
  outlines.checked = true;
  guides.checked = false;
  dark.checked = true;
  viewControls[0].checked = true;
  stage.classList.remove("light");
  exportStatus.hidden = true;
  removeProbe();
  setScale();
  changeView();
  rebuild();
}

function exportPng() {
  const {width, height} = canvas.getBoundingClientRect();
  const ratio = 1600 / Math.max(width, height);
  const output = document.createElement("canvas");
  output.width = Math.round(width * ratio);
  output.height = Math.round(height * ratio);
  const ctx = output.getContext("2d");
  ctx.setTransform(output.width / width, 0, 0, output.height / height, 0, 0);
  paint(ctx, width, height);
  const filename = `poincare-bauhaus-${view() === "disk" ? "disco" : "plano"}.png`;
  output.toBlob(blob => {
    exportStatus.hidden = false;
    if (!blob) {
      exportStatus.textContent = "O navegador não conseguiu gerar o PNG.";
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    const url = link.href;
    window.setTimeout(() => URL.revokeObjectURL(url), 15000);
    exportStatus.textContent = "PNG gerado.";
  }, "image/png");
}

for (const input of viewControls) input.addEventListener("change", changeView);
pattern.addEventListener("change", rebuild);
size.addEventListener("input", rebuild);
scale.addEventListener("input", setScale);
outlines.addEventListener("change", scheduleDraw);
guides.addEventListener("change", scheduleDraw);
dark.addEventListener("change", () => {
  stage.classList.toggle("light", !dark.checked);
  scheduleDraw();
});
byId("recolor").addEventListener("click", () => {
  seed++;
  recolor();
});
byId("reset").addEventListener("click", reset);
byId("save").addEventListener("click", exportPng);
clearProbe.addEventListener("click", () => {
  removeProbe();
  canvas.focus();
});
canvas.addEventListener("click", event => selectProbe(event.clientX, event.clientY));
canvas.addEventListener("keydown", probeWithKeyboard);
const observer = new ResizeObserver(scheduleDraw);
observer.observe(canvas);
reset();
