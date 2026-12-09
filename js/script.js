/* Alinhar · interações (versão estática da estrutura enviada pelo cliente) */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.remove('sem-js');
  var reduz = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Tela de entrada (uma vez por sessão, pode ser pulada) ---------- */
  (function () {
    if (root.dataset.intro === 'seen' || !document.querySelector('.intro')) return;
    try { sessionStorage.setItem('alinhar-intro', '1'); } catch (e) {}
    var eventos = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    var timer;
    function parar() { clearTimeout(timer); eventos.forEach(function (e) { window.removeEventListener(e, pular); }); }
    function terminar() { root.dataset.intro = 'seen'; parar(); }
    function pular() { root.dataset.intro = 'skip'; parar(); timer = setTimeout(terminar, 260); }
    timer = setTimeout(terminar, 2700);
    eventos.forEach(function (e) { window.addEventListener(e, pular, { passive: true }); });
  })();

  /* ---------- Rolagem suave (Lenis) ---------- */
  if (window.Lenis && !reduz.matches) {
    window.__lenis = new window.Lenis({ autoRaf: true, lerp: 0.09 });
  }

  /* ---------- Reveal ao rolar ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduz.matches) {
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visivel'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('visivel'); });
  }

  /* ---------- Frase revelada palavra por palavra, acompanhando a rolagem ---------- */
  var frases = [];
  document.querySelectorAll('[data-revela-texto]').forEach(function (el) {
    var palavras = el.textContent.trim().split(/\s+/);
    el.innerHTML = palavras.map(function (p, i) {
      return '<span class="rt-w">' + p + (i < palavras.length - 1 ? ' ' : '') + '</span>';
    }).join('');
    frases.push({ el: el, w: el.querySelectorAll('.rt-w') });
  });
  function revelarFrases() {
    var vh = window.innerHeight;
    frases.forEach(function (f) {
      var r = f.el.getBoundingClientRect();
      // 0 com o topo a 88% da tela; 1 com a base no meio da tela.
      var p = reduz.matches ? 1 : Math.min(Math.max((0.88 * vh - r.top) / (0.38 * vh + r.height), 0), 1);
      var n = f.w.length;
      for (var i = 0; i < n; i++) {
        var k = Math.min(Math.max((p - i / n) * n, 0), 1);
        f.w[i].style.opacity = (0.16 + 0.84 * k).toFixed(3);
      }
    });
  }

  /* ---------- Traço de pincel: espessura variável, pontas que somem ---------- */
  function hexA(c, a) { return c + a; }
  function pincel(ctx, cor, comp, vertical, at, meia) {
    var fade = vertical ? ctx.createLinearGradient(0, 0, 0, comp) : ctx.createLinearGradient(0, 0, comp, 0);
    fade.addColorStop(0, hexA(cor, '00')); fade.addColorStop(0.14, cor); fade.addColorStop(0.86, cor); fade.addColorStop(1, hexA(cor, '00'));
    ctx.fillStyle = fade;
    var CAMADAS = 5, PASSOS = 120;
    function pt(ao, atr) { if (vertical) ctx.lineTo(atr, ao); else ctx.lineTo(ao, atr); }
    for (var c = 0; c < CAMADAS; c++) {
      var k = c / (CAMADAS - 1), abre = 1.18 - 0.36 * k;
      ctx.globalAlpha = 0.22 + 0.6 * k;
      ctx.beginPath();
      for (var n = 0; n <= PASSOS; n++) { var u = n / PASSOS; pt(u * comp, at(u) - meia(u) * abre - 0.25); }
      for (n = PASSOS; n >= 0; n--) { u = n / PASSOS; pt(u * comp, at(u) + meia(u) * abre + 0.25); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* Desenha só enquanto o canvas está visível; com movimento reduzido, desenha parado. */
  function loopCanvas(canvas, desenha) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var raf = 0, ultimo = 0, visivel = false, w = 0, h = 0;
    function pinta(agora) {
      var dt = ultimo ? Math.min((agora - ultimo) / 1000, 0.05) : 0.016;
      ultimo = agora;
      ctx.clearRect(0, 0, w, h);
      desenha({ ctx: ctx, w: w, h: h, t: reduz.matches ? 0 : agora / 1000, dt: dt, reduzido: reduz.matches });
    }
    function loop(agora) { pinta(agora); raf = requestAnimationFrame(loop); }
    function reinicia() {
      cancelAnimationFrame(raf); ultimo = 0;
      if (reduz.matches) pinta(performance.now());
      else if (visivel) raf = requestAnimationFrame(loop);
    }
    function mede() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pinta(performance.now());
    }
    if ('ResizeObserver' in window) new ResizeObserver(mede).observe(canvas); else { mede(); window.addEventListener('resize', mede); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visivel = e[0].isIntersecting; reinicia(); }).observe(canvas);
    else { visivel = true; reinicia(); }
    if (reduz.addEventListener) reduz.addEventListener('change', reinicia);
  }

  function progressoPagina() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    return max > 0 ? Math.min(Math.max(window.scrollY / max, 0), 1) : 0;
  }

  /* ---------- Linhas do eixo: três tons de verde que começam soltas e chegam paralelas ao fim da página ---------- */
  var eixo = document.querySelector('.axis-line');
  if (eixo) {
    var TONS = ['#1f4a47', '#6f8d7e', '#8aa597'], NAV = 72, suaveE = 0;
    loopCanvas(eixo, function (f) {
      var alvo = f.reduzido ? 1 : progressoPagina();
      suaveE += (alvo - suaveE) * (f.reduzido ? 1 : 1 - Math.exp(-f.dt * 7));
      var p = suaveE, w = f.w, h = f.h, ctx = f.ctx;
      var solto = Math.pow(1 - Math.min(p / 0.92, 1), 1.3);
      var margem = Math.max(24, (window.innerWidth - 1152) / 2);
      var centro = w / 2 + (w - margem / 2 - w / 2) * (1 - solto);
      var gap = Math.min(w * 0.22, 26, margem * 0.28 + 40 * solto);
      var grosso = 1.5;
      TONS.forEach(function (cor, i) {
        var desl = i * 2.1, fase = p * 4 + f.t * 0.2, reta = centro + (i - 1) * gap;
        pincel(ctx, cor, h, true,
          function (u) { return reta + w * solto * (0.17 * Math.sin(u * (4.4 + i * 0.7) + fase + desl) + 0.05 * Math.sin(u * 9 - fase + desl)); },
          function (u) { return grosso * (0.4 + 0.24 * Math.sin(u * 6.5 + desl * 1.7 - f.t * 0.3)); });
      });
      // Apaga o topo aos poucos, antes de as linhas tocarem o cabeçalho.
      var veu = ctx.createLinearGradient(0, NAV + 4, 0, NAV + 160);
      veu.addColorStop(0, 'rgba(0,0,0,1)'); veu.addColorStop(0.4, 'rgba(0,0,0,0.65)'); veu.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = veu; ctx.fillRect(0, 0, w, NAV + 160);
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  /* ---------- Três linhas (pensar, sentir, agir) que se alinham com a rolagem ---------- */
  var CORES = ['#1f4a47', '#6f8d7e', '#b8613b'];
  var NO = [
    { f1: 7.4, f2: 15.5, a1: 0.25, a2: 0.12 },
    { f1: 9.8, f2: 5.1, a1: 0.22, a2: 0.15 },
    { f1: 6.1, f2: 18.2, a1: 0.28, a2: 0.1 }
  ];
  document.querySelectorAll('.tres-linhas').forEach(function (cv) {
    var suaveT = 0;
    loopCanvas(cv, function (f) {
      var vh = window.innerHeight, r = cv.getBoundingClientRect();
      // 0 quando a base entra na tela; 1 quando o centro chega ao meio da tela.
      var alvo = f.reduzido ? 1 : Math.min(Math.max((vh - r.bottom) / (vh / 2 - r.height / 2), 0), 1);
      suaveT += (alvo - suaveT) * (f.reduzido ? 1 : 1 - Math.exp(-f.dt * 10));
      var p = suaveT, solto = 1 - p * p * (3 - 2 * p);
      var w = f.w, h = f.h, grosso = Math.min(Math.max(w / 220, 1.8), 3.4);
      CORES.forEach(function (cor, i) {
        var desl = i * 2.1, meio = h * (0.26 + i * 0.24), n = NO[i];
        pincel(f.ctx, cor, w, false,
          function (u) {
            var enrolado = h * (0.5 + n.a1 * Math.sin(u * n.f1 + desl + f.t * 0.4) + n.a2 * Math.sin(u * n.f2 - desl - f.t * 0.3));
            return meio + (enrolado - meio) * solto;
          },
          function (u) { return Math.pow(Math.sin(Math.PI * u), 0.45) * grosso * (0.46 + 0.3 * Math.sin(u * 8.5 + desl * 1.7 - f.t * 0.5)); });
      });
    });
  });

  /* ---------- Atualização por rolagem ---------- */
  var pend = false;
  function aoRolar() { if (!pend) { pend = true; requestAnimationFrame(function () { pend = false; revelarFrases(); }); } }
  window.addEventListener('scroll', aoRolar, { passive: true });
  window.addEventListener('resize', aoRolar);
  revelarFrases();

  /* ---------- Ano no rodapé ---------- */
  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();
})();
