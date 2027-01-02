/* liga os textos das cenas a rolagem */
(function(){
var calmo=matchMedia('(prefers-reduced-motion:reduce)').matches,cab=document.querySelector('header');
var passos=[].map.call(document.querySelectorAll('[data-passos]'),function(c){return{c:c,li:c.querySelectorAll('.passos li'),i:c.querySelectorAll('.conta i')}});
var tres=[].slice.call(document.querySelectorAll('[data-3d],[data-sobe]')),fim=document.querySelector('.final'),pend=false;
function topo(el){var y=0;while(el){y+=el.offsetTop;el=el.offsetParent}return y}
function passa(){pend=false;var vh=innerHeight,y=scrollY;cab.classList.toggle('cheio',y>vh*.9);
 passos.forEach(function(o){var r=o.c.getBoundingClientRect(),p=Math.min(1,Math.max(0,-r.top/(r.height-vh))),n=o.li.length,a=Math.min(n-1,Math.floor(p*n*.999));
  o.li.forEach(function(l,i){l.classList.toggle('on',i===a);l.classList.toggle('foi',i<a)});o.i.forEach(function(l,i){l.classList.toggle('on',i<=a)})});
 if(!calmo)tres.forEach(function(e){var t=topo(e)-y;if(t>vh*1.6||t<-vh*1.5)return;var p=Math.min(1,Math.max(0,(vh*1.02-t)/(vh*.62)));e.style.setProperty('--p',(1-Math.pow(1-p,2)).toFixed(3))});
 var f=fim.getBoundingClientRect();fim.style.setProperty('--p',Math.min(1,Math.max(0,(vh*.25-f.top)/(vh*.6))).toFixed(3))}
function pede(){if(!pend){pend=true;requestAnimationFrame(passa)}}
addEventListener('scroll',pede,{passive:true});addEventListener('resize',pede);addEventListener('load',pede);passa();
var hb=document.querySelector('.hamb'),nl=document.getElementById('navlinks');
hb.addEventListener('click',function(){hb.setAttribute('aria-expanded',nl.classList.toggle('open'))});
nl.addEventListener('click',function(){hb.setAttribute('aria-expanded','false')});
document.querySelectorAll('.faq-q').forEach(function(q){q.setAttribute('aria-expanded','false');q.addEventListener('click',function(){q.setAttribute('aria-expanded',q.parentNode.classList.contains('open'))})});
})();
