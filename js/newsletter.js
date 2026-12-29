/* ═══════════════════════════════════════════
   NEWSLETTER — e-mails por segmento, com agendamento
   Escreve assunto + corpo, escolhe o grupo (Curso/Mentoria/Ebook/Todos),
   envia na hora ou agenda uma data (ex: 1 por semana).
═══════════════════════════════════════════ */
let _nlSeg = 'curso';
let _nlAgendar = false;

function _nlSegCounts(leads) {
  return Object.fromEntries(['curso','mentoria','ebook','todos'].map(k=>[k,crmScopedRecipients(leads,k).length]));
}

async function renderNewsletter() {
  const el = document.getElementById('newsletter-content');
  if (!el) return;
  const leads = cachedLeads || [];
  const cnt = _nlSegCounts(leads);
  const segs = [
    { key: 'curso',    label: '📚 Curso' },
    { key: 'mentoria', label: '💎 Mentoria' },
    { key: 'ebook',    label: '📖 Ebook' },
    { key: 'todos',    label: '👥 Todos' },
  ];

  const mailerlite = `
    <div style="background:var(--gd);border:1px solid var(--gg);border-radius:14px;padding:16px;margin-bottom:18px">
      <div style="font-weight:800;margin-bottom:4px">📮 Volume grande? Use o MailerLite (grátis)</div>
      <div style="font-size:.8rem;color:var(--ts);margin-bottom:12px">Exporte seus leads já separados por grupo (Curso/Mentoria/Ebook) e importe no MailerLite pra mandar milhares de e-mails com entrega melhor.</div>
      <button onclick="exportMailerLite()" style="background:var(--g);color:#0b0b0d;border:none;font-weight:700;padding:10px 16px;border-radius:9px;cursor:pointer">📥 Exportar leads para o MailerLite</button>
    </div>`;

  const form = `
    <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:14px;padding:18px;margin-bottom:18px">
      <div style="font-weight:800;margin-bottom:4px">✍️ Escrever e-mail <span style="font-size:.72rem;font-weight:400;color:var(--td)">(envio pelo Gmail — até 100/dia)</span></div>
      <div style="height:8px"></div>

      <div style="font-size:.72rem;color:var(--ts);margin-bottom:6px">Enviar para o grupo:</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
        ${segs.map(s => `<button onclick="_nlPick('${s.key}')" style="padding:8px 12px;border-radius:9px;cursor:pointer;font-size:.82rem;color:var(--text);
          border:1px solid ${_nlSeg === s.key ? 'var(--g)' : 'var(--bdr)'};background:${_nlSeg === s.key ? 'var(--gd)' : 'var(--s2)'}">
          ${s.label} <span style="color:var(--td)">(${cnt[s.key] || 0})</span></button>`).join('')}
      </div>

      <input id="nl-assunto" placeholder="Assunto do e-mail (capriche, é o que faz abrir!)" maxlength="160"
        style="width:100%;padding:11px;margin-bottom:10px;border-radius:9px;border:1px solid var(--bdr);background:var(--bg);color:var(--text);font-size:.9rem">
      <textarea id="nl-corpo" rows="9" placeholder="Escreva o e-mail aqui...&#10;&#10;Dica: use {nome} pra chamar cada pessoa pelo primeiro nome."
        style="width:100%;padding:11px;border-radius:9px;border:1px solid var(--bdr);background:var(--bg);color:var(--text);font-size:.9rem;resize:vertical;line-height:1.5"></textarea>
      <div style="font-size:.72rem;color:var(--ts);margin:8px 0 14px">💡 O nome entra sempre — se não usar <strong style="color:var(--g)">{nome}</strong>, começa com "Oi [nome],". 🔗 Qualquer <strong>link</strong> que você colar (https://...) vira clicável e o CRM registra <strong>quem clicou</strong>.</div>

      <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:14px">
        <label style="display:flex;gap:6px;align-items:center;cursor:pointer;font-size:.85rem"><input type="radio" name="nl-quando" ${!_nlAgendar ? 'checked' : ''} onclick="_nlToggle(false)"> 📤 Enviar agora</label>
        <label style="display:flex;gap:6px;align-items:center;cursor:pointer;font-size:.85rem"><input type="radio" name="nl-quando" ${_nlAgendar ? 'checked' : ''} onclick="_nlToggle(true)"> 🗓️ Agendar</label>
        <input id="nl-data" type="datetime-local" ${_nlAgendar ? '' : 'style="display:none"'}
          style="padding:8px;border-radius:8px;border:1px solid var(--bdr);background:var(--bg);color:var(--text)">
      </div>

      <div id="nl-preview" style="display:none;background:var(--bg);border:1px solid var(--bdr);border-radius:9px;padding:12px;margin-bottom:12px;font-size:.85rem"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button onclick="_nlPreview()" style="background:var(--s3);border:1px solid var(--bdr);color:var(--text);padding:10px 16px;border-radius:9px;cursor:pointer">👁 Pré-visualizar</button>
        <button onclick="agendarEmail()" style="background:var(--g);color:#0b0b0d;border:none;font-weight:700;padding:10px 18px;border-radius:9px;cursor:pointer">${_nlAgendar ? '🗓️ Agendar e-mail' : '📤 Enviar agora'}</button>
      </div>
    </div>`;

  el.innerHTML = mailerlite + form + '<div id="nl-lista" style="color:var(--td);font-size:.85rem">Carregando agendamentos…</div>';
  _nlCarregarLista();
}

// Exporta os leads (com e-mail) em CSV separado por grupo, pronto p/ MailerLite
function exportMailerLite() {
  const grpLabel = { curso: 'Curso', mentoria: 'Mentoria', ebook: 'Ebook', outro: 'Outro' };
  const leads = (cachedLeads || []).filter(l => l.email && String(l.email).indexOf('@') > 0);
  if (!leads.length) { showToast('Nenhum lead com e-mail cadastrado'); return; }
  const rows = [['email', 'nome', 'grupo', 'nivel', 'whatsapp']];
  const vistos = {};
  leads.forEach(l => {
    const em = String(l.email).toLowerCase().trim();
    if (vistos[em]) return; vistos[em] = true;
    rows.push([em, String(l.nome || '').split(' ')[0], grpLabel[grupoProduto(l)] || 'Outro', l.nivelIdentificado || '', l.whatsapp || '']);
  });
  const csv = rows.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'leads-nerds-mailerlite.csv';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  showToast(`${rows.length - 1} leads exportados 📥`);
}

function _nlPick(k) { _nlSeg = k; renderNewsletter(); }
function _nlToggle(on) {
  _nlAgendar = on;
  const d = document.getElementById('nl-data');
  if (d) d.style.display = on ? '' : 'none';
  const btn = document.querySelector('#newsletter-content button[onclick="agendarEmail()"]');
  // re-render leve do botão via texto
  renderNewsletterKeep();
}
// mantém o que já foi digitado ao alternar agora/agendar
function renderNewsletterKeep() {
  const a = document.getElementById('nl-assunto')?.value || '';
  const c = document.getElementById('nl-corpo')?.value || '';
  const data = document.getElementById('nl-data')?.value || '';
  renderNewsletter();
  setTimeout(() => {
    if (document.getElementById('nl-assunto')) document.getElementById('nl-assunto').value = a;
    if (document.getElementById('nl-corpo')) document.getElementById('nl-corpo').value = c;
    if (document.getElementById('nl-data')) document.getElementById('nl-data').value = data;
  }, 0);
}

function _nlBodyTpl(body) { return /\{nome\}/i.test(body) ? body : ('Oi {nome},\n\n' + body); }
function _nlPreview() {
  const nome = 'Maria';
  const a = (document.getElementById('nl-assunto')?.value || '').trim();
  const c = (document.getElementById('nl-corpo')?.value || '').trim();
  if (!a && !c) { showToast('Escreva algo pra pré-visualizar'); return; }
  const box = document.getElementById('nl-preview');
  box.style.display = 'block';
  box.innerHTML = `<div style="color:var(--ts);font-size:.72rem;margin-bottom:6px">Prévia (exemplo "Maria"):</div>
    <div style="font-weight:700;margin-bottom:8px">${a.replace(/\{nome\}/gi, nome) || '(sem assunto)'}</div>
    <div style="line-height:1.55">${_nlBodyTpl(c).replace(/\{nome\}/gi, nome).replace(/\n/g, '<br>')}</div>`;
}

async function agendarEmail() {
  const assunto = (document.getElementById('nl-assunto')?.value || '').trim();
  const corpo   = (document.getElementById('nl-corpo')?.value || '').trim();
  if (!assunto) { showToast('Escreva o assunto'); return; }
  if (!corpo)   { showToast('Escreva o e-mail'); return; }
  let quando = '';
  if (_nlAgendar) {
    const v = document.getElementById('nl-data')?.value;
    if (!v) { showToast('Escolha a data do agendamento'); return; }
    quando = new Date(v).toISOString();
  }
  const eligible = crmScopedRecipients(cachedLeads || [],_nlSeg);
  const cnt = eligible.length;
  if (!cnt) { showToast('Nenhum destinatário com e-mail neste exercício.'); return; }
  const ano = crmYear;
  if (_nlAgendar && !crmInYear(quando,ano)) { showToast('Selecione uma data no exercício ativo.'); return; }
  if (_nlAgendar && new Date(quando).getTime() <= Date.now()) { showToast('Escolha uma data futura.'); return; }
  if (_nlAgendar) {
    // A versão antiga do backend enviava para todo o segmento, sem recorte anual.
    let compatible=false;
    try{const res=await fetch(CONFIG.SHEETS_URL+'?action=getCrmCapabilities',{redirect:'follow'});compatible=(await res.json()).newsletterScoped===true;}catch(_){}
    if(!compatible){showToast('Agendamento por exercício precisa da atualização do Apps Script. Nenhuma mensagem foi enviada.');return;}
  }
  if(ano!==crmYear) return;
  const quando_txt = _nlAgendar ? `agendar para ${new Date(quando).toLocaleString('pt-BR')}` : 'enviar AGORA';
  if (!confirm(`Confirmar: ${quando_txt} para ${cnt} destinatários do grupo "${_nlSeg}" — ${crmYearLabel()}?`)) return;
  const payload = _nlAgendar ? {action:'scheduleCampaignScoped',ano,segmento:_nlSeg,assunto,corpo,quando} : {action:'broadcast',sessionIds:eligible.map(l=>l.sessionId),subject:assunto,body:corpo,label:'Newsletter · '+_nlSeg+' · '+ano,total:cnt};
  try{
    await fetch(CONFIG.SHEETS_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)});
    showToast('Solicitação enviada. Confira o processamento no histórico; não reenvie sem verificar.');
    setTimeout(_nlCarregarLista,1500);
  }catch(_){showToast('Envio não confirmado. Confira o histórico antes de tentar novamente.');}

}

async function _nlCarregarLista() {
  const el = document.getElementById('nl-lista');
  if (!el) return;
  el.innerHTML = 'Carregando métricas…';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let agend = [], camps = [];
  try { agend = await (await fetch(CONFIG.SHEETS_URL + '?action=getAgendamentos', { redirect: 'follow' })).json(); } catch (_) {}
  try { camps = await (await fetch(CONFIG.SHEETS_URL + '?action=getCampanhas', { redirect: 'follow' })).json(); } catch (_) {}
  agend = (Array.isArray(agend) ? agend : []).filter(a=>crmInYear(a.quando||a.criadaEm));
  camps = (Array.isArray(camps) ? camps : []).filter(c=>crmInYear(c.data));

  const pend = agend.filter(a => a.status === 'pendente');
  let html = '';

  // ── Agendados (pendentes) ──
  if (pend.length) {
    html += `<div style="font-weight:800;margin:6px 0 10px">⏳ Agendados</div>` + pend.map(a => `
      <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:10px;padding:11px;margin-bottom:8px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
        <div style="min-width:0">
          <div style="font-weight:700">${esc(a.assunto) || '(sem assunto)'}</div>
          <div style="font-size:.74rem;color:var(--ts)">🏷 ${esc(a.segmento)} · 🗓️ ${a.quando ? new Date(a.quando).toLocaleString('pt-BR') : '—'} · <span style="color:var(--yellow);font-weight:700">⏳ Pendente</span></div>
        </div>
        <button onclick="excluirAgendamento('${a.id}')" style="background:none;border:1px solid var(--bdr);color:var(--red);border-radius:7px;padding:5px 10px;cursor:pointer;font-size:.75rem">✕ Cancelar</button>
      </div>`).join('');
  }

  // ── Enviados (com métricas: recebidos · abriram · clicaram) ──
  html += `<div style="font-weight:800;margin:16px 0 10px">📊 Enviados — desempenho de cada e-mail</div>`;
  if (!camps.length) {
    html += '<div style="color:var(--td);padding:8px">Nenhum e-mail enviado ainda.</div>';
  } else {
    const chip = (emoji, val, sub, cor) => `<div style="flex:1;min-width:96px;text-align:center;background:var(--bg);border:1px solid var(--bdr);border-radius:8px;padding:7px 4px">
      <div style="font-size:1.05rem;font-weight:800;color:${cor || 'var(--text)'}">${emoji} ${val}</div>
      <div style="font-size:.64rem;color:var(--td);text-transform:uppercase">${sub}</div></div>`;
    html += camps.map(c => {
      const env = c.enviados || 0, ab = c.aberturas || 0, cl = c.cliques || 0;
      const tAb = env ? Math.round(ab / env * 100) : 0;
      const tCl = env ? Math.round(cl / env * 100) : 0;
      return `<div style="background:var(--s1);border:1px solid var(--bdr);border-radius:12px;padding:13px;margin-bottom:10px">
        <div style="font-weight:700">${esc(c.assunto) || '(sem assunto)'}</div>
        <div style="font-size:.72rem;color:var(--ts);margin:2px 0 10px">🗓️ ${c.data ? new Date(c.data).toLocaleString('pt-BR') : '—'}${c.grupo ? ' · 🏷 ' + esc(c.grupo) : ''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${chip('📬', env, 'receberam')}
          ${chip('👀', ab + (env ? ' · ' + tAb + '%' : ''), 'abriram', 'var(--g)')}
          ${chip('🖱', cl + (env ? ' · ' + tCl + '%' : ''), 'clicaram', 'var(--blue)')}
        </div>
        ${c.id ? `<button onclick="verCampanhaLeads('${c.id}', ${JSON.stringify(esc(c.assunto || ''))})" style="margin-top:9px;background:var(--s3);border:1px solid var(--bdr);color:var(--text);border-radius:7px;padding:5px 10px;cursor:pointer;font-size:.73rem">👁 Ver quem abriu / clicou</button>` : ''}
      </div>`;
    }).join('');
  }
  el.innerHTML = html;
}

function excluirAgendamento(id) {
  if (!confirm('Cancelar este agendamento?')) return;
  fetch(CONFIG.SHEETS_URL, {
    method: 'POST', mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ action: 'deleteAgendamento', id }),
  }).catch(() => {});
  showToast('Agendamento cancelado');
  setTimeout(_nlCarregarLista, 1200);
}
