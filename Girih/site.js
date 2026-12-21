// A camada de hospedagem preserva integralmente o sketch p5.js.
window.addEventListener("load", () => {
  const status = document.getElementById("carregamento");
  const concluir = () => {
    const canvas = document.querySelector(".girih-raiz canvas");
    if (!canvas) return false;
    status?.remove();
    canvas.setAttribute("aria-label", "Composição Girih. Clique em uma peça para selecioná-la e próximo a uma aresta livre para examinar um encaixe. Arraste para navegar.");
    document.querySelectorAll(".girih-grupo").forEach((grupo) => {
      const controle = grupo.querySelector("input,select");
      if (controle) controle.setAttribute("aria-label", grupo.childNodes[0]?.textContent?.trim() || "Controle do editor");
    });
    return true;
  };
  if (concluir()) return;
  const observer = new MutationObserver(() => { if(concluir()) observer.disconnect(); });
  observer.observe(document.body, {childList:true,subtree:true});
  setTimeout(() => { observer.disconnect(); if(!concluir() && status) status.textContent = "O editor não carregou. Atualize a página para tentar novamente."; }, 15000);
});
