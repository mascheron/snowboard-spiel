/* Motorradrennen, Teil 1: Strecken und Landschaft.
   Eine Strecke ist ein geschlossener Kurs aus Stützpunkten. Alles Fahren rechnet in s (Meter entlang der Strecke)
   und w (Meter quer, rechts positiv). at(s) liefert Lage und Krümmung, hoehe(s,w) den Boden darunter.
   MOTO.Strecke(id) rechnet nur, MOTO.Welt(strecke) baut daraus die sichtbare Landschaft. */
(function(){
"use strict";
var M=window.MOTO=window.MOTO||{};
var clamp=M.clamp=function(v,a,b){ return v<a?a:v>b?b:v; };
var mix=M.mix=function(a,b,t){ return a+(b-a)*t; };
var weich=M.weich=function(a,b,x){ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
M.Zufall=function(n){ var s=(n*9301+49297)>>>0; return function(){ s=(s+0x6D2B79F5)>>>0; var t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
function rausch2(x,z){ var i=Math.floor(x), j=Math.floor(z), f=x-i, g=z-j; f=f*f*(3-2*f); g=g*g*(3-2*g);
  function h(a,b){ var n=Math.sin(a*127.1+b*311.7)*43758.5453; return n-Math.floor(n); }
  return mix(mix(h(i,j),h(i+1,j),f),mix(h(i,j+1),h(i+1,j+1),f),g); }
function fbm(x,z){ return rausch2(x,z)*.55+rausch2(x*2.1+7,z*2.1+3)*.28+rausch2(x*4.3+1,z*4.3+9)*.17; }

/* ---- Kurse: [x, z, Höhe] ---- */
M.KURSE={
  alpenring:{ name:'Alpenring', art:'strasse', info:'Schnelle Gerade, Bergab-Kehre', runden:2, halb:6.5, rand:14, licht:'tag', start:520,
    p:[[-420,0,2],[-220,0,1],[0,0,0],[220,0,0],[390,4,1],[490,50,3],[505,140,6],[440,205,9],[330,222,12],[235,275,16],[220,370,20],[290,440,23],[410,455,24],[505,520,22],[490,620,18],[380,650,15],[215,605,13],[70,525,14],[-55,430,16],[-90,310,15],[-175,240,12],[-280,275,10],[-340,380,10],[-440,430,9],[-555,375,7],[-595,240,5],[-580,110,3],[-520,25,2]] },
  kuestenring:{ name:'Küstenring', art:'strasse', info:'Flüssige Bögen im Abendlicht', runden:2, halb:6.5, rand:14, licht:'abend', start:430,
    p:[[-350,0,5],[-150,0,5],[50,0,5],[250,-10,6],[400,-60,8],[520,-40,10],[570,60,12],[510,160,13],[390,190,12],[280,260,10],[290,370,8],[390,440,7],[400,550,7],[290,610,8],[130,570,10],[20,480,12],[-90,390,13],[-210,400,12],[-300,490,10],[-430,480,8],[-490,370,6],[-440,260,5],[-450,150,5],[-460,60,5],[-420,10,5]] },
  kiesgrube:{ name:'Kiesgrube', art:'cross', info:'Tables, Doubles und Wellen', runden:3, halb:4.6, rand:6, licht:'tag', start:75, boden:'sand', folge:['table','double','wellen','kuppe','table','double','kuppe'],
    p:[[-150,0,0],[-90,0,0],[-20,0,0],[50,0,0],[105,2,0],[143,18,1],[143,46,2],[108,60,2],[50,58,2],[-20,60,3],[-62,66,4],[-84,90,5],[-66,116,5],[-20,122,4],[50,118,4],[110,120,5],[152,136,6],[158,168,6],[122,188,5],[50,182,3],[-30,190,3],[-110,182,3],[-168,172,3],[-206,136,2],[-208,86,1],[-206,36,0],[-190,8,0]] },
  waldcross:{ name:'Waldcross', art:'cross', info:'Bergauf, Kehren und weite Sprünge', runden:3, halb:4.6, rand:6, licht:'wald', start:75, boden:'erde', folge:['double','table','kuppe','wellen','table','kuppe','double'],
    p:[[-140,0,2],[-70,0,2],[0,0,2],[70,-4,3],[130,-20,6],[185,-18,9],[212,14,11],[196,52,12],[146,66,11],[90,60,9],[36,72,8],[18,108,9],[44,140,12],[104,144,15],[164,142,17],[200,168,18],[188,206,17],[140,220,14],[70,212,10],[0,216,8],[-60,200,7],[-84,158,6],[-74,110,5],[-104,74,4],[-154,82,4],[-190,64,3],[-186,18,2]] }
};
M.REIHE={ strasse:['alpenring','kuestenring'], cross:['kiesgrube','waldcross'] };

/* Physikwerte des Untergrunds: Querhaftung, Bremse, Traktion in m/s² */
M.BODEN={ strasse:{ quer:13.2, brems:11, zug:9.2 }, cross:{ quer:9.4, brems:7.2, zug:7.4 } };

function catmull(P){ // geschlossene, zentripetale Kurve, danach auf gleiche Abstände gebracht
  var pts=P.map(function(q){ return new THREE.Vector3(q[0],q[2],q[1]); }), c=new THREE.CatmullRomCurve3(pts,true,'centripetal'); c.arcLengthDivisions=4000; return c; }

M.Strecke=function(id){
  var K=M.KURSE[id], cross=K.art==='cross', c=catmull(K.p), L0=c.getLength(), N=Math.round(L0/(cross?1:2)), ds=L0/N, i, j;
  var X=new Float32Array(N), Z=new Float32Array(N), B=new Float32Array(N), Y=new Float32Array(N), TX=new Float32Array(N), TZ=new Float32Array(N), KR=new Float32Array(N), BE=new Float32Array(N), LW=new Float32Array(N), VI=new Float32Array(N), HU=new Float32Array(N);
  var q=c.getSpacedPoints(N); for(i=0;i<N;i++){ X[i]=q[i].x; Z[i]=q[i].z; B[i]=q[i].y; }
  var id_=function(i){ return ((i%N)+N)%N; };
  function glatt(A,r,n){ for(var t=0;t<n;t++){ var C=Float32Array.from(A); for(var i=0;i<N;i++){ var s=0; for(var j=-r;j<=r;j++) s+=C[id_(i+j)]; A[i]=s/(2*r+1); } } }
  var g=cross?6:7, gl=cross?7:K.stadt?4:13; glatt(B,g,4);
  // Die Stützpunkte erzeugen sonst Knicke im Bogen, in denen sich die Motorräder mitten in der Kurve aufrichten und wieder umlegen
  glatt(X,gl,3); glatt(Z,gl,3); gleichmaessig();
  function gleichmaessig(){ var S1=new Float32Array(N+1), X0=Float32Array.from(X), Z0=Float32Array.from(Z), B0=Float32Array.from(B), i, j=0; for(i=0;i<N;i++) S1[i+1]=S1[i]+Math.hypot(X0[id_(i+1)]-X0[i],Z0[id_(i+1)]-Z0[i]);
    for(i=0;i<N;i++){ var t=S1[N]*i/N; while(S1[j+1]<t) j++; var f=(t-S1[j])/(S1[j+1]-S1[j]), k=id_(j+1); X[i]=mix(X0[j],X0[k],f); Z[i]=mix(Z0[j],Z0[k],f); B[i]=mix(B0[j],B0[k],f); } }
  var L=0; for(i=0;i<N;i++){ j=id_(i+1); L+=Math.hypot(X[j]-X[i],Z[j]-Z[i]); } ds=L/N;
  for(i=0;i<N;i++){ var a=id_(i-1), b=id_(i+1), tx=X[b]-X[a], tz=Z[b]-Z[a], l=Math.hypot(tx,tz); TX[i]=tx/l; TZ[i]=tz/l; }
  for(i=0;i<N;i++){ a=id_(i-2); b=id_(i+2); KR[i]=((TX[b]-TX[a])*-TZ[i]+(TZ[b]-TZ[a])*TX[i])/(4*ds); } glatt(KR,cross?3:4,2);
  for(i=0;i<N;i++) BE[i]=cross?-Math.sign(KR[i])*clamp((Math.abs(KR[i])-.012)*34,0,1):0; if(cross) glatt(BE,5,2);

  // Sprünge und Wellen: füllen die geraden Stücke, vor jeder Kurve bleibt Platz zum Bremsen
  var spruenge=[];
  if(cross){
    var LEN={table:36,double:32,wellen:40,kuppe:18}, n=0, gerade=[], von=-1, st0=id_(K.start-20), frei=function(i){ return Math.abs(KR[id_(i)])<.013; };
    for(i=0;i<=N;i++){ var ii=st0+i, ok=i<N&&frei(ii)&&!(i*ds<62); if(ok&&von<0) von=i; if(!ok&&von>=0){ if((i-von)*ds>42) gerade.push([von,i]); von=-1; } }
    gerade.forEach(function(G){ var p=G[0]*ds+8, end=G[1]*ds-18, f; while(p+18<=end){ f=K.folge[n%K.folge.length]; if(p+LEN[f]>end) f='kuppe'; else n++; if(p+LEN[f]>end) break; spruenge.push({art:f,s:((st0*ds+p)%L),l:LEN[f]}); p+=LEN[f]+22; } });
    var auf=function(u){ return 1-Math.cos(u*Math.PI/2); }, ab=function(u){ return 1-Math.sin(u*Math.PI/2); };
    var F={ table:function(d){ return d<8?2.1*auf(d/8):d<23?2.1:2.1*ab((d-23)/13); }, double:function(d){ return d<8?1.95*auf(d/8):d<11?1.95*(1-(d-8)/3*.75):d<17?.49:d<20?.49+(d-17)/3*1.46:1.95*ab((d-20)/12); },
      wellen:function(d){ return .27*(1-Math.cos(d/40*Math.PI*2*8)); }, kuppe:function(d){ return d<8?1.45*auf(d/8):1.45*ab((d-8)/10); } };
    spruenge.forEach(function(S){ for(var d=0;d<S.l;d+=ds*.5){ var i=id_(Math.round((S.s+d)/ds)); HU[i]=F[S.art](d); } });
  }
  for(i=0;i<N;i++) Y[i]=B[i]+HU[i];

  // Ideallinie: möglichst wenig Krümmung innerhalb der Fahrbahn, auf groben Punkten gerechnet und dann verfeinert
  var sch=cross?6:8, n2=Math.floor(N/sch), w=new Float32Array(n2), W=K.halb-(cross?1.1:1.0), px=new Float32Array(n2), pz=new Float32Array(n2);
  for(var it=0;it<2600;it++){ for(i=0;i<n2;i++){ j=i*sch; px[i]=X[j]-TZ[j]*w[i]; pz[i]=Z[j]+TX[j]*w[i]; }
    for(i=0;i<n2;i++){ var m2=(i-2+n2)%n2,m1=(i-1+n2)%n2,p1=(i+1)%n2,p2=(i+2)%n2; j=i*sch; var bx=px[m2]-4*px[m1]+6*px[i]-4*px[p1]+px[p2], bz=pz[m2]-4*pz[m1]+6*pz[i]-4*pz[p1]+pz[p2]; w[i]=clamp(w[i]-.055*(bx*-TZ[j]+bz*TX[j]),-W,W); } }
  for(i=0;i<N;i++){ var u=i/sch, e=Math.floor(u), f=u-e; LW[i]=mix(w[e%n2],w[(e+1)%n2],f); } glatt(LW,sch,2);

  // Richttempo auf der Ideallinie: Kurventempo, rückwärts der Bremsweg
  var bo=M.BODEN[K.art], LK=new Float32Array(N);
  for(i=0;i<N;i++){ a=id_(i-3); b=id_(i+3); var ax=X[a]-TZ[a]*LW[a], az=Z[a]+TX[a]*LW[a], mx=X[i]-TZ[i]*LW[i], mz=Z[i]+TX[i]*LW[i], cx=X[b]-TZ[b]*LW[b], cz=Z[b]+TX[b]*LW[b];
    var d1x=mx-ax,d1z=mz-az,d2x=cx-mx,d2z=cz-mz,l1=Math.hypot(d1x,d1z),l2=Math.hypot(d2x,d2z); LK[i]=(d1x*d2z-d1z*d2x)/(l1*l2)/((l1+l2)/2); } glatt(LK,3,2);
  var welle=new Uint8Array(N); spruenge.forEach(function(S){ if(S.art==='wellen') for(var d=0;d<S.l;d+=ds) welle[id_(Math.round((S.s+d)/ds))]=1; });
  // Kurvensektoren (Meter ab Start): Bögen in eine Richtung, jeder Scheitelpunkt ist ein eigener Sektor mit dem Tempo an seiner engsten Stelle
  var kurven=[], grenzV=cross?21:78, i0=id_(Math.round(K.start/ds)), kt=null, stufe=1.12, zu=function(e){ if(kt&&e-kt.a>(cross?7:18)) kurven.push({a:kt.a,e:e,v:kt.v,r:kt.r}); kt=null; };
  for(var q0=0;q0<=N;q0++){ i=id_(i0+q0); var m0=q0*ds, vk=Math.sqrt((bo.quer*.8+Math.abs(BE[i])*2.2)/Math.max(1e-4,Math.abs(LK[i]))), ri=Math.sign(LK[i]);
    if(q0===N||vk>=grenzV||(kt&&kt.r!==ri)) zu(m0); if(q0===N||vk>=grenzV) continue;
    if(!kt){ kt={a:m0,v:vk,r:ri,hv:0,hm:m0}; continue; }
    if(vk>kt.v*stufe&&vk>kt.hv){ kt.hv=vk; kt.hm=m0; } else if(kt.hv&&vk<kt.hv/stufe){ var hm=kt.hm; zu(hm); kt={a:hm,v:vk,r:ri,hv:0,hm:m0}; } if(vk<kt.v){ kt.v=vk; kt.hv=0; } }
  for(i=0;i<N;i++){ var grip=bo.quer*.8+Math.abs(BE[i])*2.2; VI[i]=Math.min(cross?30:112,Math.sqrt(grip/Math.max(1e-4,Math.abs(LK[i])))); if(welle[i]) VI[i]=Math.min(VI[i],15.5); }
  for(var r=0;r<2;r++) for(i=N-1;i>=0;i--){ j=id_(i+1); VI[i]=Math.min(VI[i],Math.sqrt(VI[j]*VI[j]+2*bo.brems*.72*ds)); }

  // Randsteine liegen an den Kurven: CU ist dort die engste Krümmung in der Nähe, sonst 0
  var CU=new Float32Array(N); if(!cross) for(i=0;i<N;i++){ var cm=0; for(j=-7;j<=7;j++) cm=Math.max(cm,Math.abs(KR[id_(i+j)])); CU[i]=cm>.0075?cm:0; }

  var S={ id:id, K:K, cross:cross, L:L, N:N, ds:ds, X:X,Z:Z,Y:Y,B:B,TX:TX,TZ:TZ,KR:KR,BE:BE,LW:LW,LK:LK,VI:VI,HU:HU, spruenge:spruenge, kurven:kurven, halb:K.halb, grenze:K.halb+K.rand-1.2, start:K.start };
  function lin(A,s){ var u=s/ds, i=Math.floor(u), f=u-i; i=id_(i); return A[i]+(A[(i+1)%N]-A[i])*f; }
  S.lin=lin; S.krumm=function(s){ return lin(KR,s); }; S.linie=function(s){ return lin(LW,s); }; S.bogen=function(s){ return lin(LK,s); }; S.soll=function(s){ return lin(VI,s); }; S.curb=function(s){ return CU[id_(Math.floor(s/ds))]; };
  function seitlich(s,w){ // Höhe quer zur Fahrbahn: Steilkurve außen, Fahrbahnkante fällt zum Umland ab
    var h=0, a=Math.abs(w); if(cross){ var b=lin(BE,s), o=b*w>0?a:0; if(o>.8) h+=1.9*Math.abs(b)*Math.pow(clamp((o-.8)/(K.halb+.4),0,1),2); }
    return h; }
  S.hoehe=function(s,w){ var a=Math.abs(w), t=clamp((a-K.halb-.3)/2.4,0,1), y=lin(B,s)+lin(HU,s)*(1-t*t*(3-2*t))+seitlich(s,w)*(1-weich(K.halb+1.6,K.halb+4.5,a)); if(a>K.halb+2&&!K.stadt) y-=Math.min(1,(a-K.halb-2)/K.rand)*(cross?.35:.7); return y; };
  S.punkt=function(s,w,o){ o=o||{}; var x=lin(X,s), z=lin(Z,s), tx=lin(TX,s), tz=lin(TZ,s), l=Math.hypot(tx,tz); tx/=l; tz/=l; o.tx=tx; o.tz=tz; o.x=x-tz*w; o.z=z+tx*w; o.gier=Math.atan2(-tx,-tz); return o; };
  // Bucht: see(x,z) ist im Wasser positiv (etwa Meter vom Ufer), nass markiert die Fahrbahn auf der Brücke
  var W=K.bucht, nass=S.nass=new Uint8Array(N); S.see=W?function(x,z){ var u=(x-W[0])/W[2], v=(z-W[1])/W[3]; return z<W[1]?W[2]-Math.abs(x-W[0]):(1-Math.hypot(u,v))*Math.min(W[2],W[3]); }:null; if(W) for(i=0;i<N;i++) nass[i]=S.see(X[i],Z[i])>-9?1:0;
  // Umland: nahe der Strecke auf Streckenhöhe, weiter weg Hügel
  var gx=[],gz=[],gy=[]; for(i=0;i<N;i+=cross?5:6){ gx.push(X[i]); gz.push(Z[i]); gy.push(B[i]); }
  S.umland=function(x,z,o){ var sw=0, sy=0, dm=1e9; for(var i=0;i<gx.length;i++){ var dx=x-gx[i], dz=z-gz[i], d=dx*dx+dz*dz; if(d<dm) dm=d; var v=1/(d+4); v*=v; sw+=v; sy+=v*gy[i]; } var d2=Math.sqrt(dm); if(o) o.d=d2;
    var fern=weich(K.halb+K.rand,cross?120:260,d2), h=(fbm(x*.006+3,z*.006+8)-.35)*(cross?34:K.stadt?70*(K.huegel||0):70)*fern+(fbm(x*.03,z*.03)-.5)*3*weich(K.halb+K.rand,K.halb+K.rand+25,d2); var e=sy/sw-(cross?.7:1.35)+h; return W?mix(e,-9,weich(-16,20,S.see(x,z))):e; };
  return S;
};

/* ---- Bildflächen aus dem Rechner statt Bilddateien ---- */
function leinwand(w,h,f){ var c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d'),w,h); return c; }
M.leinwand=leinwand;
function tex(c,rx,ry){ var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; if(rx) t.repeat.set(rx,ry); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; return t; }
M.tex=tex;
function koernung(g,w,h,basis,streu,n,rnd,gr){ g.fillStyle='rgb('+basis+','+basis+','+basis+')'; g.fillRect(0,0,w,h); for(var i=0;i<n;i++){ var v=Math.round(basis+(rnd()-.5)*streu), r=rnd()*gr+.5; g.fillStyle='rgba('+v+','+v+','+v+','+(.25+rnd()*.5)+')'; g.fillRect(rnd()*w,rnd()*h,r,r); } }

/* Teile sammeln und zu einem Netz mit Eckenfarben verschmelzen, das spart Zeichenaufrufe */
M.Sammler=function(){ var P=[],N=[],C=[], c=new THREE.Color();
  return { add:function(g,farbe,m){ g=g.index?g.toNonIndexed():g.clone(); if(m) g.applyMatrix4(m); if(!g.attributes.normal) g.computeVertexNormals(); var p=g.attributes.position.array, n=g.attributes.normal.array, fc=g.attributes.color; for(var i=0;i<p.length;i++){ P.push(p[i]); N.push(n[i]); }
      if(fc&&farbe===undefined) for(i=0;i<fc.array.length;i++) C.push(fc.array[i]); else { c.set(farbe).convertSRGBToLinear(); for(i=0;i<p.length/3;i++) C.push(c.r,c.g,c.b); } return this; },
    leer:function(){ return !P.length; }, geo:function(){ var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); return g; } }; };
M.mat4=function(x,y,z,rx,ry,rz,sx,sy,sz){ return new THREE.Matrix4().compose(new THREE.Vector3(x||0,y||0,z||0),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new THREE.Vector3(sx===undefined?1:sx,sy===undefined?(sx===undefined?1:sx):sy,sz===undefined?(sx===undefined?1:sx):sz)); };

M.LICHT={
  tag:  { oben:0x2f73bd, mitte:0x8fc0e6, dunst:0xcfe2ee, sonne:0xfff1d6, kraft:2.5, amb:.95, dir:[.45,.72,.38], gras:[0x5d8238,0x7d9a45], fels:0x7c8790, schnee:1, wolken:.55, boden:0x8a8f6a },
  abend:{ oben:0x34508e, mitte:0xe5a77d, dunst:0xf3cfa4, sonne:0xffd2a4, kraft:2.8, amb:1.05, dir:[-.72,.34,.40], gras:[0x64803c,0x8f9450], fels:0x7a6a78, schnee:0, wolken:.7, boden:0x8a8570 },
  wald: { oben:0x4c80ad, mitte:0xa9c9d8, dunst:0xd3e0dc, sonne:0xfff0cf, kraft:2.2, amb:1.0, dir:[-.42,.66,-.5], gras:[0x4a6b33,0x6b8440], fels:0x66747c, schnee:.6, wolken:.8, boden:0x6f7a55 }
};

M.Welt=function(S){
  var K=S.K, stadt=!!K.stadt, LI=M.LICHT[K.licht], G=new THREE.Group(), rnd=M.Zufall(S.id.length*77+S.N), R=THREE, N=S.N, cross=S.cross, H=K.halb, i, j, D=new THREE.Object3D(), wegwerfen=[];
  function lin(h){ return new THREE.Color(h).convertSRGBToLinear(); }
  function lambert(o){ o.vertexColors=o.vertexColors!==false; return new THREE.MeshLambertMaterial(o); }
  var kornT=tex(leinwand(256,256,function(g,w,h){ koernung(g,w,h,215,90,9000,rnd,3); }));

  // --- Himmel ---
  var sd=new THREE.Vector3().fromArray(LI.dir).normalize();
  var himmel=new THREE.Mesh(new THREE.SphereGeometry(2600,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{o:{value:lin(LI.oben)},m:{value:lin(LI.mitte)},d:{value:lin(LI.dunst)},s:{value:lin(LI.sonne)},l:{value:sd},wk:{value:LI.wolken}},
    vertexShader:'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec3 v; uniform vec3 o,m,d,s,l; uniform float wk; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }'+
      'void main(){ vec3 r=normalize(v); float y=max(r.y,0.); vec3 c=mix(d,m,smoothstep(0.,.16,y)); c=mix(c,o,smoothstep(.1,.62,y)); float a=max(dot(r,l),0.); c+=s*(pow(a,900.)*6.+pow(a,24.)*.28+pow(a,5.)*.10); vec2 p=r.xz/(y+.14)*1.5; float w=n(p)*.5+n(p*2.3+4.)*.27+n(p*5.1+9.)*.15+n(p*11.)*.08; w=smoothstep(1.-wk*.72,1.02-wk*.2,w)*smoothstep(.03,.25,y); c=mix(c,mix(d,vec3(1.),.6)*1.02,w*.8); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}));
  himmel.renderOrder=-10; himmel.frustumCulled=false; G.add(himmel);
  // Bergkulisse in zwei Ketten
  var mitteX=0, mitteZ=0; for(i=0;i<N;i++){ mitteX+=S.X[i]/N; mitteZ+=S.Z[i]/N; }
  if(!stadt||K.huegel) [[1500,cross?300:stadt?150:360,.62,3],[2050,cross?520:stadt?230:640,.8,11]].forEach(function(b,bi){ var n=160, P=[],C=[],I=[], fels=lin(LI.fels), dunst=lin(LI.dunst), sch=lin(0xf4f8fc), c=new THREE.Color(), zeilen=7; for(var i=0;i<=n;i++){ var a=i/n*Math.PI*2, q=a*180/Math.PI*.11, zack=fbm(Math.cos(a)*5+b[3],Math.sin(a)*5+b[3])*.75+Math.abs(rausch2(Math.cos(a)*19+b[3],Math.sin(a)*19)-.5)*.7, hh=b[1]*(.25+zack); for(var j=0;j<zeilen;j++){ var t=j/(zeilen-1), rr=b[0]+t*240+rausch2(i*.9+b[3],j*1.7)*60; P.push(mitteX+Math.cos(a)*rr,-60+t*hh,mitteZ+Math.sin(a)*rr); c.copy(fels).multiplyScalar(.55+rausch2(i*1.3,j*2.1+b[3])*.75); if(LI.schnee&&t*hh>b[1]*(.52-.1*LI.schnee)+rausch2(i*.8,b[3])*90) c.lerp(sch,.85); c.lerp(dunst,mix(b[2],b[2]*.62,t)); C.push(c.r,c.g,c.b); if(i<n&&j<zeilen-1){ var o=i*zeilen+j; I.push(o,o+zeilen,o+1,o+1,o+zeilen,o+zeilen+1); } } }
    var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); g.setIndex(I); g.computeVertexNormals(); var m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false})); m.renderOrder=-8+(1-bi)-1; m.frustumCulled=false; G.add(m); });

  // --- Umland als Höhengitter ---
  var x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(i=0;i<N;i++){ x0=Math.min(x0,S.X[i]); x1=Math.max(x1,S.X[i]); z0=Math.min(z0,S.Z[i]); z1=Math.max(z1,S.Z[i]); }
  var rd=cross?420:620; x0-=rd; x1+=rd; z0-=rd; z1+=rd; var nx=cross?132:150, nz=Math.round(nx*(z1-z0)/(x1-x0)), P=[],C=[],U=[],I=[], ga=lin(LI.gras[0]), gb=lin(LI.gras[1]), erd=lin(K.boden==='sand'?0xb08a58:0x6b4c31), cc=new THREE.Color(), o={}, hoehen=new Float32Array((nx+1)*(nz+1));
  for(j=0;j<=nz;j++) for(i=0;i<=nx;i++){ var x=mix(x0,x1,i/nx), z=mix(z0,z1,j/nz), y=S.umland(x,z,o); hoehen[j*(nx+1)+i]=y; P.push(x,y,z); U.push(x/9,z/9); if(stadt) o.d=0; cc.copy(ga).lerp(gb,clamp(fbm(x*.013+5,z*.013)*1.7-.35,0,1)); if(cross) cc.lerp(erd,(1-weich(8,K.boden==='sand'?95:34,o.d+fbm(x*.05,z*.05)*24))*.85); cc.multiplyScalar(.8+fbm(x*.09,z*.09)*.4); C.push(cc.r,cc.g,cc.b); if(i<nx&&j<nz){ var k=j*(nx+1)+i; I.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2); } }
  function gitter(x,z){ var u=clamp((x-x0)/(x1-x0)*nx,0,nx-.001), v=clamp((z-z0)/(z1-z0)*nz,0,nz-.001), i=Math.floor(u), j=Math.floor(v), f=u-i, g=v-j, a=j*(nx+1)+i; return mix(mix(hoehen[a],hoehen[a+1],f),mix(hoehen[a+nx+1],hoehen[a+nx+2],f),g); }
  var gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); gg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); gg.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); gg.setIndex(I); gg.computeVertexNormals();
  var land=new THREE.Mesh(gg,lambert({map:kornT})); land.receiveShadow=true; G.add(land);

  // --- Fahrbahn und Rand in Abschnitten von etwa 100 m ---
  var spur=[]; for(i=0;i<N;i++) spur[i]=S.LW[i];
  function band(quer,mat,farbe,uvw,uvl,heb,nurWo,schatten){ var je=Math.round(100/S.ds), q=quer.length; for(var a=0;a<N;a+=je){ var P=[],U=[],C=[],I=[],n=Math.min(je,N-a), da=false;
      for(var i=0;i<=n;i++){ var idx=(a+i)%N, s=idx*S.ds, x=S.X[idx], z=S.Z[idx], tx=S.TX[idx], tz=S.TZ[idx], an=!nurWo||nurWo(idx); if(an) da=true; for(var j=0;j<q;j++){ var w=quer[j]; if(typeof w==='function') w=w(idx); var y=S.hoehe(s,w)+(typeof heb==='function'?heb(j,idx):heb||0); P.push(x-tz*w,y,z+tx*w); U.push(w/uvw,(a+i)*S.ds/uvl); farbe(cc,w,idx,j); C.push(cc.r,cc.g,cc.b); if(i<n&&j<q-1&&an&&(!nurWo||nurWo((idx+1)%N))){ var k=i*q+j; I.push(k,k+1,k+q,k+1,k+q+1,k+q); } } }
      if(!da||!I.length) continue; var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); g.setIndex(I); g.computeVertexNormals(); var m=new THREE.Mesh(g,mat); m.receiveShadow=true; m.castShadow=!!schatten; G.add(m); } }
  function reihe(a,b,n){ var r=[]; for(var i=0;i<=n;i++) r.push(mix(a,b,i/n)); return r; }
  var aussen=H+K.rand, pt={};
  if(!cross){
    var asph=tex(leinwand(512,512,function(g,w,h){ koernung(g,w,h,128,120,60000,rnd,2.2); g.strokeStyle='rgba(30,30,32,.35)'; for(var i=0;i<5;i++){ g.lineWidth=1+rnd(); g.beginPath(); var x=rnd()*w,y=rnd()*h; g.moveTo(x,y); for(var k=0;k<7;k++){ x+=(rnd()-.5)*60; y+=rnd()*50; g.lineTo(x,y); } g.stroke(); } }));
    var bm=new THREE.MeshPhongMaterial({map:asph,vertexColors:true,shininess:12,specular:0x141414});
    var mittel=[], teer=lin(0x9a9da2), gummi=lin(0x4a4c50);
    band(reihe(-H,H,14),bm,function(c,w,i){ var d=(w-spur[i])/1.15; c.copy(teer).lerp(gummi,Math.exp(-d*d)*.62*clamp(.35+Math.abs(S.KR[i])*90,0,1)); c.multiplyScalar(.93+rausch2(i*.05,w*.4)*.14); if(LI.lampen) c.multiplyScalar(lampe(i,w)); },6,9);
    // Lichtkegel der Straßenlampen, alle 32 m abwechselnd links und rechts wie in stadt.js
    function lampe(i,w){ var s=i*S.ds-10, q=Math.round(s/32), l=0; for(var k=q-1;k<=q+1;k++){ var d=(s-k*32)/8.5, e=(w-(((k%2)+2)%2?1:-1)*(H+K.rand-1.2))/7; l+=Math.exp(-d*d-e*e); } return 1+l*2.1*LI.lampen; }
    if(stadt) for(i=0;i<N;i++) if(i%6<2) mittel.push(i); var weiss=lin(0xe9ebec); [-1,1].forEach(function(v){ band(v<0?[-H+.12,-H+.3]:[H-.3,H-.12],lambert({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),function(c){ c.copy(weiss); },1,4,.012); });
    var kies=lin(0xc9b491), gr=lin(LI.gras[0]).lerp(gb,.35), auslauf=new Float32Array(N); for(i=0;i<N;i++) auslauf[i]=clamp((Math.abs(S.KR[i])-.006)*160,0,1)*Math.sign(S.KR[i]);
    var weit=new Float32Array(N); for(i=0;i<N;i++){ var sm=0; for(j=-26;j<=8;j++) sm+=auslauf[(i+j+N)%N]; weit[i]=clamp(sm/16,-1,1); }
    S.kies=function(s,w){ return !stadt&&Math.abs(w)>H+3&&-w*weit[((Math.floor(s/S.ds)%N)+N)%N]>.35*Math.abs(w); };
    if(stadt){ // Gehweg aus Platten, dahinter Kante nach unten; auf der Brücke endet er am Geländer
      var platten=tex(leinwand(256,256,function(g,w,h){ koernung(g,w,h,205,50,9000,rnd,2); g.strokeStyle='rgba(60,60,64,.55)'; g.lineWidth=2; for(var i=0;i<=4;i++){ g.beginPath(); g.moveTo(i*64,0); g.lineTo(i*64,256); g.moveTo(0,i*64); g.lineTo(256,i*64); g.stroke(); } })), weg=lin(K.stil==='berlin'?0xb4b0a6:K.stil==='tokio'?0x9a9ca4:0xaaa9a4), breitW=function(i){ return aussen+(S.nass[i%N]?.5:6.2); };
      [-1,1].forEach(function(v){ var q=[function(){ return H; },function(){ return H+.35; },function(){ return aussen; },breitW,function(i){ return breitW(i)+.1; }]; if(v<0) q=q.map(function(f){ return function(i){ return -f(i); }; }).reverse(); band(q,lambert({map:platten}),function(c,w,i){ var a=Math.abs(w); c.copy(weg).multiplyScalar(.9+rausch2(i*.3,w)*.16); if(a<H+.4) c.multiplyScalar(1.12); if(LI.lampen) c.multiplyScalar(lampe(i,w)); },4,4,function(j){ return (v>0?j===4:j===0)?-3.4:0; }); });
      setze(new THREE.PlaneGeometry(.14,3).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:lin(K.stil==='ny'?0xe8b020:0xdadcdc),polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),mittel.filter(function(i){ return i%6===0; }).map(function(i){ var p=S.punkt(i*S.ds,0,{}); return [p.x,S.hoehe(i*S.ds,0)+.014,p.z,p.gier]; }));
    } else [-1,1].forEach(function(v){ var q=[H,H+1.4,H+3,H+5,H+8,H+11,aussen,aussen+4]; q=v<0?q.map(function(x){ return -x; }).reverse():q; band(q,lambert({map:kornT}),function(c,w,i){ c.copy(gr); var a=Math.abs(w); if(a>H+3.2&&a<aussen+.5&&-w*weit[i]>0) c.lerp(kies,clamp(Math.abs(weit[i])*1.6-.3,0,1)); c.multiplyScalar(.86+rausch2(i*.21,w*.5)*.26); },5,5,function(j){ return Math.abs(q[j])>aussen?-3:0; }); });
    var kr=tex(leinwand(64,256,function(g,w,h){ g.fillStyle='#e8e8e4'; g.fillRect(0,0,w,h); g.fillStyle='#c8201c'; g.fillRect(0,0,w,h/2); g.globalAlpha=.25; g.fillStyle='#333'; for(var i=0;i<260;i++) g.fillRect(rnd()*w,rnd()*h,rnd()*10,1.5); }));
    var kw=function(i){ return S.curb((i%N+.5)*S.ds)>0; }, km=new THREE.MeshPhongMaterial({map:kr,vertexColors:true,shininess:30,specular:0x333333}), eins=function(c){ c.setRGB(1,1,1); };
    band([-H-1.15,-H-.6,-H],km,eins,1.2,2.4,function(j){ return [.07,.09,.015][j]; },kw); band([H,H+.6,H+1.15],km,eins,1.2,2.4,function(j){ return [.015,.09,.07][j]; },kw);
  } else {
    var sand=K.boden==='sand', dreck=tex(leinwand(512,512,function(g,w,h){ koernung(g,w,h,196,110,26000,rnd,4); for(var i=0;i<520;i++){ g.fillStyle='rgba('+(rnd()<.5?'70,60,50':'245,240,230')+','+(rnd()*.3)+')'; g.beginPath(); g.ellipse(rnd()*w,rnd()*h,1+rnd()*4,1+rnd()*3,rnd()*3,0,7); g.fill(); } g.lineWidth=5; for(i=0;i<16;i++){ g.strokeStyle='rgba(60,45,30,'+(.10+rnd()*.14)+')'; var x=rnd()*w; g.beginPath(); g.moveTo(x,0); g.bezierCurveTo(x+(rnd()-.5)*50,h*.3,x+(rnd()-.5)*50,h*.7,x,h); g.stroke(); } }));
    var hell=lin(sand?0xc79c66:0x8a6240), dunkel=lin(sand?0x8a6238:0x4e3420), gm=lin(LI.gras[0]);
    var alle=reihe(-H-2.8,H+2.8,22); alle.unshift(-aussen-3,-aussen,-H-4.4); alle.push(H+4.4,aussen,aussen+3);
    band(alle,lambert({map:dreck}),function(c,w,i){ var a=Math.abs(w), d=(w-spur[i])/1.0, e=(w-spur[i]*.55)/.8; c.copy(hell).lerp(dunkel,clamp(Math.exp(-d*d)*.62+Math.exp(-e*e)*.28+Math.abs(S.BE[i])*.12,0,.85)); if(a>H+.2) c.lerp(dunkel,.28); if(S.HU[i]>.3&&a<H) c.lerp(hell,.25); c.lerp(gm,weich(H+2.6,H+6.5,a+rausch2(i*.2,w)*2.4)*(sand?.25:.8)); c.multiplyScalar(.82+rausch2(i*.4,w*.8)*.34); },5,5,function(j){ return j===0||j===alle.length-1?-2.4:0; },null,true);
  }

  // --- Dinge am Rand ---
  function setze(geo,mat,liste,farben,schatten){ if(!liste.length) return; var m=new THREE.InstancedMesh(geo,mat,liste.length); liste.forEach(function(p,i){ D.position.set(p[0],p[1],p[2]); D.rotation.set(p[6]||0,p[3]||0,0); var s=p[4]===undefined?1:p[4]; D.scale.set(s,p[5]===undefined?s:p[5],s); D.updateMatrix(); m.setMatrixAt(i,D.matrix); if(farben) m.setColorAt(i,farben(i,p)); }); m.castShadow=!!schatten; m.frustumCulled=false; G.add(m); return m; }
  // Bäume
  var nadel=M.Sammler(), laub=M.Sammler(); nadel.add(new THREE.CylinderGeometry(.14,.24,2,5),0x4d3826,M.mat4(0,1,0)); [[1.9,3.4,2.7,0x26472c],[1.45,3,4.6,0x2f5533],[.95,2.6,6.4,0x3a643b]].forEach(function(k){ nadel.add(new THREE.ConeGeometry(k[0],k[1],8),k[3],M.mat4(0,k[2],0,0,k[2],0)); });
  laub.add(new THREE.CylinderGeometry(.16,.28,2.6,6),0x5b4630,M.mat4(0,1.3,0)); [[0,4.3,0,1.9,0x4d7332],[1,3.5,.5,1.35,0x426629],[-.9,3.6,-.6,1.4,0x567d38],[.1,5.4,.2,1.25,0x618a40]].forEach(function(k){ var g=new THREE.IcosahedronGeometry(k[3],1), p=g.attributes.position; for(var i=0;i<p.count;i++){ var f=.86+rausch2(p.getX(i)*3+k[0],p.getY(i)*3+p.getZ(i))*.28; p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f); } laub.add(g,k[4],M.mat4(k[0],k[1],k[2])); });
  var baum=[[],[]], ziel=stadt?0:cross?(K.licht==='wald'?620:260):520, vers=0; while(baum[0].length+baum[1].length<ziel&&vers++<ziel*14){ x=mix(x0+60,x1-60,rnd()); z=mix(z0+60,z1-60,rnd()); S.umland(x,z,o); if(o.d<H+K.rand+(cross?4:9)||o.d>(cross?190:300)||fbm(x*.02+2,z*.02)<(K.licht==='wald'?.36:.47)) continue; var sc=.75+rnd()*.7; baum[rnd()<(K.licht==='abend'?.2:.68)?0:1].push([x,gitter(x,z)-.15,z,rnd()*6.3,sc,sc*(.85+rnd()*.4)]); }
  var hf=function(i){ var v=.78+((i*37)%50)/110; return cc.setRGB(v,v,v*.95); }; setze(nadel.geo(),lambert({}),baum[0],hf,true); setze(laub.geo(),lambert({}),baum[1],hf,true);

  var WERBUNG=['VOLLGAS','ZWEITAKT','GRIP PLUS','BOXENSTOPP','KETTENFETT','SCHRÄGLAGE'], WF=['#0b2a4a','#d9430c','#f2f2ee','#087a7a','#161616','#ffd23f'];
  var wt=tex(leinwand(2048,128,function(g,w,h){ WERBUNG.forEach(function(t,i){ var b=w/6; g.fillStyle=WF[i]; g.fillRect(i*b,0,b,h); g.fillStyle=i===2||i===5?'#10233b':'#fff'; g.font='800 58px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,i*b+b/2,h/2+3,b-30); }); }));
  if(!cross){
    // Leitplanke rundum, vor Kurven Reifenstapel, an der Geraden Werbebanden
    var lp=tex(leinwand(128,64,function(g,w,h){ var v=g.createLinearGradient(0,0,0,h); v.addColorStop(0,'#dfe3e6'); v.addColorStop(.2,'#8d9498'); v.addColorStop(.42,'#eef1f3'); v.addColorStop(.55,'#737a7e'); v.addColorStop(.75,'#d8dcdf'); v.addColorStop(1,'#6b7276'); g.fillStyle=v; g.fillRect(0,0,w,h); g.fillStyle='rgba(40,44,48,.6)'; g.fillRect(0,0,5,h); }));
    var wand=function(w,h0,h1,mat,uvl,wo,dreh){ var je=Math.round(120/S.ds); for(var a=0;a<N;a+=je){ var P=[],U=[],I=[],n=Math.min(je,N-a); for(var i=0;i<=n;i++){ var q=(a+i)%N, y=S.hoehe(q*S.ds,w)-.05, x=S.X[q]-S.TZ[q]*w, z=S.Z[q]+S.TX[q]*w, u=(a+i)*S.ds/uvl*(dreh?-1:1); P.push(x,y+h0,z,x,y+h1,z); U.push(u,0,u,1); if(i<n&&(!wo||wo(q))){ var k=i*2; I.push(k,k+1,k+2,k+1,k+3,k+2); } } if(!I.length) continue; var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setIndex(I); g.computeVertexNormals(); G.add(new THREE.Mesh(g,mat)); } };
    if(stadt) lp=tex(leinwand(512,64,function(g,w,h){ koernung(g,w,h,176,60,5000,rnd,2); g.fillStyle='rgba(255,255,255,.35)'; g.fillRect(0,0,w,5); g.fillStyle='rgba(30,30,34,.5)'; g.fillRect(0,0,3,h); g.fillRect(0,h-6,w,6); for(var i=0;i<8;i++){ g.fillStyle=i%2?'#c8201c':'#ecebe6'; g.fillRect(i*32+128,16,32,18); } }));
    var wm=new THREE.MeshLambertMaterial({map:lp,side:THREE.DoubleSide}); wand(aussen-.6,stadt?0:.35,.95,wm,stadt?8:4); wand(-aussen+.6,stadt?0:.35,.95,wm,stadt?8:4);
    var am=new THREE.MeshLambertMaterial({map:wt,side:THREE.DoubleSide}), nah=function(q){ return Math.abs(S.KR[q])<.0035&&(q*S.ds%420)<230; }; wand(aussen-.35,.95,2.0,am,48,nah,true); wand(-aussen+.35,.95,2.0,am,48,nah,false);
    var pf=[], reif=[]; for(i=0;i<N;i+=2) [-1,1].forEach(function(v){ S.punkt(i*S.ds,v*(aussen-.5),pt); pf.push([pt.x,S.hoehe(i*S.ds,v*(aussen-.5))+.4,pt.z]); if(-v*weit[i]>.45){ S.punkt(i*S.ds,v*(aussen-1.3),pt); reif.push([pt.x,S.hoehe(i*S.ds,v*(aussen-1.3))+.5,pt.z,rnd()*3]); S.punkt((i+1)*S.ds,v*(aussen-1.35),pt); reif.push([pt.x,S.hoehe(i*S.ds,v*(aussen-1.35))+.5,pt.z,rnd()*3]); } });
    setze(new THREE.BoxGeometry(.1,1,.1),new THREE.MeshLambertMaterial({color:lin(0x767d82)}),stadt?[]:pf);
    var rg=M.Sammler(); [0,1,2,3].forEach(function(k){ rg.add(new THREE.CylinderGeometry(.42,.42,.2,10),0xffffff,M.mat4((k%2)*.03,-.38+k*.25,0)); }); setze(rg.geo(),lambert({}),reif,function(i){ return cc.set((i>>2)%3===0?0xb9211d:(i>>2)%3===1?0xd8d8d4:0x1c1d1f).convertSRGBToLinear(); },true);
    // Bremstafeln vor den harten Bremszonen
    var tafel=[]; for(i=0;i<N;i++){ j=(i+Math.round(150/S.ds))%N; if(S.VI[i]>(stadt?48:62)&&S.VI[j]<S.VI[i]*.62&&(!tafel.length||i*S.ds-tafel[tafel.length-1]>320)) tafel.push(i*S.ds); }
    tafel.forEach(function(s0){ var s1=s0; while(S.VI[Math.floor(((s1+4)%S.L)/S.ds)%N]<=S.VI[Math.floor((s1%S.L)/S.ds)%N]&&s1<s0+320) s1+=4; [150,100,50].forEach(function(d){ var t=tex(leinwand(128,96,function(g,w,h){ g.fillStyle='#f7f7f2'; g.fillRect(0,0,w,h); g.fillStyle='#c8201c'; g.fillRect(0,0,w,9); g.fillRect(0,h-9,w,9); g.fillStyle='#111'; g.font='800 58px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(d,w/2,h/2+4); })), s=s1-d, v=S.lin(S.KR,s1)>0?-1:1; S.punkt(s,v*(H+3.4),pt); var m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.25),new THREE.MeshLambertMaterial({map:t,side:THREE.DoubleSide})); m.position.set(pt.x,S.hoehe(s,v*(H+3.4))+1.5,pt.z); m.rotation.y=pt.gier; G.add(m); var st=new THREE.Mesh(new THREE.BoxGeometry(.08,1,.08),new THREE.MeshLambertMaterial({color:0x555555})); st.position.set(pt.x,m.position.y-1,pt.z); G.add(st); }); });
  } else {
    // Strohballen in den Kurven, Pflöcke mit Band auf den Geraden
    var ball=[], pfl=[]; for(i=0;i<N;i++){ var ka=Math.abs(S.KR[i]); if(ka>.02&&i%3===0){ var v=-Math.sign(S.KR[i]), w=v*(H+4.6); S.punkt(i*S.ds,w,pt); ball.push([pt.x,S.hoehe(i*S.ds,w)+.38,pt.z,pt.gier+(rnd()-.5)*.3]); } if(i%7===0) [-1,1].forEach(function(v){ var w=v*(H+1.4+(S.BE[i]*v>.2?3.2:0)); S.punkt(i*S.ds,w,pt); pfl.push([pt.x,S.hoehe(i*S.ds,w)+.35,pt.z]); }); }
    var bg=M.Sammler(); bg.add(new THREE.BoxGeometry(.9,.8,1.9),0xffffff); bg.add(new THREE.BoxGeometry(.93,.83,.07),0x8a3a20,M.mat4(0,0,.5)); bg.add(new THREE.BoxGeometry(.93,.83,.07),0x8a3a20,M.mat4(0,0,-.5)); setze(bg.geo(),lambert({}),ball,function(i){ return cc.set(i%2?0xd6b45e:0xc4a04a).convertSRGBToLinear(); },true);
    var pg=M.Sammler(); pg.add(new THREE.CylinderGeometry(.035,.035,.9,5),0xf4f4f0); pg.add(new THREE.CylinderGeometry(.045,.045,.22,5),0xe0400e,M.mat4(0,.32,0)); setze(pg.geo(),lambert({}),pfl);
    var bn=[]; for(i=0;i<N;i+=1) if(Math.abs(S.KR[i])<.006&&i*S.ds%64<1&&S.HU[i]<.1) [-1,1].forEach(function(v){ var w=v*(H+4.2); S.punkt(i*S.ds,w,pt); bn.push([pt.x,S.hoehe(i*S.ds,w)+.55,pt.z,pt.gier+v*-Math.PI/2]); });
    bn.forEach(function(b,i){ var g=new THREE.PlaneGeometry(6.5,1), u=g.attributes.uv; for(var k=0;k<4;k++) u.setX(k,(i%6+u.getX(k))/6); var m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:wt,side:THREE.DoubleSide})); m.position.set(b[0],b[1],b[2]); m.rotation.y=b[3]; m.castShadow=true; G.add(m); });
  }
  // Zielbogen, Ziellinie
  var s0=S.start, zp=S.punkt(s0,0,{}), yb=S.hoehe(s0,0), bogen=new THREE.Group(), breit=H+(cross?1.6:2.2);
  var bt=tex(leinwand(1024,128,function(g,w,h){ g.fillStyle='#0b2a4a'; g.fillRect(0,0,w,h); for(var i=0;i<16;i++) for(var k=0;k<2;k++){ g.fillStyle=(i+k)%2?'#fff':'#111'; g.fillRect(i<8?i*20:w-320+i*20,k*64,20,64); } g.fillStyle='#fff'; g.font='800 84px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('START  ·  ZIEL',w/2,h/2+6); }));
  var bk=new THREE.Mesh(new THREE.BoxGeometry(breit*2,1.5,.5),[0,0,0,0,1,1].map(function(m){ return m?new THREE.MeshLambertMaterial({map:bt}):new THREE.MeshLambertMaterial({color:0x0b2a4a}); })); bk.position.y=cross?5.6:6.2; bogen.add(bk);
  [-1,1].forEach(function(v){ var g=new THREE.Mesh(new THREE.BoxGeometry(.5,cross?6:6.6,.5),new THREE.MeshLambertMaterial({color:lin(0xd9430c)})); g.position.set(v*breit,cross?2.6:3,0); g.castShadow=true; bogen.add(g); }); bk.castShadow=true; bogen.position.set(zp.x,yb,zp.z); bogen.rotation.y=zp.gier; G.add(bogen);
  var zl=tex(leinwand(256,32,function(g){ for(var i=0;i<16;i++) for(var k=0;k<2;k++){ g.fillStyle=(i+k)%2?'#f4f4f0':'#141414'; g.fillRect(i*16,k*16,16,16); } })), lm=new THREE.Mesh(new THREE.PlaneGeometry(H*2,1.2),new THREE.MeshLambertMaterial({map:zl,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})); lm.rotation.set(-Math.PI/2,0,0); var lh=new THREE.Group(); lh.add(lm); lh.position.set(zp.x,yb+.03,zp.z); lh.rotation.y=zp.gier; G.add(lh);
  if(!cross){ var sm=new THREE.MeshLambertMaterial({color:lin(0xe9ebec),polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}); for(i=0;i<8;i++){ var gp=M.startplatz(S,i), q=S.punkt(gp.s+1.3,gp.w,{}), pl=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.14),sm), h=new THREE.Group(); pl.rotation.x=-Math.PI/2; h.add(pl); h.position.set(q.x,S.hoehe(gp.s,gp.w)+.025,q.z); h.rotation.y=q.gier; G.add(h); } }
  // Tribünen mit Publikum
  var leute=[], dach=M.Sammler(), stellen=cross?[[s0-14,1],[s0+22,1]]:stadt?[[s0-38,1],[s0-4,1]]:[[s0-70,1],[s0-34,1],[s0+2,1],[s0+38,1]];
  stellen.forEach(function(t){ var w=t[1]*(aussen+(cross?4:5)), p=S.punkt(t[0],w,{}), yy=S.hoehe(t[0],t[1]*aussen)-.6, mm=new THREE.Matrix4().makeRotationY(p.gier-t[1]*Math.PI/2).setPosition(p.x,yy,p.z), stufen=cross?5:9, br=cross?26:32;
    for(var r=0;r<stufen;r++){ dach.add(new THREE.BoxGeometry(br,.55*(r+1)+.8,1),r%2?0x8f979d:0xa3abb0,mm.clone().multiply(M.mat4(0,(.55*(r+1)+.8)/2-.4,-r))); for(var c=0;c<br/.72;c++) if(rnd()<.8){ var v3=new THREE.Vector3(-br/2+.4+c*.72+rnd()*.12,.55*(r+1)+.78,-r).applyMatrix4(mm); leute.push([v3.x,v3.y,v3.z,p.gier-t[1]*Math.PI/2,.95+rnd()*.15]); } }
    if(!cross){ dach.add(new THREE.BoxGeometry(br+1,.25,stufen+3),0x26425f,mm.clone().multiply(M.mat4(0,9.2,-stufen/2+.6,-.07,0,0))); [-1,0,1].forEach(function(k){ dach.add(new THREE.BoxGeometry(.3,9.4,.3),0x5a6a78,mm.clone().multiply(M.mat4(k*br/2.1,4.6,-stufen+.2))); }); } });
  var tm=new THREE.Mesh(dach.geo(),lambert({})); tm.castShadow=tm.receiveShadow=true; G.add(tm);
  if(cross) for(i=0;i<230;i++){ var ss=rnd()*S.L, vv=rnd()<.5?-1:1, ww=vv*(aussen+1.5+rnd()*2.5); S.punkt(ss,ww,pt); S.umland(pt.x,pt.z,o); if(o.d<H+K.rand+.5) continue; leute.push([pt.x,gitter(pt.x,pt.z)-.05,pt.z,pt.gier+vv*Math.PI/2,1+rnd()*.15]); }
  if(stadt) M.Stadt(S,{ G:G, rnd:rnd, lin:lin, lambert:lambert, setze:setze, wand:wand, gitter:gitter, leute:leute, laub:laub.geo() });
  var lg=M.Sammler(); lg.add(new THREE.CylinderGeometry(.17,.22,.62,6),0xffffff,M.mat4(0,1.12,0)); lg.add(new THREE.SphereGeometry(.13,7,5),0xd8a582,M.mat4(0,1.58,0)); lg.add(new THREE.BoxGeometry(.3,.82,.2),0x39424e,M.mat4(0,.41,0)); var bunt=[0xd9430c,0xf2f2ee,0x1c4a78,0xffd23f,0x2f8f4e,0x8a2c5a,0x5a6a78,0xe88aa0,0x202830];
  var fans=setze(lg.geo(),lambert({}),leute,function(){ return cc.set(bunt[Math.floor(rnd()*bunt.length)]).convertSRGBToLinear().lerp(new THREE.Color(1,1,1),.12); });

  G.traverse(function(o){ if(o.isMesh&&o!==himmel){ o.matrixAutoUpdate=true; } });
  return { gruppe:G, himmel:himmel, licht:LI, sonne:sd, gitter:gitter, fans:fans, weg:function(){ G.traverse(function(o){ if(o.geometry) o.geometry.dispose(); if(o.material) [].concat(o.material).forEach(function(m){ if(m.map) m.map.dispose(); m.dispose(); }); }); } };
};
// Startaufstellung: Straße 2 versetzte Reihen, Motocross nebeneinander am Gatter
M.startplatz=function(S,i){ return S.cross?{ s:S.start-4, w:(i-3.5)*1.12 }:{ s:S.start-5-i*7, w:i%2?2.3:-2.3 }; };
})();
