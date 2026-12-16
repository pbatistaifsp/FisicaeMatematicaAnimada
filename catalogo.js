export const areas = ['Física', 'Matemática'];

function normalizar(texto) {
  return texto.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '').trim();
}

export function validarCatalogo(registros) {
  if (!Array.isArray(registros)) throw new Error('O catálogo deve conter uma lista de registros.');
  const porUrl = new Map();
  for (const item of registros) {
    const url = new URL(item.url, window.location.href);
    const dominioPermitido = url.hostname === window.location.hostname
      || url.hostname.endsWith('.pbatistaramos.chatgpt.site');
    const valido = (url.protocol === 'https:' || url.protocol === 'http:') && dominioPermitido
      && !url.username && !url.password && areas.includes(item.area)
      && typeof item.titulo === 'string' && item.titulo.trim()
      && typeof item.tema === 'string' && item.tema.trim()
      && Array.isArray(item.palavrasChave) && item.palavrasChave.every(palavra => typeof palavra === 'string');
    if (!valido) throw new Error(`Registro inválido: ${item.titulo ?? 'sem título'}`);
    porUrl.set(url.href, item);
  }
  return [...porUrl.values()];
}

export function filtrar(catalogo, busca) {
  const termos = normalizar(busca).split(/\s+/u).filter(Boolean);
  if (!termos.length) return catalogo;
  return catalogo.filter(item => {
    const texto = normalizar([item.titulo, item.tema, ...item.palavrasChave].join(' '));
    return termos.every(termo => texto.includes(termo));
  });
}

