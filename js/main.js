/* ═══════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════ */
function formatDate(iso) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function formatTime(iso) {
  return new Date(iso).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}
function timeElapsed(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const m  = Math.floor(ms / 60000);
  const h  = Math.floor(m / 60);
  const d  = Math.floor(h / 24);
  if (d > 0) return `${d}d atrás`;
  if (h > 0) return `${h}h atrás`;
  if (m > 0) return `${m}m atrás`;
  return 'Agora';
}

const AVATAR_COLORS = ['#4ade80','#60a5fa','#a78bfa','#fb923c','#f472b6','#34d399','#facc15'];
function getAvatarColor(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = seed.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

/* ── Contadores de "novos desde a última vez que você olhou" ──
   O badge mostra só o que chegou desde a última visita à aba, e zera
   quando você clica nela (marcaVisto). Guardado no localStorage.        */
function _chaveVisto(page) { return 'ndl_visto_' + page; }
function _ultimoVisto(page) {
  var v = localStorage.getItem(_chaveVisto(page));
  if (v === null) {                       // primeira vez: começa do zero (marca agora)
    v = String(Date.now());
    localStorage.setItem(_chaveVisto(page), v);
  }
  return Number(v) || 0;
}
function marcaVisto(page) {
  localStorage.setItem(_chaveVisto(page), String(Date.now()));
}
function _ts(v) { return v ? new Date(v).getTime() : 0; }

function updateBadges(leads) {
  leads = leads || [];

  // Leads NOVOS que entraram desde a última visita
  var vistoLeads = _ultimoVisto('leads');
  var novos = leads.filter(function (l) { return _ts(l.createdAt) > vistoLeads; }).length;
  var b = document.getElementById('badge-leads');
  if (b) b.textContent = novos > 0 ? novos : '';

  // Leads que FORAM AO CHECKOUT desde a última visita
  var vistoCk = _ultimoVisto('checkout');
  var novosCk = leads.filter(function (l) {
    if (!(l.clicouCheckout || l.checkoutEm)) return false;
    var t = _ts(l.checkoutEm) || _ts(l.ofertaEm) || _ts(l.updatedAt) || _ts(l.createdAt);
    return t > vistoCk;
  }).length;
  var bc = document.getElementById('badge-checkout');
  if (bc) bc.textContent = novosCk > 0 ? novosCk : '';

  // Leads de AFILIADOS que entraram desde a última visita
  var vistoAf = _ultimoVisto('afiliados');
  var novosAf = leads.filter(function (l) {
    return (l.afiliado || (typeof _afiliadoSlug === 'function' && _afiliadoSlug(l))) &&
           _ts(l.createdAt) > vistoAf;
  }).length;
  var ba = document.getElementById('badge-afiliados');
  if (ba) ba.textContent = novosAf > 0 ? novosAf : '';
}

// Classifica o lead no grupo de produto (para segmentar campanhas):
// 'mentoria' | 'curso' (Do Zero a Libras/Kiwify) | 'ebook' | 'outro'
function grupoProduto(l) {
  const plat  = String(l.plataformaOferta || '').toLowerCase();
  const of    = String(l.oferta || '').toLowerCase();
  const res   = String(l.resultado || '').toLowerCase();
  const nivel = String(l.nivelIdentificado || '').toLowerCase();
  if (of === 'mentoria' || plat === 'grupo' || res.indexOf('mentoria') >= 0 ||
      res.indexOf('ciclo') >= 0 || res.indexOf('cdf') >= 0 || nivel.indexOf('avan') >= 0) return 'mentoria';
  if (of === 'ebook' || plat === 'eduzz' || res.indexOf('ebook') >= 0 ||
      res.indexOf('caminho para se tornar') >= 0) return 'ebook';
  if (plat === 'kiwify' || of === 'curso' || res.indexOf('zero a libras') >= 0 ||
      nivel.indexOf('intermedi') >= 0) return 'curso';
  return 'outro';
}

/* ═══════════════════════════════════════════
   ACTIONS
═══════════════════════════════════════════ */
// Estados finais que tiram o lead da fila de recuperação
function _statusEncerrado(l) {
  return l.status === 'comprou' || l.status === 'reembolso' || l.status === 'chargeback';
}

// Cartão recusado = tentou pagar na Kiwify e o pagamento não passou.
// É o lead de MAIOR intenção (chegou a digitar o cartão).
function isCartaoRecusado(l) {
  return !!l.cartaoRecusado && !_statusEncerrado(l);
}

// Carrinho abandonado = clicou para comprar (checkout, CTA do VSL, cartão
// recusado, boleto/pix gerado ou carrinho da Kiwify) e não finalizou.
function isCarrinhoAbandonado(l) {
  return (l.clicouCheckout || l.vslClicouCTA || l.cartaoRecusado ||
          l.carrinhoKiwify || l.boletoGerado || l.pixGerado) && !_statusEncerrado(l);
}

function gerarMensagem(l) {
  const nome  = l.nome || 'você';
  const nivel = l.nivelIdentificado || '—';
  const oferta = l.oferta === 'mentoria' ? 'Mentoria Ciclo da Fluência' : 'Curso do Zero à Libras';

  // Cartão recusado — prioridade máxima, pagamento falhou
  if (isCartaoRecusado(l)) {
    return `Oi, ${nome}! 💚 Vi que você tentou garantir sua vaga no ${oferta} e o pagamento não passou — fica tranquila, isso é super comum com o cartão e a gente resolve rapidinho juntas. Eu não quero de jeito nenhum que você perca essa chance de evoluir em Libras. Me chama aqui que eu te mando um link novo ou faço por Pix, do jeitinho que for melhor pra você. 💚`;
  }

  // Remarketing de carrinho abandonado — alta intenção de compra
  if (isCarrinhoAbandonado(l)) {
    return `Oi, ${nome}! 💚 Vi que você chegou pertinho de garantir sua vaga no ${oferta}, mas não conseguiu finalizar. Imagino que possa ter surgido alguma dúvida no caminho — e tá tudo bem, eu estou aqui pra te ajudar a dar esse passo tão importante na sua jornada em Libras. Me chama que a gente resolve juntas, e eu ainda garanto uma condição especial pra você. 💚`;
  }

  if (l.oferta === 'mentoria') {
    return `Oi, ${nome}! 💚 Que alegria ter você por aqui! Vi sua avaliação com a Lorena e seu nível ${nivel} me deixou muito animada — dá pra sentir o quanto você quer evoluir em Libras. Você tinha demonstrado interesse na Mentoria Ciclo da Fluência, e eu adoraria te mostrar como ela pode transformar de verdade a sua jornada. Me chama aqui que eu te conto tudo com muito carinho. 💚`;
  }
  const sfx = l.genero === 'masculino' ? 'o' : 'a';
  return `Oi, ${nome}! 💚 Que bom te ver por aqui! Vi sua avaliação com a Lorena e seu nível ${nivel} mostra que você tem tudo pra ir muito longe em Libras. Você estava interessad${sfx} no Curso do Zero à Libras, e eu adoraria caminhar essa jornada ao seu lado. Me chama aqui que eu te mostro o próximo passo com todo carinho. ✨💚`;
}

// Abre a conversa do lead no WhatsApp WEB (onde o WhatsApp Business está logado),
// em vez do app de desktop pessoal. Retorna null se o lead não tem número.
function waLink(phoneRaw, msg) {
  const phone = String(phoneRaw || '').replace(/\D/g, '');
  if (!phone) return null;
  let url = `https://web.whatsapp.com/send?phone=${phone.startsWith('55') && (phone.length === 12 || phone.length === 13) ? phone : '55' + phone}`;
  if (msg) url += `&text=${encodeURIComponent(msg)}`;
  return url;
}

// Mantém UMA única aba do WhatsApp Web e a reaproveita a cada clique.
// Obs.: o navegador só reaproveita abas que ESTE site abriu (uma aba que você
// abriu manualmente por fora não é acessível por segurança). Por isso, deixe
// o dashboard abrir o WhatsApp da primeira vez — os próximos cliques reusam ela.
let _waWin = null;

// Abre/reaproveita a aba única do WhatsApp Web numa URL pronta
function _abrirWa(url) {
  if (!url) return;
  // 1) Se já temos a referência da aba aberta nesta sessão e dá pra acessá-la,
  //    navega NELA (troca o contato sem abrir outra aba).
  try {
    if (_waWin && !_waWin.closed) {
      _waWin.location.href = url;
      _waWin.focus();
      return;
    }
  } catch (_) { /* COOP do WhatsApp pode bloquear o acesso ao .location — cai no passo 2 */ }
  // 2) Senão, abre/reaproveita pelo NOME FIXO 'whatsapp_web': o navegador navega
  //    a aba existente com esse nome em vez de criar uma nova (sobrevive a reloads).
  const w = window.open(url, 'whatsapp_web');
  if (w) { _waWin = w; try { w.focus(); } catch (_) {} }
}

// Texto da sequência de remarketing por WhatsApp (1, 2 ou 3), personalizado pelo nome
function _waMsgRemarketing(l, num) {
  const nome = String(l.nome || 'você').split(' ')[0];
  const link = l.oferta === 'mentoria' ? CONFIG.MENTORIA_EDUZZ_URL : CONFIG.KIWIFY_URL;
  if (num === 1) {
    return [
      `Oi, ${nome} 💜`,
      `Aqui é a Lorena, pessoalmente.`,
      `Vi que você chegou bem pertinho de entrar no Zero a Libras… e parou na última etapa. 🥺`,
      `Acontece, viu? Às vezes bate aquela dúvida de "será que é pra mim?", "será que vou dar conta?".`,
      `Se foi isso, posso te dizer uma coisa? Quase TODO mundo que hoje conversa em Libras já sentiu exatamente esse friozinho antes de começar. Inclusive eu.`,
      `Se tiver qualquer dúvida — sobre o curso, o pagamento, o tempo que vai precisar — me responde aqui. Eu mesma te respondo. 🤟`,
      `Você tava a um passo. Esse passo ainda tá te esperando 👇`,
      link,
    ].join('\n');
  }
  if (num === 2) {
    return [
      `${nome}, posso ser sincera com você? 💜`,
      `Ontem você quase começou e eu não consigo deixar isso passar batido — porque eu sei o que tem do outro lado dessa decisão.`,
      `Pensa na próxima vez que você estiver perto daquela pessoa surda que você ama.`,
      `O próximo almoço de domingo. O próximo aniversário. Aquele momento em que ela vai querer te contar algo — e você vai poder responder. Não com gestos no escuro, não pedindo pra alguém traduzir. Você. Na língua dela. Olho no olho. 🤟`,
      `Esse momento existe. Ele tá te esperando do outro lado do "sim".`,
      `A pergunta que eu te faço com todo carinho é: quantos desses momentos você ainda quer deixar passar em silêncio?`,
      `Aprender Libras não muda só a sua comunicação. Muda o lugar que você ocupa na vida de quem você ama. 💜`,
      `Tá tudo pronto pra você continuar de onde parou 👇`,
      link,
    ].join('\n');
  }
  return [
    `${nome}, essa é a última vez que eu vou te chamar por aqui 💜`,
    `E vou ser direta, porque é importante demais pra eu enrolar.`,
    `Tem uma coisa que eu aprendi em todos esses anos ensinando Libras: o que mais separa as pessoas de quem elas amam não é a surdez. É a espera.`,
    `O "depois eu começo". O "ano que vem eu aprendo". E o tempo vai passando, as conversas que não aconteceram vão se acumulando, e a distância — que era só de uma língua — vira de anos.`,
    `Você não chegou até o checkout por acaso. Alguma coisa dentro de você sabe que esse é o momento.`,
    `Eu não quero que você olhe pra trás daqui a um tempo e pense "se eu tivesse começado naquele dia, quantas conversas eu já teria tido".`,
    `A sua vaga (e a condição que você tinha) ainda estão guardadas — mas só até hoje. Depois disso a página fecha de verdade. ⏳`,
    `Dá esse passo por você e por quem te espera do outro lado 👇`,
    link,
    `Tô aqui torcendo por vocês dois. 💜`,
    `Lorena`,
  ].join('\n');
}

// Clique em "Abrir WhatsApp": reaproveita a aba e marca o lead como contatado.
function contatarLead(sessionId, e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  const lead = (cachedLeads || []).find(l => l.sessionId === sessionId);
  if (!lead) return;

  _abrirWa(waLink(lead.whatsapp, gerarMensagem(lead)));

  // Marca como "mensagem enviada" (persiste no localStorage + sincroniza)
  if (!lead.contatadoEm) {
    patchLead(sessionId, { contatadoEm: new Date().toISOString() });
    if (currentPage === 'pipeline')      renderPipeline();
    else if (currentPage === 'leads')    renderLeads();
    else if (currentPage === 'checkout') renderCheckout();
    if (currentLead && currentLead.sessionId === sessionId) renderTab(currentTab);
  }
}

// Desmarca o lead (caso tenha clicado por engano)
function desmarcarContato(sessionId, e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  patchLead(sessionId, { contatadoEm: null });
  if (currentPage === 'pipeline')      renderPipeline();
  else if (currentPage === 'leads')    renderLeads();
  else if (currentPage === 'checkout') renderCheckout();
}

function copiarMensagem(sessionId, btn) {
  const lead = (cachedLeads || []).find(l => l.sessionId === sessionId);
  if (!lead) return;
  navigator.clipboard.writeText(gerarMensagem(lead)).then(() => {
    if (btn) { const t = btn.textContent; btn.textContent = '✅'; setTimeout(() => { btn.textContent = t; }, 2000); }
    showToast('Mensagem copiada!');
  });
}

function copiarMensagemPanel() {
  if (!currentLead) return;
  copiarTexto(gerarMensagem(currentLead));
}

function copiarTexto(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    if (btn) { const t = btn.textContent; btn.textContent = '✅ Copiado!'; setTimeout(() => { btn.textContent = t; }, 2000); }
    showToast('Copiado!');
  });
}

function atualizarStatus(sessionId, newStatus) {
  if (cachedLeads) {
    const idx = cachedLeads.findIndex(l => l.sessionId === sessionId);
    if (idx >= 0) {
      cachedLeads[idx].status = newStatus;
      cachedLeads[idx].updatedAt = new Date().toISOString();
    }
    if (currentLead && currentLead.sessionId === sessionId) currentLead.status = newStatus;
  }
  Storage.updateStatus(sessionId, newStatus);
  updateBadges(cachedLeads || []);
  renderStats(cachedLeads || []);
  renderFilters(cachedLeads || []);
  if (currentPage === 'pipeline') renderPipeline();
}

function salvarAgenda() {
  if (!currentLead) return;
  const dt   = document.getElementById('agenda-dt')?.value;
  const nota = document.getElementById('agenda-nota')?.value;
  if (!dt) { showToast('Selecione uma data'); return; }
  patchLead(currentLead.sessionId, { agenda: { dt, nota } });
  currentLead.agenda = { dt, nota };
  renderTab('agenda');
  showToast('Follow-up salvo!');
}

function exportCSV() {
  const leads  = cachedLeads || crmFilterLeads(Storage.getAll());
  const header = ['Nome','WhatsApp','Instagram','Gênero','Nível','Pontuação','Oferta','Classificação','Status','Viu Checkout','Comprou','Grupo','Tags','Data'];
  const rows   = leads.map(l => [
    l.nome || '', l.whatsapp || '', l.instagram || '', l.genero || '',
    l.nivelIdentificado || '', l.pontuacao || '', l.oferta || '', l.classificacaoLead || '',
    l.status || '', l.clicouCheckout ? 'Sim' : 'Não',
    l.status === 'comprou' ? 'Sim' : 'Não',
    l.clicouGrupo ? 'Sim' : 'Não',
    getLeadTags(l).join(';'),
    l.createdAt ? new Date(l.createdAt).toLocaleString('pt-BR') : '',
  ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));

  const csv  = [header.join(','), ...rows].join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `leads_${crmYear}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
}

/* ═══════════════════════════════════════════
   KEYBOARD SHORTCUTS
═══════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  if (e.key === 'Escape') closePainel();
  if (e.key === '/') {
    e.preventDefault();
    document.getElementById('search-input')?.focus();
  }
});

/* ═══════════════════════════════════════════
   INIT
═══════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  crmInitPeriod();
  const savedTheme = localStorage.getItem('ndl_theme');
  if (savedTheme === 'light') {
    isDarkTheme = false;
    document.documentElement.classList.add('light-theme');
    const btn = document.getElementById('theme-btn');
    if (btn) btn.textContent = '🌙';
  }

  if (sessionStorage.getItem('ndl_auth') === '1') {
    document.getElementById('password-screen').style.display = 'none';
    document.getElementById('app').removeAttribute('hidden');
    renderDashboard(true);
    if (typeof loadCloudConfig === 'function') loadCloudConfig();
    startAutoRefresh();
  }
});
