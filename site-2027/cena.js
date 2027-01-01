(() => {
  /* Abertura em camadas: fundo, título, Lorena e informações andam em profundidades diferentes */
  const cena = document.querySelector(".cena");
  const palco = cena.querySelector(".cena-palco");
  const videos = [...cena.querySelectorAll("video")];
  const pausa = cena.querySelector(".cena-pausa");
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");

  /* Safari e iPhone não mostram transparência em WebM: usam o filme já montado */
  const ua = navigator.userAgent;
  const apple = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Safari/.test(ua) && !/Chrom|Edg|Android/.test(ua));
  if (apple || /[?&]montado/.test(location.search)) {
    const unico = document.createElement("video");
    Object.assign(unico, { muted: true, loop: true, playsInline: true, autoplay: true });
    unico.setAttribute("playsinline", ""); unico.setAttribute("muted", "");
    unico.src = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)").matches ? "/site-2027/assets/filme/montado-celular.mp4" : "/site-2027/assets/filme/montado.mp4";
    videos.forEach((v) => { v.pause(); v.removeAttribute("autoplay"); v.remove(); });
    cena.querySelector(".cena-fundo").append(unico);
    videos.splice(0, videos.length, unico);
    cena.classList.add("montado");
  }

  let parado = calmo.matches;
  const aplicar = () => {
    videos.forEach((v) => (parado ? v.pause() : v.play().catch(() => {})));
    pausa.textContent = parado ? "Rodar vídeo" : "Pausar vídeo";
  };
  pausa.hidden = false;
  pausa.addEventListener("click", () => { parado = !parado; aplicar(); });
  calmo.addEventListener("change", () => { parado = calmo.matches; aplicar(); });
  aplicar();

  /* Câmera, presa ao tempo do filme para repetir sem salto:
     1) aproxima das mãos, acompanha e volta; 2) faz um arco em volta da Lorena */
  const FOCO = [[0.544,0.402],[0.543,0.395],[0.548,0.382],[0.559,0.373],[0.571,0.372],[0.579,0.373],[0.585,0.369],[0.591,0.357],[0.59,0.352],[0.575,0.359],[0.558,0.369],[0.554,0.374],[0.563,0.379],[0.578,0.39],[0.584,0.403],[0.574,0.411],[0.555,0.405],[0.539,0.381],[0.531,0.359],[0.522,0.355],[0.51,0.364],[0.5,0.37],[0.496,0.362],[0.5,0.352],[0.517,0.348],[0.545,0.35],[0.569,0.352],[0.579,0.353],[0.578,0.356],[0.574,0.361],[0.567,0.37],[0.558,0.385],[0.547,0.399]];
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
  const camera = (p) => {
    const perto = suave(0.06, 0.2, p) - suave(0.37, 0.52, p);
    const arco = suave(0.55, 0.64, p) - suave(0.88, 0.97, p);
    const giro = arco * Math.sin((p - 0.55) / 0.42 * Math.PI * 2);
    const k = p * (FOCO.length - 1), i = Math.min(FOCO.length - 2, Math.floor(k)), t = k - i;
    return { perto, arco, giro, x: FOCO[i][0] * (1 - t) + FOCO[i + 1][0] * t, y: FOCO[i][1] * (1 - t) + FOCO[i + 1][1] * t };
  };

  const guia = videos[videos.length - 1]; // o filme da Lorena (ou o filme já montado)
  const montado = cena.classList.contains("montado");
  let mx = 0, my = 0, ax = 0, ay = 0, mouse = -9999, visivel = true, tempo = 0, antes = 0, lido = -1;
  palco.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    ax = e.clientX / innerWidth * 2 - 1; ay = e.clientY / innerHeight * 2 - 1; mouse = performance.now();
  });
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (!parado) videos.forEach((v) => (visivel ? v.play().catch(() => {}) : v.pause()));
  }).observe(cena);
  const passo = (t) => {
    requestAnimationFrame(passo);
    const dt = Math.min(0.1, (t - antes) / 1000); antes = t;
    if (!visivel) return;
    if (t - mouse > 2500) ax = ay = 0;
    mx += (ax - mx) * 0.05; my += (ay - my) * 0.05;
    /* currentTime anda aos saltos em alguns navegadores: completa entre uma leitura e outra */
    if (guia.currentTime !== lido) { lido = guia.currentTime; if (Math.abs(lido - tempo) > 0.12) tempo = lido; else tempo += (lido - tempo) * 0.15; }
    if (!guia.paused) tempo += dt;
    const dur = guia.duration || 16.27;
    const c = calmo.matches ? camera(0) : camera((tempo % dur) / dur);
    const z = 1 + c.perto * (montado ? 0.28 : 0.52) + c.arco * (montado ? 0.05 : 0.1);
    const st = cena.style;
    st.setProperty("--mx", calmo.matches ? 0 : mx.toFixed(4)); st.setProperty("--my", calmo.matches ? 0 : my.toFixed(4));
    st.setProperty("--zoom", z.toFixed(4)); st.setProperty("--perto", c.perto.toFixed(4)); st.setProperty("--giro", c.giro.toFixed(4));
    st.setProperty("--fx", c.x.toFixed(4)); st.setProperty("--fy", c.y.toFixed(4));
  };
  requestAnimationFrame(passo);
})();
