/* Gelände für das Snowboard-Spiel: Strecke aus Abschnitten (Buckelpiste, Downhill, Grat ...), Gefälle, Kurven und Schneeschanzen.
   Gerechnet wird in Pistenkoordinaten: x = quer (Mitte 0), s = Meter entlang der Strecke, Höhe = über der glatten Falllinie.
   P=Piste({...}); P.s = Standort des Fahrers. P.ort(x,d,h,ziel) liefert die Bildposition d Meter voraus, P.boden(x,s) die Schneehöhe.
   Alles Feste (Schnee, Bäume, Schanzen, Tore) hängt in P.welt und wird über P.setze(mesh,x,s,h) platziert. */
(function(){
"use strict";
// kur: Kurven als [stärkste Krümmung in 1/m, kürzester und längster Bogen in m, Anteil Geraden], neig: Gefälle in Grad, tempo: Zuschlag in m/s, links/rechts: Hang neben der Piste (1 = steigt an, -1 = fällt ab), schild: Pistenfarbe
var ART={
  piste:    { name:'CARVINGPISTE', neig:9,  tempo:0,  kur:[.0085,45,90,.12], len:[120,200], schild:'blau',    baum:13, fels:1, hang:[1,1],    schanzen:['kicker','welle','wechte'], takt:88 },
  wald:     { name:'WALDABFAHRT',  neig:10, tempo:0,  kur:[.0100,32,62,.08], len:[130,180], schild:'blau',    baum:28, fels:2, hang:[1.5,1.5], schanzen:['wechte','kicker','felsdrop'], takt:92 },
  buckel:   { name:'BUCKELPISTE',  neig:14, tempo:-4, kur:[.0045,45,80,.25], len:[120,160], schild:'schwarz', baum:9,  fels:3, hang:[1.1,1.1], schanzen:['kicker'], takt:78 },
  downhill: { name:'DOWNHILL',     neig:19, tempo:5,  kur:[.0070,70,130,.25], len:[180,270], schild:'schwarz', baum:8,  fels:3, hang:[1,1],    schanzen:['welle','felsdrop','welle'], takt:105, netz:true },
  grat:     { name:'PANORAMAGRAT', neig:7,  tempo:0,  kur:[.0095,40,85,.10], len:[130,210], schild:'rot',     baum:0,  fels:6, hang:[-1,-1],  schanzen:['wechte','felsdrop'], takt:95 },
  park:     { name:'SNOWPARK',     neig:11, tempo:1,  kur:[.0016,60,90,.5], len:[270,300], schild:'rot',     baum:6,  fels:0, hang:[1,1],    schanzen:['tisch','doppel','bigair'], takt:86, fest:true },
  rinne:    { name:'SCHNEERINNE',  neig:12, tempo:1,  kur:[.0105,28,52,.05], len:[110,190], schild:'rot',     baum:5,  fels:5, hang:[1.6,1.6], schanzen:['hip','hip','wechte'], takt:72 },
  gletscher:{ name:'GLETSCHER',    neig:9,  tempo:1,  kur:[.0070,80,150,.10], len:[130,210], schild:'rot',     baum:0,  fels:8, hang:[1,-1],   schanzen:['wechte','kicker','felsdrop'], takt:92, eis:true }
};
// vy: Absprung, lip: Absprungkante, w: halbe Breite, weich: Breite der Flanken, bau: gebaute Wettkampfschanze mit Farblinien und Fahnen
var SCHANZE={
  kicker:  { name:'KICKER',       pkt:15, L:8.2,  lip:6.6, H:1.75, w:2.3, vy:12.2, bau:true },
  tisch:   { name:'TABLE',        pkt:20, L:28,   lip:8.5, H:2.4,  w:3.0, vy:14,   bau:true },
  bigair:  { name:'BIG AIR',      pkt:40, L:46,   lip:13,  H:4.3,  w:3.3, vy:17.3, bau:true },
  hip:     { name:'HIP',          pkt:25, L:11,   lip:9,   H:2.7,  w:3.3, vy:13.6, bau:true, stoss:6 },
  welle:   { name:'GELÄNDEWELLE', pkt:10, L:26,   lip:11.5, H:1.1, w:5.0, vy:8.8,  weich:4.4 },
  wechte:  { name:'SCHNEEWECHTE', pkt:15, L:16.5, lip:15,  H:2.25, w:3.9, vy:10.6, weich:1.8 },
  felsdrop:{ name:'FELSDROP',     pkt:25, L:18.8, lip:18,  H:3.1,  w:3.8, vy:6.4,  weich:2.6 }
};
var PI2=Math.PI*2, STUECK=15, HINTEN=75, VORN=225, START=-180;

window.Piste=function(o){
  var T=o.werkzeug, sstep=T.sstep, clamp=T.clamp, noise=T.vnoise, B=o.breite, RAND=B+1, P={ s:0, welt:new THREE.Group(), kicker:[], ART:ART, SCHANZE:SCHANZE }, secs=[], stuecke=[], jetzt=null, k1=0, k2=0, folgeI=0, letzte='', letzteSchanze=0;
  P.welt.matrixAutoUpdate=true;
  var Z=Math.random; // Zufall für den Streckenplan, im Mehrspieler auf allen Handys gleich
  function rnd(a,b){ return a+Z()*(b-a); }
  function deko(a,b){ return a+Math.random()*(b-a); }
  function mix(a,b,t){ return a+(b-a)*t; }

  // ---------- Verlauf: Meter für Meter Lage, Richtung und Höhenverlust ----------
  var CX=[],CZ=[],TH=[],TI=[],KA=[], bogen={bis:0,k:0,zuletzt:1}, ka=0;
  function sekt(s){ var i=sekt.i||0; if(i>=secs.length) i=0; while(i>0&&s<secs[i].s0) i--; while(i<secs.length-1&&s>=secs[i].s1) i++; sekt.i=i; return i; }
  function wert(s,f){ var i=sekt(s), a=secs[i], v=secs[i-1]||a; return mix(f(v),f(a),sstep(0,28,s-a.s0)); }
  function neigung(s){ return Math.tan(wert(s,function(a){ return a.art.neig*(.88+.42*a.h); })*(.66+.68*noise(s/62+k1*9,k2*7))*Math.PI/180); } // Steilhänge, Kuppen und Flachstücke wechseln sich ab
  // Kurven: jeder Abschnitt reiht eigene Bögen aneinander, mal lange Schwünge, mal enges Schlängeln. Krümmung wechselt weich, die Richtung bleibt hangabwärts.
  function naechster(s,th){ var a=secs[sekt(s)], q=a.art.kur, sg=Z()<.78?-bogen.zuletzt:bogen.zuletzt; if(th>.6) sg=-1; else if(th<-.6) sg=1; bogen.k=s<50||Z()<q[3]?0:sg*q[0]*rnd(.5,1); if(bogen.k) bogen.zuletzt=sg; bogen.bis=s+(bogen.k?rnd(q[1],q[2]):rnd(25,50)); }
  function richtung(s,th){ if(s>=bogen.bis) naechster(s,th); var vor=th+ka*22; if(vor>.98&&bogen.k>0||vor<-.98&&bogen.k<0){ bogen.zuletzt=-bogen.zuletzt; bogen.k=-bogen.k*.8; bogen.bis=s+rnd(40,70); } ka+=(bogen.k-ka)/13; return th+ka; }
  function verlauf(){ var ende=secs[secs.length-1].s1; if(!CX.length){ CX.push(0); CZ.push(0); TI.push(0); KA.push(0); TH.push(0); ka=0; bogen.k=0; bogen.bis=START; bogen.zuletzt=Z()<.5?1:-1; }
    for(var n=CX.length;n+START<=ende;n++){ var s=n+START, th=richtung(s,TH[n-1]), m=(th+TH[n-1])/2; TH.push(th); KA.push(ka); CX.push(CX[n-1]-Math.sin(m)); CZ.push(CZ[n-1]-Math.cos(m)); TI.push(TI[n-1]+neigung(s-.5)); } }
  function les(A,s){ var q=clamp(s-START,0,A.length-1.001), i=Math.floor(q); return A[i]+(A[i+1]-A[i])*(q-i); }
  P.tief=function(d){ return les(TI,P.s)-les(TI,P.s+d); };            // Höhe der Falllinie d Meter voraus, gegenüber dem Fahrer
  P.neigung=function(){ return neigung(P.s); };
  P.kurve=function(d){ return les(KA,P.s+(d||0)); };                  // Krümmung in 1/m, + = Linkskurve
  P.ort=function(x,d,h,z){ var s=P.s+d, a=les(TH,P.s), t=les(TH,s), X=les(CX,s)+x*Math.cos(t)-les(CX,P.s), Z=les(CZ,s)-x*Math.sin(t)-les(CZ,P.s), c=Math.cos(a), q=Math.sin(a); z.set(X*c-Z*q,h+P.tief(d),X*q+Z*c+6); z.dreh=t-a; return z; };
  P.setze=function(m,x,s,h){ var t=les(TH,s); m.position.set(les(CX,s)+x*Math.cos(t),h-les(TI,s),les(CZ,s)-x*Math.sin(t)); m.rotation.y=t; P.welt.add(m); };

  // ---------- Schneeoberfläche ----------
  function hangwert(i,s,k){ var a=secs[i], v=secs[i-1]||a, n=secs[i+1], h=mix(v.hang[k],a.hang[k],.5+.5*sstep(0,45,s-a.s0)); return n?mix(h,(h+n.hang[k])/2,sstep(-45,0,s-a.s1)):h; } // weich über 90 m
  function zeile(s){ // alles, was über die Pistenbreite gleich bleibt
    var i=sekt(s), a=secs[i], K=[], k; for(k=0;k<P.kicker.length;k++){ var c=P.kicker[k]; if(s>c.s-10&&s<c.s+c.a.L+42) K.push(c); }
    return { s:s, id:a.id, h:a.h, ka:KA.length?les(KA,s):0, e:sstep(0,14,s-a.s0)*sstep(0,14,a.s1-s), hl:hangwert(i,s,0), hr:hangwert(i,s,1), K:K };
  }
  // Große Formen: lange, unregelmäßige Bodenwellen, leichte Querneigung und überhöhte Kurven
  function gross(r,x){ var h=.95*(noise(r.s/38+11,x/30+5)-.5)+.34*(noise(r.s/17+31,x/13+8)-.5)+x*.05*(noise(r.s/75+3,60)-.5)+x*r.ka*5; if(r.id==='rinne') h+=r.e*(3*x*x/(RAND*RAND)-.35); else if(r.id==='downhill') h+=r.e*(.55+.35*r.h)*(noise(r.s/30+90,2)-.5)*1.5; return h; }
  function fein(r,x){ var h=(noise(x*.23+40,r.s*.13+400)-.5)*.16, i;
    if(r.id==='buckel'){ // runde, versetzte Buckel in ungleicher Größe, dazwischen ausgefahrene Mulden
      var w=.9*(noise(x*.13+9,r.s*.06+300)-.5), m=.5+.5*Math.cos(PI2*(x/5.2+w))*Math.cos(PI2*(r.s/12.5+w*.7)), g=.65+.7*noise(x*.21+17,r.s*.09+120); h=h*.5+r.e*(.62+.38*r.h)*g*(m*m*(3-2*m)-.42)*(1-sstep(B-2.8,B,Math.abs(x))); }
    for(i=0;i<r.K.length;i++){ var k=r.K[i], dx=Math.abs(x-k.x); h*=1-(1-sstep(k.a.w+.4,k.a.w+2.4,dx))*sstep(-8,-2,r.s-k.s)*(1-sstep(Math.max(k.a.L,k.a.lip+18)+2,Math.max(k.a.L,k.a.lip+18)+12,r.s-k.s)); }
    return h; }
  function form(k,u,x){ // Höhe der Schanze, u = Meter ab Anlauf, x = quer ab Schanzenmitte
    var a=k.a, H=k.H, h=0, w=a.w, q, wb=a.weich||1.15; if(u<0||u>a.L) return 0;
    switch(k.id){
      case 'kicker': h=u<a.lip?H*Math.pow(u/a.lip,1.75):H*(1-sstep(0,1.3,u-a.lip)); break;
      case 'tisch': h=u<a.lip?H*Math.pow(u/a.lip,1.7):u<a.lip+7.5?H-.35*sstep(0,.8,u-a.lip):(H-.35)*(1-sstep(0,a.L-a.lip-7.5,u-a.lip-7.5)); break;
      case 'bigair': if(u<a.lip) h=H*Math.pow(u/a.lip,1.95); else { q=u-a.lip; h=H*(1-sstep(0,2.2,q))+3.1*sstep(4.5,10.5,q)*(1-sstep(12,a.L-a.lip,q)); w+=1.7*sstep(3,8,q); } break;
      case 'hip': h=(u<a.lip?H*Math.pow(u/a.lip,1.7):H*(1-sstep(0,1.9,u-a.lip)))*(.42+.58*sstep(-3.3,2.6,x*k.seite)); break;
      case 'welle': q=u<12.4?u/12.4:1+(u-12.4)/(a.L-12.4); h=H*Math.pow(Math.sin(q*Math.PI/2),2); break;
      case 'wechte': h=u<a.lip?H*Math.pow(u/a.lip,1.5):H*(1-sstep(0,.9,u-a.lip)); h*=.92+.12*Math.sin(x*1.3+k.s); break;
      default: h=u<a.lip?H*sstep(0,1.15,u/a.lip)*1.04:H*(1-sstep(0,.55,u-a.lip)); } // Felsdrop
    return h*(1-sstep(w-.1,w+wb,Math.abs(x)));
  }
  function schanzen(K,x,s){ var h=0,i; for(i=0;i<K.length;i++) h=Math.max(h,form(K[i],s-K[i].s,x-K[i].x)); return h; }
  P.boden=function(x,s){ var r=zeile(s); return gross(r,x)+fein(r,x)+schanzen(r.K,x,s); };
  function flaeche(r,x){ // ohne Schanzen, mit Hang neben der Piste
    var a=Math.abs(x)-RAND; if(a<=0) return gross(r,x)+fein(r,x);
    var sd=x>0?1:-1, g=sd>0?r.hr:r.hl, s=r.s, y=sd>0?0:2.4, n=Math.sin(s*.163+x*.16+y)*.5+Math.sin(s*.302-x*.27+y*2)*.3+Math.sin(s*.675+x*.55)*.12, auf=a*.13*sstep(1,14,a)+(n+.25)*1.5*sstep(1.5,12,a), ab=-.60*Math.max(0,a-2.5)*sstep(1.5,9,a)+n*1.1*sstep(3,12,a), f=clamp((g+1)/2,0,1);
    return gross(r,sd*RAND)+fein(r,sd*RAND)*(1-sstep(0,2,a))+.45*sstep(0,1.6,a)+mix(ab,auf*Math.max(1,g),f);
  }
  P.hang=function(x,s){ return flaeche(zeile(s),x); };

  // ---------- Streckenplan ----------
  function plane(bis){
    while(secs[secs.length-1].s1<bis){ var L=o.folge(), id; if(Z()<.3) folgeI++; id=L[folgeI++%L.length]; if(id===letzte) id=L[folgeI++%L.length]; neu(id,secs[secs.length-1].s1); }
    verlauf();
  }
  function neu(id,s0,len){
    var art=ART[id], a={ id:id, art:art, s0:s0, s1:s0+Math.round(len||rnd(art.len[0],art.len[1])), hang:art.hang.slice(), deko:false, h:o.haerte?o.haerte(s0):0 }; if(art.hang[0]!==art.hang[1]&&Z()<.5) a.hang.reverse(); letzte=id; secs.push(a); if(len) return;
    var s=Math.max(s0+(id==='park'?22:16),letzteSchanze+62), n=art.fest?0:Math.floor(Z()*art.schanzen.length);
    while(true){ var t=art.schanzen[n++%art.schanzen.length], c=SCHANZE[t==='doppel'?'tisch':t]; if(s+c.L+14>a.s1) break;
      if(t==='doppel'){ var sd=Z()<.5?-1:1; schanze('kicker',s+2,sd*5.2); schanze('tisch',s,-sd*4.6); }
      else { var sp=B-c.w-2.2, x=t==='hip'?(n%2?1:-1)*(B-4.1):clamp(rnd(-sp,sp),-sp,sp); if(t==='bigair') x*=.4; schanze(t,s,x); }
      letzteSchanze=s+c.L; s+=art.takt*rnd(.9,1.12)+(t==='bigair'?16:0); }
  }
  function schanze(id,s,x){ var a=SCHANZE[id], q=.84+.34*(o.haerte?o.haerte(s):0)+rnd(-.05,.05), k={ id:id, a:a, H:a.H*q, vy:a.vy*Math.sqrt(q), s:s, x:x, seite:x>=0?1:-1, lip:s+SCHANZE[id].lip, benutzt:false, gemeldet:false, mesh:null }; P.kicker.push(k); return k; }
  P.schanze=function(id,s,x){ var k=schanze(id,s,x); stuecke.forEach(function(q){ q.nr=null; }); auslegen(); return k; }; // nur Testhilfe
  P.absprung=function(x,s0,s1){ for(var i=0;i<P.kicker.length;i++){ var k=P.kicker[i]; if(!k.benutzt&&s0<k.lip&&s1>=k.lip&&Math.abs(x-k.x)<k.a.w+.25){ k.benutzt=true; return k; } } return null; };
  P.rampe=function(x,weit){ for(var i=0;i<P.kicker.length;i++){ var k=P.kicker[i], d=k.lip-P.s; if(d>-1&&d<weit&&Math.abs(x-k.x)<k.a.w+.5) return k; } return null; };
  P.wand=function(x0,x1){ var d=Math.abs(x1-x0); if(d<1e-5) return false; var r=zeile(P.s); return r.K.length>0&&schanzen(r.K,x1,P.s)-schanzen(r.K,x0,P.s)>d*1.05; }; // Flanke zu steil zum Hochfahren
  P.frei=function(x,s,r){ for(var i=0;i<P.kicker.length;i++){ var k=P.kicker[i]; if(s>k.s-16&&s<k.s+Math.max(k.a.L+10,k.a.lip+k.vy*2.3)&&Math.abs(x-k.x)<k.a.w+r) return false; } return true; }; // Anlauf und Landung bleiben frei
  P.lueckeFuerTor=function(s){ for(var n=0;n<14;n++){ var ok=true; P.kicker.forEach(function(k){ if(s>k.s-5&&s<k.s+Math.max(k.a.L,k.a.lip+k.vy*1.75)+4) ok=false; }); if(ok) return s; s+=4; } return s; };
  P.abschnitt=function(s){ return secs[sekt(s===undefined?P.s:s)]; };
  P.tempo=function(){ return wert(P.s,function(a){ return a.art.tempo; }); };
  P.buckel=function(){ var r=zeile(P.s); return r.id==='buckel'?r.e:0; };

  // ---------- Netze: ein Stück Piste ist 15 m lang und wird vorn neu geformt, sobald es hinten aus dem Bild ist ----------
  var XP=[], i; var LX=B-1.4, nx=Math.round(RAND/.8); for(i=-nx;i<=nx;i++) XP.push(i*RAND/nx); XP=XP.filter(function(v){ return Math.abs(Math.abs(v)-LX)>.45; }); [-.35,-.15,.15,.35].forEach(function(v){ XP.push(LX+v,-LX-v); }); XP.sort(function(a,b){ return a-b; });
  var XB=[0,.6,1.2,1.9,2.8,4,5.5,7.5,10,13,17,22,28,36,46,58,72,90], RP=20, RB=10, weiss=T.lin(0xf4f8fd), blau=T.lin(0x5fa4dc), eis=T.lin(0xc6def2), mulde=T.lin(0x9fbcdc);
  function gitter(cols,rows){ var g=new THREE.BufferGeometry(), n=cols*(rows+1), ix=[]; ['position','normal','color'].forEach(function(k){ g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n*3),3)); }); g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
    for(var j=1;j<=rows;j++) for(var c=1;c<cols;c++){ var a=(j-1)*cols+c-1,b=a+1,d=a+cols,e=d+1; ix.push(a,b,d,b,e,d); } g.setIndex(ix); return g; }
  function rahmen(sc){ return { s:sc, x:les(CX,sc), z:les(CZ,sc), t:les(TH,sc), h:les(TI,sc) }; }
  function lokal(F,x,s,y,A,q){ var t=les(TH,s), X=les(CX,s)+x*Math.cos(t)-F.x, Z=les(CZ,s)-x*Math.sin(t)-F.z, c=Math.cos(F.t), w=Math.sin(F.t); A[q]=X*c-Z*w; A[q+1]=y-les(TI,s)+F.h; A[q+2]=X*w+Z*c; }
  function formen(g,F,X,rows,laenge,hoehe,farbe){
    var p=g.attributes.position.array, n=g.attributes.normal.array, c=g.attributes.color.array, u=g.attributes.uv.array, N=X.length, ds=laenge/rows, j, i, H=[];
    for(j=-1;j<=rows+1;j++){ var r=zeile(F.s+j*ds), z=[]; for(i=0;i<N;i++) z.push(hoehe(r,X[i])); H.push(z); }
    for(j=0;j<=rows;j++){ var s=F.s+j*ds, nei=neigung(s), rr=zeile(s); for(i=0;i<N;i++){ var q=(j*N+i)*3, i0=i?i-1:0, i1=i<N-1?i+1:i, hx=(H[j+1][i1]-H[j+1][i0])/(X[i1]-X[i0]), hs=(H[j+2][i]-H[j][i])/(2*ds)-nei, l=Math.sqrt(hx*hx+hs*hs+1);
      lokal(F,X[i],s,H[j+1][i],p,q); n[q]=-hx/l; n[q+1]=1/l; n[q+2]=hs/l; u[(j*N+i)*2]=X[i]/6; u[(j*N+i)*2+1]=-(s%60)/6; var f=farbe(rr,X[i]); c[q]=f.r; c[q+1]=f.g; c[q+2]=f.b; } }
    ['position','normal','color','uv'].forEach(function(k){ g.attributes[k].needsUpdate=true; }); g.computeBoundingSphere();
  }
  var fc=new THREE.Color();
  function farbePiste(r,x){ fc.copy(weiss); var a=Math.abs(x);
    if(r.id==='downhill'){ if(Math.abs(a-LX)<.2) return fc.lerp(blau,.85*r.e); fc.lerp(eis,r.e*.75*sstep(.5,.72,noise(x*.35+70,r.s*.09+90))); } // blaue Rennlinien, vereiste Stellen
    else if(r.id==='buckel') fc.lerp(mulde,r.e*.95*sstep(.10,-.30,fein(r,x))); else if(r.id==='gletscher') fc.lerp(eis,r.e*.55*sstep(.55,.75,noise(x*.2+7,r.s*.16+50)));
    return fc; }
  function farbeHang(r,x){ fc.copy(weiss); if(r.id==='gletscher') fc.lerp(blau,r.e*.6*sstep(.60,.72,noise(x*.09+3,r.s*.30+20))*sstep(14,20,Math.abs(x))); return fc; }

  // Rand: Pistenschilder in Blau, Rot oder Schwarz, dazu Seil oder rotes Fangnetz
  var schild={}, col={ blau:0x1669c9, rot:0xd0202a, schwarz:0x14171c }; Object.keys(col).forEach(function(k){ var zy=new THREE.CylinderGeometry(.045,.045,2.3,6), sch=new THREE.CylinderGeometry(.25,.25,.05,16); schild[k]=T.mergeGeo([[zy,T.mat4(0,.45,0),0xff6a1f],[sch,T.mat4(0,1.72,.03,Math.PI/2),0xffffff],[new THREE.CylinderGeometry(.20,.20,.07,16),T.mat4(0,1.72,.03,Math.PI/2),col[k]]]); });
  var schildM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}), seilM=new THREE.MeshStandardMaterial({color:T.lin(0xff6a1f),roughness:.8,side:THREE.DoubleSide}), netzM=(function(){ var c=document.createElement('canvas'), x, i; c.width=c.height=128; x=c.getContext('2d'); x.strokeStyle='#d8242c'; x.lineWidth=5; for(i=-128;i<=128;i+=16){ x.beginPath(); x.moveTo(i,0); x.lineTo(i+128,128); x.stroke(); x.beginPath(); x.moveTo(i+128,0); x.lineTo(i,128); x.stroke(); } x.fillStyle='#d8242c'; x.fillRect(0,0,128,9); x.fillRect(0,119,128,9); var t=new THREE.CanvasTexture(c); t.wrapS=THREE.RepeatWrapping; t.encoding=THREE.sRGBEncoding; t.anisotropy=4; return new THREE.MeshStandardMaterial({map:t,alphaTest:.35,side:THREE.DoubleSide,roughness:.8}); })();
  function zaunGeo(){ var g=new THREE.BufferGeometry(), n=2*11*2, ix=[], sd, j; g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3)); g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3).map(function(v,i){ return i%3===1?1:0; }),3)); g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2)); for(sd=0;sd<2;sd++) for(j=1;j<=10;j++){ var a=sd*22+(j-1)*2; ix.push(a,a+1,a+2,a+1,a+3,a+2); } g.setIndex(ix); return g; }
  var M=new THREE.Matrix4(), Q=new THREE.Quaternion(), UP=new THREE.Vector3(0,1,0), V=new THREE.Vector3(), S3=new THREE.Vector3(), lp=[0,0,0], NB=o.mobil?20:30, NF=8;
  function stueck(i){
    var q={ g:new THREE.Group(), nr:null, deko:null }, pg;
    pg=gitter(XP.length,RP); q.piste=new THREE.Mesh(pg,o.pisteM); q.hang=[-1,1].map(function(s){ var m=new THREE.Mesh(gitter(XB.length,RB),o.hangM); m.receiveShadow=true; q.g.add(m); return m; }); q.piste.receiveShadow=true; q.g.add(q.piste);
    q.zaun=new THREE.Mesh(zaunGeo(),seilM); q.g.add(q.zaun);
    q.schild=new THREE.InstancedMesh(schild.blau,schildM,4); q.schild.castShadow=true; q.schild.frustumCulled=false; q.g.add(q.schild);
    q.baum=new THREE.InstancedMesh(o.baumG[i%o.baumG.length],o.baumM,NB); q.baum.customDepthMaterial=o.baumT; q.baum.castShadow=true; q.baum.frustumCulled=false; q.g.add(q.baum);
    q.fels=new THREE.InstancedMesh(o.felsG[i%o.felsG.length],o.felsM,NF); q.fels.castShadow=true; q.fels.receiveShadow=true; q.fels.frustumCulled=false; q.g.add(q.fels);
    P.welt.add(q.g); return q;
  }
  function baue(q,nr){
    var s0=nr*STUECK, F=rahmen(s0), a=secs[sekt(s0+STUECK/2)], r, i, j, sd; q.nr=nr; q.g.position.set(F.x,-F.h,F.z); q.g.rotation.y=F.t;
    formen(q.piste.geometry,F,XP,RP,STUECK,flaeche,farbePiste);
    [-1,1].forEach(function(sd,k){ var X=XB.map(function(b){ return sd*(RAND+b); }); if(sd<0) X.reverse(); formen(q.hang[k].geometry,F,X,RB,STUECK,flaeche,farbeHang); });
    var netz=!!a.art.netz, zp=q.zaun.geometry.attributes.position.array, zu=q.zaun.geometry.attributes.uv.array; q.zaun.material=netz?netzM:seilM;
    for(sd=0;sd<2;sd++) for(j=0;j<=10;j++){ var s=s0+j*1.5, x=(sd?1:-1)*(B+.75), h=flaeche(zeile(s),x), v=(sd*22+j*2); lokal(F,x,s,h+(netz?.02:.98-.10*Math.sin(j/5*Math.PI)*Math.sin(j/5*Math.PI)),zp,v*3); lokal(F,x,s,h+(netz?1.75:1.03-.10*Math.sin(j/5*Math.PI)*Math.sin(j/5*Math.PI)),zp,v*3+3); zu[v*2]=zu[v*2+2]=j*.86; zu[v*2+1]=0; zu[v*2+3]=1; }
    q.zaun.geometry.attributes.position.needsUpdate=q.zaun.geometry.attributes.uv.needsUpdate=true; q.zaun.geometry.computeBoundingSphere();
    q.schild.geometry=schild[a.art.schild]; for(i=0;i<4;i++){ var ss=s0+(i>>1)*7.5, xx=(i%2?1:-1)*(B+.75); lokal(F,xx,ss,flaeche(zeile(ss),xx),lp,0); M.makeTranslation(lp[0],lp[1],lp[2]); q.schild.setMatrixAt(i,M); } q.schild.instanceMatrix.needsUpdate=true;
    var n=Math.min(NB,Math.round(a.art.baum*(o.mobil?.7:1))); for(i=0;i<n;i++){ var bs=s0+deko(0,STUECK), bx=(i%2?1:-1)*(RAND+(a.id==='wald'?3.6:5.2)+Math.pow(Math.random(),1.5)*42), k=deko(.75,1.5); lokal(F,bx,bs,flaeche(zeile(bs),bx)-.1,lp,0); Q.setFromAxisAngle(UP,deko(0,6.28)); M.compose(V.set(lp[0],lp[1],lp[2]),Q,S3.set(k,k*deko(.95,1.2),k)); q.baum.setMatrixAt(i,M); } q.baum.count=n; q.baum.visible=n>0; q.baum.instanceMatrix.needsUpdate=true;
    q.fels.material=a.art.eis?o.eisM:o.felsM; q.fels.geometry=(a.art.eis?o.eisG:o.felsG)[Math.abs(nr)%o.felsG.length]; var m=Math.min(NF,a.art.fels); for(i=0;i<m;i++){ var fs=s0+deko(0,STUECK), fx=(Math.random()<.5?-1:1)*(RAND+deko(4,30)), g=deko(.8,2.1)*(a.art.eis?1.35:1); lokal(F,fx,fs,flaeche(zeile(fs),fx)+g*.12,lp,0); Q.setFromAxisAngle(UP,deko(0,6.28)); M.compose(V.set(lp[0],lp[1],lp[2]),Q,S3.set(g*1.3,g*deko(.8,1.5),g*1.2)); q.fels.setMatrixAt(i,M); } q.fels.count=m; q.fels.visible=m>0; q.fels.instanceMatrix.needsUpdate=true;
    if(q.deko){ q.g.remove(q.deko); q.deko=null; }
    if(o.deko&&!a.deko&&s0>a.s0+5){ a.deko=true; var d=o.deko(a.id); if(d){ var dx=d.userData.x===0?0:(Math.random()<.5?-1:1)*d.userData.x; lokal(F,dx,s0+4,flaeche(zeile(s0+4),dx),lp,0); d.position.set(lp[0],lp[1],lp[2]); if(dx>0) d.scale.x=-1; q.g.add(d); q.deko=d; } }
  }
  // Schanze als eigenes, feines Schneenetz mit Absprungkante, Farblinien und Fahnen
  var blauL=T.lin(0x2f8fd0), schatt=T.lin(0xdbe7f3);
  function baueSchanze(k){
    var a=k.a, w=a.w+(k.id==='bigair'?1.7:0)+(a.weich||1.15)+.1, X=[], U=[], i, j, n=o.mobil?22:30; for(i=0;i<=n;i++){ var f=i/n*2-1; X.push(f*w); } var g0=o.mobil?16:22; for(i=0;i<=g0;i++) U.push(a.lip*i/g0); [.12,.3,.55,.85,1.3,1.9].forEach(function(v){ if(a.lip+v<a.L) U.push(a.lip+v); }); var u0=U[U.length-1], rest=Math.max(1,Math.ceil((a.L-u0)/1.1)); for(i=1;i<=rest;i++) U.push(u0+(a.L-u0)*i/rest);
    var g=gitter(X.length,U.length-1), F=rahmen(k.s), p=g.attributes.position.array, c=g.attributes.color.array, uv=g.attributes.uv.array;
    for(j=0;j<U.length;j++){ var s=k.s+U[j], r=zeile(s); for(i=0;i<X.length;i++){ var q=j*X.length+i, x=X[i], h=form(k,U[j],x), rau=a.bau?.03:.09, sw=!a.bau&&k.id!=='welle'?.55*Math.sin(x*1.1+k.s)*Math.exp(-Math.pow((U[j]-a.lip)/1.4,2)):0, kx=clamp(k.x+x,-RAND+.05,RAND-.05);
      lokal(F,kx,s+sw,flaeche(r,kx)+h+(h>.04?.012+(noise(x*2.3+50,s*2.1+50)-.5)*rau*Math.min(1,h):-.05),p,q*3); uv[q*2]=x/6; uv[q*2+1]=-(s%60)/6;
      fc.copy(weiss); var ax=Math.abs(x); if(a.bau&&ax<a.w-.05&&((U[j]>a.lip-.75&&U[j]<=a.lip+.01)||(ax>a.w-.42&&U[j]>1.2&&U[j]<a.lip)||(k.id!=='kicker'&&k.id!=='hip'&&Math.abs(U[j]-(k.id==='tisch'?16.6:25))<.6))) fc.copy(blauL); else if(ax>a.w) fc.lerp(schatt,.7); c[q*3]=fc.r; c[q*3+1]=fc.g; c[q*3+2]=fc.b; } }
    g.computeVertexNormals(); g.computeBoundingSphere(); var gr=new THREE.Group(), m=new THREE.Mesh(g,o.pisteM); m.castShadow=m.receiveShadow=true; gr.add(m); gr.position.set(F.x,-F.h,F.z); gr.rotation.y=F.t;
    if(o.schmuck) o.schmuck(k,gr,function(x,u,h,ding){ lokal(F,k.x+x,k.s+u,P.boden(k.x+x,k.s+u)+h,lp,0); ding.position.set(lp[0],lp[1],lp[2]); gr.add(ding); });
    k.mesh=gr; k.geo=g; P.welt.add(gr);
  }
  function auslegen(){
    plane(P.s+VORN+70); var von=Math.floor((P.s-HINTEN)/STUECK), n=Math.ceil((HINTEN+VORN)/STUECK), i, da={}; if(!stuecke.length) for(i=0;i<n;i++) stuecke.push(stueck(i));
    var frei=[]; stuecke.forEach(function(q){ if(q.nr===null||q.nr<von||q.nr>=von+n) frei.push(q); else da[q.nr]=1; }); for(i=von;i<von+n;i++) if(!da[i]&&frei.length) baue(frei.pop(),i);
    for(i=P.kicker.length-1;i>=0;i--){ var k=P.kicker[i]; if(k.s+k.a.L<P.s-HINTEN){ weg(k); P.kicker.splice(i,1); } else if(!k.mesh&&k.s<P.s+190) baueSchanze(k); }
  }
  function vorbei(k){ if(!k.vorbei&&k.mesh&&P.s>k.s+1){ k.vorbei=true; k.mesh.children.forEach(function(c,i){ if(i&&c.userData.fahne) c.visible=false; }); } } // Fahnen nicht vor die Kamera
  function weg(k){ if(k.mesh){ P.welt.remove(k.mesh); k.geo.dispose(); k.mesh=null; } }
  function stelle(){ var a=les(TH,P.s), X=-les(CX,P.s), Z=-les(CZ,P.s), c=Math.cos(a), q=Math.sin(a); P.welt.rotation.y=-a; P.welt.position.set(X*c-Z*q,les(TI,P.s),X*q+Z*c+6); P.himmel=-a; }
  P.fahre=function(d){ P.s+=d; auslegen(); stelle(); for(var i=0;i<P.kicker.length;i++){ var k=P.kicker[i]; vorbei(k); if(!k.gemeldet&&k.lip-P.s<128){ k.gemeldet=true; if(o.neueSchanze) o.neueSchanze(k); } } var a=secs[sekt(P.s)]; if(a!==jetzt){ if(jetzt&&o.neuerAbschnitt) o.neuerAbschnitt(a); jetzt=a; } };
  P.reset=function(){ Z=o.zufall&&o.zufall()||Math.random; P.kicker.forEach(weg); P.kicker.length=0; secs.length=0; CX.length=CZ.length=TH.length=TI.length=KA.length=0; sekt.i=0; k1=rnd(0,6.28); k2=rnd(0,6.28); folgeI=Math.floor(Z()*6); letzteSchanze=0; jetzt=null; P.s=0; neu('piste',START,-START+62); stuecke.forEach(function(q){ q.nr=null; }); auslegen(); stelle(); jetzt=secs[0]; };
  P.zeige=function(id){ P.kicker.forEach(weg); P.kicker.length=0; secs.length=1; secs[0].s1=62; CX.length=CZ.length=TH.length=TI.length=KA.length=0; sekt.i=0; P.s=0; letzteSchanze=0; neu(id,62); stuecke.forEach(function(q){ q.nr=null; }); auslegen(); stelle(); }; // Testhilfe: nächster Abschnitt
  return P;
};
})();
