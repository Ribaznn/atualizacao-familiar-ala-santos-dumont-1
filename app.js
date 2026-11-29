// =====================================================================
//  Peças comuns às páginas: animação de mola, envio para a planilha,
//  listas de pessoas, validação e avisos.
//  Animações usam mola física (rigidez/amortecimento): podem ser
//  interrompidas no meio e mantêm a velocidade. Com "reduzir movimento"
//  ligado no aparelho, tudo muda na hora, sem animação.
// =====================================================================
window.Mola = (function () {
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const semMovimento = () => mq.matches;

  function criar(x0, aplicar, opcoes) {
    const o = Object.assign({ k: 380, c: 34, repouso: 0.001 }, opcoes || {});
    const s = { x: x0, v: 0, alvo: x0, raf: 0, fim: null };
    let ultimo = 0;
    function terminar() { s.raf = 0; s.x = s.alvo; s.v = 0; aplicar(s.x, s); const f = s.fim; s.fim = null; if (f) f(); }
    function quadro(t) {
      let dt = Math.min((t - ultimo) / 1000, 1 / 30); ultimo = t;
      const n = 4, h = dt / n;
      for (let i = 0; i < n; i++) { const a = -o.k * (s.x - s.alvo) - o.c * s.v; s.v += a * h; s.x += s.v * h; }
      if (Math.abs(s.x - s.alvo) < o.repouso && Math.abs(s.v) < o.repouso * 10) return terminar();
      aplicar(s.x, s);
      s.raf = requestAnimationFrame(quadro);
    }
    s.para = function (alvo, extra) {
      extra = extra || {};
      if (extra.k) o.k = extra.k; if (extra.c) o.c = extra.c;
      if (typeof extra.v === 'number') s.v = extra.v;
      s.alvo = alvo; s.fim = extra.fim || null;
      if (semMovimento()) { if (s.raf) cancelAnimationFrame(s.raf); return terminar(), s; }
      if (!s.raf) { ultimo = performance.now(); s.raf = requestAnimationFrame(quadro); }
      return s;
    };
    s.agora = function (x) { if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0; s.x = s.alvo = x; s.v = 0; aplicar(x, s); return s; };
    return s;
  }

  // ---- Botões: afundam ao tocar e voltam com um leve quique ----
  const molasToque = new WeakMap();
  const SELETOR_TOQUE = '.btn, .escolha a.card, .opcoes label';
  function molaDe(el) {
    let m = molasToque.get(el);
    if (!m) { m = criar(1, x => { el.style.transform = x === 1 ? '' : 'scale(' + x + ')'; }, { k: 520, c: 26, repouso: 0.0005 }); molasToque.set(el, m); }
    return m;
  }
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest(SELETOR_TOQUE); if (!el || el.disabled) return;
    const fundo = el.classList.contains('card') ? 0.98 : 0.95;
    molaDe(el).para(fundo, { k: 700, c: 40 });
    const soltar = () => { molaDe(el).para(1, { k: 520, c: 18 }); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar); el.removeEventListener('pointerleave', soltar); };
    window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar); el.addEventListener('pointerleave', soltar);
  }, { passive: true });

  // ---- Bolinha das opções (rádio) cresce com mola ----
  const molasBola = new WeakMap();
  function atualizarBolas(raiz) {
    (raiz || document).querySelectorAll('.opcoes input').forEach(inp => {
      const bola = inp.nextElementSibling; if (!bola) return;
      let m = molasBola.get(inp);
      if (!m) { m = criar(inp.checked ? 1 : 0, x => bola.style.setProperty('--s', Math.max(0, x)), { k: 600, c: 22, repouso: 0.002 }); molasBola.set(inp, m); }
      m.para(inp.checked ? 1 : 0);
    });
  }
  document.addEventListener('change', e => { if (e.target.matches('.opcoes input')) atualizarBolas(e.target.closest('.opcoes')); });

  // ---- Abrir / fechar blocos (altura + opacidade, sem quique) ----
  const molasAbre = new WeakMap();
  function molaAbre(el) {
    let m = molasAbre.get(el);
    if (!m) {
      m = criar(el.hidden ? 0 : 1, (p, s) => {
        const h = s.altura || 0;
        el.style.height = (p >= 1 && s.alvo === 1) ? '' : Math.max(0, p * h) + 'px';
        el.style.opacity = Math.max(0, Math.min(1, p * 1.25));
      }, { k: 340, c: 37, repouso: 0.002 });
      molasAbre.set(el, m);
    }
    return m;
  }
  function abrir(el, fim) {
    if (!el) return;
    const m = molaAbre(el);
    const fechado = el.hidden;
    el.hidden = false; el.classList.add('abre');
    const atual = el.style.height; el.style.height = 'auto'; m.altura = el.scrollHeight; el.style.height = atual;
    if (fechado) m.agora(0);
    m.para(1, { fim: () => { el.style.height = ''; el.style.opacity = ''; if (fim) fim(); } });
  }
  function fechar(el, fim) {
    if (!el || el.hidden) { if (fim) fim(); return; }
    const m = molaAbre(el);
    el.classList.add('abre');
    if (!m.raf) { m.altura = el.scrollHeight; m.agora(1); }
    m.para(0, { fim: () => { el.hidden = true; el.style.height = ''; el.style.opacity = ''; if (fim) fim(); } });
  }
  function alternar(el, aberto) { aberto ? abrir(el) : fechar(el); }

  // ---- Entrada de um passo (desliza do lado certo) ----
  function entrar(el, direcao) {
    const d = direcao || 1;
    const m = criar(0, p => {
      el.style.transform = p >= 1 ? '' : 'translateX(' + ((1 - p) * 36 * d) + 'px)';
      el.style.opacity = p >= 1 ? '' : Math.max(0, Math.min(1, p * 1.4));
    }, { k: 300, c: 30, repouso: 0.002 });
    m.agora(0); m.para(1);
  }

  // ---- Surgir com quique (selo de concluído) ----
  function surgir(el) {
    const m = criar(0, x => { el.style.transform = x >= 1 && m.alvo === 1 && !m.raf ? '' : 'scale(' + Math.max(0, x) + ')'; }, { k: 260, c: 13, repouso: 0.001 });
    m.agora(0); m.para(1);
  }

  return { criar, abrir, fechar, alternar, entrar, surgir, atualizarBolas, semMovimento };
})();

window.App = (function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dataBR = iso => { if (!iso) return ''; const [a, m, d] = iso.split('-'); return d + '/' + m + '/' + a; };
  const modoTeste = () => !(window.CONFIG && CONFIG.url);
  const distrito = id => DISTRITOS.find(d => String(d.id) === String(id));

  function cabecalho() {
    $$('[data-eb]').forEach(el => el.textContent = UNIDADE.ala + ' · ' + UNIDADE.estaca);
    if (modoTeste()) $$('[data-aviso-teste]').forEach(el => el.hidden = false);
  }

  // ---- Aviso flutuante ----
  let toastEl, toastMola, toastTimer;
  function aviso(txt) {
    if (!toastEl) {
      toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl);
      toastMola = Mola.criar(0, p => { toastEl.style.transform = 'translate(-50%, ' + ((1 - p) * 140) + '%)'; toastEl.style.opacity = Math.min(1, Math.max(0, p * 1.5)); }, { k: 420, c: 28 });
    }
    toastEl.textContent = txt; toastMola.para(1);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastMola.para(0, { k: 300, c: 34 }), 2200);
  }

  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    aviso('Link copiado');
  }

  // ---- Envio para o Google Apps Script ----
  async function enviar(dados) {
    if (modoTeste()) { console.info('[modo de teste] dados que seriam enviados:', dados); await new Promise(r => setTimeout(r, 700)); return { ok: true, teste: true }; }
    const r = await fetch(CONFIG.url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(dados) });
    let j; try { j = await r.json(); } catch (e) { throw new Error('O servidor não respondeu como esperado.'); }
    if (!j.ok) throw new Error(j.erro || 'Não foi possível salvar.');
    return j;
  }

  // ---- Visível? (campo dentro de bloco escondido não conta) ----
  const visivel = el => !el.closest('[hidden]');

  // ---- Validação de um trecho da página ----
  function validar(raiz) {
    let primeiro = null;
    $$('.campo', raiz).forEach(c => c.classList.remove('invalido'));
    $$('[data-obrig]', raiz).filter(visivel).forEach(inp => {
      let ok;
      if (inp.classList.contains('opcoes')) ok = !!$('input:checked', inp);
      else if (inp.type === 'checkbox') ok = inp.checked;
      else ok = String(inp.value || '').trim() !== '';
      if (ok && inp.type === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inp.value.trim());
      if (ok && inp.type === 'date') { const a = +inp.value.slice(0, 4); ok = a >= 1900 && inp.value <= new Date().toISOString().slice(0, 10); }
      if (ok && inp.type === 'number') ok = +inp.value >= +(inp.min || 0);
      if (!ok) { const c = inp.closest('.campo'); if (c) c.classList.add('invalido'); if (!primeiro) primeiro = inp; }
    });
    if (primeiro) {
      const c = primeiro.closest('.campo') || primeiro;
      c.scrollIntoView({ behavior: Mola.semMovimento() ? 'auto' : 'smooth', block: 'center' });
      const foco = primeiro.matches('input, select, textarea') ? primeiro : $('input', primeiro);
      if (foco) setTimeout(() => foco.focus({ preventScroll: true }), 250);
      return false;
    }
    return true;
  }
  document.addEventListener('input', e => { const c = e.target.closest('.campo.invalido'); if (c) c.classList.remove('invalido'); });
  document.addEventListener('change', e => { const c = e.target.closest('.campo.invalido'); if (c) c.classList.remove('invalido'); });

  // ---- Lista de itens que a pessoa adiciona e remove ----
  function lista(opcoes) {
    const box = opcoes.caixa, botao = opcoes.botao;
    let n = 0;
    function renumerar() { $$('.item', box).forEach((it, i) => { const b = $('.item-top b', it); if (b) b.textContent = opcoes.titulo + ' ' + (i + 1); }); }
    function adicionar(foco) {
      n++;
      const it = document.createElement('div'); it.className = 'item'; it.hidden = true;
      it.innerHTML = '<div class="item-top"><b></b><button type="button" class="btn perigo" data-remover>Remover</button></div>' + opcoes.modelo(n);
      box.appendChild(it); renumerar();
      if (opcoes.aoCriar) opcoes.aoCriar(it);
      Mola.abrir(it);
      $('[data-remover]', it).onclick = () => Mola.fechar(it, () => { it.remove(); renumerar(); if (opcoes.aoMudar) opcoes.aoMudar(); });
      if (foco !== false) { const f = $('input, select, textarea', it); if (f) setTimeout(() => f.focus(), 60); }
      if (opcoes.aoMudar) opcoes.aoMudar();
      return it;
    }
    botao.onclick = () => adicionar(true);
    function valores() { return $$('.item', box).map(it => { const o = {}; $$('[data-k]', it).forEach(i => o[i.dataset.k] = i.value.trim()); return o; }); }
    function garantirUm() { if (!$('.item', box)) adicionar(false); }
    return { adicionar, valores, garantirUm, quantos: () => $$('.item', box).length };
  }

  // ---- Grupo de opções Sim/Não etc. ----
  function opcoesHTML(nome, lista, obrig) {
    return '<div class="opcoes" role="radiogroup"' + (obrig ? ' data-obrig' : '') + '>' +
      lista.map(v => '<label><input type="radio" name="' + nome + '" value="' + esc(v) + '"><span class="bola"></span>' + esc(v) + '</label>').join('') + '</div>';
  }
  const escolhido = nome => { const i = $('input[name="' + nome + '"]:checked'); return i ? i.value : ''; };

  return { $, $$, esc, dataBR, modoTeste, distrito, cabecalho, aviso, copiar, enviar, validar, lista, opcoesHTML, escolhido };
})();
