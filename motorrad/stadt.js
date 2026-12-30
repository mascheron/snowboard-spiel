/* Motorradrennen, Teil 1b: Stadtstrecken durch San Francisco, New York, Tokio und Berlin.
   Die Kurse sind Straßenzüge aus Ecken [x, z, Höhe, Radius]; Radius 0 setzt nur einen Höhenpunkt.
   bucht:[Mitte x, Mitte z, Halbachse x, Halbachse z] ist Wasser, dort läuft die Strecke über eine Brücke.
   MOTO.Stadt(S,H) stellt Häuser, Brücken, Wahrzeichen und Straßenmöbel auf. */
(function(){
"use strict";
var M=window.MOTO, clamp=M.clamp, mix=M.mix, weich=M.weich;

function strassen(E){ // Ecken mit Radius zu Stützpunkten: Geraden alle 30 m, Bögen alle 7 m
  var n=E.length, P=[], ein=[], aus=[]; function V(a,b){ var x=b[0]-a[0], z=b[1]-a[1], l=Math.hypot(x,z); return [x/l,z/l,l]; }
  E.forEach(function(e,i){ var a=E[(i+n-1)%n], b=E[(i+1)%n], u=V(a,e), v=V(e,b), w=Math.acos(clamp(u[0]*v[0]+u[1]*v[1],-1,1)), r=e[3]||0, t=r*Math.tan(w/2); if(!r||w<.02){ ein[i]=aus[i]=e.slice(0,3); return; }
    var dr=Math.sign(u[0]*v[1]-u[1]*v[0]), A=[e[0]-u[0]*t,e[1]-u[1]*t,e[2]], cx=A[0]-u[1]*dr*r, cz=A[1]+u[0]*dr*r, k=Math.max(3,Math.ceil(r*w/7)), B=[], a0=Math.atan2(A[1]-cz,A[0]-cx); for(var j=0;j<=k;j++){ var q=a0+dr*w*j/k; B.push([cx+Math.cos(q)*r,cz+Math.sin(q)*r,e[2]]); } ein[i]=B[0]; aus[i]=B[k]; e.bogen=B; });
  E.forEach(function(e,i){ if(e.bogen) e.bogen.forEach(function(q){ P.push(q); }); else P.push(ein[i]); var a=aus[i], b=ein[(i+1)%n], l=Math.hypot(b[0]-a[0],b[1]-a[1]), k=Math.floor(l/30); for(var j=1;j<k;j++) P.push([mix(a[0],b[0],j/k),mix(a[1],b[1],j/k),mix(a[2],b[2],j/k)]); });
  return P; }
function kurs(o){ return Object.assign({ art:'strasse', runden:2, halb:7, rand:4.6, stadt:true },o,{ p:strassen(o.ecken) }); }
Object.assign(M.KURSE,{
  sanfrancisco:kurs({ name:'San Francisco', stil:'sf', info:'Golden Gate, steile Hügel, Lombard Street', licht:'bucht', start:80, bucht:[0,-400,270,430], bruecke:'golden', huegel:.5,
    ecken:[[-345,-170,22,0],[430,-170,22,60],[430,60,8,42],[150,60,6,32],[150,120,13,0],[150,145,14,0],[150,205,27,0],[150,230,28,0],[150,335,50,34],[-120,335,58,26],[-120,302,56,14],[-91,270,50,20],[-149,234,43,20],[-91,198,36,20],[-149,162,29,20],[-120,132,25,14],[-120,90,22,26],[-425,90,24,42],[-425,-170,22,50]] }),
  newyork:kurs({ name:'New York', stil:'ny', info:'Fünfte Avenue, Times Square, Brooklyn Bridge', licht:'abendstadt', start:120, bucht:[250,-380,260,400], bruecke:'brooklyn',
    ecken:[[400,320,6,0],[-430,320,6,30],[-430,110,6,26],[-235,110,6,24],[-235,-140,14,32],[590,-140,15,42],[590,80,8,28],[405,80,6,26],[405,200,6,24],[580,200,6,24],[580,320,6,30]] }),
  tokio:kurs({ name:'Tokio', stil:'tokio', info:'Neon bei Nacht, Rainbow Bridge', licht:'nacht', start:110, bucht:[-100,-420,280,430], bruecke:'rainbow',
    ecken:[[-330,310,5,0],[40,310,5,60],[150,190,5,46],[320,270,5,46],[450,120,6,56],[330,10,8,40],[420,-90,14,36],[300,-170,20,50],[-440,-170,20,56],[-500,10,12,44],[-330,100,6,34],[-480,200,5,30],[-450,310,5,34]] }),
  berlin:kurs({ name:'Berlin', stil:'berlin', info:'Durchs Brandenburger Tor, um die Siegessäule', licht:'stadttag', start:190, tor:[150,0], saeule:[-478,2],
    ecken:[[-250,0,3,0],[0,0,4,0],[530,0,4,30],[530,150,3,28],[660,150,3,26],[660,310,4,34],[310,310,3,30],[310,165,3,26],[60,165,3,28],[60,330,3,30],[-425,330,5,50],[-425,120,4,30],[-545,75,4,38],[-560,-60,4,46],[-450,-85,4,40],[-385,0,3,40]] })
});
M.REIHE.strasse.push('sanfrancisco','newyork','tokio','berlin');
Object.assign(M.LICHT,{
  bucht:{ oben:0x3b7fc4, mitte:0xa6cbe4, dunst:0xdde6ea, sonne:0xfff0d2, kraft:2.5, amb:1.0, dir:[-.5,.62,.42], gras:[0x8a8f5a,0xa39a62], fels:0x8c8a62, schnee:0, wolken:.72, boden:0x8f8f86, nebel:[160,1250] },
  abendstadt:{ oben:0x3c568f, mitte:0xf0a878, dunst:0xf0c49c, sonne:0xffc890, kraft:2.7, amb:1.12, dir:[-.86,.30,.18], gras:[0x6c6a60,0x7a766a], fels:0x7a6a78, schnee:0, wolken:.6, boden:0x8a8078, nebel:[200,1500], lampen:.5 },
  nacht:{ oben:0x070b22, mitte:0x231d4c, dunst:0x54386c, sonne:0xb4c2ff, kraft:.7, amb:.95, dir:[.5,.7,.3], gras:[0x23252c,0x2b2d35], fels:0x1c2036, schnee:0, wolken:.35, boden:0x3a3448, nebel:[140,1300], lampen:1 },
  stadttag:{ oben:0x3577c0, mitte:0x9cc6e6, dunst:0xd6e4ec, sonne:0xfff2da, kraft:2.4, amb:1.02, dir:[.42,.66,.5], gras:[0x6d7f4a,0x83905a], fels:0x7c8790, schnee:0, wolken:.62, boden:0x8a8a80, nebel:[200,1500] }
});

/* ---- Flächen sammeln: jede Stoffart ein Netz ---- */
function Netz(){ var P=[],N=[],U=[],C=[], c=new THREE.Color(); var o={ n:0,
  quad:function(a,b,d,e,ua,ub,va,vb,f){ // a unten links, b unten rechts, d oben rechts, e oben links, von außen gesehen
    var x=(b[1]-a[1])*(e[2]-a[2])-(b[2]-a[2])*(e[1]-a[1]), y=(b[2]-a[2])*(e[0]-a[0])-(b[0]-a[0])*(e[2]-a[2]), z=(b[0]-a[0])*(e[1]-a[1])-(b[1]-a[1])*(e[0]-a[0]), l=Math.hypot(x,y,z)||1; x/=l; y/=l; z/=l; c.set(f).convertSRGBToLinear();
    [[a,ua,va],[b,ub,va],[d,ub,vb],[a,ua,va],[d,ub,vb],[e,ua,vb]].forEach(function(q){ P.push(q[0][0],q[0][1],q[0][2]); N.push(x,y,z); U.push(q[1],q[2]); C.push(c.r,c.g,c.b); }); o.n++; },
  bau:function(G,mat,schatten){ if(!P.length) return; var g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); var m=new THREE.Mesh(g,mat); m.castShadow=!!schatten; m.receiveShadow=!!schatten; G.add(m); return m; } }; return o; }

/* ---- Fassaden: 8 mal 8 Fenster, Kachel 25,6 x 27,2 m ---- */
var KB=25.6, KH=27.2;
function fassade(art,nacht,rnd){ var emi=null, z=64, map=M.leinwand(512,512,function(g){ var i,j,x,y;
    g.fillStyle={glas:'#aebfc8',ziegel:'#d8c4b4',stein:'#e6dfd2',altbau:'#f2ece0',platte:'#dcdad4',holz:'#f4f1ea',kachel:'#e2e0dc'}[art]; g.fillRect(0,0,512,512);
    if(art==='ziegel') for(y=0;y<512;y+=5){ g.fillStyle='rgba(90,40,25,'+(.10+rnd()*.10)+')'; g.fillRect(0,y,512,2); for(x=0;x<512;x+=22){ g.fillStyle='rgba(80,35,20,'+rnd()*.22+')'; g.fillRect(x+(y%10?11:0),y,20,4); } }
    if(art==='holz') for(y=0;y<512;y+=6){ g.fillStyle='rgba(60,60,70,.16)'; g.fillRect(0,y,512,1.5); }
    if(art==='platte') for(i=0;i<=8;i++){ g.fillStyle='rgba(60,60,60,.35)'; g.fillRect(i*z-1,0,2,512); g.fillRect(0,i*z-1,512,2); }
    for(j=0;j<8;j++) for(i=0;i<8;i++){ x=i*z; y=j*z; var hell=rnd(), f=g.createLinearGradient(x,y,x+40,y+z); f.addColorStop(0,hell>.75?'#8fa9b8':'#4a5d6a'); f.addColorStop(1,'#26323b');
      if(art==='glas'){ f=g.createLinearGradient(x,y,x+z,y+z); var h=150+hell*50; f.addColorStop(0,'rgb('+h*.62+','+h*.82+','+h+')'); f.addColorStop(1,'rgb('+h*.36+','+h*.50+','+h*.64+')'); g.fillStyle=f; g.fillRect(x+2,y+2,z-4,z-12); g.fillStyle='rgba(30,40,48,.55)'; g.fillRect(x,y+z-10,z,8); g.fillRect(x+31,y+2,2,z-12); }
      else if(art==='platte'||art==='kachel'){ g.fillStyle=f; g.fillRect(x+9,y+14,46,30); g.fillStyle='#f2f2ee'; g.fillRect(x+31,y+14,2,30); if(art==='kachel'){ g.fillStyle='rgba(120,125,130,.9)'; g.fillRect(x+4,y+45,56,3); g.fillStyle='rgba(150,155,160,.65)'; g.fillRect(x+4,y+48,56,12); } else if((i+j*3)%3===0){ g.fillStyle='rgba(90,110,130,.4)'; g.fillRect(x+6,y+46,52,14); } }
      else { var b=art==='ziegel'?24:26, h2=art==='altbau'||art==='holz'?42:36, ax=x+(z-b)/2, ay=y+12; g.fillStyle='rgba(40,34,28,.30)'; g.fillRect(ax-2,ay-1,b+8,h2+7); g.fillStyle=art==='ziegel'?'#efe6d8':'#fffdf6'; g.fillRect(ax-4,ay-5,b+8,h2+10); if(art==='altbau'&&j%2){ g.beginPath(); g.moveTo(ax-7,ay-4); g.lineTo(ax+b/2,ay-12); g.lineTo(ax+b+7,ay-4); g.fill(); } g.fillStyle=f; g.fillRect(ax,ay,b,h2); g.fillStyle='#f4f0e6'; g.fillRect(ax+b/2-1,ay,2,h2); g.fillRect(ax,ay+h2*.38,b,2); g.fillStyle='rgba(60,50,40,.35)'; g.fillRect(ax-5,ay+h2+5,b+10,3); } }
    if(art==='altbau'||art==='stein') for(j=0;j<8;j+=2){ g.fillStyle='rgba(90,80,65,.30)'; g.fillRect(0,j*z,512,4); g.fillStyle='rgba(255,255,255,.5)'; g.fillRect(0,j*z-3,512,3); } });
  if(nacht) emi=M.leinwand(512,512,function(g){ g.fillStyle='#000'; g.fillRect(0,0,512,512); for(var j=0;j<8;j++) for(var i=0;i<8;i++) if(rnd()<.52*nacht){ var w=['#ffd894','#ffe9c0','#ffc46a','#cfe4ff','#fff3d8'][Math.floor(rnd()*5)], x=i*z, y=j*z; g.globalAlpha=.45+rnd()*.55; g.fillStyle=w; if(art==='glas') g.fillRect(x+3,y+4,z-6,z-16); else if(art==='platte'||art==='kachel') g.fillRect(x+9,y+14,46,30); else g.fillRect(x+20,y+12,26,36); } });
  var o={map:M.tex(map),vertexColors:true}; if(emi){ o.emissiveMap=M.tex(emi); o.emissive=new THREE.Color(1,1,1); o.emissiveIntensity=nacht>.8?1.15:.7; } return new THREE.MeshLambertMaterial(o); }
var LADEN={ sf:['CAFÉ','BAKERY','BOOKS','SURF','DINER','FLOWERS','VINYL','SUSHI'], ny:['DELI','PIZZA','BAGELS','DRUGSTORE','JAZZ CLUB','HOTEL','NEWS','DINER'], tokio:['ラーメン','カラオケ','寿司','ゲーム','薬','居酒屋','ホテル','本'], berlin:['CURRYWURST','SPÄTI','BÄCKEREI','KIOSK','CAFÉ','BUCHLADEN','DÖNER','APOTHEKE'] };
var LF=['#c0392b','#1f5f8b','#1e7a4c','#d98e1f','#6a2c70','#14323f','#b5305c','#3b3b3b'];
function laeden(stil,nacht){ function male(g,w,h,licht){ LADEN[stil].forEach(function(t,i){ var x=i*256; g.fillStyle=licht?'#000':'#3a3d42'; g.fillRect(x,0,256,h); g.fillStyle=licht?(i%2?'#c89a58':'#d8c090'):'#7d98a6'; g.fillRect(x+12,50,150,70); g.fillStyle=licht?'#8a6a3a':'#2c3a44'; g.fillRect(x+178,50,58,78); if(!licht){ g.fillStyle='rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(x+30,50); g.lineTo(x+70,50); g.lineTo(x+30,120); g.lineTo(x+12,120); g.fill(); g.fillStyle=LF[i]; for(var k=0;k<8;k++){ g.fillStyle=k%2?'#f2eee4':LF[i]; g.fillRect(x+6+k*20,40,20,14); } }
      g.fillStyle=licht?LF[i]:LF[(i+3)%8]; g.fillRect(x+4,4,248,34); g.fillStyle='#fff'; g.font='800 26px "Bricolage Grotesque","Hiragino Sans","Noto Sans CJK JP",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,x+128,22,230); }); }
  var o={map:M.tex(M.leinwand(2048,128,function(g,w,h){ male(g,w,h,false); })),vertexColors:true}; if(nacht){ o.emissiveMap=M.tex(M.leinwand(2048,128,function(g,w,h){ male(g,w,h,true); })); o.emissive=new THREE.Color(1,1,1); o.emissiveIntensity=nacht; } return new THREE.MeshLambertMaterial(o); }

var STIL={ // b: Hausbreiten, h: Haushöhen an der Straße, f: Höhen dahinter, art: Fassaden, ton: Farben
  sf:{ b:[8,11], h:[9,14], f:[12,34], fern:[70,190], t:12, art:['holz','holz','altbau'], fart:['altbau','glas','stein'], ton:[0xf2c6c0,0xbfd8e6,0xf5e2a8,0xcfe3c4,0xe3cfe8,0xf3d3b0,0xffffff,0xa9c9c4,0xe9b7a0], laden:.4 },
  ny:{ b:[17,30], h:[34,105], f:[60,170], fern:[110,300], t:24, art:['ziegel','stein','glas','ziegel'], fart:['glas','stein','ziegel'], ton:[0xffffff,0xe8cdb8,0xd9b49c,0xf0e2c8,0xc7d6de,0xb9c4cc], laden:1 },
  tokio:{ b:[9,19], h:[18,52], f:[30,95], fern:[60,220], t:16, art:['kachel','glas','platte','kachel'], fart:['glas','kachel','platte'], ton:[0xffffff,0xd8dce4,0xe6d8cc,0xc8d0da,0xf0e8e0], laden:1 },
  berlin:{ b:[18,26], h:[17,23], f:[16,40], fern:[24,90], t:14, art:['altbau','altbau','platte','stein'], fart:['platte','altbau','glas'], ton:[0xf4e3b8,0xf0d2b8,0xe6e2d6,0xd6dcc8,0xe9c9a8,0xf6efe0,0xcfd6da], laden:.8 }
};

M.Stadt=function(S,H){
  var K=S.K, st=STIL[K.stil], LI=M.LICHT[K.licht], nacht=LI.lampen||0, rnd=H.rnd, G=H.G, N=S.N, aus=K.halb+K.rand, V3=THREE.Vector3, pt={}, i, j;
  var see=S.see, haus={}, leucht=M.Sammler(), bau=M.Sammler(), dach=new Netz(), laden=new Netz(), s0=S.start;
  st.art.concat(st.fart).forEach(function(a){ haus[a]=haus[a]||new Netz(); });
  var tx=[],tz=[]; for(i=0;i<N;i+=3){ tx.push(S.X[i]); tz.push(S.Z[i]); }
  function abstand(x,z){ var m=1e9; for(var i=0;i<tx.length;i++){ var a=x-tx[i], b=z-tz[i], d=a*a+b*b; if(d<m) m=d; } return Math.sqrt(m); }
  var tabu=[]; // Plätze der Wahrzeichen: [x,z,r]
  function frei(x,z,r){ return !tabu.some(function(t){ return Math.hypot(x-t[0],z-t[1])<t[2]+(r||0); }); }
  function wand4(n,E,y0,y1,f,kb,kh,vorn){ var u=rnd()*8|0; u/=8; for(var k=0;k<4;k++){ if(vorn!==undefined&&k!==vorn) continue; var a=E[k], b=E[(k+1)%4], l=Math.hypot(a[0]-b[0],a[1]-b[1]); n.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],u,u+Math.max(1,Math.round(l/kb*8))/8,0,Math.max(1,Math.round((y1-y0)/kh*8))/8,f); } }
  function deckel(E,y,f){ dach.quad([E[0][0],y,E[0][1]],[E[1][0],y,E[1][1]],[E[2][0],y,E[2][1]],[E[3][0],y,E[3][1]],0,1,0,1,f); }
  // Rechteck: Mitte, Richtung der Front (fx,fz zeigt nach außen zur Straße), Breite, Tiefe; Ecken gegen den Uhrzeiger von außen, Kante 0 ist die Front
  function eck(x,z,fx,fz,b,t){ var sx=fz, sz=-fx; return [[x-sx*b/2+fx*t/2,z-sz*b/2+fz*t/2],[x+sx*b/2+fx*t/2,z+sz*b/2+fz*t/2],[x+sx*b/2-fx*t/2,z+sz*b/2-fz*t/2],[x-sx*b/2-fx*t/2,z-sz*b/2-fz*t/2]]; }
  function ton(){ return st.ton[Math.floor(rnd()*st.ton.length)]; }
  function haeuser(art,x,z,fx,fz,b,t,h,y0,f,strasse){ var E=eck(x,z,fx,fz,b,t), n=haus[art], u=y0-9; wand4(n,E,u,y0,f,KB,KH); wand4(n,E,y0,y0+h,f,KB,KH); var ob=y0+h;
    if(K.stil==='sf'&&strasse){ // viktorianisch: Erker und Giebel
      var v=eck(x+fx*(t/2+.55),z+fz*(t/2+.55),fx,fz,b*.42,1.1); wand4(n,v,y0+3.4,ob-.6,0xffffff,KB*.6,KH); deckel(v,ob-.6,f); var A=E[0],B=E[1],Cc=E[2],D=E[3], g=b*.42, fa=[(A[0]+B[0])/2,ob+g,(A[1]+B[1])/2], fb=[(Cc[0]+D[0])/2,ob+g,(Cc[1]+D[1])/2], dk=[0x5b5350,0x6a4a40,0x4a5560][Math.floor(rnd()*3)];
      dach.quad([A[0],ob,A[1]],[B[0],ob,B[1]],fa,fa,0,1,0,1,f); dach.quad([Cc[0],ob,Cc[1]],[D[0],ob,D[1]],fb,fb,0,1,0,1,f); dach.quad([B[0],ob,B[1]],[Cc[0],ob,Cc[1]],fb,fa,0,1,0,1,dk); dach.quad([D[0],ob,D[1]],[A[0],ob,A[1]],fa,fb,0,1,0,1,dk); return; }
    if(K.stil==='berlin'&&art==='altbau'){ var I=eck(x,z,fx,fz,b-3,t-4); for(var k=0;k<4;k++){ var a=E[k],q=E[(k+1)%4],c=I[(k+1)%4],d=I[k]; dach.quad([a[0],ob,a[1]],[q[0],ob,q[1]],[c[0],ob+4,c[1]],[d[0],ob+4,d[1]],0,1,0,1,0x9a5a42); } deckel(I,ob+4,0x6a6260); }
    else { deckel(E,ob,0x77787a); if(art!=='glas'){ var R=eck(x,z,fx,fz,b+.7,t+.7); wand4(dach,R,ob-.9,ob+.7,0xd2ccc0,99,99); } if(h>24){ var t2=eck(x-fx*2,z-fz*2,fx,fz,b*.4,t*.4); wand4(dach,t2,ob,ob+3.5,0x8a8c8e,99,99); deckel(t2,ob+3.5,0x6a6c6e); } }
    if(K.stil==='ny'&&h>70){ var b2=b*.68,t3=t*.68,h2=h*.32, E2=eck(x,z,fx,fz,b2,t3); wand4(n,E2,ob,ob+h2,f,KB,KH); deckel(E2,ob+h2,0x77787a); ob+=h2; }
    if(K.stil==='ny'&&h<60&&rnd()<.6){ var wx=x+(rnd()-.5)*b*.4, wz=z+(rnd()-.5)*t*.3; bau.add(new THREE.CylinderGeometry(1.7,1.7,3.4,9),0x6b4a32,M.mat4(wx,ob+4.4,wz)); bau.add(new THREE.ConeGeometry(1.9,1.4,9),0x4a3a30,M.mat4(wx,ob+6.8,wz)); bau.add(new THREE.BoxGeometry(2,2.8,2),0x3a3a3c,M.mat4(wx,ob+1.3,wz)); }
    if(nacht>.8&&h>40) leucht.add(new THREE.BoxGeometry(.8,.8,.8),0xff3020,M.mat4(x,ob+4,z)); }

  /* Brücke: dort, wo die Fahrbahn über dem Wasser liegt */
  var br=[]; for(i=0;i<N;i++) if(S.nass[i]) br.push(i);
  if(br.length) bruecke(br[0],br[br.length-1]);
  wahrzeichen();

  /* Häuser entlang der Straße */
  var tribuene=[s0-62,s0+32], neonG=[], reklame=[], lomb=K.stil==='sf';
  [-1,1].forEach(function(v){ var s=6; while(s<S.L-6){ var b=mix(st.b[0],st.b[1],rnd()), t=st.t*(.85+rnd()*.3), m=s+b/2, w=v*(aus+6.4+t/2), h=mix(st.h[0],st.h[1],Math.pow(rnd(),1.4)); s+=b+(rnd()<.12?5:.15); if(s>S.L-4) break;
      if(v>0&&m>tribuene[0]-b&&m<tribuene[1]+b) continue; if(S.nass[Math.floor(m/S.ds)%N]) continue; S.punkt(m,w,pt); var fx=pt.tz*v, fz=-pt.tx*v; if(v>0){ fx=pt.tz; fz=-pt.tx; } else { fx=-pt.tz; fz=pt.tx; }
      if(K.stil==='berlin'&&pt.x<118&&pt.z<130) continue; // Tiergarten: Bäume statt Häuser
      var E=eck(pt.x,pt.z,fx,fz,b,t), ok=frei(pt.x,pt.z,b*.6)&&E.every(function(e){ return abstand(e[0],e[1])>aus+5.2&&!(see&&see(e[0],e[1])>-12); })&&abstand(pt.x,pt.z)>aus+6; if(!ok) continue;
      var y0=S.hoehe(m,v*aus)-.05, art=st.art[Math.floor(rnd()*st.art.length)], f=ton(); if(art==='glas') f=[0xffffff,0xd6e6ee,0xc0d0d8][Math.floor(rnd()*3)]; haeuser(art,pt.x,pt.z,fx,fz,b,t,h,y0,f,true);
      if(rnd()<st.laden){ var L=eck(pt.x+fx*(t/2+.12),pt.z+fz*(t/2+.12),fx,fz,b-.4,.3), u=Math.floor(rnd()*8)/8; laden.quad([L[0][0],y0,L[0][1]],[L[1][0],y0,L[1][1]],[L[1][0],y0+4.3,L[1][1]],[L[0][0],y0+4.3,L[0][1]],u,u+Math.max(1,Math.round(b/9))/8,0,1,0xffffff); }
      if(K.stil==='tokio'&&rnd()<.85) neonG.push([pt.x+fx*(t/2+1.1)+fz*b*.42,y0+6.5+rnd()*4,pt.z+fz*(t/2+1.1)-fx*b*.42,fx,fz,5+rnd()*Math.min(9,h*.35)]);
      if((K.stil==='tokio'&&rnd()<.22||K.stil==='ny'&&K.zeit(m))&&h>16) reklame.push([pt.x+fx*(t/2+.5),y0+6+rnd()*3,pt.z+fz*(t/2+.5),fx,fz,Math.min(b*.86,15),7+rnd()*Math.min(13,h*.3)]);
    } });
  // Zweite Reihe: Blöcke im Raster dahinter
  var x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(i=0;i<N;i++){ x0=Math.min(x0,S.X[i]); x1=Math.max(x1,S.X[i]); z0=Math.min(z0,S.Z[i]); z1=Math.max(z1,S.Z[i]); }
  var rast=K.stil==='sf'?34:44, park=K.stil==='berlin'; for(var x=x0-260;x<x1+260;x+=rast) for(var z=z0-260;z<z1+260;z+=rast){ var b=rast*(.55+rnd()*.22), t=rast*(.5+rnd()*.25), d=abstand(x,z); if(d<aus+9+st.t+rast*.5||rnd()<.12||!frei(x,z,rast*.6)||see&&see(x,z)>-32) continue; if(park&&x<130&&z<130) continue; if(park&&x<40&&x>-420&&z<300&&z>0) continue; var hh=mix(st.f[0],st.f[1],Math.pow(rnd(),1.5)); haeuser(st.fart[Math.floor(rnd()*st.fart.length)],x,z,0,1,b,t,hh,H.gitter(x,z)-.5,ton(),false); }
  // Silhouette am Horizont
  var cx=(x0+x1)/2, cz=(z0+z1)/2, fern=new Netz(), du=new THREE.Color(LI.dunst); for(i=0;i<170;i++){ var a=i/170*Math.PI*2+rnd()*.03, r=760+rnd()*420, hx=mix(st.fern[0],st.fern[1],Math.pow(rnd(),2.2)), fx2=cx+Math.cos(a)*r, fz2=cz+Math.sin(a)*r*.9; if(K.stil==='sf'&&fz2<-380) continue; var tn=new THREE.Color(nacht>.8?0x1d1c38:0x6d7884).lerp(du,.38+.3*(r-760)/420), F4=eck(fx2,fz2,-Math.cos(a),-Math.sin(a),24+rnd()*34,30); wand4(fern,F4,-12,hx,tn.getHex(),KB*1.6,KH*1.6); }
  var fm=nacht?fassade('stein',nacht*.8,rnd):null; if(fm){ fm.map=null; fm.color.setHex(nacht>.8?0x8a8aa0:0xffffff); } fern.bau(G,fm||new THREE.MeshLambertMaterial({vertexColors:true}));

  Object.keys(haus).forEach(function(a){ haus[a].bau(G,fassade(a,nacht,rnd),false); }); laden.bau(G,laeden(K.stil,nacht)); dach.bau(G,new THREE.MeshLambertMaterial({vertexColors:true}));

  /* Leuchtschilder und Werbetafeln */
  function tafel(liste,breit){ if(!liste.length) return; var n=8, bild=M.leinwand(1024,breit?512:512,function(g,w,h){ for(var i=0;i<n;i++){ if(breit){ var x=i%4*256, y=(i>>2)*256, v=g.createLinearGradient(x,y,x+256,y+256); v.addColorStop(0,['#ff2f6d','#1246ff','#00b3a4','#ffb400','#8a2be2','#e01b1b','#0e9f3f','#111'][i]); v.addColorStop(1,['#ff9a3d','#22d3ff','#c8ff4d','#ff3d00','#ff5ad1','#ffcf33','#0b3f9a','#b0186a'][i]); g.fillStyle=v; g.fillRect(x,y,256,256); g.fillStyle='rgba(255,255,255,.22)'; for(var k=0;k<5;k++){ g.beginPath(); g.arc(x+30+((k*73+i*40)%200),y+30+((k*97+i*60)%190),12+k*7,0,7); g.fill(); } g.fillStyle='#fff'; g.font='800 58px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(['VOLLGAS','BROADWAY','MUSICAL','TURBO','NEON','SUPERBIKE','COLA','LIVE'][i],x+128,y+112,236); g.font='700 28px "Nunito Sans",sans-serif'; g.fillText(['NEU','TONIGHT','SHOW','24 H','CITY','GRAND PRIX','ICE COLD','ON AIR'][i],x+128,y+172,220); }
        else { x=i*128; g.fillStyle='#120c1e'; g.fillRect(x,0,128,h); var f=['#ff3d7f','#3de0ff','#ffe14a','#7dff6a','#ff8a2a','#c07bff','#ffffff','#ff4a4a'][i]; g.strokeStyle=f; g.lineWidth=7; g.strokeRect(x+10,10,108,h-20); g.fillStyle=f; g.font='800 84px "Hiragino Sans","Noto Sans CJK JP","Yu Gothic",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; Array.from(['カラオケ','ラーメン','ゲーム','居酒屋','寿司','ホテル','薬局','焼肉'][i]).forEach(function(c,k,A){ g.fillText(c,x+64,h/2+(k-(A.length-1)/2)*106,104); }); } } });
    var ne=new Netz(); liste.forEach(function(q){ var i=Math.floor(rnd()*n), x=q[0],y=q[1],z=q[2],fx=q[3],fz=q[4],sx=fz,sz=-fx, a,b; if(breit){ b=q[5]/2; a=q[6]; ne.quad([x-sx*b,y,z-sz*b],[x+sx*b,y,z+sz*b],[x+sx*b,y+a,z+sz*b],[x-sx*b,y+a,z-sz*b],i%4/4,(i%4+1)/4,i<4?.5:0,i<4?1:.5,0xffffff); }
      else { var h=q[5], w=.85; [1,-1].forEach(function(v){ var A=[x-fx*w*v,y,z-fz*w*v], B=[x+fx*w*v,y,z+fz*w*v]; ne.quad(A,B,[B[0],y+h,B[2]],[A[0],y+h,A[2]],i/n,(i+1)/n,0,1,0xffffff); }); } });
    ne.bau(G,new THREE.MeshBasicMaterial({map:M.tex(bild),vertexColors:true,toneMapped:false,color:nacht>.8?0xffffff:0xdddddd})); }
  tafel(neonG,false); tafel(reklame,true);

  /* Straßenmöbel */
  var lamp=[], auto=[[],[]], baum=[], leute=[], gut=function(s){ return !S.nass[Math.floor(((s+S.L)%S.L)/S.ds)%N]; };
  for(var s=10,q=0;s<S.L-10;s+=32,q++){ var v=q%2?1:-1; S.punkt(s,v*(aus+.9),pt); if(abstand(pt.x,pt.z)<aus+.2) continue; lamp.push([pt.x,S.hoehe(s,v*aus),pt.z,pt.gier+(v>0?Math.PI:0)]); }
  var lg=M.Sammler(); lg.add(new THREE.CylinderGeometry(.07,.11,7,6),0x3c4248,M.mat4(0,3.5,0)); lg.add(new THREE.BoxGeometry(2.2,.09,.09),0x3c4248,M.mat4(1,7,0)); lg.add(new THREE.BoxGeometry(.8,.14,.3),0x50565c,M.mat4(2.1,6.98,0)); H.setze(lg.geo(),H.lambert({}),lamp);
  if(nacht) lamp.forEach(function(p){ leucht.add(new THREE.BoxGeometry(.7,.06,.26),0xffe2ae,new THREE.Matrix4().makeRotationY(p[3]).setPosition(p[0],p[1],p[2]).multiply(M.mat4(2.1,6.88,0))); });
  for(s=20;s<S.L-20;s+=9+rnd()*13) [-1,1].forEach(function(v){ if(rnd()<.45||!gut(s)||!gut(s+6)||!gut(s-6)||v>0&&s>tribuene[0]-24&&s<tribuene[1]+24||Math.abs(S.krumm(s))>.012) return; S.punkt(s,v*(aus+3.6),pt); if(!frei(pt.x,pt.z,2)||abstand(pt.x,pt.z)<aus+3) return; var y=S.hoehe(s,v*aus); if(K.baum&&K.baum(s,v)||rnd()<.35) baum.push([pt.x,y-.05,pt.z,rnd()*6,K.stil==='berlin'?1.25+rnd()*.4:.8+rnd()*.3]); else auto[rnd()<(K.stil==='ny'?.65:.2)?0:1].push([pt.x,y,pt.z,pt.gier+(rnd()<.5?Math.PI:0)]); });
  if(park) for(i=0;i<1800&&baum.length<520;i++){ var bx=-560+rnd()*690, bz=-250+rnd()*550; if(abstand(bx,bz)<aus+9||!frei(bx,bz,4)) continue; baum.push([bx,H.gitter(bx,bz)-.1,bz,rnd()*6,1.2+rnd()*.7]); }
  function wagen(taxi){ var g=M.Sammler(), W=0xffffff; g.add(new THREE.BoxGeometry(1.75,.62,4.3),W,M.mat4(0,.62,0)); g.add(new THREE.BoxGeometry(1.5,.55,2.1),taxi?W:0xffffff,M.mat4(0,1.18,.15)); g.add(new THREE.BoxGeometry(1.54,.38,1.9),0x1c242a,M.mat4(0,1.17,.15)); g.add(new THREE.BoxGeometry(1.3,.38,2.14),0x1c242a,M.mat4(0,1.17,.15)); [-.8,.8].forEach(function(x){ [-1.35,1.35].forEach(function(z){ var r=new THREE.CylinderGeometry(.33,.33,.22,10); r.rotateZ(Math.PI/2); g.add(r,0x141414,M.mat4(x,.33,z)); }); }); g.add(new THREE.BoxGeometry(1.5,.14,.05),0xfff6d8,M.mat4(0,.72,-2.16)); g.add(new THREE.BoxGeometry(1.5,.12,.05),0xc01818,M.mat4(0,.75,2.16)); if(taxi) g.add(new THREE.BoxGeometry(.6,.16,.25),0xfff2c0,M.mat4(0,1.54,.1)); return g.geo(); }
  var cc=new THREE.Color(), af=[0xb8bec4,0x24282c,0x8a1c1c,0x1d3a66,0xe9ebec,0x51585e]; H.setze(wagen(true),H.lambert({}),auto[0],function(i){ return cc.set(K.stil==='tokio'?(i%3?0x1c7a3c:0xf08a1c):K.stil==='berlin'?0xe8dcb4:0xf5b80c).convertSRGBToLinear(); }); H.setze(wagen(false),H.lambert({}),auto[1],function(i){ return cc.set(af[i*7%6]).convertSRGBToLinear(); });
  if(K.stil==='sf'){ var pg=M.Sammler(); pg.add(new THREE.CylinderGeometry(.16,.26,8,6),0x7a6248,M.mat4(0,4,0)); for(i=0;i<9;i++){ var bl=new THREE.ConeGeometry(.42,3.4,4); bl.scale(1,1,.18); pg.add(bl,i%2?0x4f7a3a:0x3f6a30,new THREE.Matrix4().makeRotationY(i*.7).multiply(M.mat4(1.35,8.1,0,0,0,-2.0))); } H.setze(pg.geo(),H.lambert({side:THREE.DoubleSide}),baum); }
  else H.setze(H.laub,H.lambert({}),baum,function(i){ return K.stil==='tokio'?cc.setRGB(8.5,2.1,11):K.stil==='ny'?cc.setRGB(1.5,1.0,.5):cc.setRGB(1.0,1.05,.9); });
  for(i=0;i<420;i++){ s=rnd()*S.L; v=rnd()<.5?-1:1; if(!gut(s)) continue; var ww=v*(aus+.7+rnd()*2.0); S.punkt(s,ww,pt); if(abstand(pt.x,pt.z)<aus+.4) continue; H.leute.push([pt.x,S.hoehe(s,v*aus)-.03,pt.z,pt.gier+v*Math.PI/2,1+rnd()*.12]); }

  /* Wasser */
  if(see){ var W=K.bucht, wt=M.tex(M.leinwand(256,256,function(g){ g.fillStyle='#fff'; g.fillRect(0,0,256,256); for(var i=0;i<700;i++){ var a=rnd(); g.strokeStyle=a<.5?'rgba(120,150,170,.35)':'rgba(255,255,255,.8)'; g.lineWidth=1+rnd()*1.6; var x=rnd()*256,y=rnd()*256,l=6+rnd()*24; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+l/2,y-3,x+l,y); g.stroke(); } }),160,160); var wm=new THREE.Mesh(new THREE.PlaneGeometry(3600,3600),new THREE.MeshStandardMaterial({map:wt,color:H.lin(nacht>.8?0x16204a:nacht?0x4a5a70:0x2f6f92),metalness:.35,roughness:.28,envMapIntensity:1.1})); wm.rotation.x=-Math.PI/2; wm.position.set(W[0],0,W[1]); G.add(wm); }
  if(!bau.leer()){ var bm=new THREE.Mesh(bau.geo(),new THREE.MeshLambertMaterial({vertexColors:true})); G.add(bm); }
  if(!leucht.leer()) G.add(new THREE.Mesh(leucht.geo(),new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})));

  /* ---- Brücken ---- */
  function bruecke(i0,i1){ var a=i0*S.ds, e=i1*S.ds, L=e-a, art=K.bruecke, F={golden:0xc0432a,brooklyn:0xb49a7c,rainbow:0xe6eaf0}[art], w=aus+.9, T=[a+L*.2,a+L*.8], hT={golden:78,brooklyn:52,rainbow:70}[art], yT=function(s){ return S.hoehe(s,0); }, hang=[];
    var rot=function(s){ return S.punkt(s,0,{}).gier; };
    function teil(geo,f,s,q,y,rx,rz){ var p=S.punkt(s,q,{}); bau.add(geo,f,new THREE.Matrix4().makeRotationY(p.gier).setPosition(p.x,y,p.z).multiply(M.mat4(0,0,0,rx||0,0,rz||0))); }
    T.forEach(function(s){ var y=yT(s);
      if(art==='brooklyn'){ // Granitpfeiler mit Spitzbögen
        [-1,1].forEach(function(v){ teil(new THREE.BoxGeometry(5,y+hT+12,8),F,s,v*(w+2.6),(y+hT-12)/2); }); teil(new THREE.BoxGeometry(2*w+10.2,13,8),F,s,0,y+hT-6.5); [-1,1].forEach(function(v){ var sh=new THREE.BoxGeometry(15,5,7.6); teil(sh,F,s,v*7.4,y+hT-15.5,0,v*.95); }); teil(new THREE.BoxGeometry(2*w+12.4,1.8,9.6),0xcbb592,s,0,y+hT+.9); teil(new THREE.BoxGeometry(2*w+11.4,1.2,9),0xcbb592,s,0,y+hT-13); }
      else { [-1,1].forEach(function(v){ [[5.2,0,.42],[4.4,.42,.72],[3.6,.72,1]].forEach(function(k){ var u=k[1]?y+hT*k[1]:-12, o=y+hT*k[2]; teil(new THREE.BoxGeometry(k[0]*.8,o-u,k[0]),F,s,v*(w+2),(o+u)/2); }); }); (art==='golden'?[.30,.52,.74,.96]:[.34,.95]).forEach(function(k){ teil(new THREE.BoxGeometry(2*w+4,art==='golden'?5:4,2.6),F,s,0,y+hT*k); }); if(nacht) leucht.add(new THREE.BoxGeometry(1.4,1.4,1.4),0xff4030,M.mat4(S.punkt(s,0,{}).x,y+hT+2,S.punkt(s,0,{}).z)); } });
    // Tragseile: Parabel zwischen den Pfeilern, gerade zu den Ufern
    function seil(s){ var y=yT(s); if(s<T[0]) return y+mix(1.5,hT*.97,Math.pow((s-a+30)/(T[0]-a+30),1.25)); if(s>T[1]) return y+mix(1.5,hT*.97,Math.pow((e+30-s)/(e+30-T[1]),1.25)); var u=(s-T[0])/(T[1]-T[0])*2-1; return y+4+(hT*.97-4)*u*u; }
    var kf=art==='rainbow'?0xf4f7ff:art==='golden'?F:0x5a5d60; [-1,1].forEach(function(v){ var P=[]; for(var s=a-30;s<=e+30;s+=8){ var p=S.punkt((s+S.L)%S.L,v*(w+1),{}); P.push(new V3(p.x,seil(s),p.z)); } bau.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P),P.length*2,art==='golden'?.45:.32,6,false),kf); if(art==='rainbow') P.forEach(function(p,i){ leucht.add(new THREE.BoxGeometry(.7,.7,.7),[0x7df0ff,0xffffff,0xff9ad8,0x9dff9a][i%4],M.mat4(p.x,p.y+.6,p.z)); });
      for(s=a-22;s<=e+22;s+=8){ p=S.punkt((s+S.L)%S.L,v*(w+1),{}); var y=yT((s+S.L)%S.L)-.3, l=seil(s)-y; if(l>1.2) hang.push([p.x,y+l/2,p.z,0,1,l]);
        if(art==='brooklyn'&&Math.min(Math.abs(s-T[0]),Math.abs(s-T[1]))<70){ var tt=Math.abs(s-T[0])<Math.abs(s-T[1])?T[0]:T[1], A=S.punkt(tt,v*(w+1),{}), va=new V3(A.x,yT(tt)+hT*.96,A.z), vb=new V3(p.x,y,p.z); if(Math.abs(s-tt)>7) bau.add(new THREE.TubeGeometry(new THREE.LineCurve3(va,vb),1,.07,4,false),kf); } } });
    H.setze(new THREE.CylinderGeometry(.075,.075,1,4),new THREE.MeshLambertMaterial({color:H.lin(kf)}),hang);
    // Geländer und Träger unter der Fahrbahn
    for(s=a-14;s<=e+14;s+=12) [-1,1].forEach(function(v){ var y=yT((s+6)%S.L); teil(new THREE.BoxGeometry(.7,3.2,12.2),F,(s+6)%S.L,v*(w+1),y-1.9); teil(new THREE.BoxGeometry(.16,.16,12.2),F,(s+6)%S.L,v*(w+.4),y+1.35); teil(new THREE.BoxGeometry(.5,2.4,.5),F,s,v*(w+1),y-3.9,.7); }); }

  /* ---- Wahrzeichen ---- */
  function turm(x,z,y,L){ L.forEach(function(q){ bau.add(new THREE.BoxGeometry(q[0],q[2]-q[1],q[3]||q[0]),q[4]||0xd8d0c0,M.mat4(x,y+(q[1]+q[2])/2,z)); }); }
  function gitterturm(x,z,y,hoehe,b0,farben,exp){ // vier Beine mit Streben, unten breit, oben schmal
    var n=14, br=function(t){ return b0*Math.pow(1-t,exp)+1.1; }; for(var k=0;k<n;k++){ var t0=k/n, t1=(k+1)/n, r0=br(t0), r1=br(t1), y0=y+hoehe*t0, y1=y+hoehe*t1, f=farben[Math.floor(k/2)%farben.length], ds=Math.max(.35,r0*.06); for(var c=0;c<4;c++){ var a=c*Math.PI/2+Math.PI/4, b=a+Math.PI/2, A=new V3(x+Math.cos(a)*r0,y0,z+Math.sin(a)*r0), B=new V3(x+Math.cos(a)*r1,y1,z+Math.sin(a)*r1), Cq=new V3(x+Math.cos(b)*r0,y0,z+Math.sin(b)*r0), D=new V3(x+Math.cos(b)*r1,y1,z+Math.sin(b)*r1); [[A,B,ds],[A,D,ds*.5],[Cq,B,ds*.5],[B,D,ds*.6]].forEach(function(q){ (nacht>.8?leucht:bau).add(new THREE.TubeGeometry(new THREE.LineCurve3(q[0],q[1]),1,q[2],4,false),f); }); } } }
  function wahrzeichen(){ var y, i, k;
    if(K.stil==='sf'){ // Transamerica Pyramid, Coit Tower, Blumen der Lombard Street
      var px=300, pz=190; tabu.push([px,pz,34]); y=H.gitter(px,pz); var py=new THREE.ConeGeometry(23,190,4); py.rotateY(Math.PI/4); bau.add(py,0xeeebe2,M.mat4(px,y+93,pz)); [-1,1].forEach(function(v){ bau.add(new THREE.BoxGeometry(4,58,8),0xdedad0,M.mat4(px+v*8,y+96,pz)); }); for(k=0;k<20;k++){ var b=31*(1-k/22); bau.add(new THREE.BoxGeometry(b,1.1,b),0x5d6a74,M.mat4(px,y+7+k*8,pz)); }
      var qx=20, qz=205; tabu.push([qx,qz,22]); y=H.gitter(qx,qz)-2; bau.add(new THREE.CylinderGeometry(6,6.6,46,18),0xf0ebe0,M.mat4(qx,y+23,qz)); for(k=0;k<8;k++) bau.add(new THREE.BoxGeometry(1.6,7,1),0x59636a,new THREE.Matrix4().makeRotationY(k*Math.PI/4).setPosition(qx,y+43,qz).multiply(M.mat4(0,0,5.8))); bau.add(new THREE.CylinderGeometry(6.8,6.8,2,18),0xe2dccd,M.mat4(qx,y+47,qz));
      tabu.push([-120,217,74]); var bl=[]; for(i=0;i<N;i++){ var zz=S.Z[i], xx=S.X[i]; if(zz>125&&zz<312&&xx<-80&&xx>-160) for(k=0;k<3;k++) [-1,1].forEach(function(v){ var w=v*(aus+.6+rnd()*4.5); S.punkt(i*S.ds,w,pt); if(abstand(pt.x,pt.z)<aus+.3) return; bl.push([pt.x,S.hoehe(i*S.ds,v*aus)+.25,pt.z,rnd()*3,.7+rnd()*.8]); }); }
      var c2=new THREE.Color(); H.setze(new THREE.IcosahedronGeometry(.8,0),new THREE.MeshLambertMaterial({color:0xffffff}),bl,function(i){ return c2.set([0xd8437a,0x4f8a3c,0x7a5ac8,0xf2f0f4,0x3f7a34,0xe87aa0,0x5c9a48][i%7]).convertSRGBToLinear(); });
      // Alcatraz
      bau.add(new THREE.CylinderGeometry(60,95,22,9),0x8a8468,M.mat4(40,4,-640)); bau.add(new THREE.BoxGeometry(70,12,18),0xe0d8c4,M.mat4(40,20,-640)); bau.add(new THREE.CylinderGeometry(2,2.6,24,8),0xf0ece0,M.mat4(84,26,-640)); }
    if(K.stil==='ny'){ // Empire State am Ende der Avenue, Chrysler, One World Trade, Freiheitsstatue
      K.zeit=function(s){ var q=S.punkt(s,0,{}); return q.x<-200&&q.z<300&&q.z>-60; };
      var ex=-505, ez=318; tabu.push([ex,ez,38]); y=H.gitter(ex,ez); [[56,0,26],[46,26,70],[38,70,150],[30,150,205],[20,205,228],[11,228,250]].forEach(function(q,i){ var E=eck(ex,ez,1,0,q[0],q[0]*.8); if(i<4) wand4(haus.stein,E,y+q[1],y+q[2],0xe8dcc6,KB,KH); else wand4(dach,E,y+q[1],y+q[2],0xcfc6b4,9,9); deckel(E,y+q[2],0xb8b0a0); }); bau.add(new THREE.CylinderGeometry(.7,2.6,58,8),0xa8adb2,M.mat4(ex,y+278,ez));
      var hx=120, hz=170; tabu.push([hx,hz,34]); y=H.gitter(hx,hz); [[40,0,60],[30,60,170]].forEach(function(q){ var E=eck(hx,hz,0,1,q[0],q[0]); wand4(haus.stein,E,y+q[1],y+q[2],0xdfe2e4,KB,KH); deckel(E,y+q[2],0xb0b4b8); }); for(k=0;k<6;k++) bau.add(new THREE.CylinderGeometry(15.5-k*2.5,17-k*2.4,9,8),k%2?0xc4ccd2:0xe2e8ec,M.mat4(hx,y+174+k*8.5,hz)); bau.add(new THREE.ConeGeometry(2.4,52,8),0xd6dde2,M.mat4(hx,y+246,hz));
      var ox=690, oz=-150; tabu.push([ox,oz,40]); y=H.gitter(ox,oz); var ow=new THREE.CylinderGeometry(20,28,270,4); ow.rotateY(Math.PI/4); bau.add(ow,0x9db8c8,M.mat4(ox,y+135,oz)); bau.add(new THREE.CylinderGeometry(.6,1.6,70,6),0xd0d6da,M.mat4(ox,y+305,oz));
      var fx=235, fz=-470, gr=0x7fb7a0; bau.add(new THREE.CylinderGeometry(48,56,10,9),0x8a8a70,M.mat4(fx,2,fz)); bau.add(new THREE.CylinderGeometry(20,26,12,8),0xb8a888,M.mat4(fx,12,fz)); bau.add(new THREE.BoxGeometry(16,28,16),0xc8b896,M.mat4(fx,31,fz)); bau.add(new THREE.CylinderGeometry(4.2,7.6,30,10),gr,M.mat4(fx,60,fz)); bau.add(new THREE.CylinderGeometry(3.4,4.4,10,10),gr,M.mat4(fx,79,fz)); bau.add(new THREE.SphereGeometry(3,10,8),gr,M.mat4(fx,87,fz)); for(k=0;k<7;k++) bau.add(new THREE.ConeGeometry(.5,5,4),gr,M.mat4(fx+Math.sin((k-3)*.42)*4,90+Math.cos((k-3)*.42)*2.4,fz,0,0,-(k-3)*.42)); bau.add(new THREE.CylinderGeometry(1.2,1.5,20,7),gr,M.mat4(fx-5.6,92,fz,0,0,.18)); bau.add(new THREE.CylinderGeometry(2,1.2,3,8),gr,M.mat4(fx-7.4,102,fz)); leucht.add(new THREE.ConeGeometry(1.6,4.5,7),0xffc23a,M.mat4(fx-7.4,105.5,fz)); bau.add(new THREE.BoxGeometry(5,7,1.4),gr,M.mat4(fx+5,72,fz+3)); }
    if(K.stil==='tokio'){ // Tokyo Tower, Skytree, Fuji, Zebrastreifen von Shibuya
      tabu.push([70,90,48]); y=H.gitter(70,90); gitterturm(70,90,y,210,34,[0xff5a1e,0xff6a28,0xfff0e0],1.9); leucht.add(new THREE.BoxGeometry(17,7,17),0xffe6c0,M.mat4(70,y+92,90)); leucht.add(new THREE.BoxGeometry(6,5,6),0xffe6c0,M.mat4(70,y+158,90)); leucht.add(new THREE.CylinderGeometry(.4,.9,46,5),0xffffff,M.mat4(70,y+232,90));
      tabu.push([640,20,40]); y=H.gitter(640,20); gitterturm(640,20,y,330,20,[0x8fb4ff,0xb9d0ff],1.1); leucht.add(new THREE.CylinderGeometry(13,8,14,14),0x9a7dff,M.mat4(640,y+215,20)); leucht.add(new THREE.CylinderGeometry(9,6,9,14),0x9a7dff,M.mat4(640,y+268,20)); leucht.add(new THREE.CylinderGeometry(.7,1.6,80,6),0xcfe0ff,M.mat4(640,y+370,20));
      var fj=new THREE.Mesh(new THREE.ConeGeometry(620,330,40,1,true),new THREE.MeshBasicMaterial({color:H.lin(0x2a2450),fog:false})), fs=new THREE.Mesh(new THREE.ConeGeometry(172,92,40,1,true),new THREE.MeshBasicMaterial({color:H.lin(0x9a94c4),fog:false})); fj.position.set(-2150,150,220); fs.position.set(-2150,270,220); fj.renderOrder=-8; fs.renderOrder=-7; G.add(fj,fs);
      [210,640].forEach(function(sz){ zebra(sz); }); }
    if(K.stil==='berlin'){ var sa=0xd9c9a4, T=K.tor; K.baum=function(s,v){ var q=S.punkt(s,0,{}); return q.z<60&&q.x>-380&&q.x<480||q.x<-300; };
      // Brandenburger Tor über der Straße
      y=S.hoehe(((T[0]+250)),0); tabu.push([T[0],T[1]-26,22],[T[0],T[1]+26,22],[T[0],T[1],14]); var w1=aus+1.6; [w1,w1+7.5,w1+15].forEach(function(w,i){ [-1,1].forEach(function(v){ bau.add(new THREE.BoxGeometry(11,1.2,2.4),sa,M.mat4(T[0],y+.6,T[1]+v*w)); [-4.6,4.6].forEach(function(x){ bau.add(new THREE.CylinderGeometry(.92,1.05,14.6,14),sa,M.mat4(T[0]+x,y+8.2,T[1]+v*w)); bau.add(new THREE.BoxGeometry(2.6,.8,2.6),0xe4d6b4,M.mat4(T[0]+x,y+15.8,T[1]+v*w)); }); bau.add(new THREE.BoxGeometry(7.6,14.6,1.1),0xcdbc96,M.mat4(T[0],y+8,T[1]+v*w)); }); });
      var ges=2*(w1+15)+3.4; bau.add(new THREE.BoxGeometry(12.6,2.6,ges),sa,M.mat4(T[0],y+17.4,T[1])); bau.add(new THREE.BoxGeometry(13.8,.9,ges+1.2),0xe8dcbc,M.mat4(T[0],y+19.1,T[1])); bau.add(new THREE.BoxGeometry(9.4,4.4,30),sa,M.mat4(T[0],y+21.6,T[1])); bau.add(new THREE.BoxGeometry(10.4,.8,31.4),0xe8dcbc,M.mat4(T[0],y+24,T[1]));
      var ku=0x5f9a86; [-3,-1,1,3].forEach(function(z){ bau.add(new THREE.BoxGeometry(3,1.3,.8),ku,M.mat4(T[0]+2.6,y+27,T[1]+z)); bau.add(new THREE.BoxGeometry(.8,1.9,.6),ku,M.mat4(T[0]+4.2,y+28,T[1]+z,0,0,-.5)); [1.5,3.7].forEach(function(x){ bau.add(new THREE.BoxGeometry(.35,2,.5),ku,M.mat4(T[0]+x,y+25.6,T[1]+z)); }); }); bau.add(new THREE.CylinderGeometry(1.5,1.7,2.2,10),ku,M.mat4(T[0]-1,y+25.6,T[1])); bau.add(new THREE.CylinderGeometry(.5,.8,3.4,8),ku,M.mat4(T[0]-1,y+28.4,T[1])); bau.add(new THREE.CylinderGeometry(.1,.1,6,5),ku,M.mat4(T[0]-.4,y+31,T[1]+.6)); bau.add(new THREE.BoxGeometry(.2,1.6,2),ku,M.mat4(T[0]-.4,y+34,T[1]+.6));
      // Fernsehturm am Ende der Linden
      var fx=700, fz=-12; tabu.push([fx,fz,30]); y=H.gitter(fx,fz); bau.add(new THREE.CylinderGeometry(3.4,8.5,205,16),0xd9dadb,M.mat4(fx,y+102,fz)); bau.add(new THREE.SphereGeometry(17,24,16),0xb4bec6,M.mat4(fx,y+214,fz)); bau.add(new THREE.CylinderGeometry(17.3,17.3,3,24),0x3c464e,M.mat4(fx,y+214,fz)); for(k=0;k<9;k++) bau.add(new THREE.CylinderGeometry(1.9-k*.16,2.05-k*.16,11,8),k%2?0xf2f2ee:0xc8281e,M.mat4(fx,y+236+k*11,fz));
      // Siegessäule
      var gx=K.saeule[0], gz=K.saeule[1]; tabu.push([gx,gz,46]); y=H.gitter(gx,gz); bau.add(new THREE.CylinderGeometry(17,18,2,24),0xb8b2a2,M.mat4(gx,y+1.2,gz)); bau.add(new THREE.BoxGeometry(19,7,19),0xa8584a,M.mat4(gx,y+5.5,gz)); bau.add(new THREE.CylinderGeometry(7.6,7.6,6,16),0xc8b898,M.mat4(gx,y+12,gz)); for(k=0;k<4;k++){ bau.add(new THREE.CylinderGeometry(3.6-k*.25,3.8-k*.25,9.6,14),0xd2c4a4,M.mat4(gx,y+19.8+k*10,gz)); bau.add(new THREE.CylinderGeometry(3.9-k*.25,3.9-k*.25,1.2,14),0xe0b030,M.mat4(gx,y+24.6+k*10,gz)); } var go=0xf2bc2c; bau.add(new THREE.CylinderGeometry(4.4,3,2,14),0xe6d8b4,M.mat4(gx,y+56,gz)); bau.add(new THREE.CylinderGeometry(.8,1.7,7,9),go,M.mat4(gx,y+60.5,gz)); bau.add(new THREE.SphereGeometry(.8,8,6),go,M.mat4(gx,y+65,gz)); [-1,1].forEach(function(v){ bau.add(new THREE.BoxGeometry(.4,2.4,5),go,M.mat4(gx-.6,y+63.6,gz+v*2.6,v*-.5)); }); bau.add(new THREE.CylinderGeometry(.12,.12,7,5),go,M.mat4(gx+1.2,y+64,gz+1.8,.2));
      // Reichstag neben dem Tor
      var rx=30, rz=-112; tabu.push([rx,rz,62]); y=H.gitter(rx,rz); bau.add(new THREE.BoxGeometry(92,19,44),0xc9bb9c,M.mat4(rx,y+8,rz)); [-1,1].forEach(function(a){ [-1,1].forEach(function(b){ bau.add(new THREE.BoxGeometry(13,27,13),0xbfb08e,M.mat4(rx+a*41,y+12,rz+b*17)); }); }); for(k=0;k<6;k++) bau.add(new THREE.CylinderGeometry(1,1.1,14,10),0xdccfb0,M.mat4(rx-10+k*4,y+9,rz+25)); bau.add(new THREE.BoxGeometry(25,2.4,6),0xdccfb0,M.mat4(rx,y+17,rz+24)); var gi=new THREE.CylinderGeometry(.1,12.5,5.5,3); gi.scale(1,1,.24); bau.add(new THREE.ConeGeometry(12.5,5,4),0xd2c4a2,M.mat4(rx,y+20.5,rz+22,0,Math.PI/4,0,1,1,1)); var ku2=new THREE.Mesh(new THREE.SphereGeometry(13,20,10,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0xbcd6e2,metalness:.5,roughness:.15,transparent:true,opacity:.6})); ku2.position.set(rx,y+18,rz); G.add(ku2); for(k=0;k<5;k++){ var rr=13.1*Math.cos(k*.3), ri=new THREE.TorusGeometry(rr,.16,5,28); ri.rotateX(Math.PI/2); bau.add(ri,0xeef2f4,M.mat4(rx,y+18+13.1*Math.sin(k*.3),rz)); }
      // Bemalte Mauer (East Side Gallery) an der Südgeraden
      var mt=M.tex(M.leinwand(2048,128,function(g,w,h){ var f=['#e8432e','#f2b32a','#2a7de0','#39a85a','#f06aa8','#7a4ad0','#f4f0e4','#20262c']; for(var i=0;i<16;i++){ g.fillStyle=f[i%8]; g.fillRect(i*128,0,128,h); for(var k=0;k<9;k++){ g.fillStyle=f[(i*3+k)%8]; g.beginPath(); if(k%3===0) g.arc(i*128+rnd()*128,rnd()*h,8+rnd()*30,0,7); else if(k%3===1) g.rect(i*128+rnd()*90,rnd()*90,10+rnd()*50,8+rnd()*40); else { var x=i*128+rnd()*110,y=rnd()*100; g.moveTo(x,y); g.lineTo(x+40,y+10); g.lineTo(x+12,y+46); } g.fill(); } if(i%2){ g.fillStyle='#fff'; g.strokeStyle='#111'; g.lineWidth=7; g.font='800 60px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; var t=['LIEBE','FREI','BERLIN','MUT','TANZ','WIR','AHOI','GAS!'][i>>1]; g.strokeText(t,i*128+64,86,116); g.fillText(t,i*128+64,86,116); } } }));
      H.wand(aus+.9,0,3.6,new THREE.MeshLambertMaterial({map:mt,side:THREE.DoubleSide}),58,function(q){ return S.Z[q]>296&&S.X[q]>330||S.Z[q]>318&&S.X[q]<30&&S.X[q]>-360; },true); [210,980].forEach(function(sz){ if(sz>900) zebra(sz); }); }
  }
  function zebra(s0){ var m=new THREE.MeshLambertMaterial({color:H.lin(0xe6e8ea),polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}), n=Math.floor(K.halb*2/1.1), g=[]; for(var k=0;k<n;k++) for(var r=0;r<3;r++){ var w=-K.halb+.6+k*1.1; g.push([s0+r*1.6,w]); } var geo=new THREE.PlaneGeometry(.55,1.7); geo.rotateX(-Math.PI/2); H.setze(geo,m,g.map(function(q){ var p=S.punkt(q[0],q[1],{}); return [p.x,S.hoehe(q[0],q[1])+.02,p.z,p.gier]; })); }
};
})();
