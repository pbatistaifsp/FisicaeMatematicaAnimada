window.addEventListener('load',()=>{
 const status=document.getElementById('load-status');
 if(window.p5 && document.querySelector('canvas'))status?.remove();
 else if(status)status.textContent='O explorador não carregou. Recarregue a página.';
});
