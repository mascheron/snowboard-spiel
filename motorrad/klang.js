/* Motorradrennen, Teil 2c: Motorklang.
   Jeder Motor klingt nach seiner Bauart: Aus Zündfolge, Auspuffresonanz und Rauheit (motor in sport.js) entstehen Klangschleifen
   für mittlere und hohe Drehzahl, jeweils unter Last und im Schiebebetrieb. Beim Fahren werden sie nach Drehzahl und Gas gemischt. */
(function(){
"use strict";
var M=window.MOTO, clamp=M.clamp, mix=M.mix, weich=M.weich, TAKTE=16, RATE=24000;
M.motorSchleife=function(m,last,basis){ var takt=120/basis, n=Math.round(RATE*takt*TAKTE), d=new Float32Array(n), rnd=M.Zufall(Math.round(m.ton*7+basis)), lang=Math.min(n,Math.round(RATE*.04)), kern=new Float32Array(lang), k, c, i, f=m.ton, a=(last?.006:.0045)+m.tief*.008;
  for(k=0;k<lang;k++){ var t=k/RATE, an=Math.min(1,t/.0004), y=Math.sin(6.2832*f*t)*Math.exp(-t/a)*(.7+m.tief*.7); y+=Math.sin(6.2832*f*2.31*t+.5)*Math.exp(-t/(a*.5))*(last?.6:.28); y+=Math.sin(6.2832*f*4.7*t)*Math.exp(-t/.0022)*(last?.42:.10);
    if(m.zwei) y+=Math.sin(6.2832*(f*3.4+900*Math.exp(-t/.003))*t)*Math.exp(-t/.0045)*(last?.75:.45); kern[k]=y*an; } // Zweitakter: blechernes Klingeln der Auspuffbirne
  for(c=0;c<TAKTE;c++) for(i=0;i<m.zuend.length;i++){ var p=Math.round(((c+m.zuend[i])*takt+(rnd()-.5)*takt*.018*m.rau)*RATE), A=m.laut[i]*(1+(rnd()-.5)*.55*m.rau*(last?.7:1.6)), r=0; if(m.zwei&&!last&&rnd()<.3) A*=.25; // im Schiebebetrieb setzt der Zweitakter aus
    for(k=0;k<lang;k++){ var z=0; if(k<220){ r+=(rnd()*2-1-r)*.6; z=r*Math.exp(-k/60)*m.rau*(last?1:.45); } d[(p+k+n)%n]+=A*(kern[k]+z); } }
  var mi=0, su=0; for(i=0;i<n;i++) mi+=d[i]/n; for(i=0;i<n;i++) mi=mi, su+=Math.pow(d[i]-mi,2); var g0=(last?1.5:.9)/Math.sqrt(su/n)*.7; su=0; for(i=0;i<n;i++){ d[i]=Math.tanh((d[i]-mi)*g0); su+=d[i]*d[i]; } g0=.25/Math.sqrt(su/n); for(i=0;i<n;i++) d[i]*=g0; return d; };
M.basis=function(D){ return [D.drehmax*.34,D.drehmax*.78]; };

/* Eine Stimme für ein Motorrad. lager merkt sich fertige Schleifen */
M.Stimme=function(ac,ziel,id,lager){ var D=M.MODELLE[id], m=D.motor, B=M.basis(D), fl=ac.createBiquadFilter(), ko=ac.createBiquadFilter(), g=ac.createGain(), q=[];
  function puffer(l,b){ var k=id+l+b; if(!lager[k]){ var d=M.motorSchleife(m,l,B[b]), x=ac.createBuffer(1,d.length,RATE); x.getChannelData(0).set(d); lager[k]=x; } return lager[k]; }
  [[true,0],[true,1],[false,0],[false,1]].forEach(function(e){ var s=ac.createBufferSource(), v=ac.createGain(); s.buffer=puffer(e[0],e[1]); s.loop=true; v.gain.value=0; s.connect(v); v.connect(ko); s.start(0,Math.random()*.05); q.push({s:s,g:v.gain,b:e[1],l:e[0]}); });
  fl.type='lowpass'; fl.Q.value=.8; ko.type='peaking'; ko.frequency.value=m.ton*1.6; ko.Q.value=1; ko.gain.value=3+m.tief*6; g.gain.value=0; ko.connect(fl); fl.connect(g); g.connect(ziel);
  function setT(p,x,t){ p.setTargetAtTime(x,ac.currentTime,t||.04); }
  return { id:id, m:m, D:D, g:g.gain, dreh:function(rpm,last,laut){ var h=weich(D.drehmax*.42,D.drehmax*.66,rpm), la=.15+.85*last, sch=.9*(1-last*.85); q.forEach(function(x){ setT(x.s.playbackRate,rpm/B[x.b],.025); setT(x.g,(x.b?Math.sqrt(h):Math.sqrt(1-h))*(x.l?la:sch),.045); }); setT(fl.frequency,500+last*(m.zwei?5200:3600)+rpm*.38,.05); setT(g.gain,laut,.05); },
    stumm:function(){ setT(g.gain,0,.1); }, weg:function(){ setT(g.gain,0,.03); setTimeout(function(){ q.forEach(function(x){ try{ x.s.stop(); }catch(e){} }); g.disconnect(); },250); } }; };
})();
