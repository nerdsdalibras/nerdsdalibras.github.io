/* Escola da Libras — opt-in opcional, sem impedir o checkout.
   A opção só aparece quando o próprio servidor anuncia suporte ao registro. */
(function () {
  'use strict';
  var version = 'escola-wa-2027-01';
  var copy = 'Quero receber pelo WhatsApp da Escola da Libras (Nerds da Libras) ajuda com minha inscrição, informações e ofertas do curso. Posso cancelar a qualquer momento.';
  var endpoint = 'https://script.google.com/macros/s/AKfycbwqhWSh4zCh0SjWzoypQTMRK4OD8UzSrazCdQpsBZ9bt2y-IrLA5-G4qQ27eJCIhs38/exec';
  var capabilities = null;
  function supported() {
    if (!capabilities) capabilities = fetch(endpoint + '?action=capabilities', {redirect:'follow',cache:'no-store',credentials:'omit'})
      .then(function(r){return r.ok ? r.json() : {};})
      .then(function(d){return d.ok === true && d.whatsappConsentVersion === version;})
      .catch(function(){return false;});
    return capabilities;
  }
  function mount(id) {
    var target = document.getElementById(id);
    if (!target || target.dataset.mounted) return Promise.resolve(false);
    target.dataset.mounted = '1';
    target.hidden = true;
    return supported().then(function(ok){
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
  function record(id, source, phone, session) {
    var target = document.getElementById(id);
    var input = target && !target.hidden && target.querySelector('[data-wa-consent]');
    if (!input || !phone) return Promise.resolve(false);
    var params = new URLSearchParams({action:'recordConsent',phone:phone,choice:input.checked?'yes':'no',source:source,version:version,session:session||''});
    try {
      return fetch(endpoint, {method:'POST',body:params,redirect:'follow',keepalive:true,credentials:'omit'})
        .then(function(res){return res.ok ? res.json() : {};})
        .then(function(res){return res.ok===true;}).catch(function(){return false;});
    } catch (_) { return Promise.resolve(false); }
  }
  window.NDLWaConsent={mount:mount,record:record,supported:supported};
})();
