/* Competência comercial: a operação começa em 2027 sem apagar o histórico.
   A competência usa o fuso de Brasília, nunca a data de última edição. */
const CRM_TZ = 'America/Sao_Paulo';
const CRM_START_YEAR = 2027;
function crmYearOf(value) {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(value + 'T12:00:00-03:00');
    return Number.isFinite(d.getTime()) ? +value.slice(0,4) : null;
  }
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? Number(new Intl.DateTimeFormat('pt-BR', {year:'numeric',timeZone:CRM_TZ}).format(d)) : null;
}
let crmYear = Math.max(CRM_START_YEAR, crmYearOf(new Date()));
const crmYearLabel = () => crmYear === 2026 ? 'Histórico até 2026' : String(crmYear);
function crmInYear(value, year = crmYear) {
  const y = crmYearOf(value);
  return year === 2026 ? y !== null && y <= 2026 : y === year;
}
function crmFilterLeads(rows, year = crmYear) {
  return (Array.isArray(rows) ? rows : []).filter(l => crmInYear(l.createdAt || l.Data, year));
}
function crmFilterSales(rows, year = crmYear) {
  return (Array.isArray(rows) ? rows : []).filter(v => crmInYear(v.data, year));
}
function crmCampaignKey(year = crmYear){ return year === 2026 ? 'camp_mkt' : 'camp_mkt_' + year; }
function crmEscape(s) {return String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function crmMoney(n){return (Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
function crmBool(v){return v===true || String(v).toLowerCase()==='true';}
function crmClientKey(v){return String(v.email||'').trim().toLowerCase() || String(v.telefone||'').replace(/\D/g,'') || String(v.sessionId||'').trim();}
function crmDateTime(v){const d=new Date(v);return v&&Number.isFinite(d.getTime()) ? d.toLocaleString('pt-BR',{timeZone:CRM_TZ,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';}
function crmInitPeriod(){
  const select=document.getElementById('crm-year'); if(!select) return;
  const end=Math.max(2027,crmYearOf(new Date()));
  select.innerHTML=Array.from({length:end-2026},(_,i)=>end-i).map(y=>`<option value="${y}">${y}</option>`).join('')+'<option value="2026">Histórico até 2026</option>';
  select.value=String(crmYear);
}
async function crmChangeYear(value){
  const year=Number(value); if(!Number.isInteger(year)||year<2026||year>Math.max(2027,crmYearOf(new Date())))return;
  // Limpa seleção e contexto de edição para nunca enviar/editar leads de outro período por engano.
  if(typeof closePainel==='function') closePainel();
  currentLead=null; selectedLeads.clear(); filtroAtivo='todos'; tagFilter=null;
  if(typeof afiliadoAtivo!=='undefined') afiliadoAtivo=null;
  if(typeof renderBulkBar==='function') renderBulkBar();
  document.getElementById('search-input').value='';
  crmYear=year; cachedLeads=null; lastFetch=0;
  if(typeof _vendasCache!=='undefined')_vendasCache=null;
  await renderDashboard(true);
  if(['newsletter','iscas'].includes(currentPage))setPage(currentPage);
}
function crmScopedRecipients(leads,segment){
  const seen=new Set();return crmFilterLeads(leads).filter(l=>{
    const e=String(l.email||'').trim().toLowerCase();
    if(!l.sessionId||!e.includes('@')||seen.has(e)||l.optOut===true||String(l.optOut).toLowerCase()==='true'||l.descadastrado===true)return false;
    if(segment!=='todos'&&grupoProduto(l)!==segment)return false;
    seen.add(e);return true;
  });
}
