/* Rallye, Teil 3: Klang.
   Jeder Motor klingt nach seiner Bauart: Aus Zylinderzahl, Zündfolge und Auspuffrohr (motor in autos.js) wird je Auto
   eine eigene Klangschleife gerechnet, einmal unter Last und einmal im Schiebebetrieb. Dazu kommen Turbopfeifen, Abblasventil,
   Fehlzündungen und Getriebesingen, je nach Auto verschieden stark. Der Beifahrer spricht über die Sprachausgabe des Geräts. */
(function(){
"use strict";
var M=window.RALLYE, clamp=M.clamp, mix=M.mix, BASIS=3000, TAKTE=14;
/* Klangschleife über 14 Arbeitsspiele bei 3000 Umdrehungen. last: true = unter Gas, false = Gas weg */
M.motorSchleife=function(rate,m,last){ var takt=120/BASIS, n=Math.round(rate*takt*TAKTE), d=new Float32Array(n), rnd=M.Zufall(m.zyl*17+Math.round(m.ton)), f1=m.ton, f2=m.ton*2.72, f3=m.ton*6.1, a1=last?.0085+m.tief*.007:.006+m.tief*.006, lang=Math.round(rate*.045), c, i, k;
  for(c=0;c<TAKTE;c++) for(i=0;i<m.zuend.length;i++){ var t0=(c+m.zuend[i])*takt+(rnd()-.5)*.0011*m.rau, A=m.laut[i]*(1+(rnd()-.5)*.5*m.rau*(last?.7:1.5)), p0=Math.round(t0*rate), ph=0;
    for(k=0;k<lang;k++){ var t=k/rate, an=Math.min(1,t/.0005), y=Math.sin(6.2832*f1*t)*Math.exp(-t/a1)*(.75+m.tief*.6); y+=Math.sin(6.2832*f2*t+.4)*Math.exp(-t/(a1*.45))*(last?.62:.28); y+=Math.sin(6.2832*f3*t)*Math.exp(-t/.0016)*(last?.42:.10); ph+=(rnd()*2-1-ph)*.5; y+=ph*Math.exp(-t/.0022)*m.rau*(last?1.1:.5); d[((p0+k)%n+n)%n]+=A*an*y; } }
  var sum=0, mi=0; for(i=0;i<n;i++) mi+=d[i]/n; for(i=0;i<n;i++){ d[i]=Math.tanh((d[i]-mi)*(last?1.5:.9)); sum+=d[i]*d[i]; } var g=.24/Math.sqrt(sum/n); for(i=0;i<n;i++) d[i]*=g; return d; };

M.Klang=function(stummAnfang){ var ac=null, haupt=null, stumm=stummAnfang, K={}, buf=null, T={}, ich=null, fremd=[null,null], schleifen={}, tick=0;
  function setT(p,x,t){ p.setTargetAtTime(x,ac.currentTime,t||.05); }
  function schleife(id,last){ var k=id+last; if(!schleifen[k]){ var d=M.motorSchleife(ac.sampleRate,M.MODELLE[id].motor,last), b=ac.createBuffer(1,d.length,ac.sampleRate); b.getChannelData(0).set(d); schleifen[k]=b; } return schleifen[k]; }
  function rausch(typ,f,q){ var s=ac.createBufferSource(), fl=ac.createBiquadFilter(), g=ac.createGain(); s.buffer=buf; s.loop=true; fl.type=typ; fl.frequency.value=f; fl.Q.value=q; g.gain.value=0; s.connect(fl); fl.connect(g); g.connect(haupt); s.start(0,Math.random()*2); return {f:fl.frequency,g:g.gain}; }
  function ton(typ){ var o=ac.createOscillator(), g=ac.createGain(); o.type=typ; g.gain.value=0; o.connect(g); g.connect(haupt); o.start(); return {f:o.frequency,g:g.gain}; }
  function Stimme(id){ var m=M.MODELLE[id].motor, fl=ac.createBiquadFilter(), ko=ac.createBiquadFilter(), g=ac.createGain(), q=[true,false].map(function(l){ var s=ac.createBufferSource(), v=ac.createGain(); s.buffer=schleife(id,l); s.loop=true; v.gain.value=0; s.connect(v); v.connect(ko); s.start(); return {s:s,r:s.playbackRate,g:v.gain}; }); fl.type='lowpass'; fl.Q.value=.8; ko.type='peaking'; ko.frequency.value=m.ton*2.3; ko.Q.value=1.1; ko.gain.value=5+m.tief*5; g.gain.value=0; ko.connect(fl); fl.connect(g); g.connect(haupt);
    return { id:id, m:m, dreh:function(rpm,last,laut){ var r=rpm/BASIS; q.forEach(function(x){ setT(x.r,r,.025); }); setT(q[0].g,.18+.82*last,.05); setT(q[1].g,.85*(1-last*.8),.06); setT(fl.frequency,420+last*3300+rpm*.42,.05); setT(g.gain,laut,.05); }, stumm:function(){ setT(g.gain,0,.08); }, weg:function(){ setT(g.gain,0,.04); setTimeout(function(){ q.forEach(function(x){ try{ x.s.stop(); }catch(e){} }); g.disconnect(); },300); } }; }
  K.an=function(){ try{ if(!ac){ ac=new (window.AudioContext||window.webkitAudioContext)(); haupt=ac.createGain(); haupt.gain.value=stumm?0:.9; var co=ac.createDynamicsCompressor(); haupt.connect(co); co.connect(ac.destination); var n=ac.sampleRate*3; buf=ac.createBuffer(1,n,ac.sampleRate); var d=buf.getChannelData(0); for(var i=0;i<n;i++) d[i]=Math.random()*2-1;
      T={ wind:rausch('bandpass',700,.5), roll:rausch('lowpass',320,.6), stein:rausch('bandpass',2400,1.4), reif:rausch('bandpass',1250,5), wasser:rausch('bandpass',900,.6), regen:rausch('highpass',2600,.4), volk:rausch('bandpass',850,.7), turbo:ton('sine'), turboR:rausch('bandpass',6000,6), getr:ton('triangle') }; }
      if(ac.state!=='running') ac.resume(); }catch(e){} };
  K.bereit=function(){ return !!ac; };
  K.stumm=function(s){ stumm=s; if(haupt) haupt.gain.value=s?0:.9; if(s&&window.speechSynthesis) speechSynthesis.cancel(); };
  K.ruhe=function(s){ if(ac){ if(s) ac.suspend(); else ac.resume(); } };
  K.auto=function(id){ if(!ac) return; if(ich&&ich.id===id) return; if(ich) ich.weg(); ich=Stimme(id); };
  K.schlag=function(v,f,d,typ){ if(!ac||stumm) return; try{ var s=ac.createBufferSource(), fl=ac.createBiquadFilter(), g=ac.createGain(), t=ac.currentTime; s.buffer=buf; fl.type=typ||'lowpass'; fl.frequency.setValueAtTime(f,t); fl.frequency.exponentialRampToValueAtTime(typ?f*.6:90,t+d); g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.001,t+d); s.connect(fl); fl.connect(g); g.connect(haupt); s.start(t,Math.random()*2,d+.05); }catch(e){} };
  K.piep=function(f,d,v){ if(!ac||stumm) return; try{ var o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime; o.type='square'; o.frequency.value=f; g.gain.setValueAtTime(v||.05,t); g.gain.exponentialRampToValueAtTime(.001,t+d); o.connect(g); g.connect(haupt); o.start(t); o.stop(t+d); }catch(e){} };
  // Gas weg bei vollem Ladedruck: Abblasventil (bei großen Turbos flatternd) und Fehlzündungen
  K.gasWeg=function(id,druck){ if(!ac||stumm) return; var m=M.MODELLE[id].motor, i, n; if(druck>.45&&m.abblas>.1){ n=m.abblas>.8?4:1; for(i=0;i<n;i++) (function(i){ setTimeout(function(){ K.schlag(.17*m.abblas*druck*(1-i*.18),n>1?5200-i*500:6500,n>1?.055:.24,'bandpass'); },i*58); })(i); }
    n=Math.round((.4+Math.random())*m.knall*2.2*druck); for(i=0;i<n;i++) setTimeout(function(){ K.schlag(.22+.22*Math.random()*Math.min(1.6,m.knall),1500+Math.random()*1200,.07+Math.random()*.05); if(K.flamme) K.flamme(); },90+Math.random()*420); };
  K.schalten=function(id){ var m=M.MODELLE[id].motor; K.schlag(.05,1700,.06); if(m.knall>1&&Math.random()<.6) K.schlag(.26,1700,.08); };
  K.probe=function(id){ // kurzer Gasstoß im Menü
    if(!ac||stumm) return; K.auto(id); var m=ich.m, t=0, me=ich; clearInterval(K.pi); K.pi=setInterval(function(){ t+=.04; if(ich!==me||t>2.1){ clearInterval(K.pi); K.pi=0; if(ich===me) me.stumm(); return; } var g=t<.55?1:t<.95?0:t<1.35?1:0, z=t<.55?mix(m.leer,m.dreh*.72,t/.55):t<.95?mix(m.dreh*.72,m.leer*2,(t-.55)/.4):t<1.35?mix(m.leer*2,m.dreh*.95,(t-.95)/.4):mix(m.dreh*.95,m.leer,(t-1.35)/.7); me.dreh(z,g,.30*(t>1.9?.3:1)); if(Math.abs(t-1.36)<.021) K.gasWeg(id,.9); },40); };
  K.tick=function(dt,L){ if(!ac) return; tick-=dt; if(tick>0) return; tick=.04; var i; if(!L){ if(!K.pi||!ich) { if(ich) ich.stumm(); } Object.keys(T).forEach(function(k){ setT(T[k].g,0,.12); }); fremd.forEach(function(f){ if(f) f.stumm(); }); return; }
    clearInterval(K.pi); K.pi=0; K.auto(L.id); var m=ich.m; ich.dreh(L.rpm*(1+(L.luft?.05:0)),L.last,L.sturz?.06:.21+.15*L.last);
    setT(T.turbo.f,2600+L.druck*L.druck*7200,.06); setT(T.turbo.g,m.turbo*L.druck*L.druck*.010*(L.sturz?0:1),.06); setT(T.turboR.f,3000+L.druck*5600,.06); setT(T.turboR.g,m.turbo*L.druck*.035,.06); setT(T.getr.f,180+L.v*34,.04); setT(T.getr.g,m.pfeif*.022*Math.min(1,L.v/12)*(.4+.6*L.last)*(L.sturz?0:1),.06);
    var bo=L.luft?0:Math.min(1,L.v/16), teer=L.belag==='asphalt'; setT(T.wind.f,380+L.v*13,.1); setT(T.wind.g,Math.min(.16,L.v*L.v*.00006),.1); setT(T.roll.f,{asphalt:240,schotter:420,matsch:260,sand:330,schnee:300}[L.belag],.1); setT(T.roll.g,bo*({asphalt:.06,schotter:.17,matsch:.15,sand:.13,schnee:.11}[L.belag]+(L.neben?.12:0)),.06);
    setT(T.stein.g,bo*(L.belag==='schotter'?.030+.05*Math.random()+L.rutsch*.05:L.belag==='sand'||L.belag==='schnee'?.018+L.rutsch*.04:0),.03); setT(T.reif.f,1050+L.rutsch*420,.05); setT(T.reif.g,teer?L.rutsch*bo*.16:0,.05); setT(T.wasser.g,(L.nass?.30*bo:L.belag==='matsch'?.05*bo:0),.05); setT(T.regen.g,L.regen?.020:0,.3); setT(T.volk.g,.055*L.volk,.3);
    for(i=0;i<2;i++){ var f=L.andere[i], s=fremd[i]; if(!f){ if(s) s.stumm(); continue; } if(!s||s.id!==f.id){ if(s) s.weg(); s=fremd[i]=Stimme(f.id); } s.dreh(f.rpm*f.doppler,f.last,.17*f.nah*(.6+.4*f.last)); } };
  // Beifahrer
  var stimme=null; function holStimme(){ if(!window.speechSynthesis) return; var v=speechSynthesis.getVoices().filter(function(x){ return /^de/i.test(x.lang); }); stimme=v.filter(function(x){ return x.localService; })[0]||v[0]||null; } if(window.speechSynthesis){ holStimme(); try{ speechSynthesis.addEventListener('voiceschanged',holStimme); }catch(e){} }
  K.sprich=function(t){ if(stumm||!window.speechSynthesis||!stimme) return; try{ if(speechSynthesis.pending) speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(t); u.voice=stimme; u.lang=stimme.lang; u.rate=1.28; u.pitch=1; u.volume=1; speechSynthesis.speak(u); }catch(e){} };
  K.schweig=function(){ try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){} };
  return K; };
})();
