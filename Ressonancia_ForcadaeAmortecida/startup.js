window.addEventListener('load',()=>{
  setTimeout(()=>{
    const status=document.getElementById('load-status');
    if(!document.querySelector('#rf-explorer canvas')){status.textContent='O explorador não iniciou. Recarregue a página para tentar novamente.';return;}
    status?.remove();
    const footer=document.createElement('footer');
    footer.innerHTML='<a href="sketch.js" download="Ressonancia_Forcada_Amortecida_Explorador.js">Baixar o sketch completo para p5.js</a>'+
      '<a href="https://www.desmos.com/calculator/1bf97d3b9f?lang=pt-BR" target="_blank" rel="noopener noreferrer">Construção original no Desmos</a>';
    document.querySelector('.ocean-side > :last-child').append(footer.querySelector('[download]'));
    document.body.appendChild(footer);
  },1500);
});
