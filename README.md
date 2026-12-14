[README.md](https://github.com/user-attachments/files/36348934/README.md)
# Código do portal Exploradores Didáticos

Esta cópia reúne os arquivos da versão publicada do portal.

- `dist/index.html`: página principal.
- `dist/app.js`: inicialização, busca e filtros.
- `dist/catalogo.js`: validação e filtragem dos itens.
- `dist/style.css`: estilos e layout.
- `dist/catalogo.json`: dados e links do catálogo.
- `dist/fema.webp`: imagem do cabeçalho.
- `.openai/hosting.json`: configuração de hospedagem do Site.

O catálogo usa `fetch` para carregar `catalogo.json`. Para testar localmente, sirva a pasta `dist` por HTTP em vez de abrir `index.html` diretamente como arquivo.
