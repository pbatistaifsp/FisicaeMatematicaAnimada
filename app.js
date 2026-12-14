import { areas, filtrar, validarCatalogo } from './catalogo.js';

const temasPorArea = {
  Física: ['Cinemática', 'Oscilações', 'Ressonância', 'Ondas', 'Astronomia'],
  Matemática: ['Cônicas', 'Tesselações', 'Disco de Poincaré', 'Arte Generativa'],
};

const ordemAlfabetica = new Intl.Collator('pt-BR');

const busca = document.querySelector('#busca');
const status = document.querySelector('#status');
const resultados = document.querySelector('#resultados');
const filtros = [...document.querySelectorAll('.filters button')];
let areaAtiva = 'Todos';

function elemento(tag, classe, texto) {
  const node = document.createElement(tag);
  if (classe) node.className = classe;
  if (texto) node.textContent = texto;
  return node;
}

function cartao(item) {
  const card = elemento('li', 'card');
  const link = elemento('a', '', 'Abrir explorador');
  link.href = item.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', `Abrir explorador ${item.titulo} em nova aba`);
  card.append(elemento('h4', '', item.titulo), link);
  return card;
}

function mostrar(catalogo) {
  const encontrados = filtrar(catalogo, busca.value);
  const visiveis = areaAtiva === 'Todos' ? encontrados : encontrados.filter(item => item.area === areaAtiva);

  for (const botao of filtros) {
    const area = botao.dataset.area;
    const total = area === 'Todos' ? encontrados.length : encontrados.filter(item => item.area === area).length;
    botao.querySelector('span').textContent = total;
    botao.setAttribute('aria-pressed', String(area === areaAtiva));
  }

  status.textContent = visiveis.length === 1 ? '1 explorador encontrado' : `${visiveis.length} exploradores encontrados`;
  if (!visiveis.length) {
    resultados.replaceChildren(elemento('p', 'empty', 'Nenhum resultado. Use outro termo ou selecione Todos.'));
    return;
  }

  const grupos = document.createDocumentFragment();
  for (const area of areas) {
    const itens = visiveis.filter(item => item.area === area);
    if (!itens.length) continue;
    const secao = elemento('section', 'group');
    secao.append(elemento('h2', '', area));
    const porTema = new Map(temasPorArea[area].map(tema => [
      tema.toLocaleLowerCase('pt-BR'), { titulo: tema, itens: [] },
    ]));
    for (const item of itens) {
      const chave = item.tema.trim().toLocaleLowerCase('pt-BR');
      if (!porTema.has(chave)) porTema.set(chave, { titulo: item.tema.trim(), itens: [] });
      porTema.get(chave).itens.push(item);
    }
    const temasOrdenados = [...porTema.values()].sort((a, b) => ordemAlfabetica.compare(a.titulo, b.titulo));
    for (const tema of temasOrdenados) {
      if (!tema.itens.length) continue;
      const subsecao = elemento('section', 'topic');
      const lista = elemento('ul', 'cards');
      tema.itens.sort((a, b) => ordemAlfabetica.compare(a.titulo, b.titulo));
      lista.append(...tema.itens.map(cartao));
      subsecao.append(elemento('h3', '', tema.titulo), lista);
      secao.append(subsecao);
    }
    grupos.append(secao);
  }
  resultados.replaceChildren(grupos);
}

async function carregar() {
  try {
    const resposta = await fetch('./catalogo.json');
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const catalogo = validarCatalogo(await resposta.json());
    busca.disabled = false;
    busca.addEventListener('input', () => mostrar(catalogo));
    for (const botao of filtros) {
      botao.disabled = false;
      botao.addEventListener('click', () => {
        areaAtiva = botao.dataset.area;
        mostrar(catalogo);
      });
    }
    mostrar(catalogo);
  } catch (erro) {
    console.error(erro);
    status.textContent = 'O catálogo está indisponível. Recarregue a página para tentar novamente.';
  }
}

carregar();
