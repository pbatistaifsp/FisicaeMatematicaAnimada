// A biblioteca e o sketch são hospedados junto com o site.
// Mantém um aviso legível se a inicialização falhar.
window.addEventListener('load', () => {
  const status = document.getElementById('load-status');
  const inspect = () => {
    if (document.querySelector('#mhs-explorer canvas')) {
      status.remove();
    } else {
      status.textContent = 'O explorador não iniciou. Recarregue a página para tentar novamente.';
    }
  };
  // p5.js pode concluir a criação do canvas após o evento load.
  setTimeout(inspect, 1500);
});
