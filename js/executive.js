/* ═══════════════════════════════════════════
   DASHBOARD EXECUTIVO — situação da empresa num relance
   Bloco Hoje + Bloco Período + Eficiência (CAC, LTV, ROAS, LTV/CAC, ROI).
   Usa: leads (cachedLeads), livro de vendas (getVendas), produtos
   (getProdutos → custo) e campanhas (getCampMkt → investimento).
═══════════════════════════════════════════ */

let _execPeriodo = 'ano';
function setExecPeriodo(k) { _execPeriodo = k; renderExecutive(); }
function _brlE(n) { return crmMoney(n); }
function _rangePeriodo(key) {
  const now=new Date();
  const dateKey=d=>new Intl.DateTimeFormat('en-CA',{timeZone:CRM_TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  const actualYear=crmYearOf(now);
  const endYear=crmYear===2026 ? 2026 : crmYear;
  const yearStart=crmYear===2026 ? -Infinity : new Date(`${endYear}-01-01T00:00:00-03:00`).getTime();
  const yearEnd=new Date(`${endYear+1}-01-01T00:00:00-03:00`).getTime()-1;
  if(actualYear<endYear)return {start:yearStart,end:yearEnd};
  const end=Math.min(now.getTime(),yearEnd);
  if(key==='ano')return {start:yearStart,end};
  const anchor=new Date(end);
  const iso=dateKey(anchor);let start=new Date(iso+'T00:00:00-03:00');
  if(key==='mes') start=new Date(iso.slice(0,7)+'-01T00:00:00-03:00');
  else if(key==='7d'||key==='30d')start=new Date(start.getTime()-(key==='7d'?6:29)*86400000);
  return {start:Math.max(yearStart,start.getTime()),end};
}
function crmInRange(v,r){const t=v?new Date(v).getTime():NaN;return Number.isFinite(t)&&t>=r.start&&t<=r.end;}
function crmDashboardMetrics(leads,sales,camps,prods,range){
  const ls=leads.filter(l=>crmInRange(l.createdAt||l.Data,range));
  const vs=sales.filter(v=>crmInRange(v.data,range));
  const revenue=vs.reduce((s,v)=>s+(Number(v.valor)||0),0);
  const buyers=new Set(vs.map(crmClientKey).filter(Boolean));
  const conversion=ls.length?ls.filter(l=>_comprou(l)&&crmInRange(l.ultimaCompraEm||l.createdAt,range)).length/ls.length:0;
  const stages=ETAPAS.map(e=>({...e,count:ls.filter(l=>getEtapa(l)===e.key).length}));
  const pending=leads.filter(l=>!['ganha','perdida'].includes(getEtapa(l))&&!['reembolso','chargeback'].includes(l.status));
  const due=pending.filter(l=>l.agenda?.dt&&new Date(l.agenda.dt).getTime()<=Date.now());
  const hot=pending.filter(l=>['quente','muito_quente'].includes(getTemperatura(l))||isCarrinhoAbandonado(l));
  const priorities=pending.filter(l=>due.includes(l)||hot.includes(l)||!l.contatadoEm).sort((a,b)=>{
    const score=l=> (due.includes(l)?100:0)+(isCartaoRecusado(l)?50:0)+(isCarrinhoAbandonado(l)?25:0)+(hot.includes(l)?10:0)+(!l.contatadoEm?5:0);
    return score(b)-score(a)||new Date(b.createdAt||0)-new Date(a.createdAt||0);
  });
  const byProduct=prods.reduce((acc,p)=>{acc[p.grupo]=Number(p.custo)||0;return acc;},{});
  const investment=camps.reduce((sum,c)=>sum+(Number(c.investimento)||0),0);
  const totalRevenue=sales.reduce((sum,v)=>sum+(Number(v.valor)||0),0);
  const cost=sales.reduce((sum,v)=>sum+(byProduct[String(v.produto||'').toLowerCase()]||0),0);
  const totalBuyers=new Set(sales.map(crmClientKey).filter(Boolean)).size;
  const channels={};ls.forEach(l=>{const k=String(l.utmSource||l.origem||'Não informado').trim();channels[k]=(channels[k]||0)+1;});
  return {ls,vs,revenue,buyers:buyers.size,conversion,stages,pending,due,hot,priorities,investment,totalRevenue,cost,totalBuyers,channels};
}
async function renderExecutive(){
  const el=document.getElementById('exec-content');if(!el)return;
  const year=crmYear, leads=cachedLeads||[];
  const vendas=await _getVendas();if(year!==crmYear||currentPage!=='dashboard')return;
  const m=crmDashboardMetrics(leads,vendas,getCampMkt(),getProdutos(),_rangePeriodo(_execPeriodo));
  const today=new Intl.DateTimeFormat('pt-BR',{timeZone:CRM_TZ,weekday:'long',day:'numeric',month:'long'}).format(new Date());
  const tile=(label,value,sub,icon,accent='')=>`<article class="crm-kpi ${accent}"><span class="crm-kpi-icon" aria-hidden="true">${icon}</span><div class="crm-kpi-label">${label}</div><strong>${value}</strong><small>${sub}</small></article>`;
  const pct=n=>(n*100).toFixed(1).replace('.',',')+'%';
  const stepBars=m.stages.map(s=>`<div class="crm-stage-row"><span>${crmEscape(s.label)}</span><div class="crm-track"><i style="width:${m.ls.length?100*s.count/m.ls.length:0}%;background:${s.color}"></i></div><b>${s.count}</b></div>`).join('');
  const channelList=Object.entries(m.channels).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const priority=m.priorities.slice(0,6).map((l,i)=>{
    const reason=m.due.includes(l)?'Retorno vencido':isCartaoRecusado(l)?'Pagamento recusado':isCarrinhoAbandonado(l)?'Checkout pendente':m.hot.includes(l)?'Lead quente':'Primeiro contato';
    return `<button type="button" class="crm-task" data-task-index="${i}"><span class="crm-avatar">${crmEscape(String(l.nome||'?').trim().slice(0,1).toUpperCase())}</span><span class="crm-task-main"><b>${crmEscape(l.nome||'Sem nome')}</b><small>${crmEscape(l.origem||l.utmSource||'Origem não informada')}</small></span><span class="crm-task-reason">${reason}</span><span aria-hidden="true">›</span></button>`;
  }).join('');
  const profit=m.totalRevenue-m.cost-m.investment;
  el.innerHTML=`
  <div class="crm-hero"><div><div class="crm-kicker"><span></span> ${crmEscape(crmYearLabel())} · ESCOLA DA LIBRAS</div><h1>Seu comercial,<br><em>em um só lugar.</em></h1><p>${crmEscape(today)} · ${year===2026?'Consulta histórica preservada':'Acompanhe os contatos, priorize o atendimento e acompanhe as vendas.'}</p></div><div class="crm-hero-actions"><button class="crm-primary" onclick="setPage('leads')">Ver leads <span>↗</span></button><button class="crm-secondary" onclick="setPage('pipeline')">Abrir funil</button></div></div>
  ${crmLeadConnection!=='ok'||crmSalesConnection!=='ok'?'<div role="status" class="crm-data-warning">⚠️ Fonte de dados indisponível ou parcial. Os valores abaixo são provisórios, não representam confirmação de ausência de vendas ou leads. Tente atualizar.</div>':''}
  <div class="crm-section-head"><div><h3>Desempenho</h3><p>Leads por data de entrada · vendas pelo livro de vendas.</p></div><div class="crm-tabs" role="group" aria-label="Período">${[['ano','Ano'],['mes','Mês'],['30d','30 dias'],['7d','7 dias'],['hoje','Hoje']].map(([k,v])=>`<button class="${_execPeriodo===k?'active':''}" aria-pressed="${_execPeriodo===k}" onclick="setExecPeriodo('${k}')">${v}</button>`).join('')}</div></div>
  <div class="crm-kpis">${tile('Leads captados',crmLeadConnection==='ok'?m.ls.length:'—','Novos contatos','◈')}${tile('Vendas confirmadas',crmSalesConnection==='ok'?m.vs.length:'—',`${m.buyers} clientes no período`,'✓')}${tile('Receita confirmada',crmSalesConnection==='ok'?crmMoney(m.revenue):'—','Livro de vendas','R$','crm-accent')}${tile('Ticket médio',crmMoney(m.vs.length?m.revenue/m.vs.length:0),'Receita ÷ vendas','↗')}</div>
  <div class="crm-dashboard-grid"><section class="crm-card"><div class="crm-card-head"><div><h3>Próximas ações</h3><p>Prioridade por retorno, checkout e oportunidade.</p></div><span class="crm-chip">${m.priorities.length} pendentes</span></div><div class="crm-action-counts"><div><b>${m.due.length}</b><small>Retornos vencidos</small></div><div><b>${m.hot.length}</b><small>Leads quentes</small></div><div><b>${m.pending.length}</b><small>Negociações abertas</small></div></div>${priority||'<div class="crm-empty"><span>✓</span><b>Nenhuma ação pendente</b><small>Quando os primeiros leads chegarem, as prioridades aparecem aqui.</small></div>'}<button class="crm-link" onclick="setPage('leads')">Gerenciar contatos →</button></section>
  <section class="crm-card"><div class="crm-card-head"><div><h3>Funil de vendas</h3><p>Distribuição atual dos leads captados no período.</p></div></div><div class="crm-stages">${stepBars}</div><div class="crm-conversion"><span>Conversão da coorte</span><strong>${pct(m.conversion)}</strong></div><button class="crm-link" onclick="setPage('pipeline')">Ver pipeline completo →</button></section></div>
  <div class="crm-dashboard-grid crm-bottom-grid"><section class="crm-card"><div class="crm-card-head"><div><h3>Origem dos leads</h3><p>Saiba quais canais trazem contatos.</p></div></div>${channelList.length?channelList.map(([name,n])=>`<div class="crm-stage-row"><span>${crmEscape(name)}</span><div class="crm-track"><i style="width:${m.ls.length?100*n/m.ls.length:0}%"></i></div><b>${n}</b></div>`).join(''):'<div class="crm-empty compact"><b>Sem dados de aquisição</b><small>A origem aparecerá assim que os formulários captarem leads.</small></div>'}<button class="crm-link" onclick="setPage('analytics')">Todos os indicadores →</button></section>
  <section class="crm-card"><div class="crm-card-head"><div><h3>Resultado do exercício</h3><p>Receita real; custos e marketing conforme cadastro.</p></div></div><dl class="crm-finance"><div><dt>Receita total</dt><dd>${crmSalesConnection==='ok'?crmMoney(m.totalRevenue):'—'}</dd></div><div><dt>Custos cadastrados</dt><dd>${crmMoney(m.cost)}</dd></div><div><dt>Investimento em marketing</dt><dd>${crmMoney(m.investment)}</dd></div><div class="crm-finance-total"><dt>Resultado estimado</dt><dd>${crmSalesConnection==='ok'?crmMoney(profit):'—'}</dd></div><div><dt>CAC</dt><dd>${m.investment&&m.totalBuyers?crmMoney(m.investment/m.totalBuyers):'—'}</dd></div><div><dt>ROAS</dt><dd>${m.investment?(m.totalRevenue/m.investment).toFixed(2)+'×':'—'}</dd></div></dl><button class="crm-link" onclick="setPage('campaigns')">Gerenciar investimentos →</button></section></div>
  <div class="crm-ai-row"><button class="crm-secondary" onclick="analisarComIA()">✧ Analisar com IA</button><span>Diagnóstico a partir dos dados do exercício selecionado.</span></div><div id="ai-analysis" class="crm-card" style="display:none"></div>
  <p class="crm-footnote">Os registros anteriores permanecem no histórico. Produtos, links de checkout, formulários, iscas e integrações são compartilhados entre exercícios. Métricas de receita não são estimadas a partir de mensagens ou cliques.</p>`;
  el.querySelectorAll('[data-task-index]').forEach(b=>b.addEventListener('click',()=>{const lead=m.priorities[Number(b.dataset.taskIndex)];if(lead?.sessionId)openLead(lead.sessionId);}));
}

/* ── Análise com IA (Claude, via Apps Script) ── */
function _mdToHtml(t) {
  return String(t || '')
    .replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^### (.+)$/gm, '<div style="font-weight:800;margin:10px 0 4px">$1</div>')
    .replace(/\n/g, '<br>');
}

// Monta um resumo compacto das métricas para a IA analisar
async function _resumoParaIA() {
  const leads  = cachedLeads || [];
  const vendas = await _getVendas();
  const camps  = (typeof getCampMkt === 'function') ? getCampMkt() : [];
  const prods  = (typeof getProdutos === 'function') ? getProdutos() : [];
  const custoDe = {}; prods.forEach(p => custoDe[p.grupo] = Number(p.custo) || 0);
  const investido = camps.reduce((s, c) => s + (Number(c.investimento) || 0), 0);

  let receita = 0, custo = 0; const cli = {};
  vendas.forEach(v => { receita += Number(v.valor) || 0; custo += (custoDe[String(v.produto || '').toLowerCase()] || 0); const k = v.sessionId || v.email; if (k) cli[k] = true; });
  const clientes = Object.keys(cli).length || vendas.length;
  const margem = receita - custo;

  const _tv = v => v === true || String(v).toLowerCase() === 'true';
  const funil = {
    leads: leads.length,
    iniciouQuiz: leads.filter(l => _tv(l.iniciouQuiz)).length,
    concluiuQuiz: leads.filter(l => _tv(l.concluiuQuiz)).length,
    checkout: leads.filter(l => l.clicouCheckout || l.checkoutEm || l.clicouOferta).length,
    comprou: leads.filter(_comprou).length,
  };

  const ck = s => (typeof _canalKey === 'function') ? _canalKey(s) : String(s || 'direto');
  const invC = {}; camps.forEach(c => { const k = ck(c.canal); invC[k] = (invC[k] || 0) + (Number(c.investimento) || 0); });
  const chan = {};
  leads.forEach(l => {
    const k = ck(l.utmSource || String(l.firstTouch || '').split(' ')[0]);
    if (!chan[k]) chan[k] = { leads: 0, clientes: 0, receita: 0 };
    chan[k].leads++;
    if (_comprou(l)) { chan[k].clientes++; chan[k].receita += parseFloat(String(l.valorPago || '').replace(',', '.')) || 0; }
  });
  const canais = Object.keys(chan).slice(0, 6).map(k => {
    const c = chan[k], inv = invC[k] || 0;
    return { canal: k, leads: c.leads, clientes: c.clientes, receita: Math.round(c.receita), cac: (inv && c.clientes) ? Math.round(inv / c.clientes) : null, roas: inv ? +(c.receita / inv).toFixed(2) : null };
  });
  const campanhas = camps.slice(0, 6).map(c => {
    const m = _metricasCampanha(c, leads);
    return { nome: c.nome, canal: c.canal, investido: m.inv, leads: m.leads, vendas: m.vendas, receita: Math.round(m.receita), cac: Math.round(m.cac), roas: +m.roas.toFixed(2) };
  });

  return {
    totais: {
      leads: leads.length, clientes, receita: Math.round(receita), investido: Math.round(investido),
      margem: Math.round(margem), lucro: Math.round(margem - investido),
      cac: clientes ? Math.round(investido / clientes) : null,
      ltv: clientes ? Math.round(margem / clientes) : null,
      roas: investido ? +(receita / investido).toFixed(2) : null,
    },
    funil, canais, campanhas,
  };
}

async function analisarComIA() {
  const box = document.getElementById('ai-analysis');
  if (!box) return;
  box.style.display = 'block';
  box.innerHTML = '🧠 Analisando seus números com IA…';
  try {
    const resumo = await _resumoParaIA();
    const r = await fetch(CONFIG.SHEETS_URL + '?action=aiAnalyze&data=' + encodeURIComponent(JSON.stringify(resumo)), { redirect: 'follow' });
    const j = await r.json();
    if (j.error) {
      box.innerHTML = `<div style="color:var(--red)">⚠️ ${_mdToHtml(j.error)}</div>`;
    } else if (j.text) {
      box.innerHTML = `<div style="font-weight:800;margin-bottom:8px">🧠 Diagnóstico da IA</div>${_mdToHtml(j.text)}`;
    } else if (Object.prototype.hasOwnProperty.call(j, 'text')) {
      // A função rodou, mas a IA voltou vazia (sobrecarga momentânea) → é só tentar de novo
      box.innerHTML = `<div style="color:var(--orange);line-height:1.6">⚠️ A IA respondeu vazio (sobrecarga momentânea). É só clicar em <strong>"🧠 Analisar com IA"</strong> de novo em alguns segundos. 🔄</div>`;
    } else {
      box.innerHTML = `<div style="color:var(--orange);line-height:1.6">⚠️ <strong>A IA não retornou análise.</strong><br>
        Provável causa: o <strong>Apps Script ainda não foi republicado</strong> com a função <code>aiAnalyze</code>.<br>
        Vá em <strong>Implantar → Gerenciar implantações → ✏️ → Nova versão → Implantar</strong> e tente de novo.<br>
        <span style="color:var(--td);font-size:.75rem">Resposta recebida: ${_mdToHtml(JSON.stringify(j).slice(0, 200))}</span></div>`;
    }
  } catch (e) {
    box.innerHTML = `<div style="color:var(--red)">Não consegui chamar a IA. Republicou o Apps Script e cadastrou a chave? (${e})</div>`;
  }
}
