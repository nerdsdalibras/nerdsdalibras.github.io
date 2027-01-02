/* Escola da Libras: mundo 3D que acompanha a rolagem (WebGL2, sem bibliotecas).
   Historia: um paredao fecha o caminho e uma luz (o aluno) fica perdida -> o paredao se rompe e as
   pedras viram degraus (i+1) -> em cada nivel cai mais uma barreira -> fluencia, com o sol nascendo. */
(function(){
'use strict';
var cv=document.getElementById('mundo'); if(!cv) return;
var root=document.documentElement;
var calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
var gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl){ root.classList.add('sem3d'); return; }

/* ---------- matematica ---------- */
var clamp=function(x,a,b){return x<a?a:x>b?b:x}, mix=function(a,b,t){return a+(b-a)*t};
var suave=function(a,b,x){x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
var sub=function(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}, norm=function(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]};
var cross=function(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}, dot=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]};
var mix3=function(a,b,t){return[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]};
function mul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
var semente=7; function rnd(){semente=(semente*16807)%2147483647;return semente/2147483647}

/* ---------- shaders ---------- */
var COMUM='#version 300 es\nprecision highp float;\n';
var CEU=[
'uniform sampler2D N; uniform vec3 uZen,uMid,uHor,uSol,uCorSol; uniform float uT,uNoite,uDia;',
'float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(N,(i+f+.5)/256.).r;}',
'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.;a*=.5;}return s;}',
'float fbm3(vec2 p){float a=.55,s=0.;for(int i=0;i<3;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.;a*=.5;}return s;}',
'vec3 base(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.24,h));c=mix(c,uZen,smoothstep(.1,.62,h));',
' float s=max(dot(d,uSol),0.);c+=uCorSol*(pow(s,5.)*.16+pow(s,40.)*.34+pow(s,400.)*.5)*(.25+.75*uDia);return c;}'].join('\n');

var VS_TELA=COMUM+'in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,1.,1.);}';
var FS_CEU=COMUM+CEU+[
'in vec2 v;out vec4 o;uniform vec3 uCam,uDir,uLado,uCima;uniform vec2 uLente;',
'float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
'float estrelas(vec3 d,float e){vec3 p=d*e,i=floor(p),f=fract(p)-.5;float h=h1(i);if(h<.965)return 0.;',
' vec3 j=(vec3(h1(i+3.),h1(i+7.),h1(i+11.))-.5)*.5;float r=length(f-j);float b=fract(h*517.);',
' return smoothstep(.16,.0,r)*(.3+.9*b*b)*(.75+.25*sin(uT*(1.+b*2.)+h*900.));}',
'vec3 ceu(vec3 d,bool perto){vec3 c=base(d);float y=max(d.y,0.);',
' if(perto&&uNoite>.01){float m=smoothstep(.03,.3,y)*uNoite;',
'  float faixa=exp(-pow(dot(d,normalize(vec3(.62,.5,.35)))*3.1,2.));vec2 q=vec2(d.x-d.y*.7,d.y+d.x*.4)*5.;float g=fbm(q*1.4);',
'  c+=m*faixa*(vec3(.30,.25,.46)*pow(g,2.)*1.5+vec3(.45,.27,.2)*pow(fbm(q*2.3+9.),4.)*2.2);',
'  c+=m*vec3(1.,.94,.86)*(estrelas(d,130.)+estrelas(d.zxy,210.)*.7)*(1.+faixa);}',
' vec2 u=d.xz/(y+.16)*1.25+vec2(uT*.006,0.)+uCam.xz*.004;float f=perto?fbm(u):fbm3(u);',
' float f2=fbm3(u+uSol.xz*.22);float de=smoothstep(.47,.78,f)*smoothstep(.0,.1,y)*(1.-smoothstep(.45,.95,y)*.6);',
' float luz=clamp((f-f2)*2.6+.42,0.,1.);float s=max(dot(d,uSol),0.);',
' vec3 som=mix(uZen,uMid,.45)*.8;vec3 cl=mix(uMid,uHor,.65)*1.12+uCorSol*(.08+.35*pow(s,4.))*(.3+uDia*.7);',
' return mix(c,mix(som,cl,luz),de*.8);}',
'void main(){vec3 d=normalize(uDir+uLado*v.x*uLente.x+uCima*v.y*uLente.y);vec3 c;',
' if(d.y>0.0)c=ceu(d,true);else{float t=uCam.y/max(-d.y,.0008);vec3 p=uCam+d*t;float a=1./(1.+t*.05);',
'  vec2 q=p.xz*vec2(.55,1.25);float w1=n2(q*1.6+uT*.35)-.5,w2=n2(q.yx*3.1-uT*.5)-.5,w3=n2(q*.5+uT*.12)-.5;',
'  vec3 n=normalize(vec3((w1+w3*1.4)*.20*a,1.,(w2+w3)*.26*a));vec3 r=reflect(d,n);r.y=abs(r.y)+.012;r=normalize(r);',
'  float fr=.25+.75*pow(1.-max(dot(-d,n),0.),4.);c=mix(uZen*.30,ceu(r,false)*.86,fr);',
'  float br=pow(max(dot(r,uSol),0.),240.);c+=uCorSol*br*.9*(.2+uDia);',
// mar de nuvens quando a camera esta alta
'  float alt=smoothstep(7.,24.,uCam.y);if(alt>0.){vec2 m=p.xz*.028+vec2(uT*.004,0.);float f=fbm(m),g=fbm3(m+uSol.xz*.16);',
'   float de=smoothstep(.30,.56,f)*alt;float l=clamp((f-g)*2.8+.45,0.,1.);vec3 nu=mix(mix(uZen,uMid,.5)*.75,mix(uMid,uHor,.72)*1.1+uCorSol*.14*uDia,l);c=mix(c,nu,de*.94);}',
'  c=mix(c,base(vec3(d.x,0.,d.z)),smoothstep(.0,1.,exp(d.y*26.)));}',
' float g=texture(N,gl_FragCoord.xy/256.+fract(uT*7.)).g-.5;c*=1.-.24*dot(v,v)*.5;float mm=max(c.r,max(c.g,c.b));if(mm>.92)c=mix(c*(.92/mm),vec3(1.,.95,.84),1.-exp(-(mm-.92)*1.5));c+=g*.018;o=vec4(c,1.);}'].join('\n');

var VS_ROCHA=COMUM+[
'in vec3 p,n;uniform mat4 VP;uniform vec3 uPos,uEsc;uniform mat3 uRot;uniform float uEspelho,uT;out vec3 wp,wn,lp;',
'void main(){lp=p*uEsc;wp=uRot*(p*uEsc)+uPos;wn=uRot*(n/uEsc);vec3 q=wp;if(uEspelho>.5){q.y=-q.y;q.x+=sin(q.y*5.+uT*1.6)*.05;}gl_Position=VP*vec4(q,1.);}'].join('\n');
var FS_ROCHA=COMUM+CEU+[
'in vec3 wp,wn,lp;out vec4 o;uniform vec3 uCam;uniform float uLuz,uEspelho,uSemente,uTam,uOrbA;uniform vec3 uOrb;',
'float tri(vec3 p,vec3 w){return n2(p.zy)*w.x+n2(p.xz)*w.y+n2(p.xy)*w.z;}',
'void main(){if(uEspelho>.5&&wp.y<0.)discard;vec3 n=normalize(wn);vec3 w=abs(n);w/=w.x+w.y+w.z;vec3 q=lp*2.2/max(uTam,.45)+uSemente*13.;',
' float a=tri(q*1.3,w),b=tri(q*4.1,w),c=tri(q*11.,w),e=tri(q*25.,w);float t=a*.4+b*.3+c*.2+e*.1;',
' float h=.06;vec3 dn=vec3(tri(q*6.+vec3(h*6.,0,0),w)-tri(q*6.,w),tri(q*6.+vec3(0,h*6.,0),w)-tri(q*6.,w),tri(q*6.+vec3(0,0,h*6.),w)-tri(q*6.,w));',
' vec3 m=normalize(n-dn*1.5);',
' float veio=smoothstep(.42,.5,n2(vec2(lp.y*9./max(uTam,.45)+a*3.,uSemente)))*.25;',
' vec3 pedra=mix(vec3(.13,.10,.10),vec3(.52,.41,.35),smoothstep(.25,.75,t))*(.85+veio);',
' float topo=smoothstep(.45,.8,n.y+(b-.5)*.7);vec3 musgo=mix(vec3(.10,.14,.07),vec3(.40,.42,.17),c*.6+e*.5);',
' vec3 cor=mix(pedra,musgo,topo);float oc=smoothstep(.1,.5,t);',
' float dif=max(dot(m,uSol)*.75+.25,0.);vec3 amb=mix(uZen*.55+uHor*.10,uMid*.9+uZen*.4,m.y*.5+.5);',
' vec3 v=normalize(uCam-wp);float f=pow(1.-max(dot(n,v),0.),3.);',
' vec3 l=cor*(amb*1.35+uCorSol*dif*(.38+.9*uDia))*(.45+.55*oc)+cor*.05;vec3 ol=uOrb-wp;float od=dot(ol,ol);l+=cor*vec3(1.,.74,.40)*uOrbA*(max(dot(m,ol/sqrt(od)),0.)*.8+.2)*9./(1.+od*.42);l+=(uHor*.55+uCorSol*.25)*f*.42*(.4+.6*max(dot(-v,uSol),0.));',
// degrau aceso: borda dourada
' float bo=exp(-pow((lp.y/max(uTam,.3)+.02)*9.,2.))*(.5+.5*b);l+=vec3(1.,.66,.22)*uLuz*(bo*.95+topo*.07+smoothstep(.62,.68,a)*(1.-topo)*.22);',
' float dist=length(uCam-wp);vec3 dr=(wp-uCam)/dist;vec3 nev=base(vec3(dr.x,abs(dr.y)*.5,dr.z));l=mix(l,nev,1.-exp(-pow(dist*.0105,1.35)));',
' l+=vec3(1.,.66,.25)*uLuz*bo*.3*smoothstep(10.,40.,dist);if(uEspelho>.5)o=vec4(l*.6,1.)*.5*exp(-wp.y*.22);else o=vec4(l,1.);}'].join('\n');

/* quadros: pessoa, titulo, nevoa, cachoeira */
var VS_Q=COMUM+'in vec2 p;uniform mat4 VP;uniform vec3 uPos,uX,uY;out vec2 v;out vec3 wp;void main(){v=p*.5+.5;wp=uPos+uX*p.x+uY*p.y;gl_Position=VP*vec4(wp,1.);}';
var FS_Q=COMUM+CEU+[
'in vec2 v;in vec3 wp;out vec4 o;uniform sampler2D uTex;uniform int uTipo;uniform float uA,uS;uniform vec3 uCam;',
'void main(){',
' if(uTipo==0){vec4 t=texture(uTex,vec2(v.x,1.-v.y));vec3 g=mix(vec3(.90,.90,1.0),vec3(1.05,1.,.95),uDia);t.rgb*=g;t.rgb=mix(t.rgb,t.a*uMid*.8,.30*smoothstep(.28,.0,v.y));o=t*uA;}',
' else if(uTipo==1){vec4 t=texture(uTex,vec2(v.x,1.-v.y));o=t*uA;}',
' else if(uTipo==2){vec2 q=(v-.5)*2.;float r=1.-dot(q,q);if(r<=0.)discard;float f=fbm3(v*3.+uS*9.+vec2(uT*.025,uT*.01));float d=smoothstep(.0,1.,r)*smoothstep(.22,.72,f);',
'  float l=clamp(.4+q.y*.4+(f-.5),0.,1.);vec3 c=mix(mix(uZen,uMid,.6),mix(uMid,uHor,.7)*1.08+uCorSol*.1,l);d*=uA;o=vec4(c*d,d);}',
' else if(uTipo==4){float r=length(v-.5)*2.;float d=max(1.-r,0.);float n=smoothstep(.13,.05,r);o=vec4((vec3(1.,.70,.30)*(pow(d,3.)*.75+pow(d,9.)*.8)+vec3(1.,.93,.78)*n)*uA,0.);} else{float x=abs(v.x-.5)*2.;float f=n2(vec2(v.x*9.+uS,v.y*14.+uT*3.2))*.6+n2(vec2(v.x*26.,v.y*30.+uT*5.))*.4;',
'  float d=(1.-smoothstep(.3,1.,x+(1.-v.y)*.0))*(.35+.75*f)*smoothstep(.0,.55,v.y)*smoothstep(1.,.97,v.y)*uA;vec3 c=mix(uMid,vec3(.92,.94,1.),.55)+uHor*.15;o=vec4(c*d,d);}',
'}'].join('\n');
var VS_P=COMUM+'in vec4 p;uniform mat4 VP;uniform vec3 uCam;uniform float uT,uPx;out float a;void main(){vec3 b=vec3(26.,20.,34.);vec3 q=p.xyz*b+vec3(sin(uT*.2+p.w*40.),uT*.12+sin(uT*.3+p.w*90.)*.4,cos(uT*.17+p.w*70.));q=mod(q-uCam+b*.5,b)-b*.5+uCam;gl_Position=VP*vec4(q,1.);float d=length(q-uCam);gl_PointSize=clamp(uPx*(.03+.05*p.w)/gl_Position.w,1.,16.);a=smoothstep(17.,8.,d)*smoothstep(.6,2.5,d)*(.35+.65*abs(sin(uT*.7+p.w*60.)));}';
var FS_P=COMUM+'in float a;out vec4 o;uniform float uA;void main(){float r=length(gl_PointCoord-.5)*2.;float d=pow(max(1.-r,0.),2.)*a*uA;o=vec4(vec3(1.,.76,.38)*d,0.);}';

function prog(vs,fs){var p=gl.createProgram();[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(function(s){var h=gl.createShader(s[0]);gl.shaderSource(h,s[1]);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)});
 gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'n');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var nm=gl.getActiveUniform(p,i).name;u[nm]=gl.getUniformLocation(p,nm)}return{p:p,u:u}}
var pC,pR,pQ,pP;
try{pC=prog(VS_TELA,FS_CEU);pR=prog(VS_ROCHA,FS_ROCHA);pQ=prog(VS_Q,FS_Q);pP=prog(VS_P,FS_P)}catch(e){console.error('mundo 3D:',e.message);root.classList.add('sem3d');return}

/* ---------- malhas ---------- */
function vao(arr,idx,tam){var a=gl.createVertexArray();gl.bindVertexArray(a);arr.forEach(function(d,i){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,tam,gl.FLOAT,false,0,0)});
 if(idx){var e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)}gl.bindVertexArray(null);return{v:a,n:idx?idx.length:arr[0].length/tam}}
var quad=vao([new Float32Array([-1,-1,1,-1,-1,1,1,1])],null,2);
function h3(x,y,z){var s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)}
function r3(x,y,z){var i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=x-i,g=y-j,h=z-k;f=f*f*(3-2*f);g=g*g*(3-2*g);h=h*h*(3-2*h);
 function l(a,b,c){return mix(mix(h3(i+a,j+b,k+c),h3(i+a+1,j+b,k+c),f),0,0)}
 return mix(mix(l(0,0,0),l(0,1,0),g),mix(l(0,0,1),l(0,1,1),g),h)}
function fb(x,y,z){return r3(x,y,z)*.5+r3(x*2.1,y*2.1,z*2.1)*.27+r3(x*4.3,y*4.3,z*4.3)*.15+r3(x*8.7,y*8.7,z*8.7)*.08}
function ilha(s,fundo,sub){ // esfera -> ilha: topo plano, base em ponta
 var t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(norm);
 var F=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];
 for(var k=0;k<sub;k++){var M={},G=[];var mid=function(a,b){var c=a<b?a+'_'+b:b+'_'+a;if(M[c]==null){V.push(norm([(V[a][0]+V[b][0])/2,(V[a][1]+V[b][1])/2,(V[a][2]+V[b][2])/2]));M[c]=V.length-1}return M[c]};
  for(var i=0;i<F.length;i+=3){var a=F[i],b=F[i+1],c=F[i+2],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);G.push(a,ab,ca,b,bc,ab,c,ca,bc,ab,bc,ca)}F=G}
 var P=new Float32Array(V.length*3),Nn=new Float32Array(V.length*3);
 V.forEach(function(v,i){var x=v[0],y=v[1],z=v[2],r=fb(x*1.7+s,y*1.7,z*1.7),cr=Math.abs(fb(x*3+s*2,y*1.1,z*3)-.5)*2,o=[];
  if(y>0){var q=.88+r*.28;o=[x*q,Math.pow(y,1.6)*.13+(fb(x*3+s,1,z*3)-.5)*.13*Math.min(1,y*3),z*q]}
  else{var d=-y,af=Math.pow(1-Math.pow(d,1.5)*.9,1)*(.88+r*.28)*(1-cr*.30*Math.min(1,d*3));var xz=Math.hypot(x,z)||1;var raio=Math.pow(xz,.75);o=[x/xz*raio*af,-Math.pow(d,1.1)*fundo*(.65+r*.8),z/xz*raio*af]}
  P.set(o,i*3)});
 for(var i=0;i<F.length;i+=3){var A=F[i]*3,B=F[i+1]*3,C=F[i+2]*3,pa=[P[A],P[A+1],P[A+2]],n=cross(sub2(P,B,pa),sub2(P,C,pa));[A,B,C].forEach(function(j){Nn[j]+=n[0];Nn[j+1]+=n[1];Nn[j+2]+=n[2]})}
 return vao([P,Nn],new Uint16Array(F),3)}
function sub2(P,i,a){return[P[i]-a[0],P[i+1]-a[1],P[i+2]-a[2]]}
var pequeno=Math.min(innerWidth,innerHeight)<600;
var malhas=[ilha(1.3,.75,3),ilha(4.1,.95,3),ilha(8.7,.6,3)], grandes=[ilha(2.2,1.25,pequeno?4:5),ilha(5.6,1.45,pequeno?4:5)];
var NP=pequeno?140:260,pd=new Float32Array(NP*4);for(var i=0;i<pd.length;i++)pd[i]=rnd();var pontos=vao([pd],null,4);

/* ---------- texturas ---------- */
function tex(un,rep){var t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+un);gl.bindTexture(gl.TEXTURE_2D,t);var w=rep?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t}
var ru=new Uint8Array(256*256*4);for(i=0;i<ru.length;i++)ru[i]=rnd()*256;
tex(0,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,ru);
function carrega(un,src){gl.activeTexture(gl.TEXTURE0+un);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
var pessoa={un:1,r:.54,ok:0};tex(1);
var im=new Image();im.onload=function(){pessoa.r=im.width/im.height;carrega(1,im);pessoa.ok=1;sujo=true};im.src=cv.dataset.pessoa;
function titulo(un,txt){tex(un);var t={un:un,r:3,ok:0};var faz=function(){var c=document.createElement('canvas'),x=c.getContext('2d'),f='600 400px "Bodoni Moda", "Didot", Georgia, serif';x.font=f;if('letterSpacing' in x)x.letterSpacing='6px';var w=Math.ceil(x.measureText(txt).width)+40;c.width=w;c.height=470;x=c.getContext('2d');x.font=f;if('letterSpacing' in x)x.letterSpacing='6px';
  var g=x.createLinearGradient(0,90,0,430);g.addColorStop(0,'#fff3d8');g.addColorStop(.55,'#f6cf8a');g.addColorStop(1,'#d08a3c');x.fillStyle=g;x.textBaseline='alphabetic';x.fillText(txt,20,420);x.strokeStyle=g;x.lineWidth=5;x.lineJoin='round';x.strokeText(txt,20,420);t.r=w/470;carrega(un,c);t.ok=1;sujo=true};
  (document.fonts&&document.fonts.load?document.fonts.load('600 40px "Bodoni Moda"',txt):Promise.resolve()).then(faz,faz);return t}
var t1=titulo(2,'LIBRAS'),t2=titulo(3,'FLUÊNCIA');

/* ---------- mundo ---------- */
var CUME=[0,38,-106];
function trilha(s){var a=suave(.82,1,s);return[mix(Math.sin(s*7.2)*6,0,a),3+s*33.6,-11-s*90]}
var NS=46,degraus=[],vagas=[],muro=[],portoes=[];
for(var c0=0;c0<15;c0++)for(var l0=0;l0<8;l0++)vagas.push([(c0-7+(l0%2)*.5)*2.45+(rnd()-.5)*.7,.6+l0*2.1+(rnd()-.5)*.6,-13.5+(rnd()-.5)*1.8]);
for(i=vagas.length-1;i>0;i--){var j0=Math.floor(rnd()*(i+1)),v0=vagas[i];vagas[i]=vagas[j0];vagas[j0]=v0}
for(i=0;i<NS;i++){var s=(i+.5)/NS,b=trilha(s);
 degraus.push({s:s,fim:[b[0]+(rnd()-.5)*.5,b[1]-.3,b[2]],solto:vagas[i],gm:1.75+rnd()*.45,m:malhas[i%3],e:.72+rnd()*.3,g:rnd()*6.28,v:(rnd()-.5)*1.4,tx:rnd()*6,se:rnd()})}
for(i=NS;i<vagas.length;i++)muro.push({p:vagas[i],e:1.75+rnd()*.5,m:malhas[i%3],g:rnd()*6.28,tx:rnd()*6,v:rnd()*2-1,a:rnd(),se:rnd()});
var ilhas=[{c:[0,2.2,0],e:2.1,m:grandes[0],se:.1,q:1}];
var NIV=[.25,.5,.75].map(function(s,i){var b=trilha(s);return{s:s,c:[b[0]-5.2,b[1]+.4,b[2]-1]}});
NIV.forEach(function(n,i){var g=[];for(var c=0;c<12;c++)for(var l=0;l<5;l++){if(l===4&&rnd()<.45)continue;g.push({p:[n.c[0]-3+(c-5.5+(l%2)*.5)*2.4+(rnd()-.5)*.7,n.c[1]-6.2+l*2.15+(rnd()-.5)*.7,n.c[2]-6.5+(rnd()-.5)*1.8],e:1.7+rnd()*.5,m:malhas[(c+l)%3],g:rnd()*6.28,tx:rnd()*6,v:rnd()*2-1,a:rnd(),se:rnd()})}portoes.push(g)});
NIV.forEach(function(n,i){ilhas.push({c:n.c,e:2.5+i*.35,m:grandes[i%2],se:.3+i*.2,niv:i,q:1,g:i*2.1})});
ilhas.push({c:CUME,e:3.3,m:grandes[1],se:.9,q:1,g:1,cume:1});
for(i=0;i<22;i++){var s2=rnd(),b2=trilha(s2),l=rnd()<.5?-1:1;ilhas.push({c:[b2[0]+l*(10+rnd()*22),b2[1]+(rnd()-.5)*14,b2[2]-rnd()*16],e:.5+rnd()*1.5,m:rnd()<.4?grandes[i%2]:malhas[i%3],se:rnd(),g:rnd()*6})}
// pedras ao redor da abertura
[[-4.6,3.5,-2,.5],[4.9,4.1,-3,.55],[-3.2,1.6,1.4,.26],[3.5,1.7,1,.3],[6.6,2.1,-5,.7],[-7,2.4,-6,.8],[-5.8,5.6,-7,.4],[7.6,6,-9,.5]].forEach(function(p,i){ilhas.push({c:[p[0],p[1],p[2]],e:p[3],m:malhas[i%3],se:i*.13,g:i})});

/* ---------- roteiro ---------- */
var hx=function(h){return[1,3,5].map(function(i){return parseInt(h.substr(i,2),16)/255})};
// c=camera a=alvo z/m/h=ceu sx,sy=sol d=dia n=estrelas f=degraus formados l=luz na trilha
function roteiro(ret){
 function niv(i,dx){var n=NIV[i].c;return ret?{c:[n[0],n[1]+1.6,n[2]+13],a:[n[0],n[1]-2.9,n[2]]}:{c:[n[0]-3.4*dx,n[1]+1.5,n[2]+10.5],a:[n[0]-3.1*dx,n[1]-.1,n[2]]}}
 var n0=niv(0,1),n1=niv(1,1),n2=niv(2,1),R=[
 {c:ret?[0,2.5,11.2]:[0,2.45,9.2],a:ret?[0,2.5,0]:[0,3.15,0],z:'#0a0d2a',m:'#3a2a5e',h:'#d07a4c',sy:-.03,d:.35,n:.9,f:0,l:0},
 {c:[0,7.2,5],a:[0,8.2,-12],z:'#04060f',m:'#0d1230',h:'#2a2a55',sy:-.12,d:0,n:1,f:0,l:0},
 {c:[.6,8.2,0],a:[0,8.6,-16],z:'#04060f',m:'#0b1029',h:'#232650',sy:-.12,d:0,n:1,f:0,l:0},
 {c:ret?[17,15,16]:[19,13,8],a:ret?[1,10,-30]:[-11,13,-34],z:'#080b22',m:'#1f1f4c',h:'#5a3b66',sy:-.08,d:.1,n:.9,f:1,l:.02},
 {c:ret?[12,16,8]:[14,15,-2],a:ret?[0,13,-34]:[-10,15,-40],z:'#0b0f2e',m:'#2c2656',h:'#8a4f66',sy:-.05,d:.2,n:.8,f:1,l:.26},
 {c:n0.c,a:n0.a,z:'#0e1236',m:'#3a2b5e',h:'#a85c5e',sy:-.02,d:.3,n:.65,f:1,l:.28},
 {c:n1.c,a:n1.a,z:'#12173f',m:'#4d3263',h:'#c56f55',sy:.0,d:.45,n:.5,f:1,l:.53},
 {c:n2.c,a:n2.a,z:'#171d49',m:'#623a66',h:'#dd8552',sy:.02,d:.6,n:.35,f:1,l:.79},
 {c:[3,35,-62],a:[0,39,-106],z:'#1a2150',m:'#6a3f69',h:'#e48d55',sy:.035,d:.7,n:.25,f:1,l:1},
 {c:[-4,37,-76],a:[0,39.5,-106],z:'#1d2656',m:'#7a486b',h:'#eb9a5c',sy:.05,d:.8,n:.12,f:1,l:1},
 {c:ret?[0,39.2,-90.5]:[0,39.3,-93.5],a:ret?[0,37.4,-106]:[0,39.2,-106],z:'#26346a',m:'#95586d',h:'#ffb56c',sy:.085,d:1,n:0,f:1,l:1}];
 R.forEach(function(r){r.z=hx(r.z);r.m=hx(r.m);r.h=hx(r.h)});return R}
var LW=1,LH=1,R,W,H,asp,ret,fov,marcas=[],escala=1,sujo=true;
function estado(k){var i=clamp(Math.floor(k),0,R.length-2),t=clamp(k-i,0,1),A=R[i],B=R[i+1],e=t*t*(3-2*t),o={};
 o.c=mix3(A.c,B.c,e);o.a=mix3(A.a,B.a,e);o.z=mix3(A.z,B.z,t);o.m=mix3(A.m,B.m,t);o.h=mix3(A.h,B.h,t);['sy','d','n','f','l'].forEach(function(p){o[p]=mix(A[p],B[p],t)});return o}
function medir(){
 W=cv.clientWidth;H=cv.clientHeight;asp=W/H;var r=asp<.85;if(r!==ret||!R){ret=r;R=roteiro(ret)}fov=ret?.98:.80;
 var dpr=Math.min(devicePixelRatio||1,pequeno?1.6:1.5)*escala;LW=Math.round(W*dpr);LH=Math.round(H*dpr);
 var y0=scrollY,vh=innerHeight;marcas=[];
 document.querySelectorAll('[data-k]').forEach(function(el){var q=el.dataset.k.split(',').map(Number),b=el.getBoundingClientRect(),t=b.top+y0,f=Math.max(t,t+b.height-vh);marcas.push([t,q[0]]);if(q.length>1)marcas.push([f,q[1]])});
 marcas.sort(function(a,b){return a[0]-b[0]});sujo=true}
function kDe(y){if(!marcas.length)return 0;if(y<=marcas[0][0])return marcas[0][1];for(var i=1;i<marcas.length;i++)if(y<=marcas[i][0]){var a=marcas[i-1],b=marcas[i];return mix(a[1],b[1],b[0]>a[0]?(y-a[0])/(b[0]-a[0]):1)}return marcas[marcas.length-1][1]}

// cada nivel segura a camera enquanto o texto dele esta na tela
function pausa(k){if(k<=5||k>=7)return k;var p=(k-5)*1.5;return 5+suave(.65,1.3,p)+suave(1.65,2.3,p)}
/* ---------- desenho ---------- */
var mx=0,my=0,sx=0,sy=0;
if(!calmo&&matchMedia('(hover:hover)').matches)addEventListener('pointermove',function(e){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});
function rot(y,x){var c=Math.cos(y),s=Math.sin(y),d=Math.cos(x),e=Math.sin(x);return new Float32Array([c,0,-s,s*e,d,c*e,s*d,-e,c*d])}
var ligado=true;
function desenha(kr,T){
 if(cv.width!==LW||cv.height!==LH){cv.width=LW;cv.height=LH}
 var k=pausa(kr),E=estado(k),c=E.c.slice(),a=E.a;
 c[0]+=sx*1.1+Math.sin(T*.23)*.10;c[1]+=-sy*.5+Math.sin(T*.31)*.07;c[1]=Math.max(c[1],.5);
 var dir=norm(sub(a,c)),lado=norm(cross(dir,[0,1,0])),cima=cross(lado,dir),ty=Math.tan(fov/2),tx=ty*asp,n=.1,f=260;
 var P=new Float32Array([1/tx,0,0,0,0,1/ty,0,0,0,0,-(f+n)/(f-n),-1,0,0,-2*f*n/(f-n),0]);
 var Vw=new Float32Array([lado[0],cima[0],-dir[0],0,lado[1],cima[1],-dir[1],0,lado[2],cima[2],-dir[2],0,-dot(lado,c),-dot(cima,c),dot(dir,c),1]);
 var VP=mul(P,Vw),sol=norm([ret?.12:.26,E.sy,-1]),cs=mix3([.55,.30,.34],[1,.66,.34],E.d);
 function usa(p){gl.useProgram(p.p);var u=p.u;gl.uniform1i(u.N,0);u.uZen&&gl.uniform3fv(u.uZen,E.z);u.uMid&&gl.uniform3fv(u.uMid,E.m);u.uHor&&gl.uniform3fv(u.uHor,E.h);u.uSol&&gl.uniform3fv(u.uSol,sol);u.uCorSol&&gl.uniform3fv(u.uCorSol,cs);u.uT&&gl.uniform1f(u.uT,T);u.uNoite&&gl.uniform1f(u.uNoite,E.n);u.uDia&&gl.uniform1f(u.uDia,E.d);u.uCam&&gl.uniform3fv(u.uCam,c);u.VP&&gl.uniformMatrix4fv(u.VP,false,VP);return u}
 gl.viewport(0,0,cv.width,cv.height);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
 var u;function ceu(){u=usa(pC);gl.uniform3fv(u.uDir,dir);gl.uniform3fv(u.uLado,lado);gl.uniform3fv(u.uCima,cima);gl.uniform2f(u.uLente,tx,ty);gl.bindVertexArray(quad.v);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 var refl=c[1]<7;if(refl)ceu();

 // a luz do aluno: perdida diante do paredao, depois subindo os degraus
 var px=Math.sin(T*.55)*2.1+Math.sin(T*1.27+1.)*1.1+Math.sin(kr*9.)*1.6,perd=[(ret?.2:4.)+px*(ret?.45:1),(ret?11.5:8)+Math.sin(T*.8)*(ret?.4:1.1)+Math.sin(T*1.7)*.4,-8.8+Math.sin(T*.43)*1.1],tb=trilha(clamp(E.l,0,1)),acha=suave(2.25,3.1,k);
 var orb=mix3(perd,[tb[0],tb[1]+1.15+Math.sin(T*1.1)*.16,tb[2]],acha),orbA=suave(.85,1.2,k)*(1-suave(9.3,9.8,k));
 // rochas
 u=usa(pR);gl.uniform3fv(u.uOrb,orb);gl.uniform1f(u.uOrbA,orbA*mix(ret?.5:.85,.38,acha));gl.enable(gl.DEPTH_TEST);
 var L=[];
 ilhas.forEach(function(o,i){var lz=o.niv!=null?suave(NIV[o.niv].s-.06,NIV[o.niv].s+.02,E.l):o.cume?suave(.9,1,E.l):0;L.push([o.m,[o.c[0],o.c[1]+Math.sin(T*.5+i*1.7)*(o.q?.05:.16),o.c[2]],o.e,rot((o.g||0)+(o.q?0:T*.05*(i%2?1:-1)),0),lz*.8,o.se])});
 function ergue(p,a){var s=suave(.62+a*.25,.95+a*.25,k);return[p[0],mix(-4,p[1],s),p[2]]}
 var racha=suave(1.86,2.15,k)*.9;
 if(k>.55&&E.f<1)muro.forEach(function(o){var t=clamp(E.f*1.8-o.a*.5,0,1),p=ergue(o.p,o.a);if(t>=1)return;L.push([o.m,cai(p,[0,8],o,t,1),o.e*(1-t*t),rot(o.g+t*o.v*3,o.tx+t*o.v*4),racha*(1-t),o.se])});
 function cai(p,c,o,t,f){var d=norm([p[0]-c[0],p[1]-c[1]+2,4]);return[p[0]+d[0]*t*9*f,p[1]+d[1]*t*5*f-t*t*11,p[2]+d[2]*t*5*f]}
 // uma barreira por nivel: fecha quando a camera chega, cai enquanto o texto esta na tela
 var fase=(kr-5)*1.5,nev2=[];
 portoes.forEach(function(g,i){var ab=i?suave(i-.62,i-.1,fase):suave(4.35,4.95,kr),q=suave(0,1,(fase-i-[.16,.26,.26][i])/.5);if(ab<=0||q>=1)return;nev2.push([i,ab*(1-q)]);var n=NIV[i].c;
  g.forEach(function(o){var t=clamp(q*1.5-o.a*.5,0,1);if(t>=1)return;var p=[o.p[0],o.p[1]-(1-suave(o.a*.4,.6+o.a*.4,ab))*16,o.p[2]];L.push([o.m,cai(p,[n[0]-3,n[1]-2],o,t,.8),o.e*(1-t*t),rot(o.g+t*o.v*3,o.tx+t*o.v*4),suave(.02,.3,q)*(1-t)*.9,o.se])})});
 degraus.forEach(function(o,i){var t=suave(0,1,clamp((E.f*1.9-.2-o.s*.7),0,1)),p=mix3(ergue(o.solto,o.se),o.fim,t);p[1]+=Math.sin(T*.6+i)*.05*t+Math.sin(t*3.14)*2.5;
  L.push([o.m,p,mix(k<.55?0:o.gm,o.e*1.25,t),rot(o.g+t*o.v*3,o.tx*(1-t)),Math.max(suave(o.s-.03,o.s+.01,E.l)*Math.min(1,E.l*30),racha*(1-t)),o.se])});
 function pedra(q,es){if(q[2]<.02)return;var d=sub(q[1],c),pr=dot(d,dir);if(pr<-q[2]*3||pr>190)return;gl.uniform3fv(u.uPos,q[1]);gl.uniform3f(u.uEsc,q[2],q[2],q[2]);gl.uniformMatrix3fv(u.uRot,false,q[3]);gl.uniform1f(u.uLuz,q[4]);gl.uniform1f(u.uSemente,q[5]);gl.uniform1f(u.uTam,q[2]);gl.uniform1f(u.uEspelho,es);gl.bindVertexArray(q[0].v);gl.drawElements(gl.TRIANGLES,q[0].n,gl.UNSIGNED_SHORT,0)}
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 L.forEach(function(q){var d=sub(q[1],c);q.d=dot(d,d)});L.sort(function(a,b){return a.d-b.d});
 if(refl){L.forEach(function(q){if(q[1][1]<8&&q[1][2]>-15&&q[1][1]>.2)pedra(q,1)});gl.clear(gl.DEPTH_BUFFER_BIT)}
 gl.disable(gl.BLEND);L.forEach(function(q){pedra(q,0)});
 if(!refl){gl.depthFunc(gl.LEQUAL);gl.depthMask(false);ceu();gl.depthMask(true);gl.depthFunc(gl.LESS)}
 gl.enable(gl.BLEND);

 // quadros transparentes
 u=usa(pQ);gl.depthMask(false);gl.bindVertexArray(quad.v);
 function q(tp,pos,w,h,al,se,un,reto){if(al<=.003)return;gl.uniform1i(u.uTipo,tp);gl.uniform1i(u.uTex,un||1);gl.uniform1f(u.uA,al);gl.uniform1f(u.uS,se||0);gl.uniform3fv(u.uPos,pos);var X=reto?[1,0,0]:lado,Y=reto?[0,1,0]:cima;gl.uniform3f(u.uX,X[0]*w,X[1]*w,X[2]*w);gl.uniform3f(u.uY,Y[0]*h,Y[1]*h,Y[2]*h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 function palco(o,t,al,hp,dy){ // titulo atras, pessoa na frente
  if(al<=0)return;var b=o.c,top=b[1]+Math.sin(T*.5+(o.cume?4:0)*1.7)*.05,dz=c[2]-b[2]+2.6,vis=dz*tx*.87,w=Math.min(vis,ret?99:6.9),h=w/t.r;
  if(t.ok)q(1,[c[0]*.0+b[0],top+hp*(ret?1.13:.90)+dy+h*.35,b[2]-2.6],w,h,al,0,t.un,1);
  if(pessoa.ok)q(0,[b[0],top+hp*.5-hp*.16,b[2]+.2],hp*.5*pessoa.r,hp*.5,al,0,1,1)}
 var aC=suave(8.9,9.9,k);palco(ilhas[4],t2,aC,4.2,.1);
 var aA=1-suave(.38,.72,k);palco(ilhas[0],t1,aA,ret?3.5:3.75,ret?.1:-.35);
 // cachoeiras
 ilhas.forEach(function(o,i){if(!o.q)return;var d=sub(o.c,c);if(dot(d,dir)<0||dot(d,d)>1600)return;[[-.72,.50],[.70,.56]].forEach(function(z,j){if(i==0&&j==0)return;q(3,[o.c[0]+z[0]*o.e,o.c[1]-o.e*.95,o.c[2]+z[1]*o.e],o.e*.05,o.e*.92,.62,i*3+j,1,1)})});
 // nevoa
 var nv=[];[[ilhas[0],1],[ilhas[1],1],[ilhas[2],1],[ilhas[3],1],[ilhas[4],1]].forEach(function(z,i){var o=z[0];for(var j=0;j<5;j++){var g=j*1.26+i;nv.push([[o.c[0]+Math.cos(g)*o.e*1.5+Math.sin(T*.07+j)*.4,o.c[1]-o.e*(.75+.18*(j%3)),o.c[2]+Math.sin(g)*o.e*1.1+.6],o.e*(1.15+.25*(j%2)),j+i*7])}});
 if(k>.9&&k<3)for(i=0;i<7;i++)nv.push([[(i-3)*4.6+Math.sin(T*.1+i)*1.2,3.2+(i%3)*2.6,-10.8+(i%2)],4.6,i+40,suave(.9,1.3,k)*(1-suave(2.1,2.8,k))]);
 nev2.forEach(function(g){var n=NIV[g[0]].c;for(var j=0;j<5;j++)nv.push([[n[0]-3+(j-2)*4.8+Math.sin(T*.1+j)*.8,n[1]-4.6+(j%2)*1.9,n[2]-4.2],4.2,j+60+g[0]*9,g[1]])});
 nv.forEach(function(z){z.d=dot(sub(z[0],c),dir)});nv.sort(function(a,b){return b.d-a.d});
 nv.forEach(function(z){if(z.d>.5&&z.d<60)q(2,z[0],z[1],z[1]*.5,.5*suave(.8,4,z.d)*(z[3]==null?1:z[3]),z[2])});
 // rastro e luz do aluno
 if(orbA>0){for(i=6;i>0;i--){var q0=E.l-i*.012,z0=trilha(Math.max(q0,0));if(acha>.9&&q0>0)q(4,[z0[0],z0[1]+1.05,z0[2]],.5-.05*i,.5-.05*i,orbA*(.5-.07*i))}
  var pu=1+Math.sin(T*2.3)*.07,to=(ret?1.9:1.7)*pu;q(4,orb,to,to,orbA)}
 // brilhos
 u=usa(pP);gl.uniform1f(u.uPx,cv.height/ty);gl.uniform1f(u.uA,.85);gl.bindVertexArray(pontos.v);gl.drawArrays(gl.POINTS,0,NP);
 gl.depthMask(true);
}

/* ---------- ciclo ---------- */
var k=null,ant=0,lento=0,quadros=0,t0=performance.now();
function ciclo(ag){if(!ligado)return;requestAnimationFrame(ciclo);if(document.hidden)return;
 var dt=Math.min((ag-ant)/1000,.1);var bruto=ag-ant;ant=ag;
 var alvo=kDe(scrollY);if(k===null||calmo)k=alvo;
 if(calmo){if(!sujo&&calmo===alvo)return;calmo=alvo===0?1e-9:alvo;sujo=false;desenha(alvo,3);return}
 k+=(alvo-k)*(1-Math.exp(-dt*6.5));sx+=(mx-sx)*(1-Math.exp(-dt*3));sy+=(my-sy)*(1-Math.exp(-dt*3));
 desenha(k,(ag-t0)/1000+3);
 // aparelho lento: baixa a resolucao aos poucos
 if(++quadros>20&&bruto<400){lento=lento*.95+bruto*.05;if(quadros>70&&lento>27&&escala>.5){escala*=.82;quadros=0;lento=0;medir()}}}
cv.addEventListener('webglcontextlost',function(e){e.preventDefault();ligado=false;root.classList.add('sem3d')});
var tm;function remede(){clearTimeout(tm);tm=setTimeout(medir,120)}
var lw=innerWidth;addEventListener('resize',function(){if(pequeno&&innerWidth===lw)return;lw=innerWidth;remede()});
if(window.ResizeObserver)new ResizeObserver(remede).observe(document.body);
medir();requestAnimationFrame(ciclo);root.classList.add('com3d');
window.__mundo={k:function(){return k},escala:function(){return escala}};
})();
