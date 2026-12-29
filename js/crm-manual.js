/* Cadastro manual de contatos do WhatsApp e outros canais. Nunca envia mensagens. */
function crmNewLead(){
  if(crmYear!==crmYearOf(new Date()) && !(crmYear===2026 && crmYearOf(new Date())<=2026)){showToast('Para cadastrar um lead, selecione o exercício atual.');return;}
  if(document.getElementById('crm-manual-modal'))return;
  const dialog=document.createElement('dialog');dialog.id='crm-manual-modal';dialog.className='crm-manual-dialog';
  dialog.innerHTML=`<form id="crm-manual-form"><header><div><h2>Novo lead</h2><p>Registre um contato recebido por WhatsApp ou outro canal.</p></div><button type="button" class="crm-secondary" id="crm-manual-close" aria-label="Fechar">✕</button></header>
  <label>Nome completo<input name="nome" required maxlength="120" autocomplete="off" placeholder="Ex.: Maria Silva"></label>
  <div class="crm-manual-grid"><label>WhatsApp (DDD + número)<input name="whatsapp" inputmode="tel" maxlength="25" placeholder="(34) 99999-0000"></label><label>E-mail<input name="email" type="email" maxlength="160" placeholder="nome@exemplo.com"></label></div>
  <div class="crm-manual-grid"><label>Produto de interesse<select name="oferta"><option value="curso">Curso Escola da Libras</option><option value="mentoria">Mentoria</option><option value="ebook">Ebook</option><option value="outro">Ainda não definido</option></select></label><label>Origem<select name="origem"><option>WhatsApp</option><option>Google Ads</option><option>Instagram</option><option>Indicação</option><option>Outro</option></select></label></div>
  <label>Observação<textarea name="observacoes" maxlength="600" rows="3" placeholder="Interesse, próxima ação…"></textarea></label><p id="crm-manual-status" aria-live="polite"></p><footer><button class="crm-secondary" type="button" id="crm-manual-cancel">Cancelar</button><button class="crm-primary" type="submit">Cadastrar lead</button></footer></form>`;
  document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());
  for(const id of ['crm-manual-close','crm-manual-cancel'])dialog.querySelector('#'+id).addEventListener('click',()=>dialog.close());
  dialog.querySelector('form').addEventListener('submit',e=>{e.preventDefault();crmSaveManualLead(dialog,e.currentTarget);});dialog.showModal();
}
async function crmSaveManualLead(dialog,form){
  const status=dialog.querySelector('#crm-manual-status'),btn=form.querySelector('[type=submit]'),d=Object.fromEntries(new FormData(form)),clean=String(d.whatsapp||'').replace(/\D/g,'');
  const phone=clean?normalizePhone(clean):null,email=String(d.email||'').trim().toLowerCase(),name=String(d.nome||'').trim();
  if(/[<>\u0000-\u001f]/.test(name)||/[<>]/.test(String(d.observacoes||''))){status.textContent='Use texto simples, sem tags HTML.';return;}
  if(!name||(!phone&&!email)||clean&&!phone){status.textContent='Informe o nome e um WhatsApp válido ou e-mail.';return;}
  if(crmYear!==crmYearOf(new Date())&&crmYear!==2026){status.textContent='Exercício diferente da data atual.';return;}
  btn.disabled=true;status.textContent='Verificando duplicidade na base…';
  const sid='manual-'+(crypto.randomUUID ? crypto.randomUUID() : Date.now()+'-'+Math.random().toString(36).slice(2));
  try{
    const all=await fetchLeads();if(crmLeadConnection!=='ok')throw Error('Não foi possível confirmar a base na nuvem.');
    const digits=v=>String(v||'').replace(/\D/g,'');
    const existing=all.find(l=>(phone&&digits(l.whatsapp).slice(-9)===digits(phone).slice(-9))||(email&&String(l.email||'').trim().toLowerCase()===email));
    if(existing){status.textContent='Este contato já está cadastrado; confira o histórico antes de duplicar.';return;}
    const payload={sessionId:sid,nome:name,whatsapp:phone||'',email,origem:d.origem,oferta:d.oferta,observacoes:String(d.observacoes||'').trim(),status:'novo',etapa:'novo',createdAt:new Date().toISOString()};
    await fetch(CONFIG.SHEETS_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)});
    status.textContent='Conferindo gravação…';
    const after=await fetchLeads();if(crmLeadConnection==='ok'&&after.some(l=>l.sessionId===sid)){dialog.close();await renderDashboard(true);showToast('Lead cadastrado e confirmado.');return;}
    status.textContent='Gravação ainda não confirmada. Atualize e pesquise pelo contato antes de tentar novamente.';btn.hidden=true;
  }catch(e){status.textContent='Cadastro não confirmado. '+e.message;}finally{btn.disabled=false;}
}
