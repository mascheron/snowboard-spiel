/* Block Drop 3D: fallende Blöcke im einstellbaren Raster.
   Aufbau: Regeln (Raster, Teile, Level), Ton, 3D-Bild, Anzeige und Layout, Steuerung, Ablauf.
   Raster: x von links, y von unten. Über der Oberkante liegen vier unsichtbare Reihen. */
(function(){
"use strict";
var $=function(i){ return document.getElementById(i); }, T=THREE, shell=$('shell'), DEBUG=/[?&]debug/.test(location.search), MOBIL=matchMedia('(pointer:coarse)').matches, RUHIG=matchMedia('(prefers-reduced-motion: reduce)').matches;
function store(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; } }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function zahl(k,std,a,b){ var v=parseInt(store(k),10); return isNaN(v)?std:clamp(v,a,b); }
function buzz(n){ if(navigator.vibrate&&store('sb3d.vibr')!=='aus') try{ navigator.vibrate(n); }catch(e){} }
function tausend(n){ return String(n).replace(/\B(?=(\d{3})+$)/g,'.'); }

/* ---- Regeln ---- */
// Name, Himmel oben, Himmel unten, Leuchten
var LV=[['Morgenrot',0x2a4f9e,0xf08a5d,0xffd9a0],['Küste',0x0d5fa8,0x5fd0d6,0xd6fff4],['Dschungel',0x0a4a3c,0x6fae3e,0xe9ff9a],['Wüste',0x7a3b1e,0xe9b04f,0xfff0b8],['Tempel',0x3a2357,0xc9743c,0xffc27a],['Gletscher',0x123a6b,0x8fd3ef,0xffffff],['Vulkan',0x2a0a12,0xb5301a,0xff8a3a],['Tiefsee',0x021a33,0x0a5f7d,0x38e6d0],['Nordlicht',0x0a1436,0x11605a,0x5dffb0],['Neonstadt',0x16083a,0x8a1f8f,0xff5ad1],['Gewitter',0x141c2c,0x46586e,0xcfe4ff],['Mond',0x0a0d18,0x4a5068,0xf3f1dc],['Mars',0x2c0f14,0xa8532e,0xffb27a],['Sternennebel',0x120a38,0x4a2a9c,0x9fb0ff],['Schwarzes Loch',0x020308,0x231338,0xffa53d]];
var DIFFS={leicht:1.5,normal:1,schwer:.7,extrem:.5};
var TEILE={ I:{n:4,c:[[0,2],[1,2],[2,2],[3,2]],f:0x19bfe8}, O:{n:2,c:[[0,0],[1,0],[0,1],[1,1]],f:0xffc916}, T:{n:3,c:[[1,2],[0,1],[1,1],[2,1]],f:0xa24be8}, S:{n:3,c:[[1,2],[2,2],[0,1],[1,1]],f:0x3cc84a}, Z:{n:3,c:[[0,2],[1,2],[1,1],[2,1]],f:0xee3b3b}, J:{n:3,c:[[0,2],[0,1],[1,1],[2,1]],f:0x2f66ee}, L:{n:3,c:[[2,2],[0,1],[1,1],[2,1]],f:0xff8a1c} }, NAMEN=Object.keys(TEILE), GRAU=0x8492a6;
NAMEN.forEach(function(k){ var t=TEILE[k], r; t.r=[t.c]; for(r=1;r<4;r++) t.r.push(t.r[r-1].map(function(q){ return [q[1],t.n-1-q[0]]; })); });
// Ausweichschritte beim Drehen an Wand und Boden, Drehung im Uhrzeigersinn aus Lage 0 bis 3
var AUS=[[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],[[0,0],[1,0],[1,-1],[0,2],[1,2]],[[0,0],[1,0],[1,1],[0,-2],[1,-2]],[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]]], AUSI=[[[0,0],[-2,0],[1,0],[-2,-1],[1,2]],[[0,0],[-1,0],[2,0],[-1,2],[2,-1]],[[0,0],[2,0],[-1,0],[2,1],[-1,-2]],[[0,0],[1,0],[-2,0],[1,-2],[-2,1]]];

var B=zahl('sb3d.block.breite',10,6,16), H=zahl('sb3d.block.hoehe',20,10,26), RL=zahl('sb3d.block.reihen',10,3,20), MAXT=zahl('sb3d.block.tempo',4,2,12), level=zahl('sb3d.block.level',1,1,LV.length), diffId=DIFFS[store('sb3d.diff')]?store('sb3d.diff'):'normal';
var S={mode:'idle'}, feld=[], P=null, beutel=[], dirty=false;
function leeresFeld(){ feld=[]; for(var y=0;y<H+4;y++) feld.push(new Array(B).fill(null)); }
function ziehen(){ if(!beutel.length){ beutel=NAMEN.slice(); for(var i=6;i>0;i--){ var j=Math.floor((MP.an?mpZ:Math.random)()*(i+1)), t=beutel[i]; beutel[i]=beutel[j]; beutel[j]=t; } } return beutel.pop(); }
function passt(k,r,x,y){ return TEILE[k].r[r].every(function(q){ var a=x+q[0], b=y+q[1]; return a>=0&&a<B&&b>=0&&(b>=H+4||!feld[b][a]); }); }
// Sekunden je Reihe. Das letzte Level erreicht höchstens MAXT Reihen pro Sekunde, die Level davor steigern sich gleichmäßig dorthin
function tempo(){ var d=DIFFS[diffId], ende=Math.min(1,Math.max(Math.pow(.84,LV.length-1),1/MAXT/d)); return d*Math.pow(ende,(S.level-1)/(LV.length-1)); }
function takt(){ return MP.an||S.level<6||diffId==='leicht'?0:Math.max(5,Math.round((11-(S.level-6)*.6)*B/10)); } // so viele Teile ohne geräumte Reihe, dann steigt der Boden
function neuesTeil(k){ var t=TEILE[k], u=Math.min.apply(null,t.c.map(function(q){ return q[1]; })), x=Math.floor((B-t.n)/2), y=H-2-u, i; for(i=0;i<3;i++) if(passt(k,0,x,y+i)){ P={k:k,r:0,x:x,y:y+i,fall:0,liegt:0,zug:0,dz:0,vx:x,vy:y+i+.6,rz:0}; ziel(); return true; } P=null; return false; }
function naechstes(){ var k=S.next; S.next=ziehen(); S.getauscht=false; bilder(); if(!neuesTeil(k)) ende(); else { nachholen(); if(halt.d) halt.d.t=Math.max(halt.d.t,.16); bodenAnzeige(); } }
function ziel(){ if(!P) return; var y=P.y; while(passt(P.k,P.r,P.x,y-1)) y--; P.gy=y; }
function beruehrt(){ if(P.liegt>0&&P.zug<15){ P.liegt=0; P.zug++; } } // kurzes Schieben auf dem Boden bleibt möglich
function schieb(dx){ if(!P||!passt(P.k,P.r,P.x+dx,P.y)) return false; P.x+=dx; beruehrt(); ziel(); klang('zug'); return true; }
function drehen(s){ if(!P) return; if(P.k==='O'){ klang('dreh'); return; } var n=(P.r+s+4)%4, A=(P.k==='I'?AUSI:AUS)[s>0?P.r:n], i, dx, dy; for(i=0;i<5;i++){ dx=A[i][0]*s; dy=A[i][1]*s; if(passt(P.k,n,P.x+dx,P.y+dy)){ P.x+=dx; P.y+=dy; P.r=n; P.rz+=s*Math.PI/2; beruehrt(); ziel(); klang('dreh'); return; } } }
function runter(){ if(!P) return false; if(passt(P.k,P.r,P.x,P.y-1)){ P.y--; P.fall=0; P.liegt=0; return true; } return false; }
function fallen(){ if(!P) return; var n=P.y-P.gy; punkte(n*2); spur(P,n); P.y=P.gy; P.vy=P.y; stoss=Math.min(1,.35+n/H); klang('drop'); buzz(22); festsetzen(); }
function merken(){ if(!P||S.getauscht) return; var k=P.k, h=S.hold; S.hold=k; klang('dreh'); if(h){ if(!neuesTeil(h)){ ende(); return; } } else { k=S.next; S.next=ziehen(); if(!neuesTeil(k)){ ende(); return; } } S.getauscht=true; bilder(); }
function punkte(n){ S.score+=n; }
function festsetzen(){ var t=TEILE[P.k], drin=false, p=P; t.r[p.r].forEach(function(q){ var x=p.x+q[0], y=p.y+q[1]; if(y<H) drin=true; if(y<H+4) feld[y][x]={f:t.f,o:p.vy-p.y,v:0,blitz:1}; }); P=null; S.teile++; if(!drin){ ende(); return; }
  var voll=[], y; for(y=0;y<H+4;y++) if(feld[y].every(Boolean)) voll.push(y);
  if(voll.length){ S.kombo++; S.ohne=0; S.weg={y:voll,t:0}; raeumPunkte(voll.length); } else { S.kombo=-1; S.ohne++; klang('fest'); if(takt()&&S.ohne>=takt()){ S.ohne=0; if(!steigen()) return; } if(!mpSteigen()) return; naechstes(); } anzeige(); }
function raeumPunkte(n){ if(MP.an) mpAngriff(MP.ich,n,S.kombo); var p=[0,100,300,500,800][n]*S.level, k=S.kombo>0?50*S.kombo*S.level:0; punkte(p+k); ruf(['','REIHE','DOPPELT','DREIFACH','VIERER!'][n],'+'+tausend(p+k)+(k?' · Serie ×'+(S.kombo+1):'')); klang('weg',n); buzz(n>3?[30,40,60]:30); stoss=Math.max(stoss,.2*n); glut=n/4; }
function geraeumt(){ var w=S.weg; S.weg=null; w.y.slice().reverse().forEach(function(y){ feld.splice(y,1); feld.push(new Array(B).fill(null)); for(var r=y;r<H+4;r++) feld[r].forEach(function(z){ if(z){ z.o+=1; } }); });
  S.reihen+=w.y.length; S.imLevel+=w.y.length; if(S.imLevel>=RL&&S.mode==='playing'){ if(S.level<LV.length){ S.imLevel-=RL; S.level++; if(!MP.an){ level=S.level; store('sb3d.block.level',level); } klang('level'); ruf('LEVEL '+S.level,LV[S.level-1][0]); thema(false); zeigWahl(); if(S.level===6&&takt()) hinweis('Räume regelmäßig Reihen, sonst steigt der Boden.',3200); } else if(!S.fertig){ S.fertig=true; klang('level'); ruf('ALLE LEVEL!','Weiter ohne Ende'); } } naechstes(); anzeige(); }
function steigen(l){ var oben=feld.pop(), loch=l===undefined?Math.floor(Math.random()*B):l, z=[], x; for(x=0;x<B;x++) z.push(x===loch?null:{f:GRAU,o:0,v:0,blitz:.5}); feld.unshift(z); feld.forEach(function(r){ r.forEach(function(c){ if(c){ c.o-=1; c.v=0; } }); }); klang('boden'); stoss=Math.max(stoss,.4); if(oben.some(Boolean)){ ende(); return false; } return true; }

/* ---- Selbstspieler für den Startbildschirm und die Prüfung ---- */
var bot=false, botR=.02, plan=null, botT=0;
function werten(k,r,x){ var y=P.y, c, i, j, h=[], F, lines=0, loch=0, hoch=0, un=0; if(!passt(k,r,x,y)) return null; while(passt(k,r,x,y-1)) y--; F=feld.map(function(z){ return z.map(Boolean); }); TEILE[k].r[r].forEach(function(q){ F[y+q[1]][x+q[0]]=true; }); F=F.filter(function(z){ if(z.every(Boolean)){ lines++; return false; } return true; });
  for(i=0;i<B;i++){ c=0; for(j=F.length-1;j>=0;j--) if(F[j][i]){ if(!c) c=j+1; } else if(c) loch++; h.push(c); hoch+=c; } for(i=1;i<B;i++) un+=Math.abs(h[i]-h[i-1]); return -.51*hoch+.76*lines-.9*loch-.18*un; }
function botTick(dt,ruck){ if(!P){ plan=null; return; } if(!plan||plan.p!==P){ var b=-1e9, r, x, w; plan={p:P,r:0,x:P.x}; for(r=0;r<4;r++) for(x=-2;x<B;x++){ w=werten(P.k,r,x); if(w!==null&&w>b){ b=w; plan.r=r; plan.x=x; } } plan.n=0; } botT-=dt; if(botT>0) return; botT=ruck; if(++plan.n>40){ fallen(); return; } if(P.r!==plan.r) drehen(1); else if(P.x!==plan.x){ if(!schieb(Math.sign(plan.x-P.x))) fallen(); } else fallen(); }

/* ---- Ton ---- */
var AC=null, haupt=null, stumm=store('sb3d.mute')==='1', musikAn=store('sb3d.block.musik')!=='aus', rausch=null, mT=0, mI=0;
function tonAn(){ try{ if(!AC){ AC=new (window.AudioContext||window.webkitAudioContext)(); haupt=AC.createGain(); haupt.gain.value=stumm?0:.9; var c=AC.createDynamicsCompressor(); haupt.connect(c); c.connect(AC.destination); rausch=AC.createBuffer(1,AC.sampleRate*.4,AC.sampleRate); var d=rausch.getChannelData(0); for(var i=0;i<d.length;i++) d[i]=Math.random()*2-1; } if(AC.state==='suspended') AC.resume(); }catch(e){ AC=null; } }
function ton(f,l,art,v,w,f2){ if(!AC||stumm) return; var t=w||AC.currentTime, o=AC.createOscillator(), g=AC.createGain(); o.type=art; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+l); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.006); g.gain.exponentialRampToValueAtTime(.0001,t+l); o.connect(g); g.connect(haupt); o.start(t); o.stop(t+l+.02); }
function zisch(l,f,v,w){ if(!AC||stumm) return; var t=w||AC.currentTime, s=AC.createBufferSource(), q=AC.createBiquadFilter(), g=AC.createGain(); s.buffer=rausch; q.type='lowpass'; q.frequency.value=f; g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.0001,t+l); s.connect(q); q.connect(g); g.connect(haupt); s.start(t); s.stop(t+l); }
function klang(k,n){ if(!AC||S.mode==='idle') return; var t=AC.currentTime; if(k==='zug') ton(320,.045,'square',.025); else if(k==='dreh') ton(430,.08,'triangle',.09,0,640); else if(k==='fest'){ ton(150,.12,'sine',.22,0,70); zisch(.05,1200,.06); } else if(k==='drop'){ ton(190,.2,'sine',.42,0,42); zisch(.12,900,.2); }
  else if(k==='weg') [0,4,7,12,16,19].slice(0,n+2).forEach(function(h,i){ ton(392*Math.pow(2,h/12),.32,'triangle',.13,t+.05+i*.055); if(n>3) ton(784*Math.pow(2,h/12),.4,'sine',.07,t+.08+i*.055); }); else if(k==='level') [0,5,9,12,17].forEach(function(h,i){ ton(523*Math.pow(2,h/12),.4,'triangle',.13,t+i*.085); }); else if(k==='boden'){ ton(70,.35,'sawtooth',.1,0,48); zisch(.3,300,.25); } else if(k==='ende') [0,-3,-7,-12].forEach(function(h,i){ ton(330*Math.pow(2,h/12),.5,'triangle',.14,t+i*.17); }); }
// Eigene Musik, im Spiel erzeugt: Fünf Stücke mit eigener Tonart, Harmonie, Begleitung und eigenem Schlagzeug. Jedes Level beginnt mit einem anderen, nach einem Durchgang (36 Takte, etwa 60 bis 85 Sekunden) folgt das nächste.
// t Grundton, m Tonleiter, A und B Akkorde (Stufen) für zwei Teile, bass: 0 Grundton, 4 Quinte, 7 Oktave, bum/tik/zz Schlagzeug je Sechzehntel, w Wellenform der Melodie, sw Swing
var MOLL=[0,2,3,5,7,8,10], DUR=[0,2,4,5,7,9,11], DOR=[0,2,3,5,7,9,10];
var LIEDER=[
  {t:57,m:MOLL,A:[0,5,2,6],B:[3,0,4,4],bass:'0...0...7...0...',bum:'x.......x.......',tik:'....x.......x...',zz:'..x...x...x...x.',w:'triangle',sw:0},
  {t:60,m:DUR, A:[0,4,5,3],B:[3,4,2,5],bass:'0..0..4.0..0..7.',bum:'x..x....x..x....',tik:'....x.......x..x',zz:'x.x.x.x.x.x.x.x.',w:'square',sw:0},
  {t:62,m:DOR, A:[0,3,0,6],B:[2,3,5,6],bass:'0.0...7.0.4...7.',bum:'x.....x...x.....',tik:'....x..x....x...',zz:'..x...x...x..xx.',w:'triangle',sw:.22},
  {t:55,m:DUR, A:[0,5,3,4],B:[1,4,0,5],bass:'0.....0.4.....7.',bum:'x.........x.....',tik:'........x.......',zz:'x..x..x.x..x..x.',w:'sine',sw:0},
  {t:64,m:MOLL,A:[0,6,5,6],B:[5,6,0,2],bass:'0.7.0.7.0.7.0.7.',bum:'x...x...x...x...',tik:'....x.......x...',zz:'..x...x...x...x.',w:'square',sw:0}];
// Teile eines Durchgangs: Takte, Akkordfolge, a Begleitfigur, l Melodie, d Schlagzeug (1 leise, 2 voll), f liegende Akkorde
var ABLAUF=[{n:4,k:'A',a:1,l:0,d:1},{n:8,k:'A',a:1,l:1,d:2},{n:8,k:'B',a:1,l:1,d:2,f:1},{n:4,k:'A',a:0,l:1,d:0,f:1},{n:4,k:'B',a:1,l:0,d:1},{n:8,k:'A',a:1,l:1,d:2,f:1}];
var FIGUREN=[[0,2,4,2,7,4,2,4],[0,4,7,4,9,7,4,2],[7,4,2,4,0,2,4,7],[0,-1,4,7,-1,4,2,-1],[4,-1,7,4,-1,2,4,-1]], RHYTHMEN=[[0,3,6,8,12],[0,4,6,8,14],[0,2,4,8,11],[0,6,8,10,12],[2,4,6,8,12],[0,3,6,10]];
var lied=null, teilNr=0, teilT=0, liedNr=0, liedLv=0, akk=0, figur=0, melodie=[], bpm=0;
function wahl(n){ return Math.floor(Math.random()*n); }
function note(d,o){ return 440*Math.pow(2,(lied.t+lied.m[((d%7)+7)%7]+12*(Math.floor(d/7)+(o||0))-69)/12); }
// Melodie für einen Teil: Motiv, Antwort, Motiv, Schluss. Auf den Schlägen Akkordtöne, dazwischen kleine Schritte, damit es immer passt
function dichten(n,folge){ var a={r:RHYTHMEN[wahl(6)],z:[]}, b={r:RHYTHMEN[wahl(6)],z:[]}, p=7+wahl(4), aus=[], i; [a,b].forEach(function(q){ q.r.forEach(function(){ q.z.push([-2,-1,-1,1,1,2][wahl(6)]); }); });
  for(i=0;i<n;i++){ var q=i%2?b:a, ende=i%4===3, takt=new Array(16).fill(null), g=folge[i%4]; if(i%4===0) p=clamp(p,7,11);
    q.r.forEach(function(s,x){ if(ende&&x>2) return; p+=q.z[x]; if(p>14) p-=3; if(p<5) p+=3; if(s%4===0||(ende&&x===2)){ var best=p, w=9; for(var c=p-2;c<=p+2;c++){ var e=(((c-g)%7)+7)%7; if((e===0||e===2||e===4)&&Math.abs(c-p)<w){ w=Math.abs(c-p); best=c; } } p=best; } takt[s]={d:p,l:ende&&x===2?.9:.3}; }); aus.push(takt); }
  return aus; }
function neuerTeil(){ var f=figur, p=ABLAUF[teilNr]; while(f===figur) f=wahl(FIGUREN.length); figur=f; melodie=p.l?dichten(p.n,lied[p.k]):[]; teilT=0; }
function musikSchritt(w){ var s=mI%16, T, x, d;
  if(s===0){ if(!lied||mI===0||liedLv!==S.level){ liedLv=S.level; liedNr=(S.level-1)%LIEDER.length; lied=LIEDER[liedNr]; teilNr=mI===0?0:1; neuerTeil(); } else if(++teilT>=ABLAUF[teilNr].n){ teilNr=(teilNr+1)%ABLAUF.length; if(!teilNr){ liedNr=(liedNr+1)%LIEDER.length; lied=LIEDER[liedNr]; } neuerTeil(); } bpm=98+S.level*4; }
  T=ABLAUF[teilNr]; akk=lied[T.k][teilT%4]; if(s%2) w+=lied.sw*60/bpm/4; var fuell=T.d===2&&teilT===T.n-1&&s>=12;
  if(s===0&&T.f) [0,2,4].forEach(function(q){ ton(note(akk+q),60/bpm*3.8,'triangle',.022,w); });
  x=lied.bass[s]; if(x!=='.'&&(T.d||s%8===0)) ton(note(akk+ +x,lied.t<60?-1:-2),T.d?.2:.5,'triangle',.11,w);
  if(T.a&&s%2===0){ d=FIGUREN[figur][(s>>1)%8]; if(d>=0) ton(note(akk+d),.17,'sine',T.l?.026:.036,w); }
  if(T.l&&(x=melodie[teilT][s])) ton(note(x.d),x.l,lied.w,lied.w==='square'?.016:lied.w==='sine'?.05:.045,w);
  if(T.d){ if(lied.bum[s]==='x') ton(120,.13,'sine',T.d===2?.1:.065,w,45); if(T.d===2&&lied.tik[s]==='x') zisch(.08,2600,.03,w); if(lied.zz[s]==='x') zisch(.03,7000,.018,w); if(fuell) zisch(.06,1500+s*250,.03,w); }
  mI++; return 60/bpm/4; }
function musik(){ if(!AC||stumm||!musikAn||S.mode!=='playing') { mT=0; return; } var t=AC.currentTime; if(mT<t) mT=t+.05; while(mT<t+.18) mT+=musikSchritt(mT); }

/* ---- 3D-Bild ---- */
var R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'}), szene=new T.Scene(), cam=new T.PerspectiveCamera(3,1,1,4000), pr=Math.min(window.devicePixelRatio||1,2), bw=0, bh=0; R.setPixelRatio(pr); R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.12; $('game3d').appendChild(R.domElement);
R.domElement.addEventListener('webglcontextlost',function(e){ e.preventDefault(); if(S.mode==='playing') pause(); });
function lin(h){ return new T.Color(h).convertSRGBToLinear(); }
// Abgerundeter Würfel
function wuerfel(g,r,n){ var o=new T.BoxGeometry(1,1,1,n,n,n), p=o.attributes.position, m=o.attributes.normal, v=new T.Vector3(), i=new T.Vector3(), e=.5-r, j; for(j=0;j<p.count;j++){ v.fromBufferAttribute(p,j); i.set(clamp(v.x,-e,e),clamp(v.y,-e,e),clamp(v.z,-e,e)); v.sub(i).normalize(); m.setXYZ(j,v.x,v.y,v.z); v.multiplyScalar(r).add(i).multiplyScalar(g); p.setXYZ(j,v.x,v.y,v.z); } return o; }
var kachel=(function(){ var c=document.createElement('canvas'), x, g; c.width=c.height=128; x=c.getContext('2d'); x.fillStyle='#e6e6e6'; x.fillRect(0,0,128,128); g=x.createLinearGradient(0,20,0,108); g.addColorStop(0,'#fff'); g.addColorStop(1,'#cfcfcf'); x.fillStyle=g; x.strokeStyle='rgba(0,0,0,.2)'; x.lineWidth=3; x.beginPath(); x.moveTo(38,24); x.arcTo(104,24,104,104,14); x.arcTo(104,104,24,104,14); x.arcTo(24,104,24,24,14); x.arcTo(24,24,104,24,14); x.fill(); x.stroke(); var t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; t.anisotropy=4; return t; })();
// Spiegelumgebung: heller Himmel mit zwei Lichtflächen, einmal berechnet
var umwelt=(function(){ var s=new T.Scene(), k=new T.Mesh(new T.SphereGeometry(50,16,12),new T.MeshBasicMaterial({color:0x51607c,side:T.BackSide})), a=new T.Mesh(new T.PlaneGeometry(40,18),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})), b=a.clone(); a.position.set(-14,30,24); a.lookAt(0,0,0); b.material=new T.MeshBasicMaterial({color:0xbfd8ff,side:T.DoubleSide}); b.position.set(30,4,20); b.lookAt(0,0,0); s.add(k,a,b); var p=new T.PMREMGenerator(R), t=p.fromScene(s,.03).texture; p.dispose(); return t; })();
szene.environment=umwelt;
var sonne=new T.DirectionalLight(0xffffff,1.5), fuell=new T.HemisphereLight(0xffffff,0x5a5f80,.55), innen=new T.PointLight(0xffffff,0,26,1.6); sonne.castShadow=true; sonne.shadow.mapSize.set(1024,1024); sonne.shadow.bias=-.0006; sonne.shadow.normalBias=.03; szene.add(sonne,sonne.target,fuell,innen);
var blockG=wuerfel(.965,.13,5), blockM=new T.MeshStandardMaterial({map:kachel,roughness:.3,metalness:.04,envMapIntensity:.85}), MAXB=16*30, steine=new T.InstancedMesh(blockG,blockM,MAXB), aktiv=new T.InstancedMesh(blockG,blockM.clone(),4), teil=new T.Group(); steine.castShadow=steine.receiveShadow=aktiv.castShadow=true; steine.frustumCulled=aktiv.frustumCulled=false; /* Farben vor dem ersten Bild anlegen, sonst übersetzt three r128 den Shader ohne sie und alles bleibt weiß */ steine.setColorAt(0,new T.Color(1,1,1)); aktiv.setColorAt(0,new T.Color(1,1,1)); aktiv.material.emissive=new T.Color(0xffffff); aktiv.material.emissiveIntensity=.05; teil.add(aktiv); szene.add(steine,teil);
// Landepunkt: Umriss und zarte Füllung
var geist=new T.Group(), geistF=new T.MeshBasicMaterial({transparent:true,opacity:.2,depthWrite:false}), geistL=new T.LineBasicMaterial({transparent:true,opacity:.95}), gG=new T.BoxGeometry(.92,.92,.92), gE=new T.EdgesGeometry(gG), gi; for(gi=0;gi<4;gi++){ var gq=new T.Group(); gq.add(new T.Mesh(gG,geistF),new T.LineSegments(gE,geistL)); geist.add(gq); } szene.add(geist);
// Splitter beim Räumen
var NS=MOBIL?200:320, splitter=new T.InstancedMesh(wuerfel(1,.16,2),new T.MeshStandardMaterial({roughness:.35,envMapIntensity:.8}),NS), sp=[], si=0; splitter.frustumCulled=false; splitter.setColorAt(0,new T.Color(1,1,1)); for(gi=0;gi<NS;gi++) sp.push({l:0,p:new T.Vector3(),v:new T.Vector3(),r:new T.Euler(),w:new T.Vector3(),s:0}); szene.add(splitter);
function splittern(x,y,f,k){ var n=Math.max(1,Math.round((RUHIG?1:k)*(MOBIL?3:5))); for(var i=0;i<n;i++){ var q=sp[si=(si+1)%NS]; q.l=q.m=.7+Math.random()*.6; q.p.set(x+Math.random()-.5,y+Math.random()-.5,.4*Math.random()); q.v.set((Math.random()-.5)*9,2+Math.random()*7,5+Math.random()*9); q.w.set(Math.random()*9,Math.random()*9,Math.random()*9); q.s=.16+Math.random()*.24; splitter.setColorAt(si,lin(f)); } splitter.instanceColor.needsUpdate=true; }
splittern(0,0,0xffffff,1); sp.forEach(function(q){ q.l=0; });
// Lichtspur beim Drop
var streif=[]; for(gi=0;gi<4;gi++){ var sm=new T.Mesh(new T.PlaneGeometry(.9,1),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})); sm.visible=false; streif.push(sm); szene.add(sm); }
function spur(p,n){ var sp2={}; if(n<2) return; TEILE[p.k].r[p.r].forEach(function(q){ sp2[q[0]]=Math.max(sp2[q[0]]===undefined?-9:sp2[q[0]],q[1]); }); streif.forEach(function(m){ m.visible=false; }); Object.keys(sp2).forEach(function(x,i){ var m=streif[i], o=p.gy+sp2[x]+1; m.visible=true; m.scale.y=n; m.position.set(p.x+ +x+.5,o+n/2,.35); m.material.color.copy(lin(TEILE[p.k].f)); m.material.opacity=.55; }); }

// Himmel mit wandernden Lichtern, dazu schwebende Riesenteile
var himmel=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:lin(LV[0][1])},b:{value:lin(LV[0][2])},g:{value:lin(LV[0][3])},t:{value:0},q:{value:1},k:{value:0}},vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.0,1.0); }',
  fragmentShader:'varying vec2 v; uniform vec3 a,b,g; uniform float t,q,k; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } void main(){ vec2 p=v; float y=smoothstep(0.0,1.0,1.0-p.y+0.06*sin(p.x*3.0+t*0.13)); vec3 c=mix(a,b,y*y); vec2 e=(p-vec2(0.5+0.32*sin(t*0.07),0.36+0.1*cos(t*0.09)))*vec2(q,1.0); c+=g*0.30*exp(-dot(e,e)*7.0)*(1.0+k); e=(p-vec2(0.5-0.4*cos(t*0.05),0.72))*vec2(q,1.0); c+=b*0.30*exp(-dot(e,e)*9.0); vec2 s=p*vec2(q,1.0)*26.0, f=floor(s); float z=h(f); vec2 o=fract(s)-0.5-0.3*vec2(h(f+3.0)-0.5,h(f+7.0)-0.5); c+=g*step(0.88,z)*smoothstep(0.07,0.0,length(o))*(0.35+0.35*sin(t*(0.5+z)+z*40.0)); c*=1.0-0.35*dot(p-0.5,p-0.5)*2.0; gl_FragColor=vec4(pow(c,vec3(0.4545))+(h(p*917.0)-0.5)/200.0,1.0); }'}));
himmel.frustumCulled=false; himmel.renderOrder=-10; szene.add(himmel);
var NR=9, riesen=new T.InstancedMesh(wuerfel(1,.1,3),new T.MeshStandardMaterial({roughness:.55,transparent:true,opacity:.42,envMapIntensity:.5}),NR*4), rs=[]; riesen.frustumCulled=false; for(gi=0;gi<NR;gi++) rs.push({k:NAMEN[gi%7],x:(gi%2?1:-1)*(.25+Math.random()*.9),y:Math.random(),z:-14-Math.random()*22,r:new T.Euler(Math.random()*6,Math.random()*6,Math.random()*6),w:(Math.random()-.5)*.3,s:1.1+Math.random()*1.5,v:.012+Math.random()*.02}); szene.add(riesen);
rs.forEach(function(q,i){ for(var j=0;j<4;j++) riesen.setColorAt(i*4+j,lin(TEILE[q.k].f)); });

// Schacht: Rückwand mit Raster, Seiten, Boden
var schacht=null, rahmenM=new T.MeshStandardMaterial({color:0xffffff,roughness:.25,metalness:.35,emissive:0xffffff,emissiveIntensity:.12});
function schachtBauen(){ if(schacht){ szene.remove(schacht); schacht.traverse(function(o){ if(o.geometry) o.geometry.dispose(); }); schacht.userData.t.dispose(); schacht.userData.m.dispose(); } schacht=new T.Group();
  var px=Math.max(24,Math.min(48,Math.floor(1024/Math.max(B,H)))), c=document.createElement('canvas'), x, i, j; c.width=B*px; c.height=H*px; x=c.getContext('2d'); x.fillStyle='rgba(5,14,30,.86)'; x.fillRect(0,0,c.width,c.height); for(i=0;i<B;i++) for(j=0;j<H;j++){ x.fillStyle=(i+j)%2?'rgba(150,190,240,.055)':'rgba(150,190,240,.10)'; x.fillRect(i*px+1,j*px+1,px-2,px-2); }
  var t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; t.anisotropy=4; var m=new T.MeshStandardMaterial({map:t,transparent:true,roughness:.75,envMapIntensity:.25}), w=new T.Mesh(new T.PlaneGeometry(B,H),m); w.position.set(B/2,H/2,-.52); w.receiveShadow=true; schacht.add(w); schacht.userData={t:t,m:m};
  function balken(bx,by,bz,x,y,z){ var q=new T.Mesh(new T.BoxGeometry(bx,by,bz),rahmenM); q.position.set(x,y,z); q.receiveShadow=true; schacht.add(q); } balken(.18,H+.18,1.1,-.1,H/2-.09,0); balken(.18,H+.18,1.1,B+.1,H/2-.09,0); balken(B+.38,.18,1.1,B/2,-.1,0); szene.add(schacht);
  sonne.position.set(B/2-B*.35,H*.72+4,16+H*.25); sonne.target.position.set(B/2,H*.46,0); var sc=sonne.shadow.camera, g=Math.max(B,H)*.62+2; sc.left=sc.bottom=-g; sc.right=sc.top=g; sc.near=1; sc.far=70; sc.updateProjectionMatrix(); innen.position.set(B/2,H/2,5); }

var farbe={a:lin(LV[0][1]),b:lin(LV[0][2]),g:lin(LV[0][3])};
function thema(sofort){ var l=LV[(S.mode==='playing'||S.mode==='paused'?S.level:level)-1]; farbe={a:lin(l[1]),b:lin(l[2]),g:lin(l[3])}; if(sofort){ var u=himmel.material.uniforms; u.a.value.copy(farbe.a); u.b.value.copy(farbe.b); u.g.value.copy(farbe.g); rahmenM.color.copy(farbe.g); rahmenM.emissive.copy(farbe.g); } }

// Kamera so weit weg, dass der Schacht genau in die freie Fläche passt
// Winziger Öffnungswinkel und gerader Blick: das Feld steht flach und rechtwinklig, ohne Fluchtpunkt
var ENG=Math.tan(1.5*Math.PI/180), frei={x:0,y:0,w:100,h:100}, abst=40, mitte=new T.Vector3(), ecke=new T.Vector3(), stoss=0, glut=0;
function richten(wx,wy,d){ mitte.set(B/2,H/2,0); cam.position.set(mitte.x+Math.sin(wx)*Math.cos(wy)*d,mitte.y+Math.sin(wy)*d,Math.cos(wx)*Math.cos(wy)*d); cam.lookAt(mitte); cam.updateMatrixWorld(); }
function grenzen(){ var a=1e9,b=-1e9,c=1e9,d=-1e9; for(var i=0;i<8;i++){ ecke.set(i&1?B+.22:-.22,i&2?H+.05:-.22,i&4?.55:-.52).project(cam); var x=(ecke.x*.5+.5)*bw, y=(.5-ecke.y*.5)*bh; a=Math.min(a,x); b=Math.max(b,x); c=Math.min(c,y); d=Math.max(d,y); } return [a,b,c,d]; }
function einpassen(){ if(!bw) return; cam.aspect=bw/bh; cam.clearViewOffset(); cam.updateProjectionMatrix(); var u=40, o=4000, i, g; for(i=0;i<26;i++){ var m=(u+o)/2; richten(0,0,m); g=grenzen(); if(g[1]-g[0]<=frei.w&&g[3]-g[2]<=frei.h) o=m; else u=m; } abst=o; richten(0,0,abst); g=grenzen(); cam.setViewOffset(bw,bh,(g[0]+g[1])/2-(frei.x+frei.w/2),(g[2]+g[3])/2-(frei.y+frei.h/2),bw,bh); cam.near=Math.max(1,abst-60); cam.far=abst+60; cam.updateProjectionMatrix(); himmel.material.uniforms.q.value=bw/bh; }

var D=new T.Object3D(), fC=new T.Color(), weiss=new T.Color(1,1,1);
function malen(dt){ var n=0, y, x, z, i, t=himmel.material.uniforms, k=Math.min(1,dt*2.2); t.t.value+=dt; t.a.value.lerp(farbe.a,k); t.b.value.lerp(farbe.b,k); t.g.value.lerp(farbe.g,k); rahmenM.color.lerp(farbe.g,k); rahmenM.emissive.copy(rahmenM.color); glut=Math.max(0,glut-dt*1.4); t.k.value=glut*2.5; rahmenM.emissiveIntensity=.12+glut*1.4; innen.intensity=glut*2.2;
  for(y=0;y<H+4;y++) for(x=0;x<B;x++){ z=feld[y][x]; if(!z) continue; if(z.o>0){ z.v+=70*dt; z.o=Math.max(0,z.o-z.v*dt); if(!z.o) z.v=0; } else if(z.o<0) z.o=Math.min(0,z.o+dt*6); z.blitz=Math.max(0,z.blitz-dt*4.5); var s=1; fC.copy(lin(z.f)); if(S.weg&&S.weg.y.indexOf(y)>=0){ var a=clamp(S.weg.t/WEG*1.5-Math.abs(x+.5-B/2)/B,0,1); s=1-a*a; fC.lerp(weiss,Math.min(1,.4+a)); } else if(z.blitz>0) fC.lerp(weiss,z.blitz*.4); if(S.mode==='over'&&S.grau>y) { var gr=(fC.r+fC.g+fC.b)/3*.5; fC.setRGB(gr,gr,gr*1.15); } if(y>=H&&S.mode!=='over') { /* über dem Rand noch sichtbar */ } D.position.set(x+.5,y+.5+z.o,0); D.rotation.set(0,0,0); D.scale.setScalar(Math.max(.001,s)); D.updateMatrix(); steine.setMatrixAt(n,D.matrix); steine.setColorAt(n,fC); n++; }
  steine.count=n; steine.instanceMatrix.needsUpdate=true; if(steine.instanceColor) steine.instanceColor.needsUpdate=true;
  teil.visible=geist.visible=!!P; if(P){ var e=Math.min(1,dt*28), q=TEILE[P.k], c=lin(q.f), m=q.n/2; P.vx+=(P.x-P.vx)*e; P.vy+=(P.y-P.vy)*Math.min(1,dt*(P.vy-P.y>2?34:22)); P.rz*=Math.max(0,1-dt*20); teil.position.set(P.vx+m,P.vy+m,0); teil.rotation.z=P.rz; q.r[P.r].forEach(function(w,i){ D.position.set(w[0]+.5-m,w[1]+.5-m,0); D.rotation.set(0,0,0); D.scale.setScalar(1); D.updateMatrix(); aktiv.setMatrixAt(i,D.matrix); aktiv.setColorAt(i,c); geist.children[i].position.set(P.x+w[0]+.5,P.gy+w[1]+.5,0); }); aktiv.instanceMatrix.needsUpdate=true; aktiv.instanceColor.needsUpdate=true; aktiv.material.emissive.copy(c); aktiv.material.emissiveIntensity=.12+(P.liegt>0?.25*Math.abs(Math.sin(P.liegt*14)):0); geistF.color.copy(c); geistL.color.copy(c).lerp(weiss,.55); geist.visible=geistAn&&P.y>P.gy; }
  for(i=0;i<NS;i++){ var f=sp[i]; if(f.l>0){ f.l-=dt; f.v.y-=22*dt; f.p.addScaledVector(f.v,dt); f.r.x+=f.w.x*dt; f.r.y+=f.w.y*dt; D.position.copy(f.p); D.rotation.copy(f.r); D.scale.setScalar(f.s*Math.min(1,f.l/f.m*2.5)+.0001); } else { D.position.set(0,-999,0); D.scale.setScalar(.0001); } D.updateMatrix(); splitter.setMatrixAt(i,D.matrix); } splitter.instanceMatrix.needsUpdate=true;
  streif.forEach(function(m){ if(m.visible){ m.material.opacity-=dt*2.6; if(m.material.opacity<=0) m.visible=false; } });
  riesen.visible=S.mode==='idle'; if(riesen.visible){ var br=abst*ENG*2*bw/bh+6; rs.forEach(function(r,i){ r.y+=r.v*dt; if(r.y>1.25) r.y=-.25; r.r.x+=r.w*dt; r.r.y+=r.w*.8*dt; D.position.set(B/2+r.x*br,(r.y-.5)*abst*ENG*4.4+H/2,r.z); D.rotation.copy(r.r); D.scale.setScalar(r.s); D.updateMatrix(); var g=D.matrix.clone(), l=new T.Matrix4(), w=TEILE[r.k]; w.c.forEach(function(v,j){ l.makeTranslation(v[0]-w.n/2+.5,v[1]-1,0); riesen.setMatrixAt(i*4+j,l.premultiply(g)); }); }); riesen.instanceMatrix.needsUpdate=true; }
  stoss=Math.max(0,stoss-dt*4.5); richten(0,0,abst); if(stoss&&!RUHIG){ cam.position.y+=Math.sin(stoss*9)*stoss*.35; } }

// Vorschaubilder der sieben Teile, einmal mit eigenem kleinen Renderer erzeugt
var BILD={}; (function(){ try{ var r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true}), s=new T.Scene(), c=new T.PerspectiveCamera(24,4/3,1,60), l=new T.DirectionalLight(0xffffff,1.7), g=wuerfel(.96,.13,4); r.setSize(240,180,false); r.outputEncoding=T.sRGBEncoding; r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=1.25; l.position.set(-3,6,8); s.add(l,new T.HemisphereLight(0xffffff,0x707a9a,.95)); c.position.set(0,0,10.4); c.lookAt(0,0,0);
  NAMEN.forEach(function(k){ var t=TEILE[k], q=new T.Group(), xs=t.c.map(function(v){ return v[0]; }), ys=t.c.map(function(v){ return v[1]; }), mx=(Math.max.apply(0,xs)+Math.min.apply(0,xs))/2, my=(Math.max.apply(0,ys)+Math.min.apply(0,ys))/2, m=new T.MeshStandardMaterial({color:lin(t.f),map:kachel.clone(),roughness:.35}); m.map.needsUpdate=true; t.c.forEach(function(v){ var b=new T.Mesh(g,m); b.position.set(v[0]-mx,v[1]-my,0); q.add(b); }); s.add(q); r.render(s,c); BILD[k]=r.domElement.toDataURL(); s.remove(q); m.map.dispose(); m.dispose(); }); r.dispose(); r.forceContextLoss(); }catch(e){ NAMEN.forEach(function(k){ BILD[k]=''; }); } })();

/* ---- Anzeige und Layout ---- */
function bilder(){ if(S.mode==='idle') return; var v=$('vorBild'), m=$('merkBild'); if(v._k!==S.next){ v._k=S.next; v.src=BILD[S.next]; v.alt='Teil '+S.next; } m.hidden=!S.hold; if(S.hold&&m._k!==S.hold){ m._k=S.hold; m.src=BILD[S.hold]; m.alt='Gemerkt: Teil '+S.hold; } $('btnMerken').classList.toggle('aus',!!S.getauscht); }
var alt={}; function setz(id,t){ if(alt[id]!==t){ alt[id]=t; $(id).textContent=t; } }
function anzeige(){ if(S.mode==='idle') return; setz('hLevel',String(S.level)); setz('hPunkte',tausend(S.score)); setz('hReihen',S.fertig?String(S.reihen):S.imLevel+'/'+RL); $('hBalken').style.transform='scaleX('+(S.fertig?1:Math.min(1,S.imLevel/RL)).toFixed(3)+')'; }
function bodenAnzeige(){ if(MP.an){ $('hSteigt').hidden=!S.muell; if(S.muell) setz('hBoden','+'+S.muell+(S.muell===1?' Reihe':' Reihen')); return; } var t=takt(), r=t-S.ohne; $('hSteigt').hidden=!(t&&r<=3); if(t&&r<=3) setz('hBoden','steigt in '+r); }
var ruT=0, hiT=0; function ruf(a,b){ if(S.mode==='idle') return; var e=$('toast'); e.textContent=a; if(b){ var s=document.createElement('small'); s.textContent=b; e.appendChild(s); } e.classList.add('show'); clearTimeout(ruT); ruT=setTimeout(function(){ e.classList.remove('show'); },900); }
function hinweis(t,ms){ var e=$('hint'); e.textContent=t; e.classList.add('show'); clearTimeout(hiT); hiT=setTimeout(function(){ e.classList.remove('show'); },ms||2600); }
var vollfeld=store('sb3d.block.feld3')!=='frei'; // Standard: Feld über den ganzen Schirm, die Tasten liegen durchsichtig darauf. Wahlweise endet es über den Tasten
var touch=MOBIL, tausch=store('sb3d.block.dreh')==='links';
if(touch) shell.classList.add('daumen');
function pos(e,x,y,w,h){ var s=e.style; s.left=Math.round(x)+'px'; s.top=Math.round(y)+'px'; if(w) s.width=Math.round(w)+'px'; if(h) s.height=Math.round(h)+'px'; }
// Höhe der Steuerung über dem unteren Rand: verschoben (je Format gespeichert, in Tausendsteln der Bildhöhe) oder mittig im unteren Drittel.
// Endet das Feld über den Tasten, bleiben sie ohne eigene Wahl ganz unten, sonst würde das Feld unnötig klein
var M=null; // Maße der letzten Anordnung, damit tasten() beim Verschieben ohne neues Einpassen auskommt
function tastenKey(q){ return 'sb3d.block.tasten.'+(q?'quer':'hoch'); }
function tastenHoehe(q,HH,ih,kh){ var v=zahl(tastenKey(q),-1,0,1000), o=v>=0?v*HH/1000:q||vollfeld?Math.max(0,(HH/3-kh)/2-10):0; return q||vollfeld?o:Math.min(o,ih*.25); }
function layout(){ var r=shell.getBoundingClientRect(), W=r.width, HH=r.height, c=getComputedStyle($('rand')), st=parseFloat(c.paddingTop)||0, sr=parseFloat(c.paddingRight)||0, sb=parseFloat(c.paddingBottom)||0, sl=parseFloat(c.paddingLeft)||0; if(!W||!HH) return; bw=W; bh=HH; R.setSize(W,HH,false);
  var iw=W-sl-sr, ih=HH-st-sb, quer=iw>ih*1.05, menue=S.mode==='idle', bs=touch?Math.min(58,quer?iw*.09:iw*.165):0, d=touch?Math.min(168,quer?iw*.34-bs-36:(iw-bs-42)/2):0, zh=Math.min(76,d*.52), kh=touch?Math.max(2*bs+8,zh+50):0, ve=$('vor'), sd=$('stand'), me=$('btnMerken'), pa=$('btnPauseGame'), vb=iw<330?56:112, hoch=d?tastenHoehe(quer,HH,ih,kh):0, f;
  if(menue){ f=quer?{x:sl+iw*.34,y:st+14,w:iw*.27,h:ih-28}:{x:sl+16,y:st+ih*.24,w:iw-32,h:ih*.42}; if(quer&&HH>560) f={x:sl+iw*.52,y:st+24,w:iw*.42,h:ih-48}; }
  else if(quer){ var sp1=touch?d+bs+34:Math.min(260,iw*.28); f={x:sl+sp1,y:st+2,w:iw-2*sp1,h:ih-4}; }
  else { var y0=st+50+(MP.an?76:0), y1=st+ih-(vollfeld?3:touch?kh+20+hoch:76); f={x:sl+2,y:y0,w:iw-4,h:y1-y0}; }
  frei=f; shell.classList.toggle('oben',!quer); shell.classList.toggle('auf',!quer&&vollfeld); shell.classList.toggle('quer',quer); einpassen(); if(menue) return;
  // Kanten des Schachts, damit die Anzeigen dicht daneben sitzen
  var g=grenzen(), li=g[0], re=g[1];
  if(quer){ var brV=Math.min(118,Math.max(92,ih*.3)); if(touch){ pos(sd,sl+10,st+8); sd.style.maxWidth=(li-sl-18)+'px'; pos(ve,W-sr-60-brV,st+6,brV); if(ve.offsetHeight+kh+22>ih) pos(ve,re+8,st+6,Math.min(brV,W-sr-54-re-8)); }
    else { pos(sd,Math.max(sl+10,li-170),st+20); sd.style.maxWidth='158px'; pos(ve,re+16,st+20,150); } sd.style.width=touch?'':'150px'; }
  else { pos(ve,W-sr-53-vb,st+3,vb); pos(sd,sl+3,st+3); sd.style.width=''; sd.style.maxWidth=(W-sr-sl-53-vb-7)+'px'; }
  if(MP.an){ var mf=$('mpFelder'); if(quer){ var mb=ve.offsetLeft-re-16; pos(mf,mb>=89?re+8:sl+10,mb>=89?st+6:sd.offsetTop+sd.offsetHeight+6,mb>=89?mb:Math.max(89,li-sl-18)); } else pos(mf,sl+5,st+51,iw-10); }
  M={HH:HH,W:W,sl:sl,sr:sr,sb:sb,iw:iw,ih:ih,quer:quer,bs:bs,d:d,zh:zh,kh:kh,li:li,re:re,hoch:hoch,max:Math.max(0,HH-sb-10-kh-8-Math.max(sd.offsetTop+sd.offsetHeight,ve.offsetTop+ve.offsetHeight))};
  if(!quer&&!vollfeld) M.max=Math.min(M.max,ih*.25);
  tasten(); pos($('toast'),(li+re)/2,g[2]+(g[3]-g[2])*.34); pos($('hint'),(li+re)/2,g[2]+(g[3]-g[2])*.5); $('hint').style.maxWidth=quer&&d?Math.max(160,re-li+60)+'px':''; }
// Unten links verschieben, unten rechts drehen (tauschbar), dazwischen Drop und Runter, klein darüber Merken und Pause
function tasten(){ var m=M, d=m.d, bs=m.bs, zh=m.zh, quer=m.quer, me=$('btnMerken'), pa=$('btnPauseGame'), ms=d?42:quer?Math.min(66,m.ih*.2):64, mx, my, px, py;
  if(!d){ mx=quer?m.li-ms-26:m.sl+14; my=m.HH-m.sb-ms-(quer?20:6); px=quer?m.re+26:m.W-m.sr-62; py=m.HH-m.sb-(quer?68:60); }
  else { m.hoch=clamp(m.hoch,0,m.max); var u=m.HH-m.sb-10-m.hoch, x1=m.sl+10, x2=m.W-m.sr-10-d, cx=quer?(m.re+x2)/2-bs/2:m.sl+(m.iw-bs)/2;
    pos($(tausch?'pDreh':'pSchieb'),x1,u-zh,d,zh); pos($(tausch?'pSchieb':'pDreh'),x2,u-zh,d,zh);
    pos($('btnDrop'),cx,u-2*bs-8,bs,bs); pos($('btnRunter'),cx,u-bs,bs,bs); mx=x1+(d-ms)/2; px=x2+(d-ms)/2; my=py=u-zh-8-ms; }
  me.style.width=me.style.height=ms+'px'; pa.style.width=pa.style.height=d?ms+'px':'48px'; pos(me,mx,my); pos(pa,px,py); }

/* ---- Steuerung ---- */
var halt={}, warte=[], WDH=.17, FOLGE=.05; // erst nach 170 ms wiederholen, dann alle 50 ms
// Tipps, während eine Reihe verschwindet, gelten für das nächste Teil. DROP bewusst nicht
function nachholen(){ var w=warte; warte=[]; w.forEach(function(a){ if(a==='l'||a==='r') schieb(a==='l'?-1:1); else drehen(a==='ul'?-1:1); }); }
function druck(a){ if(S.mode!=='playing'||(zug&&zug.an)) return; if(a!=='drop') dropJetzt(); if(!P&&S.weg&&a!=='d'&&a!=='drop'&&warte.length<4) warte.push(a); if(a==='l'||a==='r'){ delete halt[a==='l'?'r':'l']; halt[a]={t:WDH}; schieb(a==='l'?-1:1); } else if(a==='d'){ halt.d={t:FOLGE}; if(P&&runter()){ punkte(1); klang('zug'); } } else if(a==='u'||a==='ur') drehen(1); else if(a==='ul') drehen(-1); else if(a==='drop') fallen(); }
function los(a){ delete halt[a]; }
function haltTick(dt){ ['l','r'].forEach(function(a){ var h=halt[a]; if(!h) return; h.t-=dt; while(h.t<=0){ h.t+=FOLGE; if(!schieb(a==='l'?-1:1)){ h.t=.02; break; } } }); var h=halt.d; if(h&&P){ h.t-=dt; while(h.t<=0){ h.t+=Math.min(FOLGE,tempo()); if(P&&runter()) punkte(1); else break; } if(h.t<0) h.t=0; } }
function ort(e){ var r=shell.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; }
shell.addEventListener('pointerdown',function(e){ if(e.pointerType!=='mouse'&&!touch){ touch=true; shell.classList.add('daumen'); layout(); } });
// Taste sichtbar drücken. Auch ein ganz kurzer Tipp bleibt mindestens 110 ms unten, sonst sähe man die Bewegung nicht
function taste(el,an){ clearTimeout(el._t); if(an){ el._seit=Date.now(); el.classList.add('an'); return; } var r=110-(Date.now()-(el._seit||0)); if(r<=0) el.classList.remove('an'); else el._t=setTimeout(function(){ el.classList.remove('an'); },r); }
// Tastenpaare: jede Hälfte ist ganz Taste, ohne Lücke dazwischen. Jeder Finger zählt für sich, auch wenn der vorige noch liegt.
// Beim Verschieben darf der Daumen auf die andere Seite rutschen, beim Drehen löst nur das Aufsetzen aus
var paare=[{id:'pDreh',z:['ul','ur']},{id:'pSchieb',z:['l','r'],rutscht:true}].map(function(p){
  var el=$(p.id), hz=el.querySelectorAll('span'), da=[];
  function seite(e,alt){ var m=el.offsetLeft+el.offsetWidth/2, x=ort(e)[0]-m; if(alt!==undefined&&Math.abs(x)<8) return alt; return x<0?0:1; }
  function zeig(neu){ [0,1].forEach(function(i){ var an=da.some(function(f){ return f.s===i; }); if(an?neu===i:hz[i].classList.contains('an')) taste(hz[i],an); }); }
  function weg(f){ da.splice(da.indexOf(f),1); if(p.rutscht&&!da.some(function(q){ return q.s===f.s; })){ los(p.z[f.s]); if(da.length) halt[p.z[da[da.length-1].s]]={t:WDH}; } zeig(); }
  function suche(e){ return da.filter(function(f){ return f.id===e.pointerId; })[0]; }
  el.addEventListener('pointerdown',function(e){ if(e.cancelable) e.preventDefault(); if(S.mode!=='playing') return; var f={id:e.pointerId,s:seite(e)}; da.push(f); zeig(f.s); buzz(6); druck(p.z[f.s]); });
  if(p.rutscht) window.addEventListener('pointermove',function(e){ var f=suche(e), s; if(!f) return; s=seite(e,f.s); if(s===f.s) return; los(p.z[f.s]); f.s=s; zeig(s); buzz(6); druck(p.z[s]); });
  ['pointerup','pointercancel'].forEach(function(v){ window.addEventListener(v,function(e){ var f=suche(e); if(f) weg(f); }); });
  return function(){ da=[]; zeig(); }; });
shell.addEventListener('touchmove',function(e){ if(S.mode==='playing'&&e.cancelable) e.preventDefault(); },{passive:false}); shell.addEventListener('contextmenu',function(e){ if(S.mode==='playing') e.preventDefault(); });
$('btnMerken').addEventListener('pointerdown',function(e){ e.preventDefault(); if(S.mode==='playing'&&!(zug&&zug.an)){ dropJetzt(); buzz(8); taste(this,true); taste(this,false); merken(); } });
(function(){ var b=$('btnRunter'); b.addEventListener('pointerdown',function(e){ e.preventDefault(); if(S.mode!=='playing') return; taste(b,true); buzz(6); druck('d'); }); ['pointerup','pointercancel','lostpointercapture'].forEach(function(v){ b.addEventListener(v,function(){ if(b.classList.contains('an')) taste(b,false); los('d'); }); }); })();
// Drop: Der Stein fällt beim Loslassen (oder sobald eine andere Taste kommt). Bleibt der Daumen länger liegen, fällt nichts:
// nach 0,6 s hält das Spiel an und die Tasten leuchten langsam auf, nach 2 s hängt die ganze Steuerung am Daumen und lässt sich hoch und runter schieben
var zug=null, HALT1=600, HALT2=2000;
function dropJetzt(){ if(!zug||zug.an||zug.faellt) return; zug.faellt=true; clearTimeout(zug.t); if(P&&P===zug.P) fallen(); }
function zugEnde(){ var z=zug; if(!z) return; zug=null; clearTimeout(z.t); taste($('btnDrop'),false); shell.classList.remove('laedt','umzug'); if(z.an) $('hint').classList.remove('show'); }
$('btnDrop').addEventListener('pointerdown',function(e){ e.preventDefault(); if(S.mode!=='playing'||zug) return; taste(this,true); buzz(6);
  var z=zug={id:e.pointerId,P:P,y:e.clientY,ab:e.timeStamp}; if(!M||!M.d) return;
  z.t=setTimeout(function(){ z.an=1; halt={}; warte=[]; shell.classList.add('laedt'); hinweis('Weiter halten, um die Tasten zu verschieben',HALT2);
    z.t=setTimeout(function(){ z.an=2; z.y0=z.y; z.h0=M.hoch; buzz([20,40,20]); shell.classList.remove('laedt'); shell.classList.add('umzug'); hinweis('Jetzt hoch oder runter schieben',60000); },HALT2-HALT1); },HALT1); });
window.addEventListener('pointermove',function(e){ var z=zug; if(!z||z.id!==e.pointerId) return; z.y=e.clientY; if(z.an===2){ M.hoch=clamp(z.h0+z.y0-z.y,0,M.max); tasten(); } });
['pointerup','pointercancel'].forEach(function(v){ window.addEventListener(v,function(e){ var z=zug; if(!z||z.id!==e.pointerId) return; if(v==='pointerup'&&e.timeStamp-z.ab<HALT1){ z.an=0; dropJetzt(); } // Zeit des Fingers zählt, nicht die der Uhr: ruckelt das Bild, bleibt ein Tipp ein Tipp
  var neu=z.an===2; zugEnde(); if(neu){ store(tastenKey(M.quer),Math.round(M.hoch/M.HH*1000)); if(!M.quer&&!vollfeld) layout(); hinweis('Position gespeichert',1100); } }); });
function eingabeLeer(){ zugEnde(); halt={}; warte=[]; paare.forEach(function(f){ f(); }); ['btnDrop','btnRunter'].forEach(function(i){ $(i).classList.remove('an'); }); }
var KT={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowDown:'d',KeyS:'d',ArrowUp:'u',KeyW:'u',Space:'drop'};
window.addEventListener('keydown',function(e){ var c=e.code; if(e.ctrlKey||e.metaKey||e.altKey) return; if(S.mode==='playing'){ if(KT[c]){ e.preventDefault(); if(!e.repeat) druck(KT[c]); return; } if(e.repeat) return; if(e.key==='y'||e.key==='z'||e.key==='Y'||e.key==='Z') druck('ul'); if(c==='KeyC'||c==='ShiftLeft'||c==='ShiftRight') merken(); } if(e.repeat) return; if(c==='KeyM') tonSchalter(); if(c==='KeyF') vollbild(); if(c==='KeyP'||c==='Escape'){ if(!$('settingsPanel').hidden) einst(false); else pause(); }
  var auf=e.target&&e.target.closest&&e.target.closest('button,a,input'); if(c==='Enter'&&!auf&&$('settingsPanel').hidden){ if(S.mode==='idle') losgehts(); else if(S.mode==='over') neu(); else if(S.mode==='paused') pause(); } });
window.addEventListener('keyup',function(e){ if(KT[e.code]) los(KT[e.code]); }); window.addEventListener('blur',eingabeLeer);

/* ---- Ablauf ---- */
var WEG=.34, geistAn=store('sb3d.block.geist')!=='aus', rest=0, letzteS=0;
function overlays(id){ ['startOverlay','pauseOverlay','overOverlay'].forEach(function(i){ $(i).hidden=i!==id; }); shell.classList.toggle('menu',id==='startOverlay'||id==='overOverlay'); shell.classList.toggle('game-paused',id==='pauseOverlay'); shell.classList.toggle('spielt',!id); $('btnPauseGame').hidden=!!id; }
function frisch(mode){ S={mode:mode,level:level,score:0,reihen:0,imLevel:0,teile:0,ohne:0,kombo:-1,hold:null,getauscht:false,weg:null,fertig:false,next:null}; beutel=[]; P=null; plan=null; leeresFeld(); S.next=ziehen(); schachtBauen(); thema(true); }
// Mehrspieler: Jeder hat sein eigenes Feld und dieselben Teile. Mehrere Reihen auf einmal schicken einem Gegner graue Reihen, wer übrig bleibt, gewinnt
var mpAlt=null, mpBau=false, mpZ=Math.random, mpK=[], mpFT=0, mpFarbe=['#0000'].concat(NAMEN.map(function(k){ return '#'+('00000'+TEILE[k].f.toString(16)).slice(-6); }),['#8492a6']);
var MP=Mehrspieler({ spiel:'blockdrop', titel:'Block-Drop-Duell', duell:true,
  felder:function(){ return [{id:'level',name:'Startlevel',werte:LV.map(function(l,i){ return [i+1,(i+1)+': '+l[0]]; }),wert:level},{id:'diff',name:'Tempo',werte:[['leicht','Gemütlich'],['normal','Normal'],['schwer','Sportlich'],['extrem','Extrem']],wert:diffId}]; },
  geste:function(){ tonAn(); if(!DEBUG) vollbild(true); },
  bereit:function(m){ if(!mpAlt) mpAlt=[B,H,RL,MAXT,level,diffId]; B=10; H=20; RL=10; MAXT=4; level=clamp(m.opt.level|0,1,LV.length); diffId=DIFFS[m.opt.diff]?m.opt.diff:'normal'; var a=m.seed; mpZ=function(){ a=(a+0x6D2B79F5)|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
    var f=$('mpFelder'); f.textContent=''; mpK=[]; MP.liste.forEach(function(p){ p.feld=''; if(p.ich) return; var d=document.createElement('div'), c=document.createElement('canvas'), n=document.createElement('small'); c.width=60; c.height=120; d.style.setProperty('--f',p.hex); n.textContent=p.name; d.appendChild(c); d.appendChild(MP.plakette(p)); d.appendChild(n); f.appendChild(d); mpK[p.nr]={d:d,c:c,n:n}; }); mpBau=true; neu(); mpBau=false; S.muell=0; S.druck=0; },
  los:function(){}, stand:function(){ return [S.reihen,0,0,0,0,0]; }, rangText:function(p){ var n=Math.round(p.s); return n+(n===1?' Reihe':' Reihen'); }, piep:function(n){ ton(n?440:880,n?.14:.4,'triangle',.12); },
  empfang:function(p,x){ if(!x) return; if(typeof x.f==='string'){ p.feld=x.f.slice(0,200); mpZeichne(p); } if(x.m>0&&MP.liste[x.an]) mpMuell(MP.liste[x.an],Math.min(6,x.m),p); },
  schluss:function(){ P=null; S.mode='sieg'; eingabeLeer(); $('btnPauseGame').hidden=true; $('toast').classList.remove('show'); ruf('GEWONNEN!',''); klang('level'); },
  ende:function(){ if(mpAlt){ B=mpAlt[0]; H=mpAlt[1]; RL=mpAlt[2]; MAXT=mpAlt[3]; level=mpAlt[4]; diffId=mpAlt[5]; mpAlt=null; } menue(); } });
function mpText(F){ var s='', x, y, c; for(y=0;y<20;y++) for(x=0;x<10;x++){ c=F[y][x]; s+=c?c.f===GRAU?8:1+NAMEN.findIndex(function(k){ return TEILE[k].f===c.f; }):0; } return s; }
function mpZeichne(p){ var k=mpK[p.nr], x, i; if(!k) return; x=k.c.getContext('2d'); x.clearRect(0,0,60,120); for(i=0;i<p.feld.length;i++) if(p.feld[i]!=='0'){ x.fillStyle=mpFarbe[+p.feld[i]]||'#fff'; x.fillRect(i%10*6,114-Math.floor(i/10)*6,5.4,5.4); } }
function mpAngriff(p,n,kombo){ var m=[0,0,1,2,4][n]+(kombo>1?1:0), k=p.ich?S:p.k, w=Math.min(m,k.muell||0); k.muell=(k.muell||0)-w; m-=w; if(p.ich) bodenAnzeige(); if(!m) return; var g=MP.liste.filter(function(q){ return q!==p&&q.fertig===null&&!q.raus; }), z=g[Math.floor(Math.random()*g.length)]; if(!z) return; mpMuell(z,m,p); MP.sende({m:m,an:z.nr},p); if(p.ich) hinweis('+'+m+(m===1?' Reihe':' Reihen')+' für '+z.name,1300); }
function mpMuell(z,n,von){ if(z.ich){ if(S.mode!=='playing') return; S.muell=Math.min(12,(S.muell||0)+n); bodenAnzeige(); if(von) hinweis(von.name+' schickt dir '+n+(n===1?' Reihe':' Reihen'),1500); klang('boden'); } else if(z.ki&&MP.chef&&z.k) z.k.muell=Math.min(12,(z.k.muell||0)+n); }
function mpSteigen(){ if(!MP.an) return true; var n=Math.min(4,S.muell||0), l=Math.floor(Math.random()*B); S.muell=(S.muell||0)-n; while(n-->0) if(!steigen(l)) return false; bodenAnzeige(); return true; }
function mpTick(dt){ MP.tick(dt); if(!MP.laeuft) return; var u=MP.zeit(), dr=u<150?0:1+Math.floor((u-150)/12), t; // nach zweieinhalb Minuten steigt der Boden bei allen, damit jede Runde ein Ende hat
  if(S.mode==='playing'){ if(dr>S.druck){ if(!S.druck) hinweis('Endspurt: Der Boden steigt jetzt bei allen',2600); S.druck=dr; mpMuell(MP.ich,1); } mpFT-=dt; if(mpFT<=0){ mpFT=.4; t=mpText(feld); if(t!==MP.ich.feld){ MP.ich.feld=t; MP.sende({f:t}); } } }
  if(MP.chef) MP.liste.forEach(function(p){ if(!p.ki||p.fertig!==null) return; if(!p.k){ p.k={F:[],t:1+Math.random(),muell:0,druck:dr}; for(var y=0;y<24;y++) p.k.F.push([0,0,0,0,0,0,0,0,0,0].map(function(q,x){ return +(p.feld[y*10+x]||0); })); } var k=p.k; if(dr>k.druck){ k.druck=dr; k.muell++; } k.t-=dt; if(k.t<=0){ k.t=[2.6,1.65,1.05][MP.M.st]*(.75+Math.random()*.5)/(1+u/400); mpKi(p,k); } });
  MP.liste.forEach(function(p){ var q=mpK[p.nr], r; if(!q) return; r=p.raus||p.fertig!==null; if(q.r!==r){ q.r=r; q.d.classList.toggle('raus',r); q.n.textContent=r?'raus':p.name; } }); }
function mpKi(p,k){ var a=NAMEN[Math.floor(Math.random()*7)], best=null, bw=-1e9, r, x, y, w, i, j, G, h, c, n, un, st=MP.M.st; function geht(R,x,y){ return R.every(function(q){ var X=x+q[0], Y=y+q[1]; return X>=0&&X<10&&Y>=0&&(Y>=24||!k.F[Y][X]); }); }
  for(r=0;r<4;r++) for(x=-2;x<10;x++){ var R=TEILE[a].r[r]; y=20; if(!geht(R,x,y)) continue; while(geht(R,x,y-1)) y--; G=k.F.map(function(z){ return z.slice(); }); R.forEach(function(q){ if(y+q[1]<24) G[y+q[1]][x+q[0]]=1+NAMEN.indexOf(a); }); w=0; h=[]; G.forEach(function(z){ if(z.every(Boolean)) w+=.76; }); for(i=0;i<10;i++){ c=0; for(j=23;j>=0;j--) if(G[j][i]){ if(!c) c=j+1; } else if(c) w-=.9; h.push(c); w-=.51*c; } for(i=1;i<10;i++) w-=.18*Math.abs(h[i]-h[i-1]); w+=(Math.random()-.5)*[5,2,.4][st]; if(w>bw){ bw=w; best=G; } }
  if(!best){ MP.fertig(null,p); return; } n=best.filter(function(z){ return z.every(Boolean); }).length; k.F=best.filter(function(z){ return !z.every(Boolean); }); while(k.F.length<24) k.F.push([0,0,0,0,0,0,0,0,0,0]); p.s+=n; if(n){ k.kombo=(k.kombo||0)+1; mpAngriff(p,n,k.kombo-1); } else { k.kombo=0; un=Math.min(4,k.muell); k.muell-=un; c=Math.floor(Math.random()*10); while(un-->0){ k.F.pop(); k.F.unshift([8,8,8,8,8,8,8,8,8,8].map(function(q,i){ return i===c?0:q; })); } }
  p.feld=k.F.slice(0,20).map(function(z){ return z.join(''); }).join(''); mpZeichne(p); MP.sende({f:p.feld},p); if(k.F.slice(20).some(function(z){ return z.some(Boolean); })) MP.fertig(null,p); }
function neu(){ if(MP.an&&!mpBau){ MP.neu(); return; } tonAn(); eingabeLeer(); dirty=false; rest=0; mI=0; frisch('playing'); overlays(null); $('settingsPanel').hidden=true; layout(); naechstes(); anzeige(); $('toast').classList.remove('show'); $('hint').classList.remove('show'); if(document.activeElement) document.activeElement.blur(); if(!store('sb3d.block.tipp6')){ store('sb3d.block.tipp6','1'); hinweis(touch?(tausch?'Links drehen, rechts schieben':'Links schieben, rechts drehen')+'. Drop lange halten: Tasten verschieben':'↑ drehen, ← → schieben, Leertaste: fallen lassen',4200); } else ruf('LEVEL '+S.level,LV[S.level-1][0]); }
function besteK(){ return 'sb3d.block.best.'+B+'x'+H; }
function ende(){ P=null; if(S.mode==='idle'){ frisch('idle'); naechstes(); return; } if(S.mode!=='playing') return; if(MP.an){ S.mode='over'; S.grau=0; S.gezeigt=true; rest=0; eingabeLeer(); klang('ende'); buzz([40,60,90]); $('btnPauseGame').hidden=true; MP.fertig(); return; } S.mode='over'; S.grau=0; eingabeLeer(); klang('ende'); buzz([40,60,90]); var b=zahl(besteK(),0,0,1e9), neuB=S.score>b; if(neuB) store(besteK(),S.score); $('btnPauseGame').hidden=true; rest=9.4; letzteS=-1; S.gezeigt=false; S.rekord=neuB&&b>0; S.alt=b; }
function overZeigen(){ S.gezeigt=true; $('overTitle').textContent=S.rekord?'Neuer Rekord!':'Kein Platz mehr'; $('btnStay').hidden=false; overlays('overOverlay'); $('btnAgain').focus({preventScroll:true}); }
function overTick(dt){ S.grau+=dt*H/.9; if(rest<=0) return; rest-=dt; if(!S.gezeigt&&rest<8.2) overZeigen(); var s=Math.max(0,Math.ceil(Math.min(8,rest))); if(S.gezeigt&&s!==letzteS){ letzteS=s; overText(s); } if(rest<=0) neu(); }
function overText(s){ $('overText').textContent=tausend(S.score)+' Punkte, '+S.reihen+' '+(S.reihen===1?'Reihe':'Reihen')+', Level '+S.level+(!S.rekord&&S.alt>S.score?' · Rekord '+tausend(S.alt):'')+(s?'. Weiter in '+s+' s':''); }
function pause(){ if(MP.an&&!MP.solo){ if(S.mode==='playing') MP.menue(); return; } if(S.mode==='playing'){ S.mode='paused'; eingabeLeer(); overlays('pauseOverlay'); $('pauseText').textContent='Level '+S.level+': '+LV[S.level-1][0]+' · '+tausend(S.score)+' Punkte · Raster '+B+' × '+H; } else if(S.mode==='paused'){ if(dirty){ neu(); return; } S.mode='playing'; overlays(null); layout(); tonAn(); } }
function menue(){ if(MP.an){ MP.verlassen(); return; } rest=0; dirty=false; eingabeLeer(); frisch('idle'); overlays('startOverlay'); naechstes(); layout(); zeigWahl(); }
function losgehts(){ try{ if(!DEBUG) vollbild(true); }catch(e){} neu(); }
function zeigWahl(){ var l=LV[level-1], b=zahl(besteK(),0,0,1e9); document.querySelectorAll('[data-lvname]').forEach(function(e){ e.textContent='Level '+level+': '+l[0]; }); document.querySelectorAll('[data-lvinfo]').forEach(function(e){ e.textContent='Raster '+B+' × '+H+(b?' · Rekord '+tausend(b):' · '+RL+' Reihen pro Level'); }); document.querySelectorAll('[data-lv]').forEach(function(e){ var n=level+ +e.dataset.lv; e.disabled=n<1||n>LV.length; e.style.opacity=e.disabled?.35:1; }); document.querySelectorAll('[data-diff]').forEach(function(e){ e.setAttribute('aria-pressed',String(e.dataset.diff===diffId)); });
  $('setB').value=B; $('setH').value=H; $('setR').value=RL; $('outB').textContent=B+' Felder'; $('outH').textContent=H+' Felder'; $('outR').textContent=RL; $('setT').value=MAXT; $('outT').textContent=MAXT+' Reihen/s'; $('setMerk').hidden=!dirty; $('setGeist').textContent='Landepunkt '+(geistAn?'an':'aus'); $('setMusik').textContent='Musik '+(musikAn?'an':'aus'); $('setHoehe').textContent='Tastenhöhe zurücksetzen'; $('setHand').textContent='Drehen: '+(tausch?'links':'rechts'); $('btnPauseCam').textContent=$('setCam').textContent='Feld: '+(vollfeld?'ganzer Schirm':'über den Tasten'); $('setSound').textContent=stumm?'Ton aus':'Ton an'; $('btnPauseSound').textContent=stumm?'Ton einschalten':'Ton ausschalten'; } // bildschirm.js liest den Ton an diesem Text ab
// Raster oder Level geändert: auf dem Startbildschirm sofort zeigen, in der Pause erst beim Schließen übernehmen
var neuB=B, neuH=H; function geaendert(){ if(S.mode==='paused') dirty=true; else if(S.mode==='idle'){ frisch('idle'); naechstes(); layout(); } zeigWahl(); }
function raster(b,h){ if(S.mode==='paused'){ neuB=b; neuH=h; dirty=true; $('outB').textContent=b+' Felder'; $('outH').textContent=h+' Felder'; $('setMerk').hidden=false; store('sb3d.block.breite',b); store('sb3d.block.hoehe',h); return; } B=neuB=b; H=neuH=h; store('sb3d.block.breite',b); store('sb3d.block.hoehe',h); geaendert(); }
function feldWechsel(){ vollfeld=!vollfeld; store('sb3d.block.feld3',vollfeld?'voll':'frei'); layout(); zeigWahl(); }
function tonSchalter(){ stumm=!stumm; store('sb3d.mute',stumm?'1':'0'); if(haupt) haupt.gain.value=stumm?0:.9; zeigTon(); } function zeigTon(){ $('setSound').textContent=stumm?'Ton aus':'Ton an'; $('btnPauseSound').textContent=stumm?'Ton einschalten':'Ton ausschalten'; }
var iOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1); function vollbild(nurAn){ try{ if(document.fullscreenElement){ if(!nurAn) document.exitFullscreen(); return; } if(iOS||(nurAn&&!MOBIL)) return; var p=shell.requestFullscreen&&shell.requestFullscreen(); if(p&&p.catch) p.catch(function(){}); }catch(e){} }
function einst(an){ var p=$('settingsPanel'); if(an){ neuB=B; neuH=H; zeigWahl(); p.hidden=false; p.scrollTop=0; } else { p.hidden=true; if(S.mode==='paused'&&dirty){ B=neuB; H=neuH; neu(); } zeigWahl(); } }
function klick(i,f){ $(i).addEventListener('click',function(e){ e.stopPropagation(); f(e); }); }
klick('btnStart',losgehts); klick('btnPauseGame',pause); klick('btnResume',pause); klick('btnPauseRestart',neu); klick('btnPauseSettings',function(){ einst(true); }); klick('btnStartSettings',function(){ einst(true); }); klick('setClose',function(){ einst(false); }); klick('btnPauseSound',tonSchalter); klick('setSound',tonSchalter); klick('btnPauseCam',feldWechsel); klick('setCam',feldWechsel); klick('btnStop',menue); klick('btnMenu',menue); klick('btnAgain',neu); klick('btnStay',function(){ rest=0; overText(0); $('btnStay').hidden=true; }); klick('setFull',function(){ vollbild(); });
$('setT').addEventListener('input',function(){ MAXT=+this.value; store('sb3d.block.tempo',MAXT); $('outT').textContent=MAXT+' Reihen/s'; });
klick('setGeist',function(){ geistAn=!geistAn; store('sb3d.block.geist',geistAn?'an':'aus'); $('setGeist').textContent='Landepunkt '+(geistAn?'an':'aus'); }); klick('setMusik',function(){ musikAn=!musikAn; store('sb3d.block.musik',musikAn?'an':'aus'); $('setMusik').textContent='Musik '+(musikAn?'an':'aus'); }); klick('setHand',function(){ tausch=!tausch; store('sb3d.block.dreh',tausch?'links':'rechts'); $('setHand').textContent='Drehen: '+(tausch?'links':'rechts'); layout(); }); klick('setHoehe',function(){ ['hoch','quer'].forEach(function(f){ try{ localStorage.removeItem('sb3d.block.tasten.'+f); }catch(e){} }); layout(); $('setHoehe').textContent='Tasten zurückgesetzt'; }); klick('setStd',function(){ $('setB').value=10; $('setH').value=20; raster(10,20); });
klick('btnHelp',function(){ var h=$('startHelp'); h.hidden=!h.hidden; $('btnHelp').setAttribute('aria-expanded',String(!h.hidden)); if(!h.hidden) h.scrollIntoView({block:'nearest'}); });
['setB','setH'].forEach(function(i){ $(i).addEventListener('input',function(){ raster(+$('setB').value,+$('setH').value); }); }); $('setR').addEventListener('input',function(){ var v=+$('setR').value; store('sb3d.block.reihen',v); RL=v; if(S.mode==='paused'){ $('outR').textContent=v; anzeige(); } else zeigWahl(); });
document.querySelectorAll('[data-lv]').forEach(function(b){ b.addEventListener('click',function(){ level=clamp(level+ +b.dataset.lv,1,LV.length); store('sb3d.block.level',level); if(S.mode==='paused'){ var g=[neuB,neuH]; dirty=true; zeigWahl(); $('setB').value=g[0]; $('setH').value=g[1]; $('outB').textContent=g[0]+' Felder'; $('outH').textContent=g[1]+' Felder'; } else { S.level=level; thema(false); zeigWahl(); } }); });
document.querySelectorAll('[data-diff]').forEach(function(b){ b.addEventListener('click',function(){ diffId=b.dataset.diff; store('sb3d.diff',diffId); document.querySelectorAll('[data-diff]').forEach(function(e){ e.setAttribute('aria-pressed',String(e.dataset.diff===diffId)); }); }); });
document.addEventListener('visibilitychange',function(){ if(document.hidden){ if(S.mode==='playing') pause(); if(AC) AC.suspend(); } else if(AC) AC.resume(); });

/* ---- Bildschleife ---- */
function schritt(dt){ if(S.mode==='paused'||S.mode==='sieg'||MP.an&&!MP.laeuft||(zug&&zug.an)) return; if(S.mode==='over'){ overTick(dt); return; } if(S.weg){ S.weg.t+=dt; if(!S.weg.s&&S.weg.t>WEG*.45){ S.weg.s=true; S.weg.y.forEach(function(y){ for(var x=0;x<B;x++) if(feld[y][x]) splittern(x+.5,y+.5,feld[y][x].f,B>12?.7:1); }); } if(S.weg.t>=WEG) geraeumt(); return; } if(!P) return;
  if(S.mode==='idle'||bot) botTick(dt,S.mode==='idle'?.13:botR); else haltTick(dt); if(!P) return; var t=S.mode==='idle'?.8:tempo(); P.fall+=dt; while(P&&P.fall>=t){ if(passt(P.k,P.r,P.x,P.y-1)){ P.y--; P.fall-=t; P.liegt=0; } else { P.fall=t; break; } } if(P&&!passt(P.k,P.r,P.x,P.y-1)){ P.liegt+=dt; if(P.liegt>=.5){ stoss=Math.max(stoss,.12); buzz(10); festsetzen(); } } }
var hudT=0; function bild(dt){ schritt(dt); if(MP.an&&S.mode!=='paused') mpTick(dt); hudT-=dt; if(hudT<=0){ hudT=.1; if(S.mode==='playing') anzeige(); } musik(); malen(S.mode==='paused'?0:dt); }
// Bei anhaltend niedriger Bildrate erst die Auflösung senken, dann die Schatten
var mess=0, mn=0; function sparen(raw){ if(raw>.2||S.mode!=='playing') return; mess+=raw; if(++mn<70) return; var d=mess/mn; mess=mn=0; if(d>.025){ if(pr>1.01){ pr=Math.max(1,pr-.35); R.setPixelRatio(pr); R.setSize(bw,bh,false); } else if(sonne.castShadow) sonne.castShadow=false; } }
var letzte=performance.now(), manuell=false; function schleife(n){ requestAnimationFrame(schleife); if(manuell||document.hidden) return; var raw=Math.max(0,(n-letzte)/1000); letzte=n; sparen(raw); bild(Math.min(raw,.05)); R.render(szene,cam); }
window.addEventListener('resize',layout); if(window.ResizeObserver) new ResizeObserver(function(){ layout(); }).observe(shell);
if(DEBUG){ window.advanceTime=function(ms){ manuell=true; for(var i=0,n=Math.max(1,Math.round(ms/16.667));i<n;i++) bild(1/60); R.render(szene,cam); }; window.render_game_to_text=function(){ return JSON.stringify({mode:S.mode,level:S.level,score:S.score,reihen:S.reihen,imLevel:S.imLevel,teil:P&&{k:P.k,r:P.r,x:P.x,y:P.y,landet:P.gy},next:S.next,hold:S.hold,B:B,H:H,feld:feld.slice(0,H).map(function(z){ return z.map(function(c){ return c?'#':'.'; }).join(''); }).reverse(),achsen:'x von links, y von unten'}); }; window.blockDebug={ev:function(c){ return eval(c); },sim:function(ms){ manuell=true; for(var i=0,n=Math.round(ms/16.667);i<n;i++){ bild(1/60); } },bild:function(){ R.render(szene,cam); },bot:function(an){ bot=an; botR=.25; }}; }
menue(); requestAnimationFrame(schleife);
})();
