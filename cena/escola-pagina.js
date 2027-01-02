/* menu e duvidas. Sem isto a pagina continua legivel. */
(function(){
var hb=document.querySelector('.hamb'),nl=document.getElementById('navlinks');
function fecha(){nl.classList.remove('open');hb.setAttribute('aria-expanded','false')}
hb.addEventListener('click',function(){hb.setAttribute('aria-expanded',String(nl.classList.toggle('open')))});
nl.addEventListener('click',function(e){if(e.target.closest('a'))fecha()});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(nl.classList.contains('open')){fecha();hb.focus()}var o=document.querySelector('.lead-overlay.open');if(o)document.getElementById('leadClose').click()});
document.querySelectorAll('.faq-q').forEach(function(q){q.setAttribute('aria-expanded','false');q.addEventListener('click',function(){q.setAttribute('aria-expanded',String(q.closest('.faq-item').classList.contains('open')))})});
})();
