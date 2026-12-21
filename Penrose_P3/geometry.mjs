// Four oriented Robinson half-triangles. C/D are acute; X/Y are obtuse.
// The C/D and X/Y rules are mirror pairs, so adjacent spokes stay aligned.
export const PHI = (1 + Math.sqrt(5)) / 2;
export const INV_PHI = 1 / PHI;
export const MAX_GENERATION = 7;
export const MAX_TRIANGLES = 6100;

const along = (a, b) => ({
  x: a.x + (b.x - a.x) * INV_PHI,
  y: a.y + (b.y - a.y) * INV_PHI,
});
const triangle = (type, p, q, r) => ({ type, p, q, r });

export function seed() {
  const result = [];
  const origin = { x: 0, y: 0 };
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const b = a + Math.PI / 5;
    result.push(triangle(i % 2 === 0 ? 'C' : 'D',
      { x: Math.cos(a), y: Math.sin(a) },
      { x: Math.cos(b), y: Math.sin(b) }, origin));
  }
  return result;
}

export function subdivide(current) {
  if (current.length > MAX_TRIANGLES) throw new RangeError('Limite de triângulos excedido.');
  const next = [];
  for (const { type, p, q, r } of current) {
    switch (type) {
      case 'C': {
        const s = along(r, q);
        next.push(triangle('C', q, s, p), triangle('Y', r, p, s));
        break;
      }
      case 'D': {
        const s = along(r, p);
        next.push(triangle('D', s, p, q), triangle('X', q, r, s));
        break;
      }
      case 'X': {
        const d = along(p, r), e = along(p, q);
        next.push(triangle('C', r, d, e), triangle('X', q, r, e), triangle('Y', p, e, d));
        break;
      }
      case 'Y': {
        const d = along(q, p), e = along(q, r);
        next.push(triangle('D', e, r, d), triangle('X', d, q, e), triangle('Y', r, p, d));
        break;
      }
      default: throw new TypeError('Tipo de triângulo desconhecido.');
    }
    if (next.length > MAX_TRIANGLES) throw new RangeError('Limite de triângulos excedido.');
  }
  return next;
}

export function triangleArea({ p, q, r }) {
  return Math.abs((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)) / 2;
}
