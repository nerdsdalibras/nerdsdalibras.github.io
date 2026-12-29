/* Escola da Libras — opt-in opcional, sem impedir o checkout.
   A opção só aparece quando o próprio servidor anuncia suporte ao registro. */
(function () {
  'use strict';
  var version = 'escola-wa-2027-01';
  var copy = 'Quero receber pelo WhatsApp da Escola da Libras (Nerds da Libras) ajuda com minha inscrição, informações e ofertas do curso. Posso cancelar a qualquer momento.';
  var capabilities = Object.create(null);
  function supported(endpoint) {
    if (!endpoint) return Promise.resolve(false);
    if (!capabilities[endpoint]) capabilities[endpoint] = fetch(endpoint + '?action=getCrmCapabilities', {redirect:'follow',cache:'no-store'})
      .then(function(r){return r.ok ? r.json() : {};})
      .then(function(d){return d.whatsappConsentVersion === version;})
      .catch(function(){return false;});
    return capabilities[endpoint];
  }
  function mount(id, endpoint) {
    var target = document.getElementById(id);
    if (!target || target.dataset.mounted) return Promise.resolve(false);
    target.dataset.mounted = '1';
    target.hidden = true;
    return supported(endpoint).then(function(ok){
      if(!ok) return false;
      var label = document.createElement('label');
      label.style.cssText = 'display:flex;align-items:flex-start;gap:9px;font-size:.83rem;line-height:1.45;text-align:left;cursor:pointer;';
      var input = document.createElement('input');
      input.type = 'checkbox'; input.defaultChecked = false; input.checked = false;
      input.style.cssText = 'width:18px;height:18px;flex:0 0 18px;margin:2px 0 0;padding:0;accent-color:#16a34a;appearance:auto;';
      input.setAttribute('data-wa-consent','true');
      var span = document.createElement('span'); span.textContent = copy;
      label.append(input,span);
      var note = document.createElement('div');
      note.style.cssText = 'font-size:.76rem;line-height:1.4;margin:5px 0 4px 27px;opacity:.85;';
      note.append('Opcional. A compra continua disponível sem marcar. ');
      var link = document.createElement('a');
      link.href='/politica-de-privacidade/'; link.target='_blank'; link.rel='noopener'; link.textContent='Privacidade';
      link.style.cssText='color:inherit;text-decoration:underline;';
      note.append(link);
      target.append(label,note); target.hidden=false;
      return true;
    });
  }
  function fields(id, source) {
    var target = document.getElementById(id);
    var input = target && !target.hidden && target.querySelector('[data-wa-consent]');
    return input ? {waConsentChoice:input.checked?'yes':'no',waConsentVersion:version,waConsentSource:source} : {};
  }
  function query(id, source) {
    var obj=fields(id,source);
    return Object.keys(obj).map(function(k){return '&'+encodeURIComponent(k)+'='+encodeURIComponent(obj[k]);}).join('');
  }
  window.NDLWaConsent={mount:mount,fields:fields,query:query,supported:supported};
})();
