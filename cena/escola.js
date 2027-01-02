/* Escola da Libras: a escola em 3D que acompanha a rolagem (WebGL2, sem bibliotecas).
   A luz (o aluno) entra na escola, sobe a escada e quebra uma parede por nivel: Basico, Intermediario, Avancado. */
(function(){
'use strict';
var cv=document.getElementById('mundo'),root=document.documentElement;if(!cv)return;
var calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
var gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl){root.classList.add('sem3d');return}
var clamp=function(x,a,b){return x<a?a:x>b?b:x},mix=function(a,b,t){return a+(b-a)*t},suave=function(a,b,x){x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
var sub=function(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]},norm=function(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},cross=function(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]},dot=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]},mix3=function(a,b,t){return[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]};
function mul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
var se=11;function rnd(){se=(se*16807)%2147483647;return se/2147483647}
var hx=function(h){return[1,3,5].map(function(i){return Math.pow(parseInt(h.substr(i,2),16)/255,2.2)})};
var pequeno=Math.min(innerWidth,innerHeight)<600;

/* ---------- planta da escola ---------- */
var LX=5.9,LANCE=11,DEG=14;
function piso(z){var s=-z-9;if(s<=0)return 0;var i=Math.min(Math.floor(s/LANCE),2),r=s-i*LANCE;return Math.min(i*4+clamp(r/7,0,1)*4,12)}
var ZP=[-16.8,-27.8,-38.8]; // as tres paredes
var SOL=norm([.62,.72,.34]);

/* ---------- shaders ---------- */
var V3='#version 300 es\nprecision highp float;precision highp int;\n';
var RUIDO='float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}\n';
var TOM='vec3 tom(vec3 c){c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}\n';
var CEU='uniform vec3 uSol;vec3 ceu(vec3 d){float y=max(d.y,0.);vec3 c=mix(vec3(.95,.50,.24),vec3(.46,.33,.42),smoothstep(0.,.28,y));c=mix(c,vec3(.10,.15,.33),smoothstep(.15,.8,y));float s=max(dot(d,normalize(vec3(.05,.10,-1.))),0.);c+=vec3(1.,.62,.28)*(pow(s,8.)*.18+pow(s,90.)*.9);return c;}\n';
var LUZ=[
'uniform highp sampler2DShadow uSh;uniform mat4 uLM;uniform vec3 uCam,uOrb;uniform vec4 uZ;uniform float uOrbA,uPassou;',
'float piso(float z){float s=-z-9.;if(s<=0.)return 0.;float i=min(floor(s/11.),2.);return min(i*4.+clamp((s-i*11.)/7.,0.,1.)*4.,12.);}',
'float zona(float z){float a=mix(uZ.x,uZ.y,smoothstep(-16.,-18.4,z));a=mix(a,uZ.z,smoothstep(-27.,-29.4,z));return mix(a,uZ.w,smoothstep(-38.,-40.4,z));}',
'float sombra(vec3 p,vec3 n){vec4 q=uLM*vec4(p+n*.10,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 1.;s.z-=.0012;float e=.0006,r=0.;r+=texture(uSh,s+vec3(-e,-e,0));r+=texture(uSh,s+vec3(e,-e,0));r+=texture(uSh,s+vec3(-e,e,0));r+=texture(uSh,s+vec3(e,e,0));return r*.25;}',
'vec3 ilumina(vec3 p,vec3 n,vec3 c,float bri){float den=step(p.z,-.02)*step(abs(p.x),6.4);float zn=mix(1.,zona(p.z),den);float sh=sombra(p,n);',
' vec3 sol=vec3(1.,.72,.42)*sh*max(dot(n,uSol),0.)*mix(1.9,2.9*(.25+.75*zn),den);',
' float h=p.y-piso(p.z);float ao=mix(1.,mix(.5,1.,smoothstep(0.,1.5,h))*mix(.72,1.,smoothstep(5.9,4.4,abs(p.x)+.02)),den);',
' vec3 amb=mix(mix(vec3(.40,.34,.38),vec3(.36,.42,.62),n.y*.5+.5)*.8,mix(vec3(.50,.34,.20),vec3(.78,.66,.50),n.y*.35+.55)*(.10+.72*zn),den)*ao;',
' amb+=den*vec3(1.,.60,.30)*max(-n.z*.0+n.z*.25+.2,0.)*.16*zn;',
' vec3 o=uOrb-p;float d2=dot(o,o);vec3 od=o/sqrt(d2);vec3 orb=vec3(1.,.66,.28)*uOrbA*(max(dot(n,od),0.)*.85+.15)*5.5/(1.+d2*.55);',
' vec3 v=normalize(uCam-p);float br=0.;if(bri>0.){vec3 r=reflect(-v,n);br=pow(max(dot(r,od),0.),40.)*uOrbA*3./(1.+d2*.15)+pow(max(dot(r,uSol),0.),60.)*sh*1.5;}',
' return c*(sol+amb+orb)+vec3(1.,.75,.45)*br*bri;}',
'vec3 nevoa(vec3 c,vec3 p){float d=length(uCam-p);float den=step(p.z,-.02);vec3 h=mix(vec3(.75,.48,.36),vec3(.86,.60,.36)*(.10+.62*zona(p.z)),den);return mix(c,h,1.-exp(-d*mix(.006,.0105,den)));}\n'].join('\n');

var VS_S=V3+'layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;layout(location=3)in float m;uniform mat4 VP,M;out vec3 wp,wn;out vec4 co;flat out int mt;void main(){vec4 w=M*vec4(p,1.);wp=w.xyz;wn=mat3(M)*n;co=c;mt=int(m+.5);gl_Position=VP*w;}';
var FS_S=V3+RUIDO+TOM+'uniform vec3 uSol;\n'+LUZ+[
'in vec3 wp,wn;in vec4 co;flat in int mt;out vec4 o;void main(){vec3 n=normalize(wn),c=co.rgb;float bri=0.,em=co.a;',
'vec2 q=abs(n.y)>.5?wp.xz:abs(n.x)>.5?wp.zy:wp.xy;',
'if(mt==1){vec2 t=q/1.18;vec2 f=abs(fract(t)-.5);float ch=mod(floor(t.x)+floor(t.y),2.);c*=mix(.74,1.06,ch)*(.94+.12*n2(q*3.));c*=1.-.45*smoothstep(.485,.497,max(f.x,f.y));bri=.35;}',
'else if(mt==2){c*=.80+.32*fbm(q.yx*vec2(.7,9.)+floor(q.y*3.)*.0);bri=.10;}',
'else if(mt==3){c*=.93+.12*fbm(q*1.6);}',
'else if(mt==4){float a=smoothstep(.25,-.25,uPassou-wp.z);em=a*.75;bri=.3;}',
'else if(mt==6){c*=.45+1.1*fbm(q*5.)*(.6+.5*n.y);}',
'else if(mt==7){c*=.86+.22*n2(q*26.);float b=step(1.22,abs(wp.x));c=mix(c,vec3(.72,.46,.15),b*.9);}',
'else if(mt==8){c*=.92+.16*fbm(q*2.3)+.05*n2(q*18.);}',
'vec3 l=ilumina(wp,n,c,bri)+c*em*1.5;if(mt==5)l=c*(.35+1.5*co.a*zona(wp.z));o=vec4(tom(nevoa(l,wp)),1.);}'].join('\n');
var VS_D='#version 300 es\nlayout(location=0)in vec3 p;uniform mat4 uLM;void main(){gl_Position=uLM*vec4(p,1.);}',FS_D='#version 300 es\nprecision mediump float;void main(){}';

/* tijolos: a quebra inteira acontece na placa de video */
var VS_T=V3+[
'layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 b;layout(location=3)in vec4 s;',
'uniform mat4 VP;uniform float uQ,uCarga;uniform vec3 uParede,uTam;out vec3 wp,wn,lp,wl;out float vT,vS;flat out int vF;',
'mat3 gira(vec3 a,float g){a=normalize(a);float c=cos(g),q=sin(g),k=1.-c;return mat3(k*a.x*a.x+c,k*a.x*a.y+q*a.z,k*a.x*a.z-q*a.y,k*a.x*a.y-q*a.z,k*a.y*a.y+c,k*a.y*a.z+q*a.x,k*a.x*a.z+q*a.y,k*a.y*a.z-q*a.x,k*a.z*a.z+c);}',
'void main(){vec2 im=b.xy-vec2(0.,1.6);float d=length(im);float t=clamp(uQ*1.55-d*.075-s.x*.08,0.,1.);vT=t;',
' vec3 dir=normalize(vec3(im*vec2(1.,.75)+(s.yz-.5)*1.4,-1.1-s.w*1.9+step(.86,s.x)*3.4));float f=1.-pow(1.-t,2.2);',
' vec3 o=b+dir*f*(4.2+s.w*4.5);o.y+=f*1.6-t*t*9.;float tr=uCarga*(1.-step(.001,t));o.z-=tr*.10*exp(-d*.5);o.xy+=(s.xy-.5)*.03*tr;',
' mat3 R=gira(s.yzw-.5+vec3(.01),t*(5.+s.x*8.));vec3 e=uTam*(1.-smoothstep(.55,1.,t));lp=p;wl=b+p*uTam;wn=R*n;wp=uParede+o+R*(p*e);vS=s.x;vF=n.z>.5?1:0;gl_Position=VP*vec4(wp,1.);}'].join('\n');
var FS_T=V3+RUIDO+TOM+'uniform vec3 uSol;\n'+LUZ+[
'in vec3 wp,wn,lp,wl;in float vT,vS;flat in int vF;out vec4 o;uniform sampler2D uTx;uniform float uCarga;uniform vec3 uTam;void main(){if(vT>=1.)discard;',
'float tx=0.;vec3 c=mix(vec3(.33,.13,.085),vec3(.47,.21,.13),vS)*(.72+.55*fbm(wl.xy*5.+vS*9.));',
'if(vF==1){vec2 u=vec2(wl.x/5.4+.5,1.-wl.y/4.2);if(u.x>0.&&u.x<1.){float a=texture(uTx,u).a*(.86+.2*n2(wl.xy*9.));c=mix(c,vec3(1.,.95,.84),a);tx=a;}}',
'vec3 l=ilumina(wp,normalize(wn),c,0.)*mix(1.,.62,smoothstep(0.,.25,vT))+vec3(1.,.9,.72)*tx*.22;float bd=1.-min((.5-abs(lp.x))*uTam.x,(.5-abs(lp.y))*uTam.y)*16.;float d=length(wl.xy-vec2(0.,1.6));',
'float fis=float(vF)*smoothstep(.1,1.,bd)*uCarga*exp(-d*(1.5-uCarga*1.15));l+=vec3(1.,.55,.16)*(fis*1.5+uCarga*.22*exp(-d*1.3))*(1.-smoothstep(0.,.3,vT));l+=vec3(1.,.42,.12)*vT*(1.-vT)*.22;',
'o=vec4(tom(nevoa(l,wp)),1.);}'].join('\n');

var VS_C=V3+'layout(location=0)in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,.99999,1.);}';
var FS_C=V3+RUIDO+TOM+CEU+'in vec2 v;out vec4 o;uniform vec3 uDir,uLado,uCima;uniform vec4 uLente;uniform float uT;void main(){vec3 d=normalize(uDir+uLado*(v.x+uLente.z)*uLente.x+uCima*(v.y+uLente.w)*uLente.y);vec3 c=ceu(d);vec2 q=d.xz/(max(d.y,0.)+.18)*1.3+uT*.006;float f=fbm(q),g=fbm(q+vec2(.12,-.16));float de=smoothstep(.42,.72,f)*smoothstep(.0,.12,d.y);vec3 nu=mix(vec3(.34,.25,.34),vec3(1.1,.66,.42),clamp((f-g)*3.+.5,0.,1.));c=mix(c,nu,de*.75);o=vec4(tom(c),1.);}';
/* quadros: 0 luz, 1 letreiro, 2 poeira, 3 clarao, 4 feixe */
var VS_Q=V3+'layout(location=0)in vec2 p;uniform mat4 VP;uniform vec3 uPos,uX,uY;uniform vec3 uK;out vec2 v;void main(){v=p*.5+.5;gl_Position=VP*vec4(uPos+uX*p.x+uY*p.y,1.);}';
var FS_Q=V3+RUIDO+'in vec2 v;out vec4 o;uniform sampler2D uTx;uniform int uTipo;uniform float uA,uS,uT;void main(){float r=length(v-.5)*2.,d=max(1.-r,0.);',
FS_Q=FS_Q+'if(uTipo==0){float n=smoothstep(.15,.05,r);o=vec4((vec3(1.,.66,.27)*(pow(d,3.)*.8+pow(d,9.)*.9)+vec3(1.,.95,.82)*n)*uA,0.);}else if(uTipo==1){float a=texture(uTx,vec2(v.x,1.-v.y)).a*uA;o=vec4(vec3(1.,.83,.50)*a,a);}else if(uTipo==2){float f=fbm(v*3.+uS*9.+uT*.05);float a=smoothstep(0.,.9,d)*smoothstep(.25,.7,f)*uA;o=vec4(vec3(.86,.62,.42)*a,a);}else if(uTipo==3){o=vec4(vec3(1.,.80,.50)*pow(d,1.6)*uA,0.);}else{float e=smoothstep(0.,.18,v.y)*smoothstep(1.,.82,v.y)*(1.-v.x)*smoothstep(0.,.04,v.x);o=vec4(vec3(1.,.70,.38)*e*uA*(.7+.5*n2(vec2(v.y*9.+uS,v.x*2.-uT*.08))),0.);}}';
var VS_P=V3+'layout(location=0)in vec4 p;uniform mat4 VP;uniform vec3 uCam;uniform float uT,uPx;out float a;void main(){vec3 b=vec3(12.,9.,18.);vec3 q=p.xyz*b+vec3(sin(uT*.2+p.w*40.),uT*.07+sin(uT*.3+p.w*90.)*.3,cos(uT*.17+p.w*70.));q=mod(q-uCam+b*.5,b)-b*.5+uCam;gl_Position=VP*vec4(q,1.);float d=length(q-uCam);gl_PointSize=clamp(uPx*(.012+.022*p.w)/gl_Position.w,1.,9.);a=smoothstep(10.,5.,d)*smoothstep(.5,2.,d)*(.3+.7*abs(sin(uT*.6+p.w*60.)))*step(q.z,-.3);}';
var FS_P=V3+'in float a;out vec4 o;uniform float uA;void main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(vec3(1.,.78,.45)*pow(max(1.-r,0.),2.)*a*uA,0.);}';
function prog(vs,fs){var p=gl.createProgram();[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(function(s){var h=gl.createShader(s[0]);gl.shaderSource(h,s[1]);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)});gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var nm=gl.getActiveUniform(p,i).name;u[nm]=gl.getUniformLocation(p,nm)}return{p:p,u:u}}
var pS,pD,pT,pC,pQ,pP;
try{pS=prog(VS_S,FS_S);pD=prog(VS_D,FS_D);pT=prog(VS_T,FS_T);pC=prog(VS_C,FS_C);pQ=prog(VS_Q,FS_Q);pP=prog(VS_P,FS_P)}catch(e){console.error('escola 3D:',e.message);root.classList.add('sem3d');return}

/* ---------- construcao ---------- */
var COR={parede:hx('#e9dcc0'),fora:hx('#dfc496'),verde:hx('#1d5440'),verde2:hx('#143c30'),ouro:hx('#c9943c'),madeira:hx('#8a5a34'),escura:hx('#4a2f1e'),piso:hx('#d9c8a6'),pedra:hx('#cdbfa6'),azul:hx('#1b2443'),vidro:hx('#ffcf87'),lousa:hx('#1c4a3a'),folha:hx('#3f6a35'),chao:hx('#a8937a'),metal:hx('#2c6a56'),branco:hx('#f6efe0')};
function Obra(){this.d=[]}
Obra.prototype={
 tri:function(a,b,c,n,co,em,m){var d=this.d;[a,b,c].forEach(function(p,i){var q=n.length===3&&n[0].length?n[i]:n;d.push(p[0],p[1],p[2],q[0],q[1],q[2],co[0],co[1],co[2],em||0,m||0)})},
 caixa:function(x,y,z,sx,sy,sz,co,m,em,rx){var s=this,c=Math.cos(rx||0),g=Math.sin(rx||0);function P(a,b,e){var q=[a*sx/2,b*sy/2,e*sz/2];return[x+q[0],y+q[1]*c-q[2]*g,z+q[1]*g+q[2]*c]}
  function N(n){return[n[0],n[1]*c-n[2]*g,n[1]*g+n[2]*c]}
  [[[1,0,0],[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,0,0],[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[0,1,0],[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[0,-1,0],[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],[[0,0,1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[0,0,-1],[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]].forEach(function(f){var q=f.slice(1).map(function(v){return P(v[0],v[1],v[2])}),n=N(f[0]);s.tri(q[0],q[1],q[2],n,co,em,m);s.tri(q[0],q[2],q[3],n,co,em,m)})},
 tubo:function(x,y0,y1,z,r0,r1,co,m,em,n){n=n||14;for(var i=0;i<n;i++){var a=i/n*6.2832,b=(i+1)/n*6.2832,A=[Math.cos(a),0,Math.sin(a)],B=[Math.cos(b),0,Math.sin(b)],p=function(D,r,y){return[x+D[0]*r,y,z+D[2]*r]};this.tri(p(A,r0,y0),p(A,r1,y1),p(B,r1,y1),[A,A,B],co,em,m);this.tri(p(A,r0,y0),p(B,r1,y1),p(B,r0,y0),[A,B,B],co,em,m)}},
 bola:function(x,y,z,r,co,m,em,rug){var N=12,M=8,f=function(i,j){var a=i/N*6.2832,b=j/M*3.1416,n=[Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)],q=r*(1+(rug||0)*Math.sin(a*3+x)*Math.sin(b*4+z));return[[x+n[0]*q,y+n[1]*q,z+n[2]*q],n]};for(var i=0;i<N;i++)for(var j=0;j<M;j++){var a=f(i,j),b=f(i+1,j),c=f(i+1,j+1),d=f(i,j+1);this.tri(a[0],b[0],c[0],[a[1],b[1],c[1]],co,em,m);this.tri(a[0],c[0],d[0],[a[1],c[1],d[1]],co,em,m)}},
 vao:function(){var a=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.d),gl.STATIC_DRAW);[[3,0],[3,12],[4,24],[1,40]].forEach(function(q,i){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,q[0],gl.FLOAT,false,44,q[1])});gl.bindVertexArray(null);return{v:a,n:this.d.length/11}}};
var ob=new Obra(),C=COR,i,j;
// fachada com vao da porta (4.4 x 5.6)
var VP4=4.4,HP=5.6,LF=15,HF=11.5;
[-1,1].forEach(function(s){
 ob.caixa(s*(VP4/2+(LF-VP4/2)/2),.55,-.3,LF-VP4/2,1.1,.66,C.pedra,8);
 // paredes entre janelas
 var bx=[[2.2,3.3],[5.1,6.7],[8.5,10.1],[11.9,15]];bx.forEach(function(b){ob.caixa(s*(b[0]+b[1])/2,6.3,-.3,b[1]-b[0],10.4,.6,C.fora,3)});
 [4.2,7.6,11].forEach(function(x){[[1.1,1.9],[5,6.5],[9.6,11.5]].forEach(function(y){ob.caixa(s*x,(y[0]+y[1])/2,-.3,1.8,y[1]-y[0],.6,C.fora,3)});
  [[1.9,5],[6.5,9.6]].forEach(function(y){var m=(y[0]+y[1])/2,h=y[1]-y[0];ob.caixa(s*x,m,-.5,1.8,h,.06,C.vidro,5,.55);ob.caixa(s*x,m,-.3,.09,h,.1,C.branco,0);ob.caixa(s*x,m+.3,-.3,1.8,.09,.1,C.branco,0);ob.caixa(s*x,y[0]-.08,.08,2.1,.16,.34,C.branco,8);ob.caixa(s*x,y[1]+.1,.05,2.1,.2,.24,C.branco,8)})});
 // portico
 [2.75,4.6].forEach(function(x,q){if(q)return;ob.caixa(s*x,.25,1.5,1.05,.5,1.05,C.pedra,8);ob.tubo(s*x,.5,6.3,1.5,.40,.33,C.branco,8,0,20);ob.caixa(s*x,6.42,1.5,1,.26,1,C.branco,8)});
 ob.caixa(s*2.32,2.8,-.25,.24,5.6,.9,C.verde,0);
 // jardim
 for(j=0;j<5;j++)ob.bola(s*(4.1+j*1.9),.55,1.5+(j%2)*.3,.82,C.folha,6,0,.06);
 ob.tubo(s*9.4,0,3.4,4.6,.24,.17,C.escura,2);[[0,4.6,0,1.9],[1.1,4,.3,1.3],[-1,4.1,-.3,1.35],[.2,5.7,0,1.3]].forEach(function(b){ob.bola(s*9.4+b[0],b[1],4.6+b[2],b[3],C.folha,6,0,.1)});
 [5.2].forEach(function(x){ob.tubo(s*x,0,3.3,6.5,.07,.05,C.azul,0);ob.bola(s*x,3.5,6.5,.22,C.vidro,5,1)});
});
ob.caixa(0,8.55,-.3,VP4,5.9,.6,C.fora,3);ob.caixa(0,6.85,.9,7.2,.62,2.3,C.branco,8);ob.caixa(0,7.26,.9,7.6,.2,2.6,C.branco,8);
ob.caixa(0,8.35,.06,6.6,1.5,.16,C.verde2,0);ob.caixa(0,9.16,.1,6.9,.12,.26,C.ouro,0,.1);ob.caixa(0,7.55,.1,6.9,.12,.26,C.ouro,0,.1);
ob.caixa(0,11.65,-.2,30.6,.4,1.2,C.branco,8);ob.caixa(0,12.05,-.5,30,.5,1,C.azul,0);
(function(){var a=[-5,12.2,.1],b=[5,12.2,.1],c=[0,14.4,.1];ob.tri(a,b,c,[0,0,1],C.fora,0,3);ob.caixa(-2.5,13.4,.1,.01,.01,.01,C.branco,0)})();
ob.tubo(0,14,16.5,-.4,.05,.04,C.ouro,0);
for(i=0;i<3;i++)ob.caixa(0,-.14-i*.16+.0,2.9+i*.45,8.6+i*.8,.16,1.0+i*.0,C.pedra,8);
ob.caixa(0,-.1,1.1,8.2,.2,3,C.pedra,8);ob.caixa(0,-.62,22,70,.2,46,C.chao,1);ob.caixa(0,-.5,13,3.6,.06,20,C.pedra,1);
// saguao, lances de escada e patamares
ob.caixa(0,-.1,-4.5,12,.2,9,C.piso,1);
for(i=0;i<3;i++){for(j=0;j<DEG;j++){var z=-9-i*LANCE-(j+.5)*.5,y=i*4+(j+1)*4/DEG;ob.caixa(0,y-.25,z,12,.5,.5,C.pedra,8);ob.caixa(0,y+.008,z,2.7,.02,.5,C.verde,7);ob.caixa(0,y-.14,z+.256,2.7,.27,.014,C.verde,7);ob.caixa(0,y+.012,z+.235,11.8,.035,.05,C.ouro,4);
  [-1,1].forEach(function(s){ob.caixa(s*5.86,y+.55,z,.1,1.1,.5,C.verde,0);ob.caixa(s*5.84,y+1.12,z,.14,.06,.5,C.ouro,0)})}
 var zp=-16-i*LANCE-(i<2?2:9),cz=i<2?4:18;ob.caixa(0,(i+1)*4-.25,zp,12,.5,cz,i<2?C.piso:C.piso,1);ob.caixa(0,(i+1)*4+.008,zp,2.7,.02,cz,C.verde,7);
 [-1,1].forEach(function(s){ob.caixa(s*5.86,(i+1)*4+.55,zp,.1,1.1,cz,C.verde,0);ob.caixa(s*5.84,(i+1)*4+1.12,zp,.14,.06,cz,C.ouro,0);
  // corrimao
  var z0=-9-i*LANCE,z1=z0-7;ob.caixa(s*5.35,i*4+2+1.05,(z0+z1)/2,.09,.09,Math.hypot(7,4),C.ouro,0,.06,Math.atan2(4,7));for(j=0;j<8;j++)ob.caixa(s*5.35,i*4+.5+j*.55+.05,z0-.5-j*.96,.05,1.0,.05,C.escura,0)})}
ob.caixa(0,.008,-4.6,2.7,.02,8.6,C.verde,7);
// paredes laterais: esquerda com lousas e portas; direita com janelas por onde entra o sol
for(z=0;z>-54;z-=3.6){var zc=z-1.8,f=piso(zc),f0=Math.min(piso(z),piso(z-3.6)),y0=f+2.0,y1=Math.min(f+6.9,18.9);
 ob.caixa(-6.05,9.5,zc,.3,21,3.6,C.parede,3);ob.caixa(-5.84,10,z-.0,.28,20,.5,C.branco,3);ob.caixa(5.84,10,z-.0,.28,20,.5,C.branco,3);
 ob.caixa(6.05,(y0-1)/2,zc,.3,y0+1,3.6,C.parede,3);ob.caixa(6.05,(y1+20)/2,zc,.3,20-y1,3.6,C.parede,3);
 ob.caixa(6.05,(y0+y1)/2,zc-1.45,.3,y1-y0,.7,C.parede,3);ob.caixa(6.05,(y0+y1)/2,zc+1.45,.3,y1-y0,.7,C.parede,3);
 ob.caixa(6.05,(y0+y1)/2,zc,.07,y1-y0,.07,C.branco,0);[.33,.66].forEach(function(q){ob.caixa(6.05,mix(y0,y1,q),zc,.07,.07,2.2,C.branco,0)});ob.caixa(5.9,y0-.06,zc,.5,.12,2.5,C.branco,8);
 ob.caixa(0,19.3,z,12,.5,.34,C.escura,2);
 if(z<-5&&z>-50){ob.caixa(-5.86,f+3.5,zc,.08,1.75,2.5,C.madeira,2);ob.caixa(-5.81,f+3.5,zc,.06,1.52,2.26,C.lousa,8);for(j=0;j<3;j++)ob.caixa(-5.775,f+3.9-j*.36,zc+.1*j,.01,.045,1.5-.35*j,C.branco,0,.12)}}
ob.caixa(0,20,-27,12.6,.3,55,C.parede,3);
// armarios da entrada
[-1,1].forEach(function(s){for(j=0;j<8;j++)for(i=0;i<2;i++){var zz=-1.3-j*.66,yy=.62+i*1.12;ob.caixa(s*5.55,yy,zz,.5,1.08,.62,C.metal,0);for(var q=0;q<3;q++)ob.caixa(s*5.295,yy+.3-q*.07,zz,.01,.025,.34,C.verde2,0);ob.caixa(s*5.28,yy-.05,zz+.2,.04,.13,.04,C.ouro,0)}
 ob.caixa(s*3.9,.46,-4,.5,.09,2.6,C.madeira,2);[-1,1].forEach(function(t){ob.caixa(s*3.9,.21,-4+t*1.1,.42,.42,.09,C.escura,0)})});
// luminarias
[-3.6,-7.2,-14.4,-18.2,-25.2,-29.2,-36,-42,-47].forEach(function(z){[-3.1,3.1].forEach(function(x){var y=piso(z)+6.6;ob.tubo(x,y+.3,19.5,z,.02,.02,C.ouro,0,0,5);ob.bola(x,y,z,.30,C.vidro,5,1)})});
// salao final: arco aberto para o nascer do sol
var zf=-53.6;[-1,1].forEach(function(s){ob.caixa(s*4.75,13.3,zf,2.7,2.8,.5,C.parede,3);ob.caixa(s*3.45,13.3,zf+.1,.24,2.6,.7,C.ouro,0,.05)});
for(i=0;i<14;i++){var a0=i/14*Math.PI,a1=(i+1)/14*Math.PI,ma=(a0+a1)/2;(function(){var r=3.4,Y=14.6,p=function(a,r,o){return[Math.cos(a)*r,Y+Math.sin(a)*r*.95,zf+.25+(o||0)]};ob.tri(p(a0,r),p(a0,r+7),p(a1,r+7),[0,0,1],C.parede,0,3);ob.tri(p(a0,r),p(a1,r+7),p(a1,r),[0,0,1],C.parede,0,3);ob.tri(p(a0,r-.03,.12),p(a0,r+.3,.12),p(a1,r+.3,.12),[0,0,1],C.ouro,.25,0);ob.tri(p(a0,r-.03,.12),p(a1,r+.3,.12),p(a1,r-.03,.12),[0,0,1],C.ouro,.25,0)})()}
var escola=ob.vao();
// porta: folha com dobradica em x=0
var op=new Obra();op.caixa(1.1,2.8,0,2.2,5.6,.12,C.verde,0);[[1.1,1.1,1.6,1.5],[1.1,3.05,1.6,1.7]].forEach(function(b){op.caixa(b[0],b[1],0,b[2],b[3],.16,C.verde2,0)});op.caixa(1.1,4.75,0,1.6,1.1,.16,C.vidro,5,.7);op.tubo(1.95,2.2,3.3,.14,.035,.035,C.ouro,0,.15,8);var porta=op.vao();
// tijolos
var ot=new Obra();ot.caixa(0,0,0,1,1,1,[1,1,1]);var TB=[.98,.525,.5],NT=[];
for(j=0;j<8;j++)for(i=0;i<13;i++){var x=(i-6)*.98+(j%2?.245:-.245);if(Math.abs(x)>6)continue;NT.push(x,.262+j*.525,0,rnd(),rnd(),rnd(),rnd())}
var tij=(function(){var a=gl.createVertexArray(),b=gl.createBuffer(),d=[];for(var i=0;i<ot.d.length;i+=11)d.push.apply(d,ot.d.slice(i,i+6));gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);[0,1].forEach(function(k){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,k*12)});
 b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(NT),gl.STATIC_DRAW);[[2,3,0],[3,4,12]].forEach(function(k){gl.enableVertexAttribArray(k[0]);gl.vertexAttribPointer(k[0],k[1],gl.FLOAT,false,28,k[2]);gl.vertexAttribDivisor(k[0],1)});gl.bindVertexArray(null);return{v:a,n:36,q:NT.length/7}})();
function simples(arr,t){var a=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,t,gl.FLOAT,false,0,0);gl.bindVertexArray(null);return a}
var quad=simples([-1,-1,1,-1,-1,1,1,1],2),NP=pequeno?90:180,pp=[];for(i=0;i<NP*4;i++)pp.push(rnd());var pontos=simples(pp,4);

/* ---------- textos pintados ---------- */
var sujo=true;
function pinta(un,w,h,f){var t=gl.createTexture();function faz(){var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.textAlign='center';x.fillStyle='#fff';f(x);gl.activeTexture(gl.TEXTURE0+un);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);sujo=true}faz();if(document.fonts&&document.fonts.load)Promise.all([document.fonts.load('600 40px "Bodoni Moda"'),document.fonts.load('800 40px Inter')]).then(faz,function(){})}
(cv.dataset.paredes||'||').split('|').forEach(function(t,i){pinta(2+i,1024,796,function(x){x.font='600 400px "Bodoni Moda",Georgia,serif';x.fillText(String(i+1),512,400);x.font='800 76px Inter,Arial,sans-serif';var l=t.split('/');l.forEach(function(s,j){x.fillText(s,512,520+j*92)})})});
pinta(5,1024,200,function(x){x.font='600 128px "Bodoni Moda",Georgia,serif';x.fillText('Escola da Libras',512,142);x.strokeStyle='#fff';x.lineWidth=3;x.strokeText('Escola da Libras',512,142)});
pinta(6,1024,256,function(x){x.font='600 230px "Bodoni Moda",Georgia,serif';if('letterSpacing'in x)x.letterSpacing='14px';x.fillText('LIBRAS',512,212);x.strokeStyle='#fff';x.lineWidth=9;x.strokeText('LIBRAS',512,212)});

/* ---------- sombra do sol, calculada uma vez ---------- */
var LM;(function(){var l=SOL,a=norm(cross([0,0,1],l)),b=cross(l,a),mi=[1e9,1e9,1e9],ma=[-1e9,-1e9,-1e9];[-7,7].forEach(function(x){[-1,20.5].forEach(function(y){[1,-55].forEach(function(z){[a,b,l].forEach(function(e,i){var d=dot(e,[x,y,z]);mi[i]=Math.min(mi[i],d);ma[i]=Math.max(ma[i],d)})})})});
 var s=[0,1,2].map(function(i){return 2/(ma[i]-mi[i])}),t=[0,1,2].map(function(i){return -(ma[i]+mi[i])/(ma[i]-mi[i])});
 LM=new Float32Array([a[0]*s[0],b[0]*s[1],-l[0]*s[2],0,a[1]*s[0],b[1]*s[1],-l[1]*s[2],0,a[2]*s[0],b[2]*s[1],-l[2]*s[2],0,t[0],t[1],-t[2],1]);
 var N=2048,tx=gl.createTexture(),fb=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tx);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,N,N);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tx,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,N,N);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(pD.p);gl.uniformMatrix4fv(pD.u.uLM,false,LM);gl.bindVertexArray(escola.v);gl.drawArrays(gl.TRIANGLES,0,escola.n);gl.bindFramebuffer(gl.FRAMEBUFFER,null)})();

/* ---------- roteiro: posicao da camera por etapa ---------- */
var W,H,asp,ret,fov,R,marcas=[],escala=1,LW=1,LH=1;
function roteiro(){var r=ret;return[
 {c:r?[0,2.7,21.5]:[0,2.6,18],a:r?[0,5.2,0]:[0,5.4,0],o:r?[-.24,0]:[.27,.0]},
 {c:[0,2.9,5.4],a:[0,3.1,-10],o:r?[0,0]:[.24,0]},
 {c:[0,5.3,-1.5],a:[0,7.4,-20],o:r?[0,0]:[.24,0]},
 {c:[0,3.3,r?-5.2:-6.2],a:[0,5.5,-17],o:r?[0,0]:[.26,0]},
 {c:[0,7.3,r?-16.2:-17.2],a:[0,9.5,-28],o:r?[0,0]:[.26,0]},
 {c:[0,11.3,r?-27.2:-28.2],a:[0,13.5,-39],o:r?[0,0]:[.26,0]},
 {c:[0,14.6,-40],a:[0,15.9,-54],o:r?[0,0]:[.2,0]},
 {c:[0,14.6,-42.5],a:[0,16.1,-54],o:[0,0]}]}
function medir(){W=cv.clientWidth;H=cv.clientHeight;asp=W/H;ret=asp<.85;R=roteiro();fov=ret?1.06:.84;var dpr=Math.min(devicePixelRatio||1,pequeno?1.7:1.5)*escala;LW=Math.round(W*dpr);LH=Math.round(H*dpr);
 var y0=scrollY,vh=innerHeight;marcas=[[0,0]];document.querySelectorAll('[data-p]').forEach(function(e){var q=e.dataset.p.split(',').map(Number),b=e.getBoundingClientRect(),m=b.top+y0+b.height/2;marcas.push([m-vh*.98,q[0]],[m-vh*.16,q[1]])});
 marcas.sort(function(a,b){return a[1]-b[1]});for(var i=1;i<marcas.length;i++)marcas[i][0]=Math.max(marcas[i][0],marcas[i-1][0]+1);sujo=true}
function kDe(y){var m=marcas;if(y<=m[0][0])return m[0][1];for(var i=1;i<m.length;i++)if(y<=m[i][0])return mix(m[i-1][1],m[i][1],(y-m[i-1][0])/(m[i][0]-m[i-1][0]));return m[m.length-1][1]}
// no celular a cena aparece em janelas: o foco acompanha a janela visivel
var janelas=[].slice.call(document.querySelectorAll('.cena .vao,.etapa .vao,.destino figure,.abre .espaco,.fecho .espaco')),foco=0;
function focar(){if(!ret||!janelas.length)return 0;var s=0,w=0;janelas.forEach(function(e){var b=e.getBoundingClientRect(),v=Math.min(b.bottom,H)-Math.max(b.top,58);if(v<=0)return;v=v*v;w+=v;s+=v*clamp(1-2*(b.top+b.height/2+12)/H,-1.15,1.15)});return w?foco=s/w:foco}
var mx=0,my=0,sx=0,sy=0,ligado=true;
if(!calmo&&matchMedia('(hover:hover)').matches)addEventListener('pointermove',function(e){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true});

// caminho da luz: entra, sobe cada lance, bate na parede, quebra e segue
function luz(k,T){var z,x=Math.sin(T*.9)*.16,y=0;
 if(k<3){var e=suave(.3,2.2,k);z=mix(4.6,-7.6,e);x+=Math.sin(T*.7)*.8*(1-suave(2.4,3,k))+(ret?-.0:.0);y=mix(2.3,1.9,e)+Math.sin(T*1.3)*.14}
 else{var i=Math.min(Math.floor(k-3),2),f=k-3-i,a=ZP[i]+.95,b0=i?ZP[i-1]-1.1:-7.6;if(k>=6){var g=clamp(k-6,0,1);return[x,mix(piso(ZP[2]-1.5)+1.9,17.6,suave(0,.9,g)),mix(ZP[2]-1.5,-50,suave(0,.8,g))]}
  var fim=i<2?ZP[i]-1.1:ZP[2]-1.5;z=mix(b0,a,suave(0,.36,f));var bate=suave(.36,.41,f)*(1-suave(.41,.46,f))*.9;z+=bate;z=mix(z,fim,suave(.50,.80,f));x*=1-suave(.2,.4,f);y=1.6+Math.sin(T*1.3)*.1*(1-suave(.25,.4,f))}
 return[x,piso(z)+y,z]}

function desenha(k,T){
 if(cv.width!==LW||cv.height!==LH){cv.width=LW;cv.height=LH}
 var kc=k;if(k>=3&&k<6){var i0=Math.floor(k);kc=i0+suave(.66,1,k-i0)}
 var i=clamp(Math.floor(kc),0,6),t=clamp(kc-i,0,1),e=i<2?t:t*t*(3-2*t),A=R[i],B=R[i+1],c=mix3(A.c,B.c,e),a=mix3(A.a,B.a,e),ox=mix(A.o[0],B.o[0],e),oy=mix(A.o[1],B.o[1],e)+focar();
 var Q=[0,1,2].map(function(w){return clamp((k-3-w-.47)/.47,0,1)}),G=[0,1,2].map(function(w){return suave(.24,.47,k-3-w)*(k-3-w>-.5?1:0)});
 var tre=0;Q.forEach(function(q){if(q>0&&q<.35)tre=Math.max(tre,1-q/.35)});if(calmo)tre=0;
 c[0]+=sx*.5+Math.sin(T*.23)*.05+Math.sin(T*41)*.035*tre;c[1]+=-sy*.25+Math.sin(T*.31)*.03+Math.cos(T*47)*.035*tre;
 var dir=norm(sub(a,c)),lado=norm(cross(dir,[0,1,0])),cima=cross(lado,dir),ty=Math.tan(fov/2),tx=ty*asp,n=.12,f=140;
 var P=new Float32Array([1/tx,0,0,0,0,1/ty,0,0,-ox,-oy,-(f+n)/(f-n),-1,0,0,-2*f*n/(f-n),0]);
 var Vw=new Float32Array([lado[0],cima[0],-dir[0],0,lado[1],cima[1],-dir[1],0,lado[2],cima[2],-dir[2],0,-dot(lado,c),-dot(cima,c),dot(dir,c),1]),VP=mul(P,Vw);
 var or=luz(k,T),orA=(1-suave(6.5,6.95,k))*(1+.35*Math.max(G[0]*(1-Q[0]),G[1]*(1-Q[1]),G[2]*(1-Q[2])));
 var Z=[.26+.34*suave(.7,1.9,k)+.4*suave(0,.5,Q[0]),.10+.9*suave(.05,.6,Q[0]),.10+.9*suave(.05,.6,Q[1]),.10+.9*suave(.05,.6,Q[2])];
 var passou=k<3?0:or[2]; // degraus acesos atras da luz
 function usa(p){gl.useProgram(p.p);var u=p.u;u.VP&&gl.uniformMatrix4fv(u.VP,false,VP);u.uT&&gl.uniform1f(u.uT,T);u.uCam&&gl.uniform3fv(u.uCam,c);u.uSol&&gl.uniform3fv(u.uSol,SOL);if(u.uSh){gl.uniform1i(u.uSh,1);gl.uniformMatrix4fv(u.uLM,false,LM);gl.uniform3fv(u.uOrb,or);gl.uniform1f(u.uOrbA,orA);gl.uniform4fv(u.uZ,Z);u.uPassou&&gl.uniform1f(u.uPassou,passou)}return u}
 gl.viewport(0,0,LW,LH);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);
 var u=usa(pS),I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];gl.uniformMatrix4fv(u.M,false,I);gl.bindVertexArray(escola.v);gl.drawArrays(gl.TRIANGLES,0,escola.n);
 if(c[2]>-3){var ab=suave(.3,.95,k)*1.75+.10;[[-2.2,1],[2.2,-1]].forEach(function(d){var g=d[1]>0?ab:Math.PI-ab,co=Math.cos(g),s=Math.sin(g);gl.uniformMatrix4fv(u.M,false,[co,0,-s,0,0,1,0,0,s,0,co,0,d[0],0,-.3,1]);gl.bindVertexArray(porta.v);gl.drawArrays(gl.TRIANGLES,0,porta.n)})}
 // paredes
 u=usa(pT);gl.uniform3fv(u.uTam,TB);gl.bindVertexArray(tij.v);ZP.forEach(function(z,w){if(Q[w]>=1||c[2]<z-3)return;gl.uniform3f(u.uParede,0,(w+1)*4,z);gl.uniform1f(u.uQ,Q[w]);gl.uniform1f(u.uCarga,G[w]);gl.uniform1i(u.uTx,2+w);gl.drawArraysInstanced(gl.TRIANGLES,0,tij.n,tij.q)});
 // ceu so onde sobrou
 gl.depthFunc(gl.LEQUAL);gl.depthMask(false);u=usa(pC);gl.uniform3fv(u.uDir,dir);gl.uniform3fv(u.uLado,lado);gl.uniform3fv(u.uCima,cima);gl.uniform4f(u.uLente,tx,ty,-ox,-oy);gl.bindVertexArray(quad);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthFunc(gl.LESS);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 u=usa(pQ);function q(tp,pos,X,Y,al,s,un){if(al<.004)return;gl.uniform1i(u.uTipo,tp);gl.uniform1i(u.uTx,un||5);gl.uniform1f(u.uA,al);gl.uniform1f(u.uS,s||0);gl.uniform3fv(u.uPos,pos);gl.uniform3fv(u.uX,X);gl.uniform3fv(u.uY,Y);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 function vira(tp,pos,r,al,s){q(tp,pos,lado.map(function(v){return v*r}),cima.map(function(v){return v*r}),al,s)}
 if(c[2]>.2)q(1,[0,8.35,.17],[3.15,0,0],[0,.615,0],1,0,5);
 if(c[2]<-26)q(1,[0,18.72,zf+.5],[2.0,0,0],[0,.5,0],suave(.3,1,Q[2]),0,6);
 // feixes de sol das janelas
 if(c[2]<6)for(var b=0;b<14;b++){var zc=-b*3.6-1.8,fl=piso(zc),zo=zc<-38.8?Z[3]:zc<-27.8?Z[2]:zc<-16.8?Z[1]:Z[0];if(zc>c[2]+1||zc<c[2]-30)continue;for(var g=-1;g<2;g++){var L=9.5,y0=fl+2,y1=fl+6.9,m=[5.85-SOL[0]*L/2,(y0+y1)/2-SOL[1]*L/2,zc+g*.7-SOL[2]*L/2];q(4,m,[-SOL[0]*L/2,-SOL[1]*L/2,-SOL[2]*L/2],[0,(y1-y0)/2,0],.085*zo*suave(.8,2,k),b+g)}}
 // clarao e poeira da quebra
 ZP.forEach(function(z,w){var p=Q[w],y=(w+1)*4;if(G[w]>0&&p<1&&c[2]>z-1){vira(3,[0,y+1.6,z+.4],2.2+p*9,G[w]*.16*(1-suave(0,.1,p))+Math.max(0,1-p*3.2)*suave(0,.05,p)*.7);if(p>0)for(var j=0;j<9;j++){var g=j*2.4,r=1+p*3.4;vira(2,[Math.cos(g)*r*1.3,y+.8+Math.abs(Math.sin(g*1.7))*2*(.4+p)-p*.6,z-.6-p*2+Math.sin(g)*.8],1.2+p*1.9,.42*suave(0,.12,p)*(1-suave(.35,1,p)),j)}}});
 // rastro e luz
 if(orA>.01){if(k>3&&k<6.4)for(var s=7;s>0;s--){var w=luz(Math.max(k-s*.014,3),T-s*.05);vira(0,w,.62-.06*s,orA*(.42-.05*s),0)}
  var pu=1+Math.sin(T*2.4)*.07;vira(0,or,(ret?1.15:1.25)*pu,orA)}
 vira(3,[0,15.2,-60],9,.30*Z[3]*suave(5.4,6.6,k));
 u=usa(pP);gl.uniform1f(u.uPx,LH/ty);gl.uniform1f(u.uA,.8);gl.bindVertexArray(pontos);gl.drawArrays(gl.POINTS,0,NP);
 gl.depthMask(true)}

/* ---------- ciclo ---------- */
var vistas=new Set(),jan=document.querySelectorAll('[data-janela]');
if(window.IntersectionObserver){var io=new IntersectionObserver(function(es){es.forEach(function(e){e.isIntersecting?vistas.add(e.target):vistas.delete(e.target)});sujo=true},{rootMargin:'80px'});jan.forEach(function(e){io.observe(e)})}else jan.forEach(function(e){vistas.add(e)});
var k=null,ant=0,lento=0,quadros=0,t0=performance.now(),ultimo=null;
function ciclo(ag){if(!ligado)return;requestAnimationFrame(ciclo);if(document.hidden)return;var bruto=ag-ant,dt=Math.min(bruto/1000,.1);ant=ag;var alvo=kDe(scrollY);
 if(!vistas.size){k=alvo;quadros=0;return}
 if(calmo){if(!sujo&&ultimo===alvo)return;ultimo=alvo;sujo=false;k=alvo;desenha(alvo,3);return}
 if(k===null||Math.abs(alvo-k)>2.5)k=alvo;k+=(alvo-k)*(1-Math.exp(-dt*7));sx+=(mx-sx)*(1-Math.exp(-dt*3));sy+=(my-sy)*(1-Math.exp(-dt*3));desenha(k,(ag-t0)/1000+3);
 if(++quadros>20&&bruto<400){lento=lento*.95+bruto*.05;if(quadros>70&&lento>27&&escala>.5){escala*=.82;quadros=0;lento=0;medir()}}}
cv.addEventListener('webglcontextlost',function(e){e.preventDefault();ligado=false;root.classList.add('sem3d')});
var tm;function remede(){clearTimeout(tm);tm=setTimeout(medir,120)}
var lw=innerWidth;addEventListener('resize',function(){if(pequeno&&innerWidth===lw)return;lw=innerWidth;remede()});if(window.ResizeObserver)new ResizeObserver(remede).observe(document.body);
medir();requestAnimationFrame(ciclo);root.classList.add('com3d');
window.__mundo={k:function(){return k},escala:function(){return escala},foto:function(q){ligado=false;desenha(q,3)}};
})();
