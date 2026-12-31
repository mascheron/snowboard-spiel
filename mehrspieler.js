/* Mehrspieler für alle Spiele: allein gegen Computergegner oder zwei bis vier echte Spieler auf eigenen Handys,
   auf Wunsch mit bis zu vier Computergegnern dazu. Einladung per WhatsApp-Link oder vierstelligem Code.

   Das Spiel ruft MP=Mehrspieler({...}) auf und bekommt Lobby, Verbindung, Countdown, Namensschilder, Rangliste und Ergebnis.
     spiel, titel        Dateiname ohne .html, Anzeigename
     felder()            Auswahl des Gastgebers: [{id,name,werte:[[wert,Text]],wert}]
     geste()             beim Tippen auf Start oder Beitreten: Vollbild, Neigung, Ton freischalten
     bereit(M[,fertig])  Runde mit M.seed und M.opt laden und stehen bleiben (dauert es, danach fertig() rufen); los() gibt die Fahrt frei
     stand()             eigener Stand [Weg, seitlich, Höhe, Tempo, seitliches Tempo, Zustand, ...weitere Zahlen]
     schluss()           die Runde ist vorbei, obwohl man selbst noch unterwegs war
     ende()              zurück ins Startmenü des Spiels
     empfang(p,daten)    Nachricht eines Mitspielers, gesendet mit MP.sende(daten)
     duell               true: Wer übrig bleibt, gewinnt (Block Drop), sonst gewinnt, wer zuerst im Ziel ist
   In jedem Bild ruft das Spiel MP.tick(dt). MP.liste sind alle Plätze, MP.ich ist der eigene.
   Jeder rechnet nur sich selbst. Die Computergegner rechnet ein Handy für alle (MP.chef), fällt es aus, springt das nächste ein. */
(function(){
"use strict";
var FARBEN=[['Rot','#ff3b30'],['Orange','#ff9500'],['Gelb','#ffd60a'],['Grün','#30d158'],['Türkis','#40e0d0'],['Blau','#2f7bff'],['Lila','#a855f7'],['Pink','#ff5fb0']];
var SYMBOLE=[['Stern','M12 2l3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L2 9.400l7-.8z'],['Blitz','M13 2L4 14h6l-2 8 10-13h-6.500z'],['Herz','M12 21C4 15 2 11.500 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3.500-2 7-10 13z'],['Krone','M3 19h18l1.500-12-6 4.500L12 4 7.500 11.500 1.500 7z'],
  ['Flamme','M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 2.500 2.500 2.500 4C12 9 12.500 5 12 2z'],['Raute','M12 2l8 10-8 10-8-10z'],['Mond','M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z'],['Pfote','M12 11c-4 0-7 4-7 7s3 3 7 2c4 1 7 1 7-2s-3-7-7-7zM4.500 6a2 2.500 0 1 0 .1 0zM9.500 2.500a2 2.500 0 1 0 .1 0zM14.500 2.500a2 2.500 0 1 0 .1 0zM19.500 6a2 2.500 0 1 0 .1 0z'],
  ['Rakete','M12 1c4 3 5 7 5 11l3 4v4l-5-2H9l-5 2v-4l3-4c0-4 1-8 5-11z'],['Kleeblatt','M8 3a4.500 4.500 0 1 0 .1 0zM16 3a4.500 4.500 0 1 0 .1 0zM8 11.500a4.500 4.500 0 1 0 .1 0zM16 11.500a4.500 4.500 0 1 0 .1 0z'],['Dreieck','M12 3l10 18H2z'],['Tropfen','M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z']];
var KI=['Robo Rudi','Turbo Tina','Pixel Paul','Mega Mia'], STAERKE=['Gemütlich','Normal','Stark'], ZEICHEN='ABCDEFGHJKLMNPQRSTUVWXYZ', MAX=4;
var clamp=function(v,a,b){ return v<a?a:v>b?b:v; };
function lesen(o,k){ try{ return JSON.parse(o.getItem(k)); }catch(e){ return null; } }
function merken(o,k,v){ try{ if(v===null) o.removeItem(k); else o.setItem(k,JSON.stringify(v)); }catch(e){} }
function zufall(n,z){ var s='', a=new Uint32Array(n); crypto.getRandomValues(a); for(var i=0;i<n;i++) s+=z[a[i]%z.length]; return s; }
function el(tag,kl,text){ var e=document.createElement(tag); if(kl) e.className=kl; if(text!==undefined) e.textContent=text; if(tag==='button') e.type='button'; return e; }
function zahl(v,a,b){ v=Math.round(Number(v)); return v>=a&&v<=b?v:a; }
function plakette(farbe,sym,g){ var s=el('span','mp-pl'); s.style.background=FARBEN[farbe][1]; if(g) s.style.setProperty('--g',g+'px'); s.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+SYMBOLE[sym][1]+'"/></svg>'; return s; }
function sauber(p){ p=p||{}; return { name:String(p.name||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,12)||'Spieler', farbe:zahl(p.farbe,0,FARBEN.length-1), sym:zahl(p.sym,0,SYMBOLE.length-1) }; }
function zeitText(t){ var m=Math.floor(t/60), s=t-m*60; return m+':'+(s<10?'0':'')+s.toFixed(1).replace('.',','); }

var css=el('style'); css.textContent=
'.mp-knopf{width:100%;min-height:46px;margin-top:8px;border:2px solid rgba(255,255,255,.55);border-radius:14px;background:rgba(6,24,42,.55);color:#fff;font:700 1rem/1.2 inherit;font-family:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}.mp-knopf svg{width:22px;height:22px;fill:currentColor}'+
'.overlay.mp{z-index:30;background:rgba(5,20,36,.95);color:#fff;text-align:left;display:flex;overflow-y:auto;padding:calc(12px + var(--st,0px)) calc(12px + var(--sr,0px)) calc(12px + var(--sb,0px)) calc(12px + var(--sl,0px))}.overlay.mp[hidden]{display:none}'+
'.mp-box{margin:auto;width:100%;max-width:430px;display:flex;flex-direction:column;gap:12px;font-size:1rem;line-height:1.35}.mp-box.breit{max-width:780px}.mp h2{margin:0;font-size:1.35rem;line-height:1.2;color:#fff}.mp p{margin:0;color:#d5e3f0}.mp-kopf{display:flex;align-items:center;justify-content:space-between;gap:10px}'+
'.mp button,.mp input,.mp select,.mp a.mp-b{font:inherit;color:#fff;-webkit-tap-highlight-color:transparent}.mp-b{box-sizing:border-box;min-height:48px;border:0;border-radius:14px;padding:10px 14px;background:rgba(255,255,255,.14);font-weight:700!important;cursor:pointer;text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center;gap:8px;flex:1}.mp-b.los{background:#ffd23f;color:#10243a!important}.mp-b.wa{background:#128c4a}.mp-b:disabled{opacity:.45;cursor:default}.mp-b.klein{flex:0 0 auto;min-height:44px;padding:8px 14px}.mp-b:focus-visible,.mp-wahl button:focus-visible{outline:3px solid #fff;outline-offset:2px}'+
'.mp-r{display:flex;gap:8px}.mp-sp{display:grid;gap:12px}.breit .mp-sp{grid-template-columns:1fr 1fr;gap:12px 22px}@media (max-width:640px) and (orientation:portrait){.breit .mp-sp{grid-template-columns:1fr}}.mp-f{display:flex;flex-direction:column;gap:6px;min-width:0}.mp-f>span{font-size:.86rem;font-weight:700;color:#d5e3f0}'+
'.mp input,.mp select{box-sizing:border-box;width:100%;min-height:48px;border:2px solid rgba(255,255,255,.35);border-radius:12px;background:#0c2540;padding:8px 12px;font-size:16px}.mp input.code{text-transform:uppercase;letter-spacing:.3em;font-weight:800;text-align:center;font-size:1.3rem}.mp input:focus,.mp select:focus{outline:0;border-color:#ffd23f}'+
'.mp-wahl{display:flex;flex-wrap:wrap;gap:6px}.mp-wahl button{width:44px;height:44px;border:3px solid transparent;border-radius:50%;padding:0;background:rgba(255,255,255,.12);cursor:pointer;display:flex;align-items:center;justify-content:center}.mp-wahl button svg{width:22px;height:22px;fill:#fff}.mp-wahl button[aria-pressed=true]{border-color:#fff}.mp-wahl.seg button{flex:1;width:auto;border-radius:12px;font-weight:700}.mp-wahl.seg button[aria-pressed=true]{background:#ffd23f;color:#10243a;border-color:#ffd23f}'+
'.mp-pl{--g:30px;flex:none;width:var(--g);height:var(--g);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 2px rgba(255,255,255,.75)}.mp-pl svg{width:62%;height:62%;fill:#fff;filter:drop-shadow(0 0 1px rgba(0,0,0,.7))}'+
'.mp-code{font-size:2.6rem;font-weight:900;letter-spacing:.22em;text-align:center;line-height:1.1;padding-left:.22em;user-select:all;-webkit-user-select:all}.mp-liste{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}.mp-liste li{display:flex;align-items:center;gap:10px;min-height:42px;padding:4px 12px 4px 6px;border-radius:12px;background:rgba(255,255,255,.08)}.mp-liste li.ich{background:rgba(255,255,255,.2)}.mp-liste b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mp-liste small{color:#d5e3f0;font-variant-numeric:tabular-nums}.mp-liste i{font-style:normal;font-weight:800;width:1.6em;text-align:right}.mp-fehler{color:#ffd0c8!important;font-weight:700}'+
'.mp-hud{position:absolute;z-index:6;left:calc(8px + var(--sl,0px));top:calc(var(--mpo,86px) + var(--st,0px));display:flex;flex-direction:column;gap:3px;pointer-events:none;color:#fff;font:700 12px/1 system-ui,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.75);opacity:.92}.mp-hud div{display:flex;align-items:center;gap:5px;padding:2px 7px 2px 3px;border-radius:12px;background:rgba(6,24,42,.34)}.mp-hud .ich{background:rgba(6,24,42,.68);font-size:13px}.mp-hud .weg{opacity:.45}.mp-hud .mp-pl{--g:18px}.mp-hud em{font-style:normal;min-width:.8em;text-align:center}.mp-hud small{font-size:11px;font-weight:600;opacity:.85;font-variant-numeric:tabular-nums}'+
'@media (orientation:landscape) and (max-height:560px){.mp-hud{top:calc(var(--mpq,60px) + var(--st,0px))}}'+
'.mp-an :is(#hudVor,#hudHin,#hudMissBox,#hudGateBox,.level:has(#hudLevelBox),.stat.lives,.goals:has(#gPts),.stat:has(#hHearts),.stat:has(#hLives)){display:none!important}'+ // Levelziele und Herzen zählen im Wettlauf nicht
'@media (orientation:landscape) and (max-height:560px){.mp-hud div:nth-child(n+5):not(.ich){display:none}}'+
'.mp-zahl{position:absolute;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;pointer-events:none;color:#fff;font:900 min(34vmin,190px)/1 system-ui,sans-serif;text-shadow:0 4px 24px rgba(0,0,0,.55)}.mp-zahl[hidden]{display:none}.mp-zahl.text{font-size:min(7vmin,34px);text-align:center;padding:20px}';
document.head.appendChild(css);

window.Mehrspieler=function(cfg){
var shell=cfg.shell||document.getElementById('shell'), start=document.getElementById('startOverlay'), btn=document.getElementById('btnStart');
var P=sauber(lesen(localStorage,'sb3d.mp')||{farbe:Math.floor(Math.random()*8),sym:Math.floor(Math.random()*12)}), kiN=zahl(lesen(localStorage,'sb3d.mp.ki'),0,4), staerke=lesen(localStorage,'sb3d.mp.st'); if(typeof staerke!=='number'||!(staerke>=0&&staerke<=2)) staerke=1;
var hatName=!!lesen(localStorage,'sb3d.mp'), ID=lesen(sessionStorage,'sb3d.mp.id'); if(!ID){ ID=zufall(10,'abcdefghijkmnpqrstuvwxyz23456789'); merken(sessionStorage,'sb3d.mp.id',ID); }
var ov=el('section','overlay mp'), box=el('div','mp-box'), hud=el('div','mp-hud'), zahlE=el('div','mp-zahl'); ov.hidden=true; hud.hidden=true; hud.style.display='none'; zahlE.hidden=true; ov.setAttribute('role','dialog'); ov.setAttribute('aria-label','Mehrspieler'); ov.appendChild(box); shell.appendChild(hud); shell.appendChild(zahlE); shell.appendChild(ov);
if(cfg.hudOben){ hud.style.setProperty('--mpo',cfg.hudOben[0]+'px'); hud.style.setProperty('--mpq',cfg.hudOben[1]+'px'); } // Hochformat, Querformat
['keydown','keyup'].forEach(function(n){ ov.addEventListener(n,function(e){ e.stopPropagation(); }); }); // Buchstaben im Namen sollen keine Spieltasten auslösen
window.addEventListener('keydown',function(e){ if(ov.hidden||ov.contains(e.target)) return; if(e.key==='Escape'&&ansicht==='menue') MP.menue(); e.stopImmediatePropagation(); },true); // solange die Lobby offen ist, startet Enter kein Spiel
['pointerdown','click'].forEach(function(n){ ov.addEventListener(n,function(e){ e.stopPropagation(); }); });

var ansicht='', phase='aus', raum=null, lob=null, M=null, uhr=0, echt0=0, simuliert=false, sendT=0, hudT=0, opt={}, offen={}, meldung='', menueAuf=false, ersterZiel=0, alleDa=0, etappe=1, weiterUhr=0, weiterBis=0;
var MP={ an:false, laeuft:false, solo:false, chef:false, liste:[], ich:null, M:null, farben:FARBEN };

// ---------- Verbindung ----------
var N=null; // {code,rolle,ws,neu,inst,tot}
function adresse(){ return cfg.server||((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/ws'); }
function verbinde(code,rolle,neuerRaum){ trenne(true); N={code:code,rolle:rolle,ws:null,inst:null,versuch:0,fremd:0,seit:performance.now(),neuerRaum:!!neuerRaum,timer:0,frisch:0,chefWeg:0}; oeffne(N,false); }
function trenne(still){ var n=N; N=null; if(!n) return; n.tot=true; clearTimeout(n.timer); clearTimeout(n.frisch); [n.ws,n.neu].forEach(function(w){ if(w){ if(!still&&w.readyState===1) try{ w.send('{"d":{"k":"raus"}}'); }catch(e){} try{ w.close(); }catch(e){} } }); }
function spaeter(n,ms){ clearTimeout(n.timer); n.timer=setTimeout(function(){ if(!n.tot) oeffne(n,false); },ms); }
function oeffne(n,tausch){ // tausch: Verbindung erneuern, bevor der Server sie nach fünf Minuten beendet; die alte bleibt so lange offen
  var w; try{ w=new WebSocket(adresse()+'?raum='+n.code+'&id='+ID+'&rolle='+n.rolle); }catch(e){ spaeter(n,2000); return; }
  if(tausch) n.neu=w; else n.ws=w; var da=false, notaus=setTimeout(function(){ if(!da) w.close(); },8000);
  w.onmessage=function(e){ var m; try{ m=JSON.parse(e.data); }catch(x){ return; } if(n.tot||n!==N) return;
    if(m.s==='hallo'){ da=true; clearTimeout(notaus); var fremd=n.inst&&m.inst!==n.inst&&n.fremd<5, leer=n.rolle==='g'&&!m.chef;
      if(tausch&&(n.inst!==m.inst||leer)){ n.neu=null; w.verworfen=true; w.close(); n.frisch=setTimeout(function(){ if(!n.tot&&n.ws&&n.ws.readyState===1) oeffne(n,true); },8000); return; }
      if(!tausch&&(fremd||leer)){ n.fremd++; w.verworfen=true; w.close(); n.ws=null; sucheText(n); spaeter(n,n.fremd<12?500:3000); return; }
      if(tausch){ var alt=n.ws; n.ws=w; n.neu=null; if(alt) alt.verworfen=true; }
      n.inst=m.inst; n.versuch=0; n.fremd=0; clearTimeout(n.frisch); n.frisch=setTimeout(function(){ if(!n.tot&&n.ws===w) oeffne(n,true); },235000);
      verbunden(m); return; }
    if(w.verworfen) return; if(m.s) serverMeldung(m); else if(m.von) empfange(m.von,m.d); };
  w.onclose=function(e){ clearTimeout(notaus); if(n.tot||w.verworfen) return; if(n.neu===w){ n.neu=null; return; } if(n.ws!==w) return; n.ws=null;
    if(e.code===4001){ raumWeg('Der Raum '+n.code+' ist schon voll.'); return; } if(e.code===4003||e.code===4000){ raumWeg('Der Raum lässt sich gerade nicht öffnen. Bitte versuche es gleich noch einmal.'); return; }
    if(e.code===4002){ if(n.neuerRaum){ erstelle(); return; } n.rolle='g'; spaeter(n,300); return; } // inzwischen hat ein Mitspieler den Raum übernommen
    if(e.code===4004) return;
    n.versuch++; if(n.versuch>40){ raumWeg('Keine Verbindung. Bitte prüfe dein Internet.'); return; } if(phase==='raum'||phase==='suche') sucheText(n); spaeter(n,Math.min(3000,300*n.versuch)); };
}
function raus(o){ var w=N&&N.ws; if(w&&w.readyState===1&&w.bufferedAmount<60000) w.send(JSON.stringify(o)); }
function anAlle(d){ raus({d:d}); }
function sucheText(n){ var weg=performance.now()-n.seit; n.info=lob?'Verbindung wird wiederhergestellt …':weg<12000?'Raum '+n.code+' wird gesucht …':'Raum '+n.code+' antwortet noch nicht. Stimmt der Code? Vielleicht hat dein Mitspieler das Spiel kurz verlassen, ich warte weiter.'; if(phase==='suche'||phase==='raum') zeichne(); }
function verbunden(m){ if(N) N.info=''; N.neuerRaum=false; N.chefWeg=0; merken(sessionStorage,'sb3d.mp.raum',{spiel:cfg.spiel,code:N.code,rolle:N.rolle,t:Date.now()});
  if(N.rolle==='h'){ if(!lob) lob={sp:[],laeuft:false}; if(!lob.sp.some(function(s){ return s.id===ID; })) lob.sp.unshift(mein()); if(phase==='suche'||phase==='aus') phase='raum'; lobbySenden(); } else anAlle({k:'hi',p:P});
  if(phase==='raum') zeig('raum'); wachBleiben(); }
function mein(){ return {id:ID,name:P.name,farbe:P.farbe,sym:P.sym}; }
function serverMeldung(m){
  if(m.s==='weg'){ if(N.rolle==='h'&&lob){ var vor=lob.sp.length, id=m.id; setTimeout(function(){ if(N&&N.rolle==='h'&&lob&&!N.wieder[id]){ lob.sp=lob.sp.filter(function(s){ return s.id!==id; }); if(lob.sp.length!==vor) lobbySenden(); } },6000); N.wieder=N.wieder||{}; delete N.wieder[id]; } else if(lob&&lob.chef===m.id) N.chefWeg=performance.now(); }
  if(m.s==='da'){ N.wieder=N.wieder||{}; N.wieder[m.id]=1; if(lob&&lob.chef===m.id) N.chefWeg=0; }
  if(m.s==='chef'){ if(m.id!==ID&&lob){ lob.chef=m.id; N.chefWeg=0; if(phase==='raum') zeichne(); } }
}
setInterval(function(){ // Gastgeber länger weg: der nächste Mitspieler übernimmt den Raum
  if(!N||N.rolle!=='g'||!N.chefWeg||!lob||performance.now()-N.chefWeg<45000) return; var r=lob.sp.filter(function(s){ return s.id!==lob.chef; }); if(!r.length||r[0].id!==ID) return;
  N.rolle='h'; N.chefWeg=0; lob.sp=r; raus({s:'chef'}); merken(sessionStorage,'sb3d.mp.raum',{spiel:cfg.spiel,code:N.code,rolle:'h',t:Date.now()}); lobbySenden(); if(phase==='raum') zeichne(); },1000);
function raumWeg(text){ trenne(true); merken(sessionStorage,'sb3d.mp.raum',null); lob=null; if(phase==='suche'||phase==='raum'){ phase='aus'; meldung=text; zeig('freunde'); } }
function farbenOrdnen(){ var weg={}; lob.sp.forEach(function(s){ var f=s.farbe; while(weg[f]) f=(f+1)%FARBEN.length; weg[f]=1; s.farbe=f; }); }
function lobbySenden(){ if(!lob||!N||N.rolle!=='h') return; lob.chef=ID; lob.ki=kiN; lob.st=staerke; lob.opt=opt; lob.laeuft=phase==='spiel'||phase==='laden'; farbenOrdnen(); anAlle({k:'lobby',l:lob}); if(ansicht==='raum') zeichne(); }

function empfange(von,d){ if(!d||typeof d!=='object') return; var i, p;
  if(d.k==='hi'&&N.rolle==='h'&&lob){ p=sauber(d.p); p.id=von; for(i=0;i<lob.sp.length;i++) if(lob.sp[i].id===von) break; if(i<lob.sp.length) lob.sp[i]=p; else if(lob.sp.length>=MAX){ raus({an:von,d:{k:'voll'}}); return; } else { lob.sp.push(p); if(cfg.ton) cfg.ton(); } lobbySenden(); if(phase==='laden'&&M&&platzVon(von)) raus({an:von,d:{k:'start',m:M}}); }
  else if(d.k==='voll'){ raumWeg('In diesem Raum sind schon vier Spieler.'); }
  else if(d.k==='lobby'&&N.rolle==='g'&&d.l&&Array.isArray(d.l.sp)){ lob=d.l; lob.sp=lob.sp.slice(0,MAX).map(function(s){ var q=sauber(s); q.id=String(s.id); return q; }); kiAnz=zahl(lob.ki,0,4); if(phase==='suche'){ phase='raum'; zeig('raum'); } else if(ansicht==='raum') zeichne(); }
  else if(d.k==='start'&&d.m&&lob&&von===lob.chef&&(phase==='raum'||phase==='fertig'||MP.an&&M&&d.m.etappe>(M.etappe||1))) lade(d.m);
  else if(d.k==='bereit'&&phase==='laden'){ offen[von]=1; pruefeBereit(); }
  else if(d.k==='los'&&phase==='laden') countdown();
  else if(d.k==='raus'){ if(N.rolle==='h'&&lob){ lob.sp=lob.sp.filter(function(s){ return s.id!==von; }); lobbySenden(); } else if(lob&&von===lob.chef) N.chefWeg=performance.now()-43000; p=platzVon(von); if(p) p.raus=true; }
  else if(!M||phase==='raum') return;
  else if(d.k==='z') zustand(platzVon(von),d);
  else if(d.k==='e'){ p=platzVon(von); if(p&&cfg.empfang) cfg.empfang(MP.liste[d.n]&&MP.liste[d.n].ki?MP.liste[d.n]:p,d.x); }
  else if(d.k==='ziel'){ p=MP.liste[d.n]; if(p&&(p.id===von||p.ki)) setzeFertig(p,+d.t||0,d.x); }
}
var kiAnz=0;
function platzVon(id){ for(var i=0;i<MP.liste.length;i++) if(MP.liste[i].id===id) return MP.liste[i]; return null; }

// ---------- Runde ----------
function werte(){ (cfg.felder?cfg.felder():[]).forEach(function(f){ if(opt[f.id]===undefined||!f.werte.some(function(w){ return w[0]===opt[f.id]; })) opt[f.id]=f.wert; }); return opt; }
function baueRunde(sp,ki){ var weg={}, symW={}, i, f, s; sp=sp.map(function(q){ var r=sauber(q); r.id=q.id; weg[r.farbe]=1; symW[r.sym]=1; return r; });
  for(i=0;i<ki;i++){ f=0; while(weg[f]) f++; weg[f]=1; s=(i*5+3)%SYMBOLE.length; while(symW[s]) s=(s+1)%SYMBOLE.length; symW[s]=1; sp.push({name:KI[i],farbe:f,sym:s,ki:true}); }
  return { seed:1+Math.floor(Math.random()*5900), opt:JSON.parse(JSON.stringify(werte())), st:staerke, etappe:etappe, sp:sp }; }
// Nach dem Zieleinlauf geht es von selbst auf der nächsten Strecke mit denselben Gegnern weiter; der Gastgeber gibt den Start für alle
function halt(){ clearInterval(weiterUhr); weiterUhr=0; }
function darfStarten(){ return MP.solo||!!N&&N.rolle==='h'; }
function weiterText(){ return 'Etappe '+((M&&M.etappe||1)+1)+' startet …'; }
function weiterIn(ms){ halt(); weiterBis=performance.now()+ms; weiterUhr=setInterval(function(){ if(performance.now()>=weiterBis){ if(darfStarten()) naechste(); else halt(); } },100); }
// Ergebnis erst zeigen, wenn noch auf andere gewartet wird; sind alle da, geht es gleich weiter (bleibt der Start aus, kommt es doch)
function ergebnisIn(ms,nochmal){ var m=M; setTimeout(function(){ if(M!==m||!MP.an||phase!=='fertig') return; if(MP.vorbei&&!cfg.duell&&!nochmal) ergebnisIn(2500,true); else zeig('ergebnis'); },ms); }
function naechste(){ halt(); if(!MP.an||!darfStarten()) return; if(!MP.solo&&lob.sp.length+kiN<2){ inRaum(); return; } var f=cfg.felder()[0], w=f.werte.map(function(q){ return q[0]; }), jetzt=M.opt[f.id]; opt[f.id]=cfg.naechste?cfg.naechste(jetzt):w[(w.indexOf(jetzt)+1)%w.length]; etappe=(M.etappe||1)+1; starteRunde(); }
function starteRunde(){ if(MP.solo){ lade(baueRunde([mein()],Math.max(1,kiN))); return; } if(!N||N.rolle!=='h'||!lob) return; if(lob.sp.length+kiN<2) return; offen={}; var m=baueRunde(lob.sp,kiN); phase='raum'; anAlle({k:'start',m:m}); lade(m); }
function lade(m){ if(!m||!Array.isArray(m.sp)) return; M=m; M.sp=m.sp.slice(0,8); M.st=zahl(m.st,0,2); M.etappe=zahl(m.etappe,1,999); halt(); phase='laden'; ersterZiel=alleDa=0; menueAuf=false; MP.M=M; MP.an=true; MP.laeuft=false; uhr=0;
  MP.liste=M.sp.map(function(q,i){ var p=sauber(q); return {nr:i,id:q.id||null,name:p.name,farbe:p.farbe,hex:FARBEN[p.farbe][1],zahl:parseInt(FARBEN[p.farbe][1].slice(1),16),sym:p.sym,ki:!!q.ki,ich:q.id===ID,s:0,x:0,h:0,v:0,vx:0,fl:0,a:[],roh:null,t:0,gesehen:performance.now(),fertig:null,raus:false,extra:null}; });
  MP.ich=MP.liste.filter(function(p){ return p.ich; })[0]; if(!MP.ich){ beende(true); return; } ansicht=''; ov.hidden=true; if(start) start.hidden=true; shell.classList.add('mp-an'); zahlE.hidden=false; zahlE.className='mp-zahl text'; zahlE.textContent=M.etappe>1?'Etappe '+M.etappe+' · '+(optText(M.opt).split(' · ')[0]||''):'Gleich geht es los …'; rangBau();
  setTimeout(function(){ if(M!==m) return; if(cfg.bereit.length>1) cfg.bereit(m,geladen); else { cfg.bereit(m); geladen(); } },60);
  function geladen(){ if(M!==m||phase!=='laden') return; if(MP.solo){ countdown(); return; } if(N&&N.rolle==='h'){ offen[ID]=1; pruefeBereit(); setTimeout(function(){ if(M===m&&phase==='laden'){ offen.alle=1; pruefeBereit(); } },12000); } else anAlle({k:'bereit'}); } }
function pruefeBereit(){ if(!N||N.rolle!=='h'||phase!=='laden'||!offen[ID]) return; if(offen.alle||MP.liste.every(function(p){ return p.ki||offen[p.id]; })){ anAlle({k:'los'}); countdown(); lobbySenden(); } }
function countdown(){ var m=M, n=3; phase='spiel'; zahlE.hidden=false; zahlE.className='mp-zahl'; (function weiter(){ if(M!==m) return; if(n>0){ zahlE.textContent=n; if(cfg.piep) cfg.piep(n); n--; setTimeout(weiter,cfg.schnell?20:900); return; }
    zahlE.textContent='Los!'; if(cfg.piep) cfg.piep(0); MP.laeuft=true; uhr=0; echt0=performance.now(); MP.liste.forEach(function(p){ p.gesehen=echt0; }); hud.hidden=false; hud.style.display=''; cfg.los(); setTimeout(function(){ if(M===m) zahlE.hidden=true; },800); })(); }
function chefSein(){ if(MP.solo) return true; var j=performance.now(); for(var i=0;i<MP.liste.length;i++){ var p=MP.liste[i]; if(p.ki) continue; if(p.ich) return true; if(!p.raus&&j-p.gesehen<2500) return false; } return true; }
function zustand(q,d){ if(!q||!Array.isArray(d.l)) return; var j=performance.now(); q.gesehen=j; q.raus=false; d.l.forEach(function(z){ var p=MP.liste[z[0]]; if(!p||p.ich||!(p===q||p.ki)) return; if(p.ki&&MP.chef&&q.nr>MP.ich.nr) return; var w=[]; for(var i=1;i<z.length&&i<24;i++) w.push(+z[i]||0); var neu=!p.roh; p.roh=w; p.t=j; if(neu) springe(p); }); }
function springe(p){ var r=p.roh; p.s=r[0]; p.x=r[1]; p.h=r[2]; p.v=r[3]; p.vx=r[4]; p.fl=r[5]; p.a=r.slice(6); }
function folge(p,dt){ // zwischen zwei Nachrichten mit Tempo weiterrechnen und weich auf den gemeldeten Stand ziehen
  var r=p.roh; if(!r) return; var alt=Math.min(.7,(performance.now()-p.t)/1000+.05), ks=1-Math.exp(-dt*7), kx=1-Math.exp(-dt*12), s=r[0]+r[3]*alt, x=r[1]+r[4]*Math.min(.25,alt);
  if(Math.abs(s-p.s)>60||Math.abs(x-p.x)>60){ springe(p); return; } p.v+=(r[3]-p.v)*kx; p.vx+=(r[4]-p.vx)*kx; p.s+=p.v*dt; p.s+=(s-p.s)*ks; p.x+=p.vx*dt; p.x+=(x-p.x)*kx; p.h+=(r[2]-p.h)*kx; p.fl=r[5]; for(var i=6;i<r.length;i++){ var a=p.a[i-6]; p.a[i-6]=a===undefined||Math.abs(r[i]-a)>3?r[i]:a+(r[i]-a)*kx; } }
function rund(v){ return Math.round(v*100)/100; }
MP.tick=function(dt){ if(!MP.an||!M) return; var i,p,j=performance.now(), e=MP.ich;
  if(!MP.laeuft) return; if(MP.solo||simuliert) uhr+=dt; else uhr=(j-echt0)/1000; MP.chef=chefSein();
  var st=cfg.stand(); e.s=st[0]; e.x=st[1]; e.h=st[2]; e.v=st[3]; e.vx=st[4]; e.fl=st[5]; e.a=st.slice(6);
  MP.liste.forEach(function(p){ if(p.ich) return; if(p.ki&&MP.chef) return; folge(p,dt); if(!p.ki&&!p.raus&&j-p.gesehen>15000) p.raus=true; });
  if(!MP.solo){ sendT-=dt; if(sendT<=0){ sendT=1/13; var l=[[e.nr].concat(st.map(rund))]; if(MP.chef) MP.liste.forEach(function(p){ if(p.ki) l.push([p.nr,p.s,p.x,p.h,p.v,p.vx,p.fl].concat(p.a).map(rund)); }); anAlle({k:'z',l:l}); } }
  hudT-=dt; if(hudT<=0){ hudT=.25; rangZeigen(); pruefeEnde(); }
};
MP.zeit=function(){ return uhr; };
MP.sende=function(x,p){ if(!MP.solo&&MP.an) anAlle({k:'e',n:p?p.nr:MP.ich.nr,x:x}); };
function setzeFertig(p,t,x){ if(p.fertig!==null||!MP.an) return; p.fertig=t; p.extra=x||null; if(!p.ki&&!ersterZiel) ersterZiel=uhr||.01; hudT=0; if(ansicht==='ergebnis') zeichne(); }
MP.fertig=function(x,p){ p=p||MP.ich; if(!MP.laeuft&&phase!=='fertig'||p.fertig!==null) return; setzeFertig(p,uhr,x); if(!MP.solo) anAlle({k:'ziel',n:p.nr,t:rund(uhr),x:x}); if(p.ich){ phase='fertig'; ergebnisIn(cfg.schnell?10:1400); } };
MP.rang=function(){ return MP.liste.slice().sort(function(a,b){ var fa=a.fertig!==null, fb=b.fertig!==null;
  if(cfg.duell){ if(fa!==fb) return fa?1:-1; if(fa) return b.fertig-a.fertig; if(a.raus!==b.raus) return a.raus?1:-1; return b.s-a.s||a.nr-b.nr; }
  if(fa!==fb) return fa?-1:1; if(fa) return a.fertig-b.fertig; if(a.raus!==b.raus) return a.raus?1:-1; return b.s-a.s||a.nr-b.nr; }); };
MP.platz=function(){ return MP.rang().indexOf(MP.ich)+1; };
var vorbei=false;
function pruefeEnde(){ if(!MP.an) return; var m=MP.liste.filter(function(p){ return !p.ki; }), aus; 
  if(cfg.duell){ var da=MP.liste.filter(function(p){ return p.fertig===null&&!p.raus; }); aus=da.length<=1; } else { // weiter, sobald der Letzte im Ziel ist: echte Spieler haben 60 s nach dem Ersten, Computergegner 20 s nach dem letzten echten Spieler
    var da2=function(p){ return p.fertig!==null||p.raus; }; if(!alleDa&&m.every(da2)) alleDa=uhr||.01;
    aus=alleDa?MP.liste.every(da2)||uhr-alleDa>20:ersterZiel&&uhr-ersterZiel>60; }
  if(aus&&!vorbei){ vorbei=true; MP.vorbei=true; if(!cfg.duell) weiterIn(800); if(MP.ich.fertig===null){ phase='fertig'; if(cfg.schluss) cfg.schluss(); ergebnisIn(cfg.schnell?10:900); } if(!MP.solo&&N&&N.rolle==='h'){ lob.laeuft=false; } if(ansicht==='ergebnis') zeichne(); } }
function beende(insMenue){ var war=MP.an; halt(); M=null; MP.M=null; MP.an=MP.laeuft=false; MP.vorbei=vorbei=false; MP.liste=[]; MP.ich=null; hud.hidden=true; hud.style.display='none'; zahlE.hidden=true; menueAuf=false; shell.classList.remove('mp-an'); if(war) cfg.ende(); if(insMenue){ phase=N?'raum':'aus'; } }
MP.verlassen=function(){ trenne(false); lob=null; merken(sessionStorage,'sb3d.mp.raum',null); phase='aus'; MP.solo=false; beende(false); ansicht=''; ov.hidden=true; if(start) start.hidden=false; };
MP.neu=function(){ if(!MP.solo) return; beende(false); starteRunde(); }; // „Neustart“ im Pausenmenü, nur gegen Computer
function inRaum(){ beende(false); etappe=1; phase='raum'; if(N&&N.rolle==='h') lobbySenden(); zeig('raum'); }

// ---------- Rangliste am Rand ----------
var rz=[];
function rangBau(){ hud.innerHTML=''; vorbei=MP.vorbei=false; rz=MP.liste.map(function(p){ var d=el('div',p.ich?'ich':''), e=el('em'), n=el('span','',p.name), a=el('small'); d.appendChild(e); d.appendChild(plakette(p.farbe,p.sym)); d.appendChild(n); d.appendChild(a); return {d:d,e:e,a:a,p:p}; }); }
function rangZeigen(){ MP.rang().forEach(function(p,i){ var z=rz[p.nr], t; if(!z) return; z.e.textContent=i+1; z.d.classList.toggle('weg',p.raus||!!cfg.duell&&p.fertig!==null);
  if(cfg.duell) t=p.raus?'getrennt':p.fertig!==null?'raus':cfg.rangText?cfg.rangText(p):''; else if(p.fertig!==null) t='Ziel'; else if(p.raus) t='getrennt'; else if(p.ich) t=cfg.laenge?Math.min(100,Math.max(0,Math.round(p.s/cfg.laenge()*100)))+' %':''; else { var g=Math.round(p.s-MP.ich.s); t=MP.ich.fertig!==null?'':(g>0?'+':g<0?'−':'')+Math.abs(g)+(cfg.einheit||' m'); }
  if(z.a.textContent!==t) z.a.textContent=t; if(hud.children[i]!==z.d) hud.insertBefore(z.d,hud.children[i]||null); }); }

// ---------- Namensschilder ----------
MP.plakette=function(p){ return plakette(p.farbe,p.sym); };
// Name als Trikotdruck: Großbuchstaben mit Kontur, leicht gewölbt, auf Wunsch mit Startnummer darunter. Helle Kleidung bekommt dunkle Schrift.
MP.schriftzug=function(p,o){ o=o||{}; var B=512, H=Math.max(64,Math.round(B*(o.h||1)/(o.b||4))), c=el('canvas'), x=c.getContext('2d'), z=p.zahl, hell=o.hell!==undefined?o.hell:((z>>16&255)*.3+(z>>8&255)*.59+(z&255)*.11)>150, name=p.name.toUpperCase(), f=' "Bricolage Grotesque",system-ui,sans-serif', hN=o.nr?H*.46:H*.84, g=Math.floor(hN), i, w; c.width=B; c.height=H;
  x.textAlign='center'; x.textBaseline='middle'; x.lineJoin='round'; x.fillStyle=hell?'#0d1a2b':'#fff'; x.strokeStyle=hell?'rgba(255,255,255,.9)':'rgba(8,16,28,.85)';
  function satz(t,y,g,bogen,hoch){ x.font='800 '+g+'px'+f; x.lineWidth=Math.max(3,g*.13); var l=t.split('').map(function(q){ return x.measureText(q).width+g*.04; }), ges=l.reduce(function(a,b){ return a+b; },0), k; for(k=0;k<2;k++){ var u=-ges/2; t.split('').forEach(function(q,n){ var m=u+l[n]/2, r=m/(B/2); u+=l[n]; x.save(); x.translate(B/2+m,y+bogen*r*r); x.rotate(Math.atan(2*bogen*r/(B/2))); x.scale(1,hoch); if(k) x.fillText(q,0,0); else x.strokeText(q,0,0); x.restore(); }); } }
  do{ x.font='800 '+g+'px'+f; w=0; for(i=0;i<name.length;i++) w+=x.measureText(name[i]).width+g*.04; if(w<=B*.95) break; g-=2; }while(g>16);
  var bo=o.nr?H*.07:o.bogen||0; satz(name,o.nr?H*.25:H/2-bo*.4,g,bo,Math.max(1,Math.min(1.8,hN/g*.95))); if(o.nr) satz(String(p.nr+1),H*.76,Math.floor(H*.46),0,1); return c; };
// Legt den Schriftzug wie Stoffdruck auf die Oberfläche: Ein feines Gitter wird auf die Figur projiziert und übernimmt deren Wölbung.
// g: Gruppe, an der er hängt. o.m: Lage der Druckfläche in g (+z zeigt nach außen), o.b/o.h: Größe, o.nur(mesh): worauf gedruckt wird, o.neigen: Fläche zuerst an die Schräge anpassen, o.tief: wie weit sie sich wölben darf
MP.druck=function(p,g,o){ var NX=25, NY=o.nr?15:9, F=o.m.clone(), inv=new THREE.Matrix4(), M4=new THREE.Matrix4(), A=new THREE.Vector3(), i, j, k, n=NX*NY, tief=o.tief||.16, netze=[]; g.updateMatrixWorld(true); g.traverse(function(q){ if(q.isMesh&&!q.isInstancedMesh&&!q.userData.schild&&q.geometry.attributes.position&&(o.nur?o.nur(q):!(q.material.transparent&&q.material.map))) netze.push(q); });
  function abtasten(){ var T=new Float32Array(n).fill(-1e9), dx=o.b/(NX-1), dy=o.h/(NY-1); inv.copy(g.matrixWorld).multiply(F).invert();
    netze.forEach(function(q){ M4.multiplyMatrices(inv,q.matrixWorld); var P=q.geometry.attributes.position, I=q.geometry.index, V=new Float32Array(P.count*3), t, e=I?I.count:P.count; for(t=0;t<P.count;t++){ A.fromBufferAttribute(P,t).applyMatrix4(M4); V[t*3]=A.x; V[t*3+1]=A.y; V[t*3+2]=A.z; }
      for(t=0;t+2<e;t+=3){ var a=(I?I.getX(t):t)*3, b=(I?I.getX(t+1):t+1)*3, c=(I?I.getX(t+2):t+2)*3, ax=V[a], ay=V[a+1], bx=V[b], by=V[b+1], cx=V[c], cy=V[c+1], d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy); if(Math.abs(d)<1e-12) continue;
        var x0=Math.max(0,Math.ceil((Math.min(ax,bx,cx)+o.b/2)/dx)), x1=Math.min(NX-1,Math.floor((Math.max(ax,bx,cx)+o.b/2)/dx)), y0=Math.max(0,Math.ceil((Math.min(ay,by,cy)+o.h/2)/dy)), y1=Math.min(NY-1,Math.floor((Math.max(ay,by,cy)+o.h/2)/dy));
        for(var yy=y0;yy<=y1;yy++) for(var xx=x0;xx<=x1;xx++){ var X=xx*dx-o.b/2, Y=yy*dy-o.h/2, u=((by-cy)*(X-cx)+(cx-bx)*(Y-cy))/d, v=((cy-ay)*(X-cx)+(ax-cx)*(Y-cy))/d; if(u<-1e-4||v<-1e-4||u+v>1.0001) continue; var zz=u*V[a+2]+v*V[b+2]+(1-u-v)*V[c+2]; if(zz>T[yy*NX+xx]) T[yy*NX+xx]=zz; } } });
    return T; }
  function mittel(T){ var l=[]; for(var q=0;q<n;q++) if(T[q]>-1e8) l.push(T[q]); l.sort(function(a,b){ return a-b; }); return l.length?l[l.length>>1]:0; }
  var T=abtasten(), m;
  if(o.neigen) for(k=0;k<2;k++){ m=mittel(T); var sy=0, st=0, r=0; for(j=0;j<NY;j++) for(i=8;i<NX-8;i++){ var z=T[j*NX+i], y=(j/(NY-1)-.5)*o.h; if(Math.abs(z-m)<o.h*1.2+.05){ sy+=y*(z-m); st+=y*y; r++; } } if(!r) break; F.multiply(M4.makeTranslation(0,0,m)).multiply(new THREE.Matrix4().makeRotationX(Math.max(-1.2,Math.min(1.2,Math.atan(sy/st))))); T=abtasten(); }
  m=mittel(T); var ok=new Uint8Array(n), R=new Float32Array(n), lauf, S; for(i=0;i<n;i++){ ok[i]=Math.abs(T[i]-m)<=tief?1:0; R[i]=T[i]; }
  function nachbarn(q,f){ var X=q%NX, Y=(q-X)/NX; if(X) f(q-1); if(X<NX-1) f(q+1); if(Y) f(q-NX); if(Y<NY-1) f(q+NX); }
  for(lauf=0;lauf<NX+NY;lauf++){ var neu=[]; for(i=0;i<n;i++) if(!ok[i]){ var s=0, c=0; nachbarn(i,function(q){ if(ok[q]){ s+=R[q]; c++; } }); if(c) neu.push([i,s/c]); } if(!neu.length) break; neu.forEach(function(q){ R[q[0]]=q[1]; ok[q[0]]=1; }); } if(!ok[0]) R.fill(m); // Lücken und Ausreißer aus der Nachbarschaft füllen
  for(lauf=0;lauf<3;lauf++){ S=R.slice(); for(i=0;i<n;i++){ var su=R[i]*2, cn=2; nachbarn(i,function(q){ su+=R[q]; cn++; }); S[i]=Math.max(su/cn,R[i]-.004); } R=S; } // Falten glätten, ohne in den Stoff einzutauchen
  var geo=new THREE.PlaneGeometry(o.b,o.h,NX-1,NY-1), P=geo.attributes.position; for(i=0;i<P.count;i++){ var gx=i%NX, gy=NY-1-(i-gx)/NX; P.setZ(i,R[gy*NX+gx]+(o.ab||.008)); } geo.applyMatrix4(F); geo.computeVertexNormals();
  var tx=new THREE.CanvasTexture(MP.schriftzug(p,o)); tx.encoding=THREE.sRGBEncoding; tx.anisotropy=8; var mm=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:tx,transparent:true,depthWrite:false,roughness:o.glanz?.35:.8,metalness:0,emissive:0xffffff,emissiveMap:tx,emissiveIntensity:.22,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})); mm.userData.schild=true; mm.renderOrder=3; g.add(mm); return mm; };
// Druckfläche auf der Rückseite in Höhe y (hinten ist +z) oder oben auf dem Rücken bzw. Segel (z: Stelle längs)
MP.hinten=function(y){ return new THREE.Matrix4().makeTranslation(0,y,0); };
MP.oben=function(z){ return new THREE.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,0,z); };
// Kräftige Farben einer Figur in die Farbe des Spielers umrechnen, passt zu ACT.backen. Haut, Reifen und Chrom bleiben
MP.um=function(p){ var h={}; new THREE.Color(p.hex).convertSRGBToLinear().getHSL(h); return function(c){ if(c.s>.62&&c.l>.02&&!(c.h>.035&&c.h<.085&&c.s<.86)){ c.h=h.h; c.s=h.s; c.l=clamp(h.l*(.5+c.l*1.2),.03,.6); } }; };
MP.faerben=function(root,p){ var um=p&&MP.um(p), c=p&&new THREE.Color(), h={}; root.traverse(function(m){ if(!m.isMesh||!m.geometry) return; if(m.userData.mpG){ m.geometry.dispose(); m.geometry=m.userData.mpG; m.userData.mpG=null; } if(m.userData.mpM){ m.material.dispose(); m.material=m.userData.mpM; m.userData.mpM=null; } if(!p) return; // ohne p: Originalfarben zurück
    var f=m.geometry.attributes.color, mt=m.material, i; if(f){ m.userData.mpG=m.geometry; m.geometry=m.geometry.clone(); f=m.geometry.attributes.color; for(i=0;i<f.count;i++){ c.setRGB(f.getX(i),f.getY(i),f.getZ(i)); c.getHSL(h); um(h); c.setHSL(h.h,h.s,h.l); f.setXYZ(i,c.r,c.g,c.b); } }
    if(!Array.isArray(mt)&&mt.color&&!mt.map){ mt.color.getHSL(h); var a=h.h+'|'+h.s; um(h); if(h.h+'|'+h.s!==a){ m.userData.mpM=mt; m.material=mt.clone(); m.material.onBeforeCompile=mt.onBeforeCompile; m.material.customProgramCacheKey=mt.customProgramCacheKey; m.material.color.setHSL(h.h,h.s,h.l); } } }); };
// Drehung und Höhe beim Sturz eines Mitspielers: wegrutschen, drehen, überschlagen, abfliegen
MP.sturzlage=function(p){ var o={x:0,y:0,z:0,h:0}, art=Math.abs(Math.round(p.a[2]||0))-1, d=p.a[2]<0?-1:1, u=clamp(p.a[0]||0,0,1); if(!(p.fl&1)||art<0) return o; var e=1-(1-u)*(1-u), b=Math.sin(Math.PI*u);
  if(art===0){ o.z=-d*1.15*Math.pow(b,.6); o.y=d*.8*b; } else if(art===1){ o.y=d*12.566*e; o.z=-d*.35*b; } else if(art===2){ o.z=-d*6.2832*e; o.h=1.5*Math.abs(Math.sin(Math.PI*2*u))*(1-u*.5); } else { o.x=-6.2832*e; o.y=d*6.2832*e; o.h=3.4*b; } return o; };
MP.zielbogen=function(b,h){ var c=el('canvas'), x=c.getContext('2d'), i, j; c.width=1024; c.height=128; for(i=0;i<32;i++) for(j=0;j<4;j++){ x.fillStyle=(i+j)%2?'#111':'#fff'; x.fillRect(i*32,j*32,32,32); } x.fillStyle='#b01820'; x.fillRect(320,0,384,128); x.fillStyle='#fff'; x.font='900 100px system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('ZIEL',512,68); var t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding;
  var g=new THREE.Group(), m=new THREE.Mesh(new THREE.PlaneGeometry(b,b/8),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,toneMapped:false})), pm=new THREE.MeshBasicMaterial({color:0xf4f6f8}); m.position.y=h; g.add(m); [-1,1].forEach(function(s){ var p=new THREE.Mesh(new THREE.CylinderGeometry(b*.012,b*.012,h+b/16+12,10),pm); p.position.set(s*b/2,(h+b/16-12)/2,0); g.add(p); }); return g; };
MP.wegwerfen=function(g){ if(g.parent) g.parent.remove(g); g.traverse(function(m){ if(m.isMesh) m.geometry.dispose(); if(m.isSprite||m.userData.schild){ m.material.map.dispose(); m.material.dispose(); } }); };
MP.startplatz=function(p,b){ var n=MP.liste.length, f=function(q){ return (q.nr*3+M.seed)%8; }, r=MP.liste.filter(function(q){ return f(q)<f(p); }).length; return n<2?0:-b+2*b*r/(n-1); }; // nebeneinander, die Reihenfolge wechselt mit der Runde
MP.dunkel=function(p){ var c=new THREE.Color(p.hex); return c.multiplyScalar(.45).getHex(); };

// ---------- Rennen in den Spielen ohne eigene Gegnerlogik: Computerfahrer und Rempeln ----------
/* env: ziel (Länge), vT (Reisetempo), linie(s,p) seitlicher Weg, kante(s) [links,rechts] oder null, laenge, breite, frei() ich bin stabil,
   druck(v,dt) schiebt mich seitlich, sturz(richtung) ich gehe über den Rand, sprung(p,dt) optional Höhe der Computerfahrer.
   Zahlen ab Platz 6 im Stand: Sturzfortschritt 0 bis 1, gewünschtes seitliches Tempo (wer stärker gegenhält, gewinnt), Sturzart mal Richtung, danach frei */
MP.fahrt=function(dt,env){ if(!MP.laeuft) return; var L=MP.liste, i, p, best=-1e9; L.forEach(function(p){ if(!p.ki&&!p.raus) best=Math.max(best,p.s); });
  if(MP.chef) L.forEach(function(p){ if(!p.ki) return; var k=p.k||(p.k={ph:p.nr*1.7,off:0,offT:0,start:.15+Math.random()*.5,gut:1+(p.nr%4-1.5)*.012,drang:0,drT:4+Math.random()*6,st:0,rand:0}); k.ph+=dt;
      if(p.fertig!==null){ p.v+=(env.vT*.5-p.v)*Math.min(1,dt); p.s+=p.v*dt; return; }
      if(k.st>0){ k.st-=dt; p.v+=(env.vT*.35-p.v)*Math.min(1,dt*3); p.a[0]=1-Math.max(0,k.st)/1.6; if(k.st<=0){ p.fl=0; p.a[0]=0; } }
      var soll=env.vT*(env.tempo?env.tempo(p):1)*[.86,.95,1.02][M.st]*k.gut*(1+.035*Math.sin(k.ph*.37+p.nr))*(1+clamp((best-p.s)/240,-.16,.2)); if(uhr<k.start) soll=0; if(k.st<=0) p.v+=(soll-p.v)*(1-Math.exp(-dt*1.1)); p.s+=p.v*dt;
      k.offT-=dt; if(k.offT<=0){ k.offT=2.5+Math.random()*4; k.off=(Math.random()*2-1)*(env.streu||3); }
      var ziel=env.linie(p.s+p.v*.7,p)+k.off, r=env.kante?env.kante(p.s):null; k.drT-=dt; if(env.druck&&M.st>0&&k.drT<=0){ if(k.drT<-1.6){ k.drT=7+Math.random()*9; } else L.forEach(function(q){ if(!q.ki&&!q.raus&&!(q.fl&1)&&Math.abs(q.s-p.s)<env.laenge*1.4&&Math.abs(q.x-p.x)<env.breite*3) ziel=q.x; }); }
      if(r) ziel=clamp(ziel,r[0]+1.2,r[1]-1.2); var w=clamp((ziel-p.x)*1.3,-1,1)*(env.quer||6); p.a[1]=w; p.a[2]=p.a[2]||0; p.a[0]=p.a[0]||0; p.vx+=(w-p.vx)*(1-Math.exp(-dt*4));
      if(env.druck&&k.st<=0) L.forEach(function(q){ if(q===p||q.raus) return; var u=schub(p,q,env); if(u===null) return; p.vx=u; k.rand=.5; }); k.rand=Math.max(0,k.rand-dt); p.x+=p.vx*dt;
      if(r&&k.st<=0&&(p.x<r[0]||p.x>r[1])){ if(k.rand>0){ k.st=1.6; p.fl=1; p.a[0]=0; p.a[2]=(p.x<r[0]?-1:1)*(1+Math.floor(Math.random()*4)); if(env.weg) env.weg(p); } } if(r) p.x=clamp(p.x,r[0]-(k.st>0?2:0),r[1]+(k.st>0?2:0));
      if(env.sprung) env.sprung(p,dt); if(p.s>=env.ziel) MP.fertig(null,p); });
  var e=MP.ich; if(!env.druck||e.fertig!==null) return; e.gedr=Math.max(0,(e.gedr||0)-dt); if(!env.frei()) return;
  for(i=0;i<L.length;i++){ p=L[i]; if(p===e||p.raus||!p.ki&&!p.roh) continue; var u=schub(e,p,env); if(u===null) continue; e.gedr=.5; env.druck(u,dt,p); } if(e.gedr>0&&env.kante){ var q=env.kante(e.s); if(e.x<q[0]||e.x>q[1]){ e.gedr=0; env.sturz(e.x<q[0]?-1:1); } } };
function schub(a,b,env){ if((a.fl|b.fl)&1||Math.abs(a.h-b.h)>1.4||Math.abs(a.s-b.s)>env.laenge) return null; var dx=a.x-b.x, ov=env.breite-Math.abs(dx); if(ov<=0) return null; return ((a.a[1]||0)+(b.a[1]||0))/2+(dx?Math.sign(dx):a.nr>b.nr?1:-1)*ov*4; }

// ---------- Oberfläche ----------
function zeig(a){ ansicht=a; ov.hidden=false; if(start&&a!=='ergebnis'&&a!=='menue') start.hidden=false; zeichne(); ov.scrollTop=0; }
function zu(){ ansicht=''; ov.hidden=true; }
function knopf(text,f,kl){ var b=el('button','mp-b'+(kl?' '+kl:''),text); b.addEventListener('click',f); return b; }
function reihe(){ var r=el('div','mp-r'); for(var i=0;i<arguments.length;i++) if(arguments[i]) r.appendChild(arguments[i]); return r; }
function feld(name,inhalt){ var f=el('div','mp-f'); f.appendChild(el('span','',name)); f.appendChild(inhalt); return f; }
function segment(liste,wert,f,name){ var w=el('div','mp-wahl seg'); w.setAttribute('role','group'); w.setAttribute('aria-label',name); liste.forEach(function(l){ var b=el('button','',l[1]); b.setAttribute('aria-pressed',String(l[0]===wert)); b.addEventListener('click',function(){ f(l[0]); zeichne(); }); w.appendChild(b); }); return w; }
function kopf(t,zurueck){ var k=el('div','mp-kopf'); k.appendChild(el('h2','',t)); if(zurueck) k.appendChild(knopf(zurueck===MP.verlassen?'Verlassen':'Zurück',zurueck,'klein')); return k; }
function profil(nur){ var f=document.createDocumentFragment(), n=el('input'); n.type='text'; n.maxLength=12; n.value=hatName||P.name!=='Spieler'?P.name:''; n.placeholder='Dein Name'; n.autocomplete='nickname'; n.setAttribute('aria-label','Dein Name'); n.addEventListener('input',function(){ P.name=sauber({name:n.value}).name; hatName=true; profilMerken(); }); f.appendChild(feld('Name',n));
  var w=el('div','mp-wahl'); w.setAttribute('role','group'); w.setAttribute('aria-label','Farbe'); FARBEN.forEach(function(c,i){ var b=el('button'); b.style.background=c[1]; b.setAttribute('aria-label',c[0]); b.setAttribute('aria-pressed',String(i===P.farbe)); b.addEventListener('click',function(){ P.farbe=i; profilMerken(); zeichne(); }); w.appendChild(b); }); f.appendChild(feld('Farbe',w));
  var s=el('div','mp-wahl'); s.setAttribute('role','group'); s.setAttribute('aria-label','Symbol'); SYMBOLE.forEach(function(c,i){ var b=el('button'); b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+c[1]+'"/></svg>'; if(i===P.sym) b.style.background=FARBEN[P.farbe][1]; b.setAttribute('aria-label',c[0]); b.setAttribute('aria-pressed',String(i===P.sym)); b.addEventListener('click',function(){ P.sym=i; profilMerken(); zeichne(); }); s.appendChild(b); }); f.appendChild(feld('Symbol',s)); return f; }
function profilMerken(){ merken(localStorage,'sb3d.mp',P); }
function gegnerWahl(ab){ var f=document.createDocumentFragment(), l=[]; for(var i=ab;i<=4;i++) l.push([i,String(i)]); var n=Math.max(ab,kiN); f.appendChild(feld('Computergegner',segment(l,n,function(v){ kiN=v; merken(localStorage,'sb3d.mp.ki',v); lobbySenden(); },'Computergegner'))); if(n) f.appendChild(feld('So gut fährt der Computer'.replace('fährt',cfg.duell?'spielt':'fährt'),segment(STAERKE.map(function(s,i){ return [i,s]; }),staerke,function(v){ staerke=v; merken(localStorage,'sb3d.mp.st',v); lobbySenden(); },'Stärke der Computergegner'))); return f; }
function optWahl(){ var f=document.createDocumentFragment(); werte(); cfg.felder().forEach(function(q){ var s=el('select'); s.setAttribute('aria-label',q.name); q.werte.forEach(function(w){ var o=el('option','',w[1]); o.value=String(w[0]); o.selected=w[0]===opt[q.id]; s.appendChild(o); }); s.addEventListener('change',function(){ opt[q.id]=q.werte[s.selectedIndex][0]; lobbySenden(); }); f.appendChild(feld(q.name,s)); }); return f; }
function optText(o){ return cfg.felder().map(function(q){ var t=''; q.werte.forEach(function(w){ if(o&&w[0]===o[q.id]) t=w[1]; }); return t; }).filter(Boolean).join(' · '); }
function geste(){ if(cfg.geste) try{ cfg.geste(); }catch(e){} }
function link(){ return location.origin+location.pathname.replace(/\/index\.html$/,'/')+'?raum='+N.code; }
function erstelle(){ meldung=''; phase='suche'; lob=null; MP.solo=false; verbinde(zufall(4,ZEICHEN),'h',true); zeig('raum'); }
function beitreten(code){ code=String(code||'').toUpperCase().replace(/[^A-Z]/g,''); if(code.length!==4){ meldung='Der Code hat vier Buchstaben.'; zeichne(); return; } meldung=''; phase='suche'; lob=null; MP.solo=false; verbinde(code,'g'); zeig('raum'); }
function spielerZeile(p,rechts,vorn){ var li=el('li',p.id===ID||p.ich?'ich':''); if(vorn!==undefined) li.appendChild(el('i','',vorn)); li.appendChild(plakette(p.farbe,p.sym,32)); li.appendChild(el('b','',p.name)); if(rechts) li.appendChild(el('small','',rechts)); return li; }
var einladung='';
function zeichne(){ if(!ansicht) return; var fok=document.activeElement&&ov.contains(document.activeElement)&&document.activeElement.getAttribute('aria-label'), oben=ov.scrollTop; box.innerHTML=''; box.className='mp-box'; var u, sp=el('div','mp-sp'), l=el('div','mp-sp'), r=el('div','mp-sp'); l.style.display=r.style.display='flex'; l.style.flexDirection=r.style.flexDirection='column'; sp.appendChild(l); sp.appendChild(r);
  if(ansicht==='wahl'){ box.appendChild(kopf(cfg.titel+' mit Gegnern',function(){ zu(); })); box.appendChild(profil()); box.appendChild(knopf('Gegen Computer',function(){ zeig('solo'); },'los')); box.appendChild(knopf('Mit Freunden',function(){ meldung=''; zeig('freunde'); },'los')); }
  if(ansicht==='solo'){ box.classList.add('breit'); box.appendChild(kopf('Gegen Computer',function(){ zeig('wahl'); })); l.appendChild(gegnerWahl(1)); r.appendChild(optWahl()); box.appendChild(sp); box.appendChild(knopf('Starten',function(){ geste(); MP.solo=true; etappe=1; starteRunde(); },'los')); }
  if(ansicht==='freunde'){ box.appendChild(kopf('Mit Freunden',function(){ meldung=''; zeig('wahl'); })); if(meldung) box.appendChild(el('p','mp-fehler',meldung)); box.appendChild(el('p','','Eröffne einen Raum und lade bis zu drei Freunde ein. Jeder spielt auf seinem eigenen Handy.')); box.appendChild(knopf('Raum eröffnen',function(){ geste(); erstelle(); },'los'));
    var c=el('input','code'); c.maxLength=4; c.placeholder='CODE'; c.autocapitalize='characters'; c.autocomplete='off'; c.spellcheck=false; c.setAttribute('aria-label','Einladungscode'); c.value=einladung; c.addEventListener('input',function(){ einladung=c.value; }); var los=function(){ geste(); beitreten(c.value); }; c.addEventListener('keydown',function(e){ if(e.key==='Enter') los(); }); box.appendChild(feld('Einladungscode eingeben',c)); box.appendChild(knopf('Beitreten',los)); }
  if(ansicht==='einladung'){ box.appendChild(kopf('Du bist eingeladen',function(){ zeig('wahl'); })); if(meldung) box.appendChild(el('p','mp-fehler',meldung)); box.appendChild(el('p','',cfg.titel+' im Raum '+einladung+'. Wähle deinen Namen, eine Farbe und ein Symbol.')); box.appendChild(profil()); box.appendChild(knopf('Beitreten',function(){ geste(); beitreten(einladung); },'los')); }
  if(ansicht==='raum'){ var chef=N&&N.rolle==='h'; box.appendChild(kopf(phase==='suche'&&!lob?'Verbinden':'Raum',MP.verlassen)); if(N&&N.info) box.appendChild(el('p','mp-fehler',N.info)); if(!lob){ if(!(N&&N.info)) box.appendChild(el('p','','Einen Moment …')); return; }
    box.classList.add('breit'); box.appendChild(sp); l.appendChild(el('div','mp-code',N.code)); var w=el('a','mp-b wa','Per WhatsApp einladen'); w.target='_blank'; w.rel='noopener'; w.href='https://wa.me/?text='+encodeURIComponent('Spiel mit mir: '+cfg.titel+'! Tippe auf den Link: '+link()+'\nOder gib im Spiel unter „Mit Freunden“ den Code '+N.code+' ein.');
    var k=knopf('Link kopieren',function(){ var t=link(); (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){ k.textContent='Kopiert'; },function(){ k.textContent='Code: '+N.code; }); }); l.appendChild(w); l.appendChild(reihe(k));
    var ul=el('ul','mp-liste'); lob.sp.forEach(function(p){ ul.appendChild(spielerZeile(p,(p.id===lob.chef?'Gastgeber':'')+(p.id===ID?(p.id===lob.chef?', du':'du'):''))); }); var ki=chef?kiN:lob.ki; for(u=0;u<ki;u++){ var li=el('li'); li.appendChild(el('b','',KI[u])); li.appendChild(el('small','','Computer')); ul.appendChild(li); } r.appendChild(ul);
    if(chef){ r.appendChild(gegnerWahl(0)); r.appendChild(optWahl()); var n=lob.sp.length+kiN, b=knopf(n<2?'Warte auf Mitspieler':'Starten',starteRunde,'los'); b.disabled=n<2; box.appendChild(b); } else { r.appendChild(el('p','',optText(lob.opt))); box.appendChild(el('p','',lob.laeuft?'Es läuft gerade eine Runde. Bei der nächsten bist du dabei.':'Gleich geht es los, sobald der Gastgeber startet.')); } }
  if(ansicht==='ergebnis'&&MP.ich){ var rg=MP.rang(), pl=rg.indexOf(MP.ich)+1, ganz=MP.vorbei; box.appendChild(kopf(cfg.duell&&!ganz?'Du bist raus':pl===1?'Gewonnen!':'Platz '+pl)); var o=el('ul','mp-liste'); rg.forEach(function(p,i){ var t; if(cfg.duell) t=(cfg.rangText?cfg.rangText(p):'')+(p.raus?' getrennt':''); else t=p.fertig!==null?zeitText(p.fertig):p.raus?'getrennt':ganz&&!p.ki?'nicht im Ziel':'unterwegs'; o.appendChild(spielerZeile(p,t,i+1+'.')); }); box.appendChild(o);
    var h=MP.solo||N&&N.rolle==='h'; if(!cfg.duell){ if(ganz){ var wk=h?knopf(weiterText(),naechste,'los'):el('p','',weiterText()); wk.id='mpWeiter'; box.appendChild(wk); } else box.appendChild(el('p','','Sobald alle im Ziel sind, startet die nächste Etappe.')); } else if(h){ box.appendChild(knopf(ganz||MP.solo?'Noch einmal':'Warte auf die anderen',function(){ var s=MP.solo; beende(false); if(!s) phase='raum'; starteRunde(); },'los')); if(!ganz&&!MP.solo) box.lastChild.disabled=true; } else box.appendChild(el('p','','Der Gastgeber startet die nächste Runde.')); box.appendChild(reihe(MP.solo?knopf('Einstellungen',function(){ beende(false); phase='aus'; zeig('solo'); }):knopf('Zum Raum',inRaum),knopf('Verlassen',MP.verlassen))); }
  if(ansicht==='menue'){ box.appendChild(kopf('Menü')); box.appendChild(el('p','','Die anderen spielen weiter.')); box.appendChild(knopf('Weiterspielen',MP.menue,'los')); var ton=document.getElementById('btnPauseSound'), fo=document.getElementById('btnPauseFormat'); if(ton) box.appendChild(knopf(ton.textContent,function(){ ton.click(); zeichne(); })); if(fo) box.appendChild(knopf(fo.textContent,function(){ fo.click(); MP.menue(); })); box.appendChild(knopf('Runde verlassen',MP.verlassen)); }
  if(fok){ var z=box.querySelector('[aria-label="'+fok+'"]'); if(z&&z.focus) z.focus({preventScroll:true}); } ov.scrollTop=oben; }
MP.menue=function(){ if(!MP.an||phase!=='spiel') return; if(ansicht==='menue') zu(); else zeig('menue'); };
var wach=null; function wachBleiben(){ if(wach||!navigator.wakeLock) return; navigator.wakeLock.request('screen').then(function(w){ wach=w; w.addEventListener('release',function(){ wach=null; }); if(!N) w.release(); },function(){}); }
document.addEventListener('visibilitychange',function(){ if(document.hidden||!N) return; wachBleiben(); if(N.ws&&N.ws.readyState===1) return; if(!N.ws||N.ws.readyState>1){ N.versuch=0; spaeter(N,50); } });
window.addEventListener('pagehide',function(){ if(N&&N.ws) try{ N.ws.close(); }catch(e){} });

if(btn){ var kn=el('button','mp-knopf'); kn.id='btnMehrspieler'; kn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11a4 4 0 1 0-.1 0zM17 11a3 3 0 1 0-.1 0zM1 20c0-5 3-7 7-7s7 2 7 7zM17 20c0-3-.7-5-2-6.500 4-1 8 1 8 6.500z"/></svg><span>Mehrspieler</span>'; kn.addEventListener('click',function(e){ e.stopPropagation(); meldung=''; opt={}; zeig('wahl'); }); btn.parentNode.insertBefore(kn,btn.nextSibling); }
window.addEventListener('load',function(){ var q=/[?&]raum=([A-Za-z]{4})\b/.exec(location.search), alt=lesen(sessionStorage,'sb3d.mp.raum');
  if(q) try{ history.replaceState(null,'',location.pathname+location.search.replace(/[?&]raum=[A-Za-z]{4}/,'').replace(/^&/,'?')); }catch(e){}
  if(alt&&alt.spiel===cfg.spiel&&Date.now()-alt.t<1200000&&(!q||q[1].toUpperCase()===alt.code)){ phase='suche'; verbinde(alt.code,alt.rolle); zeig('raum'); return; }
  if(q){ einladung=q[1].toUpperCase(); zeig('einladung'); } });
MP.test={ sim:function(v){ simuliert=v; }, netz:function(){ return N; }, lobby:function(){ return lob; }, phase:function(){ return phase; }, code:function(){ return N&&N.code; }, solo:function(ki,st,o){ kiN=ki; staerke=st; opt=o||{}; MP.solo=true; starteRunde(); }, uhr:function(v){ uhr=v; }, erneuern:function(){ oeffne(N,true); } };
return MP;
};
})();
