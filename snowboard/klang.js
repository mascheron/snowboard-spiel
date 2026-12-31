/* Klang des Snowboard-Spiels: Fahrgeräusche, Umgebung und Musik.
   K=SnowKlang({ctx, aus, buf, lage}): ctx = AudioContext, aus = Hauptregler der Geräusche, buf = Rauschen (Schleife 0,25 bis 6 s),
   lage() liefert den Fahrzustand (siehe index.html). K.tick(dt) steuert die Geräusche.
   SnowMusik läuft getrennt davon: eigene Stücke aus werkzeuge/snowboard_musik.py, Bedienung in der Pause und in den Einstellungen. */
(function(){
"use strict";
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function rnd(a,b){ return a+Math.random()*(b-a); }

// ---------- Fahrgeräusche ----------
// Jeder Schnee klingt anders. f: Klangfarbe des Gleitens in Hz, gleit: Lautstärke, korn: Knirschen, kante: Klangfarbe der Kante, wind: Fahrtwind, weich: Pulver dämpft, eis: Kratzen, vogel: Vögel in der Nähe
var GRUND={
  piste:    { f:2500, gleit:1,   korn:.55, kante:2100, wind:1,    weich:.2, eis:0,  vogel:.5 },
  wald:     { f:1500, gleit:.9,  korn:.35, kante:1300, wind:.6,   weich:.8, eis:0,  vogel:1 },
  buckel:   { f:1900, gleit:.8,  korn:.8,  kante:1700, wind:.75,  weich:.5, eis:0,  vogel:.4 },
  downhill: { f:3100, gleit:1.1, korn:.5,  kante:2500, wind:1.45, weich:0,  eis:.2, vogel:.1 },
  grat:     { f:2200, gleit:.85, korn:.45, kante:1900, wind:1.55, weich:.3, eis:.1, vogel:.25 },
  park:     { f:2900, gleit:1,   korn:.7,  kante:2300, wind:.8,   weich:.1, eis:0,  vogel:.4 },
  rinne:    { f:1300, gleit:1.05,korn:.3,  kante:1150, wind:.5,   weich:.9, eis:0,  vogel:.15 },
  gletscher:{ f:3900, gleit:.8,  korn:1,   kante:3300, wind:1.15, weich:0,  eis:1,  vogel:0 }
};
window.SnowKlang=function(o){
  var A=o.ctx, sr=A.sampleRate, G=Object.assign({},GRUND.piste), t=0, takt=0, alt={seite:0,h:null,vh:0,luft:false}, schwungT=0, vogelT=6, rauh=.5, rauhZ=.5, boeP=0;
  // Knirschen: viele winzige, ungleich laute Körner statt gleichmäßigem Rauschen
  var n=sr*5|0, korn=A.createBuffer(1,n,sr), d=korn.getChannelData(0), i, k;
  for(i=0;i<n;i+=1+(-Math.log(1-Math.random())*sr/150|0)){ var a=Math.pow(Math.random(),3), l=sr*rnd(.001,.007)|0; for(k=0;k<l&&i+k<n;k++) d[i+k]+=(Math.random()*2-1)*a*Math.pow(1-k/l,2); }
  function pan(p){ if(!A.createStereoPanner) return null; var q=A.createStereoPanner(); q.pan.value=p||0; return q; }
  function schicht(buf,typ,f,q,rate){
    var s=A.createBufferSource(), fl=A.createBiquadFilter(), g=A.createGain(), p=pan(0); s.buffer=buf; s.loop=true; if(buf===o.buf){ s.loopStart=.25; s.loopEnd=6; } s.playbackRate.value=rate; fl.type=typ; fl.frequency.value=f; fl.Q.value=q; g.gain.value=0;
    s.connect(fl); fl.connect(g); if(p){ g.connect(p); p.connect(o.aus); } else g.connect(o.aus); s.start(0,Math.random()*4); return { f:fl.frequency, g:g.gain, r:s.playbackRate, p:p&&p.pan };
  }
  var S={ wind:schicht(o.buf,'lowpass',260,.4,.8), heul:schicht(o.buf,'bandpass',520,9,1), pfeif:schicht(o.buf,'bandpass',830,14,.9), fahrt:schicht(o.buf,'bandpass',1200,.6,1.1),
    gleit:schicht(o.buf,'bandpass',2400,.6,1.3), tief:schicht(o.buf,'lowpass',420,.7,.6), kante:schicht(o.buf,'bandpass',1900,1.4,1), korn:schicht(korn,'highpass',1300,.5,1), eis:schicht(korn,'bandpass',4600,5,1.7) };
  function set(p,x,tc){ if(p) p.setTargetAtTime(x,A.currentTime,tc||.12); }

  // Einzelgeräusch aus Rauschen: schwillt in "an" Sekunden an, klingt in "ab" aus, Filter gleitet von f0 nach f1, wandert von p0 nach p1
  function hauch(v,f0,f1,an,ab,p0,p1,q,typ){
    try{ var s=A.createBufferSource(), fl=A.createBiquadFilter(), g=A.createGain(), p=pan(p0), w=A.currentTime, e=w+an+ab; s.buffer=o.buf; s.playbackRate.value=rnd(.85,1.2); fl.type=typ||'bandpass'; fl.Q.value=q||.9;
      fl.frequency.setValueAtTime(f0,w); fl.frequency.exponentialRampToValueAtTime(f1,e); g.gain.setValueAtTime(.0001,w); g.gain.linearRampToValueAtTime(v,w+an); g.gain.exponentialRampToValueAtTime(.0005,e);
      s.connect(fl); fl.connect(g); if(p){ p.pan.linearRampToValueAtTime(p1===undefined?p0:p1,e); g.connect(p); p.connect(o.aus); } else g.connect(o.aus); s.start(w,Math.random()*4,an+ab+.05); }catch(err){}
  }
  function ton(f0,f1,v,ab,p0,wann){
    try{ var s=A.createOscillator(), g=A.createGain(), p=pan(p0), w=A.currentTime+(wann||0); s.frequency.setValueAtTime(f0,w); s.frequency.exponentialRampToValueAtTime(f1,w+ab); g.gain.setValueAtTime(.0001,w); g.gain.linearRampToValueAtTime(v,w+Math.min(.012,ab*.3)); g.gain.exponentialRampToValueAtTime(.0002,w+ab);
      s.connect(g); if(p){ g.connect(p); p.connect(o.aus); } else g.connect(o.aus); s.start(w); s.stop(w+ab+.02); }catch(err){}
  }
  function vogel(){ // drei Rufe, jedes Mal in anderer Tonhöhe, Länge und Richtung
    var p=rnd(-.9,.9), f=rnd(2600,4200), v=rnd(.008,.018), art=Math.random()*3|0, m=2+(Math.random()*4|0), j;
    for(j=0;j<m;j++){ if(art===0) ton(f,f*1.28,v,.09,p,j*.17); else if(art===1) ton(f*1.2,f*.86,v,.16,p,j*.26); else { ton(f,f*1.1,v,.05,p,j*.12); ton(f*1.32,f*1.2,v*.7,.05,p,j*.12+.055); } }
  }

  return {
    tick:function(dt){
      t+=dt; takt-=dt; if(takt>0) return; var z=.05-takt; takt=.05; z=Math.min(z,.2);
      var L=o.lage(), on=L.faehrt, amb=L.pause?0:(on?1:.6), v=on?clamp(L.tempo/30,0,1.15):0, luft=L.luft, boden=on&&!luft&&!L.sturz?1:0, g=L.wind, ziel=GRUND[L.grund]||GRUND.piste, w;
      for(w in G) G[w]+=(ziel[w]-G[w])*Math.min(1,z*1.6); // Schnee wechselt weich
      // Untergrund ist nie gleichmäßig: harte und weiche Stellen kommen in unregelmäßigen Abständen
      if(Math.random()<z*(1+v*2.2)) rauhZ=Math.pow(Math.random(),1.4); rauh+=(rauhZ-rauh)*Math.min(1,z*7);
      var c=clamp(L.kante,-1,1), tief=Math.abs(c), brems=boden*clamp(L.brems,0,1), s=boden*v, seit=clamp(c*.55,-.6,.6);
      boeP+=(Math.sin(t*.23)*.5+Math.sin(t*.61+2)*.3-boeP)*z;

      set(S.wind.f,170+g*250+v*300*G.wind+(luft?160:0),.2); set(S.wind.g,amb*(.06+g*.12+v*.07*G.wind),.2); set(S.wind.p,boeP);
      set(S.heul.f,380+g*330+Math.sin(L.zeit*.7)*60,.25); set(S.heul.g,amb*g*g*(.32+(luft?.4:0))*G.wind,.25); set(S.heul.p,-boeP);
      set(S.pfeif.f,700+g*420+Math.sin(L.zeit*1.1+2)*90,.3); set(S.pfeif.g,amb*Math.max(0,g-.45)*.5*G.wind,.25);
      var dreh=clamp(Math.abs(L.dreh)/9,0,1), puls=luft?.55+.45*Math.sin(L.winkel*2):1; // beim Drehen rauscht die Luft im Takt der Drehung
      set(S.fahrt.f,650+v*1100+(luft?350+dreh*700*puls:0),luft?.05:.15); set(S.fahrt.g,amb*(v*v*.20*G.wind+(luft?.10+Math.min(.12,L.luftT*.09)+dreh*.30*puls:0)),luft?.05:.15); set(S.fahrt.p,luft?Math.sin(L.winkel)*.5*dreh:0,.06);

      var hart=1-G.weich*.7;
      set(S.gleit.f,G.f*(.55+v*.45+rauh*.25),.08); set(S.gleit.g,s*G.gleit*(.08+.18*rauh)*(1-tief*.4),luft?.03:.08); set(S.gleit.p,-seit*.4);
      set(S.tief.f,240+v*260+G.weich*120); set(S.tief.g,s*(.09+.17*G.weich)*(.6+.6*rauh),luft?.03:.1);
      set(S.kante.f,G.kante*(.72+tief*.45+v*.2)*(1+brems*.15),.07); set(S.kante.g,s*(tief*tief*.55+brems*.42)*(.75+.5*rauh)*(1-G.weich*.25),luft?.03:.06); set(S.kante.p,seit);
      set(S.korn.f,900+hart*900); set(S.korn.r,.55+v*.8+tief*.3,.1); set(S.korn.g,s*G.korn*(.6+1.7*rauh*rauh+tief*1.4+brems*1),luft?.03:.07); set(S.korn.p,seit*.7);
      set(S.eis.f,3800+tief*1500+rauh*900,.05); set(S.eis.r,1.2+v*1.1,.1); set(S.eis.g,s*G.eis*(tief*2.6+brems*2+rauh*rauh*.5),.05); set(S.eis.p,seit);

      // Kantenwechsel: jeder Schwung beginnt mit einem eigenen Rauschen, je nach Tempo und Schnee
      schwungT-=z; var seite=tief>.3?Math.sign(c):0;
      if(seite&&seite!==alt.seite){ if(boden&&v>.22&&schwungT<=0&&alt.seite){ var kr=.10+.22*v; hauch(kr*rnd(.75,1.15),G.kante*rnd(.55,.8),G.kante*rnd(1.1,1.7),rnd(.07,.14),rnd(.22,.42)+G.weich*.2,-seite*.1,seite*.65,.8); schwungT=.35; } alt.seite=seite; }

      // Wellen und Buckel: das Board staucht sich hörbar in die Mulde
      if(boden&&alt.h!==null&&!alt.luft){ var vh=(L.hoehe-alt.h)/z, stoss=vh-alt.vh; if(stoss>1.7&&v>.2) hauch(clamp((stoss-1.2)*.075,.04,.34),rnd(420,700)*(1.3-G.weich*.4),130,.012,rnd(.12,.2),rnd(-.2,.2),undefined,.7,'lowpass'); alt.vh=vh; } else alt.vh=0;
      alt.h=boden?L.hoehe:null; alt.luft=luft;

      // Bäume, Felsen und Tore ziehen links und rechts vorbei
      if(on&&v>.3) L.vorbei(function(typ,dx){ var nah=1-Math.abs(dx)/9, p=clamp(dx/3,-1,1); if(nah<=0) return; hauch(nah*v*(typ==='tree'?.30:.20),typ==='tree'?rnd(700,1000):rnd(1100,1700),typ==='tree'?380:600,.09,rnd(.2,.32),p*.6,p,1.1); });

      vogelT-=z; if(vogelT<=0){ vogelT=rnd(5,16); if(amb&&!L.nacht&&g<.62&&!luft&&Math.random()<G.vogel) vogel(); }
    },
    // Aufschlag im Schnee: Körper, Tiefe und nachrieselnder Schnee, nie zweimal gleich
    aufschlag:function(vol,f,dauer){ var r=rnd(.82,1.2); hauch(vol*rnd(.85,1.05),f*r,120,.004,dauer*rnd(.9,1.25),rnd(-.15,.15),undefined,.5,'lowpass'); if(vol>.45) ton(105*r,42,Math.min(.4,vol*.36),.2,0); if(vol>.28) hauch(vol*.16,rnd(2600,3800),rnd(1100,1700),.05,dauer+rnd(.25,.6),rnd(-.4,.4),rnd(-.5,.5),.6); }
  };
};

// ---------- Musik ----------
var SONGS=[['erstes-licht','Erstes Licht'],['polarblau','Polarblau'],['goldene-stunde','Goldene Stunde'],['zwei-spuren','Zwei Spuren'],['langsam-fallen','Langsam fallen'],['ueber-den-wolken','Über den Wolken']];
function lesen(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function merken(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
window.SnowMusik=function(){
  var A=null, regler=null, stumm=false, an=lesen('sb3d.snow.musik')!=='aus', laut=lesen('sb3d.snow.laut'), nr=(parseInt(lesen('sb3d.snow.song'),10)+1||0)%SONGS.length, spielt=null, versuch=0, laedt=false, fehler=false, reihen=[]; // jeder Besuch beginnt mit dem nächsten Song
  laut=laut===null||isNaN(+laut)?80:clamp(+laut,0,100);
  function pegel(){ if(regler) regler.gain.setTargetAtTime(stumm?0:Math.pow(laut/100,1.6)*1.15,A.currentTime,.06); }
  function weg(q,dauer){ if(!q) return; q.s.onended=null; q.g.gain.setTargetAtTime(0,A.currentTime,dauer/4); try{ q.s.stop(A.currentTime+dauer); }catch(e){} }
  function lade(i){ var c=window.AbortController?new AbortController():null, uhr=c&&setTimeout(function(){ c.abort(); },20000);
    return fetch('snowboard/'+SONGS[i][0]+'.mp3',c?{signal:c.signal}:{}).then(function(r){ if(!r.ok) throw 0; return r.arrayBuffer(); }).then(function(b){ clearTimeout(uhr); return new Promise(function(ok,nein){ A.decodeAudioData(b,ok,nein); }); }); }
  function spiele(rest){ // der alte Song läuft weiter, bis der neue geladen ist
    if(!A||!an) { zeige(); return; }
    var n=++versuch, i=nr; laedt=true; fehler=false; zeige();
    lade(i).then(function(buf){ if(n!==versuch||!an) return; laedt=false; weg(spielt,1.6);
      var s=A.createBufferSource(), g=A.createGain(); s.buffer=buf; s.connect(g); g.connect(regler); g.gain.value=0; g.gain.setTargetAtTime(1,A.currentTime,.25); s.start(); spielt={s:s,g:g,nr:i}; merken('sb3d.snow.song',i);
      s.onended=function(){ s.onended=null; if(spielt&&spielt.s===s){ spielt=null; if(!laedt) wechsle(1); } }; zeige();
    }).catch(function(){ if(n!==versuch) return; if(rest>1){ nr=(nr+1)%SONGS.length; spiele(rest-1); } else { laedt=false; fehler=true; if(spielt) nr=spielt.nr; zeige(); } }); // ohne Netz: der nächste gespeicherte Song
  }
  function wechsle(d){ nr=(nr+d+SONGS.length)%SONGS.length; if(!an){ an=true; merken('sb3d.snow.musik','an'); } spiele(SONGS.length); }
  function schalte(){ an=!an; merken('sb3d.snow.musik',an?'an':'aus'); if(an) spiele(SONGS.length); else { versuch++; laedt=false; weg(spielt,.5); spielt=null; zeige(); } }
  function zeige(){ reihen.forEach(function(r){ r.name.textContent=SONGS[nr][1]; r.info.textContent=!an?'Musik aus':fehler?'Song konnte nicht geladen werden':laedt?'lädt …':'Song '+(nr+1)+' von '+SONGS.length; r.el.classList.toggle('aus',!an); r.note.setAttribute('aria-pressed',String(an)); r.note.setAttribute('aria-label',an?'Musik ausschalten':'Musik einschalten'); }); }
  var css=document.createElement('style');
  css.textContent='.musik-reihe{display:flex;align-items:center;gap:4px;margin:0 0 8px;padding:3px;border-radius:14px;background:var(--surface2);border:1.5px solid var(--line);color:var(--ink)}'+
    '.musik-reihe button{flex:0 0 46px;height:42px;min-height:0;padding:0;border:0;border-radius:11px;background:var(--line);color:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent}.musik-reihe button:active{transform:scale(.94)}.musik-reihe button:focus-visible{outline:3px solid #ffd23f;outline-offset:1px}'+
    '.musik-reihe button svg{width:21px;height:21px;fill:currentColor}.musik-reihe .weiter{background:var(--navy);color:#fff}.musik-reihe .note{background:none}'+
    '.musik-reihe div{flex:1;min-width:0;text-align:center;line-height:1.2}.musik-reihe b,.musik-reihe small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.musik-reihe b{font-size:.95rem}.musik-reihe small{font-size:.72rem;opacity:.75}'+
    '.musik-reihe .strich{display:none}.musik-reihe.aus .strich{display:inline}.musik-reihe.aus b{opacity:.5}';
  document.head.appendChild(css);
  function svg(d){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>'; }
  function reihe(vor){ if(!vor) return; var el=document.createElement('div'); el.className='musik-reihe'; el.setAttribute('role','group'); el.setAttribute('aria-label','Musik');
    el.innerHTML='<button type="button" class="note">'+svg('<path d="M9 4.500v10.200a3.300 3.300 0 1 0 2 3V8.500l7-1.700v5.900a3.300 3.300 0 1 0 2 3V2z"/><path class="strich" d="M3 3l18 18" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/>')+'</button><button type="button" class="zurueck" aria-label="Voriger Song">'+svg('<path d="M19 5v14l-10-7zM5 5h3v14H5z"/>')+'</button><div aria-live="polite"><b></b><small></small></div><button type="button" class="weiter" aria-label="Nächster Song">'+svg('<path d="M5 5v14l10-7zM16 5h3v14h-3z"/>')+'</button>';
    vor.parentNode.insertBefore(el,vor); var q=function(s){ return el.querySelector(s); };
    [['.note',schalte],['.zurueck',function(){ wechsle(-1); }],['.weiter',function(){ wechsle(1); }]].forEach(function(a){ q(a[0]).addEventListener('click',function(e){ e.stopPropagation(); if(M.wecke) M.wecke(); a[1](); }); });
    reihen.push({el:el,name:q('b'),info:q('small'),note:q('.note')}); }
  var M={
    wecke:null, // vom Spiel gesetzt: AudioContext anlegen, falls noch nicht gefahren wurde
    start:function(ctx){ if(A) return; A=ctx; regler=A.createGain(); regler.gain.value=0; regler.connect(A.destination); pegel(); spiele(SONGS.length); },
    stumm:function(s){ stumm=s; pegel(); }, weiter:function(){ if(M.wecke) M.wecke(); wechsle(1); },
    info:function(){ return { nr:nr, spielt:spielt&&spielt.nr, laedt:laedt, an:an, fehler:fehler, regler:regler }; }
  };
  reihe(document.querySelector('#pauseOverlay .over-row'));
  var gitter=document.querySelector('#settingsPanel .settings-grid');
  if(gitter){ var l=document.createElement('label'), r=document.createElement('input'), wert; l.innerHTML='<span>Musik</span><span></span>'; wert=l.lastChild; gitter.parentNode.insertBefore(l,gitter); reihe(gitter);
    r.type='range'; r.min=0; r.max=100; r.step=5; r.value=laut; r.setAttribute('aria-label','Lautstärke der Musik'); r.style.marginBottom='10px'; gitter.parentNode.insertBefore(r,gitter);
    var text=function(){ wert.textContent=laut+' %'; }; text(); r.addEventListener('input',function(){ laut=+r.value; merken('sb3d.snow.laut',laut); text(); pegel(); }); }
  zeige(); return M;
};
})();
