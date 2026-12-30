/* Rallye, Teil 1: Wertungsprüfungen und Landschaft.
   Jede Strecke führt von A nach B und entsteht aus einer Liste von Geraden und Kurven, die ein fester Zufall (saat) auslost.
   Alles Fahren rechnet in s (Meter ab Anfang) und w (Meter quer, rechts positiv).
   RALLYE.Strecke(id) rechnet nur, RALLYE.Welt(strecke) baut daraus die sichtbare Landschaft. */
(function(){
"use strict";
var M=window.RALLYE=window.RALLYE||{}, T=THREE;
var clamp=M.clamp=function(v,a,b){ return v<a?a:v>b?b:v; };
var mix=M.mix=function(a,b,t){ return a+(b-a)*t; };
var weich=M.weich=function(a,b,x){ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
M.Zufall=function(n){ var s=(n*9301+49297)>>>0; return function(){ s=(s+0x6D2B79F5)>>>0; var t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
function rausch2(x,z){ var i=Math.floor(x), j=Math.floor(z), f=x-i, g=z-j; f=f*f*(3-2*f); g=g*g*(3-2*g);
  function h(a,b){ var n=Math.sin(a*127.1+b*311.7)*43758.5453; return n-Math.floor(n); }
  return mix(mix(h(i,j),h(i+1,j),f),mix(h(i,j+1),h(i+1,j+1),f),g); }
function fbm(x,z){ return rausch2(x,z)*.55+rausch2(x*2.1+7,z*2.1+3)*.28+rausch2(x*4.3+1,z*4.3+9)*.17; }
M.rausch=rausch2;

/* Untergrund: Querhaftung, Bremse, Traktion in m/s², drift: wie weit das Heck herauskommt, zieh: Widerstand, rau: Federarbeit */
M.BELAG={
  asphalt:{ name:'Asphalt', quer:11.2, brems:9.8, zug:8.2, drift:.45, zieh:0, rau:.006, staub:[.72,.73,.75], menge:.0 },
  schotter:{ name:'Schotter', quer:8.0, brems:6.8, zug:6.9, drift:1, zieh:.25, rau:.022, staub:[.56,.47,.36], menge:1 },
  matsch:{ name:'Matsch', quer:6.7, brems:5.6, zug:5.8, drift:1.15, zieh:.75, rau:.035, staub:[.16,.10,.055], menge:.8, spritzt:true },
  sand:{ name:'Sand', quer:7.0, brems:6.6, zug:6.1, drift:1.1, zieh:.7, rau:.026, staub:[.74,.55,.34], menge:1.25 },
  schnee:{ name:'Schnee', quer:6.2, brems:4.9, zug:5.3, drift:1.25, zieh:.2, rau:.014, staub:[.92,.95,1], menge:1.1 }
};

/* kurven: Anteile von Kehre, eng, mittel, schnell. huegel: Höhe der Wellen. land: Landschaft */
M.KURSE={
  alpenpass:{ name:'Alpenpass', ort:'Österreich', info:'Serpentinen bis über die Baumgrenze', land:'alpen', saat:5, laenge:4300, halb:4.7, rand:2.6, lim:1.45, ketten:[[.16,5],[.60,5]], steig:.066, huegel:.55, gerade:[45,135], kurven:[.34,.24,.24,.18], kuppen:3, furten:0, belag:[[0,'asphalt'],[.40,'schotter'],[.66,'asphalt']] },
  amalfi:{ name:'Amalfiküste', ort:'Italien', info:'Enge Straße zwischen Fels und Meer', land:'amalfi', saat:8, laenge:4200, halb:4.5, rand:1.9, lim:1.35, ketten:[[.52,2]], steig:0, huegel:1.0, gerade:[30,120], kurven:[.12,.38,.32,.18], kuppen:3, furten:0, belag:[[0,'asphalt']] },
  sumpf:{ name:'Schwarzer Sumpf', ort:'Louisiana', info:'Dämme, Furten und Nebel', land:'sumpf', saat:4, laenge:3700, halb:4.7, rand:3, lim:1.35, steig:0, huegel:.62, gerade:[45,130], kurven:[.08,.32,.34,.26], kuppen:4, furten:5, belag:[[0,'matsch'],[.35,'schotter'],[.5,'matsch']] },
  schlammwald:{ name:'Schlammwald', ort:'Wales', info:'Tiefer Matsch im Dauerregen', land:'wald', saat:11, laenge:3800, halb:4.6, rand:2.8, lim:1.45, ketten:[[.42,3]], steig:.018, huegel:.9, gerade:[40,125], kurven:[.16,.32,.30,.22], kuppen:5, furten:3, belag:[[0,'schotter'],[.12,'matsch'],[.55,'schotter'],[.68,'matsch']] },
  wueste:{ name:'Dünenmeer', ort:'Marokko', info:'Weiter Sand, Canyons und Kuppen', land:'wueste', saat:7, laenge:4900, halb:5.6, rand:6, lim:1.3, steig:0, huegel:1.05, gerade:[80,210], kurven:[.05,.22,.36,.37], kuppen:9, furten:0, belag:[[0,'sand'],[.42,'schotter'],[.6,'sand']] },
  sardinien:{ name:'Costa Smeralda', ort:'Sardinien', info:'Schotterpiste hoch über der Bucht', land:'sardinien', saat:3, laenge:4300, halb:4.8, rand:2.8, lim:1.4, steig:0, huegel:1.1, gerade:[45,150], kurven:[.12,.30,.33,.25], kuppen:6, furten:1, belag:[[0,'schotter']] },
  finnland:{ name:'Tausend Seen', ort:'Finnland', info:'Vollgas über riesige Kuppen', land:'finnland', saat:9, laenge:5000, halb:5.0, rand:3, lim:1.2, steig:0, huegel:.95, gerade:[80,190], kurven:[0,.14,.36,.50], kuppen:12, furten:0, belag:[[0,'schotter']] },
  schweden:{ name:'Eiswald', ort:'Schweden', info:'Schneewände und lange Drifts', land:'schweden', saat:6, laenge:4300, halb:4.9, rand:2.2, lim:1.35, steig:.008, huegel:.8, gerade:[55,160], kurven:[.08,.24,.38,.30], kuppen:6, furten:0, belag:[[0,'schnee']] }
};
M.REIHE=['alpenpass','amalfi','sumpf','schlammwald','wueste','sardinien','finnland','schweden'];

/* Wie das Gelände neben der Straße steigt oder fällt: Höhe in Metern und wie schnell sie erreicht wird. b: Straßenhöhe, n: Rauschen 0..1 */
var HANG={
  alpen:function(v,s,b){ var n=(rausch2(s/170,3)-.5)*3.2; n=clamp(n+.35*Math.sign(n),-1,1)*v; return n>0?[15*n,9]:[18*n,13]; },
  amalfi:function(v,s,b){ return v>0?[-(b+14),15]:[26+20*rausch2(s/90,5),13]; },
  sardinien:function(v,s,b){ return v>0?[-(b+10),30]:[7+15*rausch2(s/120,5),18]; },
  sumpf:function(v,s,b){ return [-(b+1.1)+1.5*rausch2(s/40,v+4),3.4]; },
  wald:function(v,s){ return [(rausch2(s/90,v*3+7)-.42)*20,9]; },
  wueste:function(v,s){ var c=weich(.54,.66,rausch2(s/330,2)); return [mix((rausch2(s/110,v*5+9)-.45)*12,24+8*rausch2(s/40,v),c),mix(18,6,c)]; },
  finnland:function(v,s){ return [(rausch2(s/120,v*3+7)-.62)*13,14]; },
  schweden:function(v,s){ return [.5+(rausch2(s/100,v*3+7)-.4)*13,12]; }
};
var FERN={ alpen:[90,.0045], amalfi:[70,.005], sardinien:[34,.006], sumpf:[2.2,.02], wald:[42,.006], wueste:[34,.0075], finnland:[26,.006], schweden:[34,.006] };
var WASSER={ amalfi:0, sardinien:0, sumpf:0, finnland:0 };

M.Strecke=function(id){
  var K=M.KURSE[id], rnd=M.Zufall(K.saat*131+7), L=K.laenge, ds=2, N=Math.floor(L/ds), i, j; L=(N-1)*ds;
  function F(){ return new Float32Array(N); }
  var X=F(),Z=F(),B=F(),TX=F(),TZ=F(),KR=F(),LW=F(),LK=F(),VI=F(),HU=F(),BL=[];
  var ix=function(i){ return i<0?0:i>=N?N-1:i|0; };
  function glatt(A,r,n){ for(var t=0;t<n;t++){ var C=Float32Array.from(A); for(var i=0;i<N;i++){ var s=0; for(var j=-r;j<=r;j++) s+=C[ix(i+j)]; A[i]=s/(2*r+1); } } }
  function zw(a,b){ return mix(a,b,rnd()); }

  // 1. Grundriss: Geraden und Kurven auslosen. Die Richtung pendelt um die Hauptachse, so kreuzt sich die Strecke nie
  var th=0, s=170, kurven=[], letzte=1, ARTEN=[[13.5,16.5,2.5,2.95],[21,38,.8,1.6],[42,80,.55,1.25],[95,210,.28,.75]];
  var ketten=(K.ketten||[]).slice();
  function kurve(r,w,sg){ kurven.push({a:s,e:s+r*w,r:r,w:w,v:sg}); th+=sg*w; s+=r*w; letzte=sg; }
  while(s<L-280){
    if(ketten.length&&s>ketten[0][0]*L){ var kn=ketten.shift()[1], ri=th>0?1:-1; kurve(26,Math.max(.4,K.lim-Math.abs(th)),ri); s+=zw(60,90); while(kn--){ ri=-ri; kurve(zw(13.5,15.5),K.lim+Math.abs(th),ri); s+=zw(70,120); } continue; }
    var p=rnd(), a=0; while(a<3&&(p-=K.kurven[a])>0) a++; var q=ARTEN[a], r=zw(q[0],q[1]), w=zw(q[2],q[3]), sg=rnd()<.62?-letzte:letzte;
    if(a===0){ sg=th>0?-1:1; w=Math.min(w,K.lim+Math.abs(th)); if(w<1.7) r=zw(20,28); }
    else { if(Math.abs(th+sg*w)>K.lim) sg=-sg; if(Math.abs(th+sg*w)>K.lim) w=K.lim-sg*th; }
    if(w>.22){ var l=r*w; kurven.push({a:s,e:s+l,r:r,w:w,v:sg}); th+=sg*w; s+=l; letzte=sg; }
    s+=rnd()<.34?zw(14,34):zw(K.gerade[0],K.gerade[1])*(a===0?.85:1);
  }
  kurven.forEach(function(k){ for(var i=Math.round(k.a/ds);i<=Math.round(k.e/ds);i++) KR[ix(i)]=k.v/k.r; });
  glatt(KR,4,3); var x=0,z=0; th=0; for(i=0;i<N;i++){ TX[i]=Math.cos(th); TZ[i]=Math.sin(th); X[i]=x; Z[i]=z; th+=KR[i]*ds; x+=Math.cos(th-KR[i]*ds*.5)*ds; z+=Math.sin(th-KR[i]*ds*.5)*ds; }

  // 2. Höhenprofil: lange und kurze Hügel, dazu Kuppen zum Abheben und Senken mit Wasser
  var ph=[rnd()*6.3,rnd()*6.3,rnd()*6.3,rnd()*6.3], kueste=K.land==='amalfi'||K.land==='sardinien', grund=K.land==='amalfi'?34:K.land==='sardinien'?24:K.land==='finnland'?15:K.land==='sumpf'?1.7:20;
  for(i=0;i<N;i++){ s=i*ds; var h=(Math.sin(s/145+ph[0])*13+Math.sin(s/64+ph[1])*5.2+Math.sin(s/31+ph[2])*1.7)*K.huegel, an=weich(0,260,s)*weich(L,L-260,s); if(kueste) h=Math.max(h*1.0,-grund+9); if(K.land==='finnland') h=Math.max(h,-11.5); if(K.land==='sumpf') h=Math.max(-.7,h*.9); B[i]=grund+h*mix(.25,1,an)+K.steig*s; } glatt(B,K.land==='sumpf'?5:3,2);
  var kuppen=[], furten=[], ruhig=function(s,a,b){ for(var d=-a;d<=b;d+=4) if(Math.abs(KR[ix(Math.round((s+d)/ds))])>.0105) return false; return true; };
  function platz(n,liste,abst,vor,nach){ var ver=0; while(liste.length<n&&ver++<900){ var s=zw(260,L-360); if(!ruhig(s,vor,nach)) continue; if(kuppen.concat(furten).some(function(k){ return Math.abs(k.s-s)<abst; })) continue; liste.push({s:s}); } }
  platz(K.furten,furten,120,16,22); platz(K.kuppen,kuppen,95,24,50);
  kuppen.forEach(function(k){ k.l=zw(34,46); k.h=zw(1.05,1.75)*(K.land==='finnland'?1.15:1); for(var i=Math.floor((k.s-k.l/2)/ds);i<=(k.s+k.l/2)/ds;i++){ var u=(i*ds-k.s)/k.l+.5; if(u>0&&u<1) HU[ix(i)]+=k.h*(1-Math.cos(u*Math.PI*2))/2; } });
  furten.forEach(function(k){ k.l=zw(20,28); k.h=.62; for(var i=Math.floor((k.s-k.l/2-6)/ds);i<=(k.s+k.l/2+6)/ds;i++){ var u=(i*ds-k.s)/(k.l+12)+.5; if(u>0&&u<1) HU[ix(i)]-=k.h*(1-Math.cos(u*Math.PI*2))/2; } k.y=B[ix(Math.round(k.s/ds))]-.32; });
  kuppen.sort(function(a,b){ return a.s-b.s; }); furten.sort(function(a,b){ return a.s-b.s; });
  for(i=0;i<N;i++){ var bn=K.belag[0][1]; K.belag.forEach(function(b){ if(i/N>=b[0]) bn=b[1]; }); BL[i]=bn; }

  // 3. Ideallinie: möglichst wenig Krümmung innerhalb der Fahrbahn
  var sch=4, n2=Math.floor((N-1)/sch)+1, lw=new Float32Array(n2), W=K.halb-1.35, px=new Float32Array(n2), pz=new Float32Array(n2);
  for(var it=0;it<1500;it++){ for(i=0;i<n2;i++){ j=i*sch; px[i]=X[j]-TZ[j]*lw[i]; pz[i]=Z[j]+TX[j]*lw[i]; }
    for(i=2;i<n2-2;i++){ j=i*sch; var bx=px[i-2]-4*px[i-1]+6*px[i]-4*px[i+1]+px[i+2], bz=pz[i-2]-4*pz[i-1]+6*pz[i]-4*pz[i+1]+pz[i+2]; lw[i]=clamp(lw[i]-.055*(bx*-TZ[j]+bz*TX[j]),-W,W); } }
  for(i=0;i<N;i++){ var u=i/sch, e=Math.min(n2-1,Math.floor(u)), f=u-e; LW[i]=mix(lw[e],lw[Math.min(n2-1,e+1)],f); } glatt(LW,4,2);
  for(i=0;i<N;i++){ a=ix(i-3); var b=ix(i+3); if(b-a<6) continue; var ax=X[a]-TZ[a]*LW[a], az=Z[a]+TX[a]*LW[a], mx=X[i]-TZ[i]*LW[i], mz=Z[i]+TX[i]*LW[i], cx=X[b]-TZ[b]*LW[b], cz=Z[b]+TX[b]*LW[b];
    var d1x=mx-ax,d1z=mz-az,d2x=cx-mx,d2z=cz-mz,l1=Math.hypot(d1x,d1z),l2=Math.hypot(d2x,d2z); LK[i]=(d1x*d2z-d1z*d2x)/(l1*l2)/((l1+l2)/2); } glatt(LK,3,2);
  // Richttempo: Kurventempo, rückwärts der Bremsweg
  for(i=0;i<N;i++) VI[i]=Math.min(75,Math.sqrt(M.BELAG[BL[i]].quer*.84/Math.max(1e-4,Math.abs(LK[i]))));
  furten.forEach(function(k){ for(var i=Math.floor((k.s-k.l/2)/ds);i<=(k.s+k.l/2)/ds;i++) VI[ix(i)]=Math.min(VI[ix(i)],27); });
  for(i=2;i<N-20;i++){ var wk=-(HU[i+2]-2*HU[i]+HU[i-2])/(4*ds*ds), ku=0; if(wk<.001) continue; for(var j=0;j<18;j++) ku=Math.max(ku,Math.abs(KR[i+j])); if(ku>.005) VI[i]=Math.min(VI[i],Math.max(17,Math.sqrt((ku>.009?1.15:1.7)*9.81/wk))); } // Kuppe vor oder in einer Kurve: nur so schnell, dass das Auto nicht zu weit fliegt
  for(i=N-2;i>=0;i--) VI[i]=Math.min(VI[i],Math.sqrt(VI[i+1]*VI[i+1]+2*M.BELAG[BL[i]].brems*.70*ds));

  // 4. Ansagen des Beifahrers: 1 ist am engsten, 6 geht fast voll
  var ansagen=[], sek=[];
  kurven.forEach(function(k,n){ var vm=99, stufe=k.r<18&&k.w>1.7?0:k.r<27?2:k.r<40?3:k.r<62?4:k.r<115?5:6, ku=kuppen.some(function(q){ return q.s>k.a-45&&q.s<k.e; }), vorher=n?k.a-kurven[n-1].e:200;
    for(var i=Math.round(k.a/ds);i<=k.e/ds;i++) vm=Math.min(vm,Math.sqrt(M.BELAG[BL[ix(i)]].quer*.84/Math.max(1e-4,Math.abs(LK[ix(i)])))); if(vm<48) sek.push({a:k.a-4,e:k.e,v:vm,r:k.v});
    ansagen.push({s:k.a,e:k.e,v:k.v,stufe:stufe,lang:k.r*k.w>82&&stufe>2,kuppe:ku,dann:vorher<36}); });
  kuppen.forEach(function(k){ if(!ansagen.some(function(a){ return a.kuppe&&k.s>a.s-45&&k.s<a.e; })) ansagen.push({s:k.s-12,e:k.s+12,v:0,art:'kuppe'}); }); furten.forEach(function(k){ ansagen.push({s:k.s-k.l/2,e:k.s+k.l/2,v:0,art:'furt'}); }); ansagen.sort(function(a,b){ return a.s-b.s; });

  // Pfützen im Matsch: [s, w, Radius]
  var pfuetzen=[]; for(s=130;s<L-60;s+=zw(9,26)) if(BL[ix(Math.round(s/ds))]==='matsch'&&!kuppen.some(function(k){ return Math.abs(k.s-s)<k.l; })&&!furten.some(function(k){ return Math.abs(k.s-s)<18; })) pfuetzen.push([s,LW[ix(Math.round(s/ds))]*.6+(rnd()<.5?-1:1)*zw(.3,2.6),zw(.6,1.5)]);

  var E=K.halb+K.rand, S={ pfuetzen:pfuetzen, id:id,K:K,L:L,N:N,ds:ds,X:X,Z:Z,B:B,TX:TX,TZ:TZ,KR:KR,LW:LW,LK:LK,VI:VI,HU:HU,BL:BL,kuppen:kuppen,furten:furten,kurven:sek,bogen_:kurven,ansagen:ansagen,halb:K.halb,rand:E,grenze:E-1.05,start:70,ziel:L-190,wasser:WASSER[K.land] };
  function lin(A,s){ var u=clamp(s/ds,0,N-1.001), i=Math.floor(u), f=u-i; return A[i]+(A[i+1]-A[i])*f; }
  S.lin=lin; S.krumm=function(s){ return lin(KR,s); }; S.linie=function(s){ return lin(LW,s); }; S.bogen=function(s){ return lin(LK,s); }; S.soll=function(s){ return lin(VI,s); };
  S.belag=function(s){ return M.BELAG[BL[ix(Math.round(s/ds))]]; };
  S.furt=function(s){ for(var i=0;i<furten.length;i++){ var k=furten[i]; if(Math.abs(s-k.s)<k.l/2) return k; } return null; };
  S.punkt=function(s,w,o){ o=o||{}; var x=lin(X,s), z=lin(Z,s), tx=lin(TX,s), tz=lin(TZ,s), l=Math.hypot(tx,tz); tx/=l; tz/=l; if(s<0){ x+=tx*s; z+=tz*s; } o.tx=tx; o.tz=tz; o.x=x-tz*w; o.z=z+tx*w; o.gier=Math.atan2(-tx,-tz); return o; };

  // Querschnitt: leicht überhöhte Kurven, Graben oder Schneewand am Rand
  var schneeig=K.land==='schweden';
  function quer(s,w){ var a=Math.abs(w), y=-w*clamp(lin(KR,s)*2.4,-.055,.055); if(schneeig) y+=weich(K.halb+.25,K.halb+1.5,a)*.85; else if(a>K.halb) y-=K.land==='amalfi'?0:Math.sin(clamp((a-K.halb)/K.rand,0,1)*Math.PI)*.26; return y; }
  // Seitenhang je Stützpunkt, dann gewichtet nach Abstand: So gehen auch die Lagen einer Serpentine sauber ineinander über
  var hang=HANG[K.land], sx=[],sz=[],sy=[],stx=[],stz=[],hl=[],hr=[],yl=[],yr=[], ZE=64, netz={}; 
  for(i=0;i<N;i+=2){ s=i*ds; var b0=B[i]+HU[i]; sx.push(X[i]); sz.push(Z[i]); sy.push(b0); stx.push(TX[i]); stz.push(TZ[i]); hl.push(hang(-1,s,b0)); hr.push(hang(1,s,b0)); yl.push(b0+quer(s,-E)); yr.push(b0+quer(s,E)); var key=Math.floor(X[i]/ZE)+','+Math.floor(Z[i]/ZE); (netz[key]=netz[key]||[]).push(sx.length-1); }
  var fern=FERN[K.land];
  S.land=function(x,z,o){ var sw=0,sy_=0,dm=1e9,nah=-1,cx=Math.floor(x/ZE),cz=Math.floor(z/ZE),i,j,k,liste,weite=1;
    function nimm(k){ var dx=x-sx[k], dz=z-sz[k], d2=dx*dx+dz*dz; if(d2<dm){ dm=d2; nah=k; } var re=dx*-stz[k]+dz*stx[k]>0, H=re?hr[k]:hl[k], d=Math.max(0,Math.sqrt(d2)-E), g=1/(d2+3); g=g*g*g; sw+=g; sy_+=g*((re?yr[k]:yl[k])+H[0]*(1-Math.exp(-Math.pow(d/H[1],1.35)))); }
    for(i=-weite;i<=weite;i++) for(j=-weite;j<=weite;j++){ liste=netz[(cx+i)+','+(cz+j)]; if(liste) for(k=0;k<liste.length;k++) nimm(liste[k]); }
    if(nah<0||dm>ZE*ZE) for(k=0;k<sx.length;k+=5) nimm(k);
    var d=Math.sqrt(dm), re=(x-sx[nah])*-stz[nah]+(z-sz[nah])*stx[nah]>0, f=weich(E+6,150,d), y=sy_/sw; if(o){ o.d=d; o.rechts=re; o.s=nah*2*ds; }
    if(kueste&&re) return y+(fbm(x*.03,z*.03)-.5)*3*weich(E,E+20,d)*weich(120,60,d);
    y+=(fbm(x*fern[1]+3,z*fern[1]+8)-(kueste?.1:.38))*fern[0]*f+(fbm(x*.045,z*.045)-.5)*(K.land==='sumpf'?1.6:K.land==='wueste'?2.5:4.5)*weich(E+.5,E+14,d); if(kueste) y+=Math.max(0,d-40)*.35*(1-weich(200,700,d)*.6);
    if(K.land==='finnland') y-=weich(.50,.72,fbm(x*.0042+9,z*.0042+2))*30*weich(E+5,70,d); return y; };
  S.hoehe=function(s,w){ var a=Math.abs(w); if(a<=E) return lin(B,s)+lin(HU,s)+quer(s,w); var p=S.punkt(s,w,pt_); return S.land(p.x,p.z); }; var pt_={};
  // Feste Wand am Rand? Sonst geht es bei zu viel Schwung den Hang hinunter
  S.leitplanke=function(s,v){ var h=hang(v,s,20); if(K.land==='alpen') return h[0]<-3; if(K.land==='amalfi') return v>0; return false; };
  S.wand=function(s,v){ var h=hang(v,s,20)[0]; return S.leitplanke(s,v)||h>5; };
  return S;
};

/* ---- Bildflächen aus dem Rechner statt Bilddateien ---- */
function leinwand(w,h,f){ var c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d'),w,h); return c; }
M.leinwand=leinwand;
function tex(c,rx,ry){ var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; if(rx) t.repeat.set(rx,ry); t.encoding=T.sRGBEncoding; t.anisotropy=8; return t; }
M.tex=tex;
function koernung(g,w,h,basis,streu,n,rnd,gr){ g.fillStyle='rgb('+basis+','+basis+','+basis+')'; g.fillRect(0,0,w,h); for(var i=0;i<n;i++){ var v=Math.round(basis+(rnd()-.5)*streu), r=rnd()*gr+.5; g.fillStyle='rgba('+v+','+v+','+v+','+(.25+rnd()*.5)+')'; g.fillRect(rnd()*w,rnd()*h,r,r); } }

/* Teile sammeln und zu einem Netz mit Eckenfarben verschmelzen, das spart Zeichenaufrufe */
M.Sammler=function(){ var P=[],N=[],C=[], c=new T.Color();
  return { add:function(g,farbe,m){ g=g.index?g.toNonIndexed():g.clone(); if(m) g.applyMatrix4(m); if(!g.attributes.normal) g.computeVertexNormals(); var p=g.attributes.position.array, n=g.attributes.normal.array, i; for(i=0;i<p.length;i++){ P.push(p[i]); N.push(n[i]); } c.set(farbe).convertSRGBToLinear(); for(i=0;i<p.length/3;i++) C.push(c.r,c.g,c.b); return this; },
    leer:function(){ return !P.length; }, geo:function(){ var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setAttribute('color',new T.Float32BufferAttribute(C,3)); return g; } }; };
M.mat4=function(x,y,z,rx,ry,rz,sx,sy,sz){ if(sx===undefined) sx=1; if(sy===undefined) sy=sx; if(sz===undefined) sz=sx; return new T.Matrix4().compose(new T.Vector3(x||0,y||0,z||0),new T.Quaternion().setFromEuler(new T.Euler(rx||0,ry||0,rz||0)),new T.Vector3(sx,sy,sz)); };

M.LICHT={
  alpen:{ oben:0x2c6cb8, mitte:0x8dbfe6, dunst:0xc9deec, sonne:0xfff1d8, kraft:2.6, amb:.95, dir:[.45,.62,.42], gras:[0x55733a,0x7c8f50], fels:0x8f8f8c, boden:0x8a8f6a, wolken:.5, nebel:[160,2300], berge:[[1500,520,.42,1],[2300,900,.66,1]] },
  amalfi:{ oben:0x2a78c8, mitte:0x93cdee, dunst:0xd8e8ee, sonne:0xfff0d0, kraft:2.9, amb:1.0, dir:[-.35,.66,.55], gras:[0x5f7d38,0x8e9a52], fels:0xb9a88e, boden:0xa39878, wolken:.32, nebel:[260,2600], berge:[[1500,420,.48,0],[2200,620,.68,0]], meer:[0x0b5f86,0x1fb4bd] },
  sardinien:{ oben:0x3a5a9e, mitte:0xf0b48a, dunst:0xf7d3a8, sonne:0xffcf98, kraft:2.9, amb:1.0, dir:[.62,.36,.62], gras:[0x74803e,0xa39752], fels:0xc09a80, boden:0xa38a6a, wolken:.55, nebel:[240,2500], berge:[[1500,260,.5,0],[2200,420,.7,0]], meer:[0x0e5578,0x2fb0b0] },
  sumpf:{ oben:0x6a8078, mitte:0xa3b3a0, dunst:0xb4bfa6, sonne:0xf6e6b8, kraft:1.5, amb:1.15, dir:[-.5,.5,-.35], gras:[0x3f5228,0x5f6a34], fels:0x5d5a48, boden:0x5a6040, wolken:.95, nebel:[20,270], berge:[], meer:[0x1c2614,0x4b5a34] },
  wald:{ oben:0x5c6c78, mitte:0x98a6ac, dunst:0xaab6b6, sonne:0xe6ecec, kraft:1.35, amb:1.2, dir:[-.42,.66,-.4], gras:[0x36532a,0x54682f], fels:0x5a5f5e, boden:0x545e44, wolken:1, nebel:[45,560], berge:[[1300,260,.8,0]], regen:1 },
  wueste:{ oben:0x2f78c4, mitte:0xb4d3e2, dunst:0xf0d9b0, sonne:0xffe6bc, kraft:3.1, amb:1.0, dir:[-.62,.50,-.38], gras:[0xd9a765,0xe6bd80], fels:0xb0683e, boden:0xc79a62, wolken:.16, nebel:[240,2500], berge:[[1500,300,.42,2],[2200,460,.62,2]] },
  finnland:{ oben:0x2d72bc, mitte:0x94c6ea, dunst:0xd2e4ea, sonne:0xfff2d6, kraft:2.4, amb:1.0, dir:[.5,.55,-.45], gras:[0x4c7434,0x86984a], fels:0x7e8482, boden:0x7f8a60, wolken:.72, nebel:[180,1900], berge:[[1500,130,.72,0]], meer:[0x17455e,0x3f7f98] },
  schweden:{ oben:0x4a78b4, mitte:0xb9cfe4, dunst:0xe6e2e6, sonne:0xffdcb4, kraft:2.3, amb:1.05, dir:[-.68,.34,.36], gras:[0xe4ebf4,0xf4f7fb], fels:0x8f9aa8, boden:0xc8d4e2, wolken:.5, nebel:[150,1500], berge:[[1500,260,.6,1]], schnee:1 }
};

M.Welt=function(S,mobil){
  var K=S.K, LI=M.LICHT[K.land], LAND=K.land, G=new T.Group(), rnd=M.Zufall(K.saat*77+3), N=S.N, H=K.halb, E=S.rand, i, j, s, w, D=new T.Object3D(), cc=new T.Color(), o={}, pt={};
  function lin(h){ return new T.Color(h).convertSRGBToLinear(); }
  function lambert(p){ p=p||{}; p.vertexColors=true; return new T.MeshLambertMaterial(p); }
  var kornT=tex(leinwand(256,256,function(g,w,h){ koernung(g,w,h,214,95,9000,rnd,3.2); }));

  // --- Himmel ---
  var sd=new T.Vector3().fromArray(LI.dir).normalize();
  var himmel=new T.Mesh(new T.SphereGeometry(2600,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{o:{value:lin(LI.oben)},m:{value:lin(LI.mitte)},d:{value:lin(LI.dunst)},s:{value:lin(LI.sonne)},l:{value:sd},wk:{value:LI.wolken},sk:{value:LI.kraft>2?1:.25}},
    vertexShader:'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying vec3 v; uniform vec3 o,m,d,s,l; uniform float wk,sk; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }'+
      'void main(){ vec3 r=normalize(v); float y=max(r.y,0.); vec3 c=mix(d,m,smoothstep(0.,.16,y)); c=mix(c,o,smoothstep(.1,.62,y)); float a=max(dot(r,l),0.); c+=s*sk*(pow(a,900.)*6.+pow(a,24.)*.28+pow(a,5.)*.10); vec2 p=r.xz/(y+.14)*1.5; float w=n(p)*.5+n(p*2.3+4.)*.27+n(p*5.1+9.)*.15+n(p*11.)*.08; w=smoothstep(1.-wk*.72,1.02-wk*.2,w)*smoothstep(.03,.25,y); c=mix(c,mix(d,vec3(1.),.6)*mix(.8,1.02,sk),w*.8); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}));
  himmel.renderOrder=-10; himmel.frustumCulled=false; G.add(himmel);
  // Bergkulisse: art 1 mit Schnee, art 2 Tafelberge. Sie wandert mit der Kamera, weil die Strecke kilometerweit läuft
  var kulisse=new T.Group(); G.add(kulisse); var meerSeite=!!(LI.meer&&(LAND==='amalfi'||LAND==='sardinien'));
  LI.berge.forEach(function(b,bi){ var n=180, P=[],C=[],I=[], fels=lin(LI.fels), dunst=lin(LI.dunst), sch=lin(0xf4f8fc), c=new T.Color(), zeilen=7, sa=b[0]*.01+3; for(var i=0;i<=n;i++){ var a=i/n*Math.PI*2, zack=fbm(Math.cos(a)*5+sa,Math.sin(a)*5+sa)*.75+Math.abs(rausch2(Math.cos(a)*19+sa,Math.sin(a)*19)-.5)*.7; if(b[3]===2) zack=weich(.34,.44,zack)*.55+weich(.52,.58,zack)*.35; var hh=b[1]*(.25+zack)*(meerSeite?weich(.12,-.35,Math.sin(a)):1); for(var j=0;j<zeilen;j++){ var t=j/(zeilen-1), rr=b[0]+t*240+rausch2(i*.9+sa,j*1.7)*60; P.push(Math.cos(a)*rr,-90+t*(hh+40)-(meerSeite&&hh<3?60:0),Math.sin(a)*rr); c.copy(fels).multiplyScalar(.55+rausch2(i*1.3,j*2.1+sa)*.75); if(b[3]===1&&t*hh>b[1]*.42+rausch2(i*.8,sa)*90) c.lerp(sch,.85); if(b[3]===2) c.multiplyScalar(j%2?.85:1.1); if(LAND==='wald'||LAND==='finnland') c.lerp(lin(LI.gras[0]),.7); c.lerp(dunst,mix(b[2],b[2]*.62,t)); C.push(c.r,c.g,c.b); if(i<n&&j<zeilen-1){ var q=i*zeilen+j; I.push(q,q+zeilen,q+1,q+1,q+zeilen,q+zeilen+1); } } }
    var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('color',new T.Float32BufferAttribute(C,3)); g.setIndex(I); var m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,depthWrite:false})); m.renderOrder=-7-bi; m.frustumCulled=false; kulisse.add(m); });

  // --- Gelände: feines Gitter entlang der Straße, grobes für die Ferne ---
  var ga=lin(LI.gras[0]), gb=lin(LI.gras[1]), fe=lin(LI.fels), strand=lin(0xd9c49a), schlick=lin(0x2e2a18);
  function bodenFarbe(x,y,z,steil,d){ cc.copy(ga).lerp(gb,clamp(fbm(x*.017+5,z*.017)*1.7-.35,0,1)); var f=weich(LAND==='wueste'?.62:LAND==='amalfi'?.7:.40,LAND==='wueste'?1.0:LAND==='amalfi'?1.25:.86,steil+(rausch2(x*.2,z*.2)-.5)*.25); if(LAND==='amalfi') f=Math.max(f,weich(.66,.86,fbm(x*.05,z*.05)+steil*.18)); if(LAND==='wueste'&&f>0){ fe.copy(lin(LI.fels)).multiplyScalar(.8+.4*Math.sin(y*1.7+rausch2(x*.05,z*.05)*3)*.5+.1); } else fe.copy(lin(LI.fels)).multiplyScalar(.62+rausch2(y*.55+x*.05,z*.09)*.62+(rausch2(x*.35,z*.35+y*.2)-.5)*.3); cc.lerp(fe,LI.schnee?f*.6:f);
    if(S.wasser!==undefined){ if(LAND==='sumpf') cc.lerp(schlick,weich(1.1,-.1,y)*.9); else cc.lerp(strand,weich(3.4,.8,y)*(LAND==='finnland'?.6:.95)); } if(LAND==='alpen') cc.lerp(fe,weich(190,260,y+fbm(x*.03,z*.03)*50)*.75); return cc.multiplyScalar(.78+fbm(x*.11,z*.11)*.44); }
  var x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(i=0;i<N;i++){ x0=Math.min(x0,S.X[i]); x1=Math.max(x1,S.X[i]); z0=Math.min(z0,S.Z[i]); z1=Math.max(z1,S.Z[i]); }
  var landMat=lambert({map:kornT}), ZF=mobil?4.5:4, WEIT=52, felder={}, hcache=new Map();
  function hp(ix,iz){ var k=ix*100003+iz, v=hcache.get(k); if(v===undefined){ var q={}, y=S.land(ix*ZF,iz*ZF,q); v=[y,q.d]; hcache.set(k,v); } return v; }
  for(i=0;i<N;i++){ var r0=Math.ceil(WEIT/ZF), cx=Math.round(S.X[i]/ZF), cz=Math.round(S.Z[i]/ZF); if(i%3) continue; for(var a=-r0;a<=r0;a++) for(var b=-r0;b<=r0;b++) if(a*a+b*b<=r0*r0){ var bx=Math.floor((cx+a)/24), bz=Math.floor((cz+b)/24), f=felder[bx+','+bz]=felder[bx+','+bz]||{bx:bx,bz:bz,z:new Uint8Array(576)}; f.z[(cz+b-bz*24)*24+(cx+a-bx*24)]=1; } }
  function gitterNetz(fx,fz,n,m,schritt,hole,wo){ var P=[],C=[],U=[],I=[],idx={}, ns=[]; function ecke(i,j){ var k=i+j*(n+1); if(idx[k]!==undefined) return idx[k]; var gx=fx+i, gz=fz+j, h=hole(gx,gz), hx=hole(gx+1,gz)[0]-hole(gx-1,gz)[0], hz=hole(gx,gz+1)[0]-hole(gx,gz-1)[0], nx=-hx/(2*schritt), nz=-hz/(2*schritt), l=Math.hypot(nx,1,nz); P.push(gx*schritt,h[2]===undefined?h[0]:h[2],gz*schritt); ns.push(nx/l,1/l,nz/l); U.push(gx*schritt/7,gz*schritt/7); var c=bodenFarbe(gx*schritt,h[0],gz*schritt,Math.hypot(nx,nz)*.75,h[1]); C.push(c.r,c.g,c.b); return idx[k]=P.length/3-1; }
    for(var j=0;j<m;j++) for(var i=0;i<n;i++) if(!wo||wo(i,j)){ var a=ecke(i,j),b=ecke(i+1,j),c=ecke(i,j+1),d=ecke(i+1,j+1); I.push(a,c,b,b,c,d); }
    if(!I.length) return null; var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(ns,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setAttribute('color',new T.Float32BufferAttribute(C,3)); g.setIndex(I); var me=new T.Mesh(g,landMat); me.receiveShadow=true; G.add(me); return me; }
  // Unter der Fahrbahn liegt das Gelände tiefer, am äußeren Rand des feinen Gitters fällt es unter das grobe
  function fein(ix,iz){ var v=hp(ix,iz); return [v[0],v[1],v[0]-1.7*weich(E+1.6,E-1.6,v[1])-9*weich(WEIT-5,WEIT,v[1])]; }
  Object.keys(felder).forEach(function(k){ var f=felder[k]; gitterNetz(f.bx*24,f.bz*24,24,24,ZF,fein,function(i,j){ return f.z[j*24+i]; }); });
  var ZG=26, gcache={}, grob=function(ix,iz){ var k=ix+','+iz; if(!gcache[k]){ var q={}, y=S.land(ix*ZG,iz*ZG,q); gcache[k]=[y,q.d,y-1.4*weich(110,60,q.d)-16*weich(48,24,q.d)]; } return gcache[k]; };
  var rd=LAND==='sumpf'?330:760, gx0=Math.floor((x0-rd)/ZG), gx1=Math.ceil((x1+rd)/ZG), gz0=Math.floor((z0-rd)/ZG), gz1=Math.ceil((z1+rd)/ZG); for(a=gx0;a<gx1;a+=20) for(b=gz0;b<gz1;b+=20) gitterNetz(a,b,20,20,ZG,grob);

  // --- Fahrbahn in Abschnitten von 80 m ---
  var spur=S.LW;
  function strasse(){ var bilder={}, mats={};
    function bild(n){ if(mats[n]) return mats[n]; var c=leinwand(512,512,function(g,w,h){ var i,x,y;
        if(n==='asphalt'){ koernung(g,w,h,132,120,60000,rnd,2.2); g.strokeStyle='rgba(30,30,32,.4)'; for(i=0;i<7;i++){ g.lineWidth=1+rnd()*1.5; g.beginPath(); x=rnd()*w; y=rnd()*h; g.moveTo(x,y); for(var k=0;k<8;k++){ x+=(rnd()-.5)*70; y+=rnd()*50; g.lineTo(x,y); } g.stroke(); } }
        else if(n==='schotter'){ koernung(g,w,h,176,110,30000,rnd,4); for(i=0;i<2600;i++){ var v=90+rnd()*150|0, r=1+rnd()*3.4; x=rnd()*w; y=rnd()*h; g.fillStyle='rgba(30,22,14,.35)'; g.beginPath(); g.ellipse(x+1,y+1.4,r,r*.8,0,0,7); g.fill(); g.fillStyle='rgb('+v+','+(v*.97|0)+','+(v*.92|0)+')'; g.beginPath(); g.ellipse(x,y,r,r*.75,rnd()*3,0,7); g.fill(); } }
        else if(n==='matsch'){ koernung(g,w,h,160,90,16000,rnd,6); for(i=0;i<34;i++){ x=rnd()*w; g.lineWidth=4+rnd()*9; g.strokeStyle=rnd()<.5?'rgba(40,28,18,.28)':'rgba(230,220,200,.16)'; g.beginPath(); g.moveTo(x,0); g.bezierCurveTo(x+(rnd()-.5)*70,h*.3,x+(rnd()-.5)*70,h*.7,x,h); g.stroke(); } }
        else if(n==='sand'){ koernung(g,w,h,205,60,22000,rnd,2.5); for(y=0;y<h;y+=8){ g.strokeStyle='rgba(110,80,45,'+(.10+rnd()*.12)+')'; g.lineWidth=2.5; g.beginPath(); for(x=0;x<=w;x+=16) g.lineTo(x,y+Math.sin(x/w*Math.PI*4+y*.05)*5); g.stroke(); } }
        else { koernung(g,w,h,232,34,16000,rnd,5); for(i=0;i<30;i++){ x=rnd()*w; g.lineWidth=2+rnd()*8; g.strokeStyle='rgba(120,150,190,'+(.08+rnd()*.12)+')'; g.beginPath(); g.moveTo(x,0); g.bezierCurveTo(x+(rnd()-.5)*40,h*.3,x+(rnd()-.5)*40,h*.7,x,h); g.stroke(); } } });
      var nass=n==='matsch'||(n==='asphalt'); return mats[n]=nass?new T.MeshPhongMaterial({map:tex(c),vertexColors:true,shininess:n==='matsch'?38:14,specular:n==='matsch'?0x77776c:0x161616}):n==='schnee'?new T.MeshPhongMaterial({map:tex(c),vertexColors:true,shininess:30,specular:0x2a3038}):lambert({map:tex(c)}); }
    var F={ asphalt:[0x96999e,0x55575b], schotter:LAND==='sardinien'?[0xd0a47a,0xa87a54]:LAND==='wald'||LAND==='sumpf'?[0x94856c,0x6c5f4a]:LAND==='wueste'?[0xd0a878,0xa67c50]:[0xb3a48c,0x887860], matsch:LAND==='sumpf'?[0x7a684a,0x46392a]:[0x82644a,0x4c382a], sand:[0xe0b478,0xc08f56], schnee:[0xeef3fa,0xb7c8de] };
    var quer=[-E-1.6,-E,-H-1.6,-H-.7,-H-.1], n; for(i=0;i<=16;i++) quer.push(mix(-H+.25,H-.25,i/16)); quer=quer.concat([H+.1,H+.7,H+1.6,E,E+1.6]); n=quer.length;
    var je=40, hell=new T.Color(), dunkel=new T.Color(), am=new T.Color();
    for(var a=0;a<N-1;a+=je){ var P=[],U=[],C=[],I=[],m=Math.min(je,N-1-a);
      for(i=0;i<=m;i++){ var q=a+i, s=q*S.ds, nm=S.BL[q], w0=spur[q], f1=F[nm]; hell.copy(lin(f1[0])); dunkel.copy(lin(f1[1]));
        for(j=0;j<n;j++){ var w=quer[j], aw=Math.abs(w), y=S.hoehe(s,clamp(w,-E,E))+(aw>E?-1.1:0), x=S.X[q]-S.TZ[q]*w, z=S.Z[q]+S.TX[q]*w; var d1=(w-w0-.78)/.42, d2=(w-w0+.78)/.42, sp=Math.max(Math.exp(-d1*d1),Math.exp(-d2*d2)); if(nm!=='asphalt'&&aw<H) y-=sp*(nm==='matsch'?.055:nm==='schnee'?.03:.025);
          P.push(x,y+.02,z); U.push(w/5.2,s/5.2); cc.copy(hell).lerp(dunkel,nm==='asphalt'?sp*.3*clamp(.3+Math.abs(S.KR[q])*30,0,1):sp*.72); cc.multiplyScalar(.86+rausch2(q*.13,w*.55)*.24); if(aw>H-.3){ am.copy(bodenFarbe(x,y,z,0,0)); cc.lerp(am,weich(H-.3,H+(nm==='asphalt'?.5:1.7),aw+(rausch2(q*.35,w)-.5)*(nm==='asphalt'?.3:1.4))*(LAND==='schweden'?1:.92)); } C.push(cc.r,cc.g,cc.b); if(i<m&&j<n-1){ var k=i*n+j; I.push(k,k+1,k+n,k+1,k+n+1,k+n); } } }
      var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setAttribute('color',new T.Float32BufferAttribute(C,3)); g.setIndex(I); g.computeVertexNormals(); var me=new T.Mesh(g,bild(S.BL[Math.min(N-1,a+(je>>1))])); me.receiveShadow=true; G.add(me); } }
  strasse();
  function streifen(w0,w1,farbe,wo,heb){ var P=[],I=[],k=0; for(var q=0;q<N-1;q++){ if(!wo(q)) continue; for(var e=0;e<2;e++){ var s=(q+e)*S.ds; [w0,w1].forEach(function(w){ S.punkt(s,w,pt); P.push(pt.x,S.hoehe(s,w)+(heb||.045),pt.z); }); } I.push(k,k+1,k+2,k+1,k+3,k+2); k+=4; } if(!I.length) return; var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); var me=new T.Mesh(g,new T.MeshLambertMaterial({color:lin(farbe),polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})); me.receiveShadow=true; G.add(me); }
  var teer=function(q){ return S.BL[q]==='asphalt'; }; streifen(-.07,.07,0xe6e6e0,function(q){ return teer(q)&&q%6<3; }); [-1,1].forEach(function(v){ streifen(v*(H-.32)-.06,v*(H-.32)+.06,0xe6e6e0,teer); });

  // --- Wasser: Meer, Sumpf, Seen ---
  var zeitU={value:0}, wasser=null;
  function wasserStoff(tief,flach,klar){ return new T.ShaderMaterial({transparent:!!klar,uniforms:{t:zeitU,a:{value:lin(tief)},b:{value:lin(flach)},d:{value:lin(LI.dunst)},m:{value:lin(LI.mitte)},s:{value:lin(LI.sonne)},l:{value:sd},nb:{value:new T.Vector2(LI.nebel[0],LI.nebel[1])},kl:{value:klar||1},w:{value:LAND==='sumpf'?.25:1}},
    vertexShader:'varying vec3 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:'varying vec3 p; uniform float t,kl,w; uniform vec3 a,b,d,m,s,l; uniform vec2 nb; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float f(vec2 q){ return n(q*.22+t*.25)*.6+n(q*.7-t*.4)*.28+n(q*2.1+t*.7)*.12; }'+
      'void main(){ vec3 v=cameraPosition-p; float r=length(v); v/=r; float e=.25, q=f(p.xz), st=w*mix(1.5,.25,smoothstep(20.,500.,r)); vec3 no=normalize(vec3((q-f(p.xz+vec2(e,0.)))*st/e*.6,1.,(q-f(p.xz+vec2(0.,e)))*st/e*.6)); float fr=pow(1.-max(dot(no,v),0.),4.); vec3 c=mix(mix(a,b,q*.55*smoothstep(700.,40.,r)+.12),m*.95,clamp(fr*.75+.04,0.,1.)); vec3 hv=normalize(l+v); c+=s*pow(max(dot(no,hv),0.),220.)*1.6; c+=vec3(.5)*smoothstep(.80,.9,q)*w*.35*smoothstep(400.,60.,r); c=mix(c,d,smoothstep(nb.x,nb.y,r)*.92); gl_FragColor=vec4(c,mix(kl,1.,fr));\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}); }
  if(S.wasser!==undefined){ wasser=new T.Mesh(new T.PlaneGeometry(5200,5200,1,1),wasserStoff(LI.meer[0],LI.meer[1])); wasser.rotation.x=-Math.PI/2; wasser.position.y=S.wasser; wasser.frustumCulled=false; G.add(wasser); }
  S.furten.forEach(function(k){ var g=new T.PlaneGeometry(k.l+4,E*2+1.5,1,1); g.rotateX(-Math.PI/2); var m=new T.Mesh(g,wasserStoff(LAND==='sumpf'?0x2a2414:0x3a2c1c,0x8a7a5c,.82)); S.punkt(k.s,0,pt); m.position.set(pt.x,k.y,pt.z); m.rotation.y=pt.gier+Math.PI/2; m.renderOrder=1; G.add(m); });

  if(S.pfuetzen.length){ var pfm=wasserStoff(0x2c241a,0x5c5140,.8), Pp=[],Pn=[]; S.pfuetzen.forEach(function(f,n){ var m=11, e=function(k){ var a=k/m*6.283, r=k<0?0:f[2]*(.75+rausch2(Math.cos(a)*1.5+n,Math.sin(a)*1.5)*.5), s=f[0]+Math.cos(a)*r*1.9, w=clamp(f[1]+Math.sin(a)*r,-H+.1,H-.1); S.punkt(s,w,pt); Pp.push(pt.x,S.hoehe(s,w)+.035,pt.z); Pn.push(0,1,0); }; for(var k=0;k<m;k++){ e(-1e-9); e(k); e(k+1); } }); var pg=new T.BufferGeometry(); pg.setAttribute('position',new T.Float32BufferAttribute(Pp,3)); pg.setAttribute('normal',new T.Float32BufferAttribute(Pn,3)); pfm.side=T.DoubleSide; pfm.polygonOffset=true; pfm.polygonOffsetFactor=pfm.polygonOffsetUnits=-3; var pm=new T.Mesh(pg,pfm); G.add(pm); }

  // --- Dinge am Rand: je 250 m ein Paket, damit nur Sichtbares gezeichnet wird ---
  var pakete=[];
  function setze(geo,mat,liste,farben,schatten){ var pak={}; liste.forEach(function(p){ var k=Math.floor(p.s/250); (pak[k]=pak[k]||[]).push(p); }); if(!geo.boundingSphere) geo.computeBoundingSphere(); var gr=geo.boundingSphere.radius+geo.boundingSphere.center.length();
    Object.keys(pak).forEach(function(k){ var l=pak[k], g=new T.BufferGeometry(), mi=new T.Vector3(), r=0, gm=1; g.attributes=geo.attributes; g.index=geo.index; g.groups=geo.groups; var m=new T.InstancedMesh(g,mat,l.length); l.forEach(function(p){ mi.x+=p.x/l.length; mi.y+=p.y/l.length; mi.z+=p.z/l.length; });
      l.forEach(function(p,i){ D.position.set(p.x-mi.x,p.y-mi.y,p.z-mi.z); D.rotation.set(p.rx||0,p.g||0,p.rz||0,'YXZ'); var s=p.m||1, h=p.h||s; D.scale.set(s,h,p.mz||s); D.updateMatrix(); m.setMatrixAt(i,D.matrix); r=Math.max(r,D.position.length()); gm=Math.max(gm,s,h); m.setColorAt(i,farben?farben(p,i):cc.setRGB(1,1,1)); }); /* immer mit Farbe: three r128 verwechselt sonst Netze, die sich einen Stoff teilen */ m.position.copy(mi); g.boundingSphere=new T.Sphere(new T.Vector3(),r+gr*gm); m.castShadow=!!schatten&&!(mobil&&gr*gm<2.2); G.add(m); pakete.push({m:m,r:r+(gr*gm<2.6?230:gr*gm<7?520:1500)}); }); }
  function streu(n,von,bis,ok,ma,mb,opt){ opt=opt||{}; var l=[], v=0; while(l.length<n&&v++<n*9){ var s=20+rnd()*(S.L-40), w=(rnd()<.5?-1:1)*mix(E+von,E+bis,Math.pow(rnd(),opt.nah||1.6)); S.punkt(s,w,pt); var y=S.land(pt.x,pt.z,o); if(o.d<E+von*.8) continue; if(S.wasser!==undefined&&y<S.wasser+(opt.wasser===undefined?.5:opt.wasser)) continue; if(ok&&!ok(pt.x,y,pt.z,o,s,w)) continue; var m=mix(ma,mb,rnd()); l.push({s:s,x:pt.x,y:y-(opt.tief||.2)*m,z:pt.z,g:rnd()*6.3,m:m,h:m*(.85+rnd()*.35),w:w}); } return l; }
  function hang(x,z){ return Math.hypot(S.land(x+2,z)-S.land(x-2,z),S.land(x,z+2)-S.land(x,z-2))/4; }
  var flach=function(x,y,z){ return hang(x,z)<.95; }, hf=function(p,i){ var v=.76+((i*37)%50)/105; return cc.setRGB(v,v,v*.95); };
  function zack(g,st,sa){ g=g.index?g.toNonIndexed():g; var p=g.attributes.position; for(var i=0;i<p.count;i++){ var x=p.getX(i),y=p.getY(i),z=p.getZ(i), f=1-st/2+rausch2(x*2.3+sa+y,z*2.3+y*1.7)*st; p.setXYZ(i,x*f,y*(1-st*.2+rausch2(z*3,x*3+sa)*st*.4),z*f); } g.computeVertexNormals(); return g; }
  var S_=M.Sammler, m4=M.mat4;
  function tanne(schnee){ var g=S_(); g.add(new T.CylinderGeometry(.13,.24,2.2,5),0x4d3826,m4(0,1,0)); [[2.0,2.7,2.5,0x223f28],[1.7,2.6,3.9,0x294b2e],[1.3,2.4,5.3,0x305635],[.85,2.2,6.7,0x3a643b]].forEach(function(k,i){ g.add(zack(new T.ConeGeometry(k[0],k[1],9,1,true),.34,i*3),k[3],m4(0,k[2],0,0,i,0)); if(schnee) g.add(zack(new T.ConeGeometry(k[0]*.86,k[1]*.72,9,1,true),.3,i*3+1),0xf0f5fb,m4(0,k[2]+k[1]*.2,0,0,i+.3,0)); }); return g.geo(); }
  function laub(f){ var g=S_(); g.add(new T.CylinderGeometry(.15,.27,2.8,6),0x5b4630,m4(0,1.3,0)); [[0,4.4,0,1.9],[1.05,3.6,.5,1.35],[-.95,3.7,-.6,1.4],[.1,5.5,.2,1.3]].forEach(function(k,i){ g.add(zack(new T.IcosahedronGeometry(k[3],1),.36,i),f[i%f.length],m4(k[0],k[1],k[2])); }); return g.geo(); }
  function birke(){ var g=S_(); g.add(new T.CylinderGeometry(.08,.15,5,6),0xe4e2da,m4(0,2.4,0)); [1.2,2.1,3.1].forEach(function(y,i){ g.add(new T.CylinderGeometry(.142-i*.015,.146-i*.015,.13,6),0x2c2a28,m4(0,y,0)); }); [[0,5.2,0,1.15],[.55,4.4,.3,.85],[-.5,4.6,-.3,.8],[.1,6.3,0,.8]].forEach(function(k,i){ g.add(zack(new T.IcosahedronGeometry(k[3],1),.4,i+9),[0x7d9a3e,0x8fa848,0x6f8c38][i%3],m4(k[0],k[1],k[2],0,0,0,1,1.25,1)); }); return g.geo(); }
  function fels(f){ return S_().add(zack(new T.IcosahedronGeometry(1,1),.7,4),f).geo(); }
  function busch(f){ var g=S_(); [[0,.42,0,.6],[.5,.32,.2,.45],[-.45,.3,-.15,.42]].forEach(function(k,i){ g.add(zack(new T.IcosahedronGeometry(k[3],1),.5,i+2),f[i%f.length],m4(k[0],k[1],k[2])); }); return g.geo(); }
  function halme(f,h,n){ var g=S_(), r=M.Zufall(5); for(var i=0;i<n;i++){ var a=r()*6.3, d=r()*.35; g.add(new T.ConeGeometry(.035,h*(.6+r()*.5),3,1,true),f[i%f.length],m4(Math.cos(a)*d,h*.4,Math.sin(a)*d,(r()-.5)*.5,a,(r()-.5)*.5)); } return g.geo(); }
  var DS=lambert({side:T.DoubleSide}), LM=lambert(), dichte=mobil?.75:1, wald_=function(x,y,z){ return hang(x,z)<1&&fbm(x*.02+2,z*.02)>.40; };
  function haus(l){ // Häuser mit Dach, Fenstern und Läden, eine Form in vielen Farben: Wand bekommt die Farbe der Instanz
    var g=S_(), d=S_(); g.add(new T.BoxGeometry(6,6.5,7),0xffffff,m4(0,2.2,0)); setze(g.geo(),LM,l.map(function(p){ return p; }),function(p){ return cc.set(p.f).convertSRGBToLinear(); },true);
    var stil=l.stil; if(stil==='flach'){ d.add(new T.BoxGeometry(6.4,.35,7.4),0xe9dcc2,m4(0,5.55,0)); d.add(new T.BoxGeometry(2.4,1.5,2.6),0xe2d2b4,m4(1.4,6.3,1)); } else { var sh=new T.Shape(); sh.moveTo(-3.7,0); sh.lineTo(3.7,0); sh.lineTo(0,stil==='nord'?3.1:2.3); sh.closePath(); d.add(new T.ExtrudeGeometry(sh,{depth:8.2,bevelEnabled:false}),l.dach||0xa8512f,m4(0,5.4,-4.1)); }
    [-1,1].forEach(function(v){ [-2.1,0,2.1].forEach(function(z){ [1.6,4.1].forEach(function(y){ d.add(new T.BoxGeometry(.12,1.35,.95),0x20303c,m4(v*3.0,y,z)); d.add(new T.BoxGeometry(.14,1.4,.34),l.laden||0x2f6a4e,m4(v*3.02,y,z-.68)); d.add(new T.BoxGeometry(.14,1.4,.34),l.laden||0x2f6a4e,m4(v*3.02,y,z+.68)); }); }); [-1.6,1.6].forEach(function(x){ [1.6,4.1].forEach(function(y){ d.add(new T.BoxGeometry(.95,1.35,.12),0x20303c,m4(x,y,v*3.5)); }); }); d.add(new T.BoxGeometry(1.1,2.1,.14),0x5d3a22,m4(0,.9,v*3.5)); });
    setze(d.geo(),LM,l,null,true); }
  function haeuser(n,stil,farben,gruppen,seite){ var l=[], v=0; l.stil=stil; while(l.length<n&&v++<900){ var s=gruppen?gruppen[Math.floor(rnd()*gruppen.length)]*S.L+(rnd()-.5)*190:200+rnd()*(S.L-400), sg=seite||(rnd()<.5?-1:1), w=sg*(E+5.5+Math.pow(rnd(),1.4)*24); if(s<150||s>S.L-120) continue; S.punkt(s,w,pt); var y=S.land(pt.x,pt.z,o); if(o.d<E+4.6||(S.wasser!==undefined&&y<2)) continue; if(l.some(function(q){ return Math.hypot(q.x-pt.x,q.z-pt.z)<8.6; })) continue; if(!gruppen&&hang(pt.x,pt.z)>.35) continue; l.push({s:s,x:pt.x,y:y+.4+Math.min(2,hang(pt.x,pt.z)*1.2),z:pt.z,g:pt.gier+(rnd()-.5)*.2,m:.85+rnd()*.3,h:.85+rnd()*.5,f:farben[Math.floor(rnd()*farben.length)]}); } return l; }

  if(LAND==='alpen'){ setze(tanne(),LM,streu(1500*dichte,1.5,75,function(x,y,z){ return wald_(x,y,z)&&y<205+rnd()*50; },.7,1.5),hf,true); setze(fels(0x8d9296),LM,streu(420,.6,60,null,.4,2.4,{tief:.4}),hf,true); setze(busch([0x4e7434,0x63893f]),LM,streu(400*dichte,.4,24,flach,.5,1),hf); var h=haeuser(14,'nord',[0x8a5a34,0x744a2a,0xe9e2d2]); h.dach=0x4c3a2e; h.laden=0x9c2a22; haus(h); }
  if(LAND==='amalfi'){ h=haeuser(74,'flach',[0xf0c27a,0xe8a07a,0xf3e3c4,0xe67f62,0xf6d9a8,0xd98f9a,0xf4efe2,0xe9b45a],[.16,.42,.63,.86],-1); haus(h); var h2=haeuser(34,'sued',[0xf0c27a,0xe8a07a,0xf3e3c4,0xe67f62],[.16,.42,.63,.86],-1).filter(function(p){ return !h.some(function(q){ return Math.hypot(q.x-p.x,q.z-p.z)<8.6; }); }); h2.stil='sued'; haus(h2); var frei=function(x,y,z){ return !h.concat(h2).some(function(q){ return Math.hypot(q.x-x,q.z-z)<6.5; }); };
    var zy=S_(); zy.add(new T.CylinderGeometry(.1,.14,1,5),0x4d3826,m4(0,.4,0)); zy.add(zack(new T.SphereGeometry(.8,8,10),.18,3),0x2c4a2a,m4(0,4.1,0,0,0,0,.85,4.4,.85)); setze(zy.geo(),LM,streu(330*dichte,1,60,frei,.7,1.35),hf,true);
    var pi=S_(); pi.add(new T.CylinderGeometry(.14,.26,5.6,6),0x6b4c34,m4(0,2.7,0,0,0,.05)); [[0,6.1,0,2.3],[1.5,5.8,.5,1.5],[-1.4,5.9,-.6,1.5]].forEach(function(k,i){ pi.add(zack(new T.IcosahedronGeometry(k[3],1),.3,i),[0x3c6232,0x466f38][i%2],m4(k[0],k[1],k[2],0,0,0,1,.42,1)); }); setze(pi.geo(),LM,streu(210*dichte,1.6,70,frei,.8,1.5),hf,true);
    var zi=S_(); zi.add(new T.CylinderGeometry(.07,.1,1.2,5),0x5b4630,m4(0,.5,0)); zi.add(zack(new T.IcosahedronGeometry(1,1),.3,6),0x3f7030,m4(0,1.8,0)); for(i=0;i<16;i++){ a=i*2.4; b=Math.acos(1-2*(i+.5)/16); zi.add(new T.OctahedronGeometry(.11,0),0xffd428,m4(Math.sin(b)*Math.cos(a)*.98,1.8+Math.cos(b)*.95,Math.sin(b)*Math.sin(a)*.98)); } setze(zi.geo(),LM,streu(240*dichte,.8,26,function(x,y,z,o,s,w){ return w<0&&frei(x,y,z); },.8,1.2),null,true);
    setze(busch([0x4f7434,0xc23a7a,0x688a3c]),LM,streu(420*dichte,.3,22,frei,.6,1.2),hf); setze(fels(0xc2b296),LM,streu(260,.6,55,frei,.5,2.6,{tief:.4,wasser:-2}),hf,true); }
  if(LAND==='sardinien'){ setze(busch([0x5c7034,0x7d8a44,0x4c6230]),LM,streu(1500*dichte,.4,60,null,.6,1.7),hf,true); setze(fels(0xc9a48c),LM,streu(520,.6,70,null,.5,3.4,{tief:.35,wasser:-2}),hf,true); setze(laub([0x6e7f4c,0x7f8f58,0x5f7142]),LM,streu(190*dichte,2,60,flach,.55,.85),hf,true); h=haeuser(16,'sued',[0xf4efe2,0xf0dcc0,0xe8b48a]); h.laden=0x2a6a9a; haus(h);
    var nu=S_(); nu.add(new T.CylinderGeometry(3,4,7,12),0xa08872,m4(0,3,0)); nu.add(new T.CylinderGeometry(3.2,3.1,.6,12),0x8c7662,m4(0,6.6,0)); nu.add(new T.BoxGeometry(1.2,2.2,1),0x2a221c,m4(0,1,3.4)); setze(nu.geo(),LM,streu(5,14,40,flach,.9,1.3,{tief:.6}),null,true); }
  if(LAND==='sumpf'){ var sz=S_(); sz.add(new T.CylinderGeometry(.22,.85,3.2,8),0x4a4234,m4(0,1,0)); sz.add(new T.CylinderGeometry(.13,.24,6,6),0x544b3b,m4(0,5.2,0)); [[1.6,6.4,.6],[-1.5,7.2,-.5],[.3,8.2,1.2],[-.4,7.6,-1.4]].forEach(function(k,i){ sz.add(zack(new T.IcosahedronGeometry(1.5,1),.4,i),[0x4a5a34,0x56663a][i%2],m4(k[0],k[1],k[2],0,0,0,1.25,.42,1.25)); for(var q=0;q<5;q++) sz.add(new T.ConeGeometry(.12,1.7+q%3*.5,3,1,true),0x7f8a68,m4(k[0]+Math.cos(q*1.3)*1.2,k[1]-1.1,k[2]+Math.sin(q*1.3)*1.2,Math.PI,0,0)); });
    setze(sz.geo(),DS,streu(1150*dichte,1.1,60,null,.8,1.5,{wasser:-2.4,nah:1.5}),hf,true); var tot=S_(); tot.add(new T.CylinderGeometry(.08,.3,6,6),0x6a6252,m4(0,2.6,0,.05,0,.06)); [[.9,3.6,0,-1.1],[-.8,4.3,.2,1.0],[.5,5.1,-.3,-.7]].forEach(function(k){ tot.add(new T.CylinderGeometry(.03,.08,2,4),0x6a6252,m4(k[0],k[1],k[2],0,0,k[3])); }); setze(tot.geo(),LM,streu(170,.8,50,null,.6,1.2,{wasser:-2.2}),hf,true);
    setze(halme([0x7a8240,0x949650,0x5f6c34],1.9,12),DS,streu(2300*dichte,.2,26,null,.7,1.3,{wasser:-.7,tief:.1}),hf); var bl=S_(); for(i=0;i<6;i++) bl.add(new T.CircleGeometry(.3+.1*(i%3),7),0x5c8038,m4(Math.cos(i*2)*(.4+i*.13),0,Math.sin(i*2)*(.4+i*.13),-Math.PI/2,0,0)); var bls=[]; for(i=0;i<420;i++){ s=rnd()*S.L; w=(rnd()<.5?-1:1)*(E+4+rnd()*34); S.punkt(s,w,pt); if(S.land(pt.x,pt.z)<-.2) bls.push({s:s,x:pt.x,y:.03,z:pt.z,g:rnd()*6,m:.8+rnd()}); } setze(bl.geo(),LM,bls,hf); }
  if(LAND==='wald'){ setze(tanne(),LM,streu(1700*dichte,1.1,60,flach,.8,1.6,{nah:1.35}),hf,true); setze(laub([0x4d6a2e,0x5c7a34,0x6b7f36]),LM,streu(420*dichte,1.5,50,flach,.8,1.3),hf,true); setze(halme([0x3f6a2c,0x588238],.9,9),DS,streu(1500*dichte,.1,18,flach,.7,1.3,{tief:.05}),hf); var ho=S_(); for(i=0;i<9;i++){ var r=i<4?0:i<7?1:2; ho.add(new T.CylinderGeometry(.3,.3,5,9),0x7a5636,m4(0,.3+r*.52,(i<4?i-1.5:i<7?i-5:i-7.5)*.62,0,0,Math.PI/2)); ho.add(new T.CylinderGeometry(.27,.27,5.04,9),0xd3ab72,m4(0,.3+r*.52,(i<4?i-1.5:i<7?i-5:i-7.5)*.62,0,0,Math.PI/2)); } setze(ho.geo(),LM,streu(26,2.2,9,flach,.8,1.1,{tief:.1}),null,true); setze(S_().add(new T.CylinderGeometry(.3,.42,.7,8),0x5d4630,m4(0,.25,0)).add(new T.CylinderGeometry(.29,.29,.03,8),0xc79f68,m4(0,.61,0)).geo(),LM,streu(200,.6,22,flach,.7,1.4,{tief:.1}),hf,true); setze(fels(0x656a66),LM,streu(200,.6,35,null,.3,1.5,{tief:.35}),hf,true); }
  if(LAND==='wueste'){ setze(fels(0xb0683e),LM,streu(420,.8,110,null,.4,3.6,{tief:.35}),hf,true); var ak=S_(); ak.add(new T.CylinderGeometry(.09,.17,2.6,6),0x6b5236,m4(0,1.2,0,.06,0,.08)); [[0,2.9,0,1.7],[1.2,2.7,.4,1.05],[-1.1,2.8,-.4,1.1]].forEach(function(k,i){ ak.add(zack(new T.IcosahedronGeometry(k[3],1),.4,i),[0x7a8446,0x6c7a3e][i%2],m4(k[0],k[1],k[2],0,0,0,1,.3,1)); }); setze(ak.geo(),LM,streu(210*dichte,.9,75,flach,.7,1.4),hf,true); setze(halme([0xa8935a,0x8a7a48],.7,10),DS,streu(900*dichte,.2,40,flach,.7,1.6,{tief:.05}),hf);
    var pa=S_(); for(i=0;i<6;i++) pa.add(new T.CylinderGeometry(.16,.19,1.05,7),i%2?0x8a6a44:0x7a5c3a,m4(Math.sin(i*.14)*i*.09,.5+i,0)); for(i=0;i<9;i++){ a=i/9*6.283; var bl2=new T.PlaneGeometry(.55,2.9,1,5); var pb=bl2.attributes.position; for(j=0;j<pb.count;j++){ var t=pb.getY(j)/2.9+.5; pb.setXYZ(j,pb.getX(j)*(1-t*.75),Math.sin(t*2.6)*.75-t*1.05,t*2.6); } bl2.computeVertexNormals(); pa.add(bl2,i%2?0x55803a:0x648f42,m4(.42,6.0,0,0,a,0)); } var oasen=[.22,.55,.8]; setze(pa.geo(),DS,streu(120,1.5,45,function(x,y,z,o,s){ return oasen.some(function(q){ return Math.abs(s-q*S.L)<110; })&&hang(x,z)<.6; },.8,1.5),hf,true); h=haeuser(22,'flach',[0xd9a56c,0xcf9660,0xe2b47e],[.22,.55,.8]); h.laden=0x2f6f8a; haus(h); }
  if(LAND==='finnland'){ setze(birke(),LM,streu(950*dichte,1,60,flach,.9,1.6),hf,true); setze(tanne(),LM,streu(1100*dichte,1.6,75,wald_,.7,1.5),hf,true); setze(busch([0x4e7434,0x6f8f3f]),LM,streu(500*dichte,.3,25,flach,.4,.9),hf); setze(fels(0x868c8a),LM,streu(240,.6,45,null,.3,1.7,{tief:.4,wasser:-.8}),hf,true); setze(halme([0x7f9a48,0x9aa858],1.0,8),DS,streu(900*dichte,.1,14,flach,.6,1.2,{tief:.05}),hf); h=haeuser(16,'nord',[0xa8322a,0xa8322a,0xe0b050]); h.dach=0x3a3d42; h.laden=0xf4f4f0; haus(h); }
  if(LAND==='schweden'){ setze(tanne(true),LM,streu(1500*dichte,1.2,70,flach,.7,1.6),hf,true); setze(S_().add(zack(new T.IcosahedronGeometry(1,1),.4,3),0xf2f6fb,m4(0,.1,0,0,0,0,1.3,.6,1.2)).geo(),LM,streu(380,.5,40,flach,.5,1.5,{tief:.3}),hf); h=haeuser(16,'nord',[0xa8322a,0xb03a30,0x7a2a24]); h.dach=0xeef3fa; h.laden=0xf4f4f0; haus(h); }

  // --- Leitplanken (Alpen) und Steinmauern (Amalfi) an der Talseite, Schneestangen, Kurventafeln ---
  function bauband(v,w,prof,mat,uvl,wo){ for(var a=0;a<N-1;a+=60){ var P=[],U=[],I=[],m=Math.min(60,N-1-a), n=prof.length; for(var i=0;i<=m;i++){ var s=(a+i)*S.ds; prof.forEach(function(q,j){ S.punkt(s,v*(w+q[0]),pt); P.push(pt.x,S.hoehe(s,v*w)+q[1],pt.z); U.push(s/uvl,j/(n-1)); if(i<m&&j<n-1&&wo((a+i)*S.ds)){ var k=i*n+j; I.push(k,k+1,k+n,k+1,k+n+1,k+n); } }); } if(!I.length) continue; var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setIndex(I); g.computeVertexNormals(); var me=new T.Mesh(g,mat); me.castShadow=me.receiveShadow=true; G.add(me); } }
  if(LAND==='alpen'){ var lp=tex(leinwand(128,64,function(g,w,h){ var v=g.createLinearGradient(0,0,0,h); [['0','#dfe3e6'],['.2','#8d9498'],['.42','#eef1f3'],['.55','#737a7e'],['.75','#d8dcdf'],['1','#6b7276']].forEach(function(q){ v.addColorStop(+q[0],q[1]); }); g.fillStyle=v; g.fillRect(0,0,w,h); g.fillStyle='rgba(40,44,48,.6)'; g.fillRect(0,0,5,h); })), pf=[];
    [-1,1].forEach(function(v){ var wo=function(s){ return S.leitplanke(s,v); }; bauband(v,E-.45,[[0,.38],[.05,.52],[0,.64],[.05,.76],[0,.9]],new T.MeshLambertMaterial({map:lp,side:T.DoubleSide}),4,wo); for(i=0;i<N;i+=2) if(wo(i*S.ds)){ S.punkt(i*S.ds,v*(E-.35),pt); pf.push({s:i*S.ds,x:pt.x,y:S.hoehe(i*S.ds,v*(E-.35))+.35,z:pt.z,g:pt.gier}); } }); setze(new T.BoxGeometry(.1,1.1,.12),new T.MeshLambertMaterial({color:lin(0x767d82)}),pf); }
  if(LAND==='amalfi'){ var mt=tex(leinwand(256,128,function(g,w,h){ g.fillStyle='#8d8068'; g.fillRect(0,0,w,h); for(var r=0;r<5;r++) for(var x=-20;x<w;){ var b=22+rnd()*26, v=170+rnd()*60|0; g.fillStyle='rgb('+v+','+(v*.92|0)+','+(v*.78|0)+')'; g.fillRect(x+(r%2)*10,r*26+2,b-3,23); x+=b; } })); bauband(1,E-.75,[[0,-.1],[0,.78],[.42,.80],[.42,-3]],new T.MeshLambertMaterial({map:mt,side:T.DoubleSide}),3.2,function(){ return true; }); bauband(-1,E-.4,[[0,-.1],[0,1.5],[.35,1.6],[.5,.6]],new T.MeshLambertMaterial({map:mt,side:T.DoubleSide}),3.2,function(s){ return rausch2(s/60,8)>.45; }); }
  if(LAND==='schweden'||LAND==='alpen'){ var st=[]; for(i=0;i<N;i+=14) [-1,1].forEach(function(v){ S.punkt(i*S.ds,v*(E-.1),pt); st.push({s:i*S.ds,x:pt.x,y:S.hoehe(i*S.ds,v*E),z:pt.z}); }); setze(S_().add(new T.CylinderGeometry(.035,.035,2.2,5),0xe0641a,m4(0,1,0)).add(new T.CylinderGeometry(.04,.04,.3,5),0x1a1a1a,m4(0,1.7,0)).geo(),LM,st); }
  var pfT=tex(leinwand(128,128,function(g,w,h){ g.fillStyle='#c8201c'; g.fillRect(0,0,w,h); g.fillStyle='#fff'; g.beginPath(); [[28,14],[70,14],[104,64],[70,114],[28,114],[62,64]].forEach(function(p,i){ g[i?'lineTo':'moveTo'](p[0],p[1]); }); g.fill(); })), taf=[[],[]];
  S.bogen_.forEach(function(k){ if(k.r>44) return; var n=Math.max(3,Math.min(6,Math.round(k.r*k.w/9))); for(var i=0;i<n;i++){ var s=mix(k.a+4,k.e,(i+.4)/n), w=-k.v*(E+.55); S.punkt(s,w,pt); taf[k.v>0?1:0].push({s:s,x:pt.x,y:S.hoehe(s,-k.v*E)+1.05,z:pt.z,g:pt.gier+k.v*-.35}); } });
  taf.forEach(function(l,v){ if(!l.length) return; var g=new T.PlaneGeometry(.95,.95), u=g.attributes.uv; if(!v) for(var i=0;i<4;i++) u.setX(i,1-u.getX(i)); setze(g,new T.MeshLambertMaterial({map:pfT,side:T.DoubleSide,emissive:0x3a1210}),l); setze(new T.BoxGeometry(.07,1.6,.07),new T.MeshLambertMaterial({color:0x55585c}),l.map(function(p){ return Object.assign({},p,{y:p.y-1}); })); });

  // --- Start, Ziel, Zuschauer ---
  function bogen(s,txt,grund){ var p=S.punkt(s,0,{}), y=S.hoehe(s,0), b=new T.Group(), br=H+1.4, t=tex(leinwand(1024,128,function(g,w,h){ g.fillStyle=grund; g.fillRect(0,0,w,h); for(var i=0;i<12;i++) for(var k=0;k<2;k++){ g.fillStyle=(i+k)%2?'#fff':'#111'; g.fillRect(i<6?i*32:w-192+(i-6)*32,k*64,32,64); } g.fillStyle='#fff'; g.font='800 92px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,w/2,h/2+6); })), bm=new T.MeshLambertMaterial({map:t}), r=new T.MeshLambertMaterial({color:lin(0xd9430c)});
    var q=new T.Mesh(new T.BoxGeometry(br*2+1,1.35,.8),[r,r,r,r,bm,bm]); q.position.y=5.4; q.castShadow=true; b.add(q); [-1,1].forEach(function(v){ var g=new T.Mesh(new T.CylinderGeometry(.42,.5,6,10),r); g.position.set(v*br,2.6,0); g.castShadow=true; b.add(g); }); b.position.set(p.x,y,p.z); b.rotation.y=p.gier; G.add(b);
    var zl=tex(leinwand(256,32,function(g){ for(var i=0;i<16;i++) for(var k=0;k<2;k++){ g.fillStyle=(i+k)%2?'#f4f4f0':'#141414'; g.fillRect(i*16,k*16,16,16); } })), l=new T.Mesh(new T.PlaneGeometry(H*2,1.2),new T.MeshLambertMaterial({map:zl,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})); l.rotation.x=-Math.PI/2; var lh=new T.Group(); lh.add(l); lh.position.set(p.x,y+.07,p.z); lh.rotation.y=p.gier; G.add(lh); }
  bogen(S.start,'START','#0b2a4a'); bogen(S.ziel,'ZIEL','#d9430c');
  var leute=[], stellen=[S.start,S.start-14,S.start+16,S.ziel,S.ziel-16,S.ziel+18]; S.kuppen.forEach(function(k){ stellen.push(k.s+14); }); S.furten.forEach(function(k){ stellen.push(k.s); }); S.bogen_.forEach(function(k){ if(k.r<30) stellen.push((k.a+k.e)/2); });
  stellen.forEach(function(s0,n){ var m=n<6?26:7+rnd()*9; for(var i=0;i<m;i++){ var v=rnd()<.5?-1:1, s=s0+(rnd()-.5)*24, w=v*(E+.8+rnd()*2.6); S.punkt(s,w,pt); var y=S.land(pt.x,pt.z,o); if(o.d<E+.6||(S.wasser!==undefined&&y<.3)||S.leitplanke(s,v)||Math.abs(y-S.hoehe(s,v*E))>2.2) continue; leute.push({s:s,x:pt.x,y:y-.08,z:pt.z,g:pt.gier+v*Math.PI/2+(rnd()-.5)*.6,m:.95+rnd()*.15}); } });
  var lg=S_(); lg.add(new T.CylinderGeometry(.17,.22,.62,7),0xffffff,m4(0,1.12,0)); lg.add(new T.SphereGeometry(.125,8,6),0xd8a582,m4(0,1.57,0)); [-1,1].forEach(function(v){ lg.add(new T.CylinderGeometry(.045,.05,.62,5),0xffffff,m4(v*.27,1.42,0,0,0,-v*.55)); lg.add(new T.CylinderGeometry(.075,.07,.84,6),0x39424e,m4(v*.1,.42,0)); }); var bunt=[0xd9430c,0xf2f2ee,0x1c4a78,0xffd23f,0x2f8f4e,0x8a2c5a,0x5a6a78,0xe88aa0,0x202830]; setze(lg.geo(),LM,leute,function(){ return cc.set(bunt[Math.floor(rnd()*bunt.length)]).convertSRGBToLinear(); },true);
  if(LAND==='amalfi'||LAND==='sardinien'){ var bo=S_(), sg2=new T.Shape(); sg2.moveTo(0,0); sg2.lineTo(3.4,0); sg2.lineTo(0,8); bo.add(new T.BoxGeometry(1.8,1,7),0xf4f4f0,m4(0,.3,0)); bo.add(new T.CylinderGeometry(.06,.06,9,5),0xe0e0e0,m4(0,5,0)); bo.add(new T.ExtrudeGeometry(sg2,{depth:.04,bevelEnabled:false}),0xffffff,m4(0,1.2,.2,0,Math.PI/2,0)); var bs=[]; for(i=0;i<46;i++){ s=rnd()*S.L; w=90+rnd()*420; S.punkt(s,w,pt); S.land(pt.x,pt.z,o); if(o.d>70&&o.rechts) bs.push({s:s,x:pt.x,y:0,z:pt.z,g:rnd()*6.3,m:.9+rnd()*1.2}); } setze(bo.geo(),DS,bs); }

  return { gruppe:G, licht:LI, sonne:sd, folge:function(c){ himmel.position.copy(c.position); kulisse.position.set(c.position.x,LAND==='alpen'?c.position.y*.75:0,c.position.z); for(var i=0;i<pakete.length;i++) pakete[i].m.visible=pakete[i].m.position.distanceToSquared(c.position)<pakete[i].r*pakete[i].r; if(wasser){ wasser.position.x=c.position.x; wasser.position.z=c.position.z; } }, zeit:function(dt){ zeitU.value+=dt; },
    weg:function(){ G.traverse(function(o){ if(o.geometry) o.geometry.dispose(); if(o.material) [].concat(o.material).forEach(function(m){ if(m.map) m.map.dispose(); m.dispose(); }); if(o.dispose&&o.isInstancedMesh) o.dispose(); }); } };
};
M.startplatz=function(S,i){ return { s:S.start-6-Math.floor(i/2)*8-(i%2)*4, w:i%2?2.05:-2.05 }; };
})();
