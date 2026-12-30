/* Zwei-Daumen-Steuerung für alle Spiele.
   Rechter Daumen: Wisch-Drehkreuz, das unter dem Finger entsteht. Linker Daumen: nur Besonderes wie Schießen, Tricks und Turbo.
   Daumen({shell, playing, pad:{u,d,l,r}, act:{tap,u,d,l,r}, onPad(x,y,an)})  act.x = {ic,t,on,off}
   Rechts gilt überall die Snowboard-Geste: seitlich ziehen lenkt, der Anker wandert mit, kurz hoch oder runter löst flick() aus,
   im Sprung wählt die Wischrichtung den Trick, Finger ruhig halten = still(). Neigung lenkt, solange der Finger nicht lenkt.
   zug:true = hoch und runter ist ein stufenloser Regler (Gas und Bremse im Tuk-Tuk): wirkt sofort, kein flick() nach oben oder unten.
   eigen:true = das Spiel wertet den rechten Finger selbst aus (Snowboard), hier entsteht nur das Drehkreuz. */
(function(){
"use strict";
var css='.game-shell.daumen .trick-pad{display:none!important}'+
'.dm{position:absolute;z-index:6;width:0;height:0;pointer-events:none;color:#fff;opacity:.92;transition:opacity .5s;--k:1;-webkit-user-select:none;user-select:none}'+
'.dm.leise{opacity:.5}.dm.an{opacity:.8;transition:none}.dm[hidden]{display:none!important}'+
'.dm i{position:absolute;left:0;top:0;font-style:normal;display:flex;align-items:center;justify-content:center;box-sizing:border-box;border-radius:50%;transform:translate(-50%,-50%) translate(calc(var(--x,0)*var(--k)*1px),calc(var(--y,0)*var(--k)*1px))}'+
'.dm .ring{width:calc(132px*var(--k));height:calc(132px*var(--k));background:rgba(6,24,42,.34);border:2px solid rgba(255,255,255,.45)}'+
'.dm .knob{width:calc(56px*var(--k));height:calc(56px*var(--k));background:rgba(255,255,255,.3);border:2px solid rgba(255,255,255,.9);box-shadow:0 2px 10px rgba(0,0,0,.25)}'+
'.dm .arr,.dm .sat{flex-direction:column;gap:1px;font:800 11px/1.05 "Nunito Sans",system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.9);white-space:nowrap}'+
'.dm .arr b{font-size:15px;line-height:1}.dm .arr.on{color:#ffd23f}'+
'.dm .sat{width:calc(50px*var(--k));height:calc(50px*var(--k));background:rgba(6,24,42,.56);border:1.5px solid rgba(255,255,255,.5)}.dm .sat b{font-size:17px;line-height:1}'+
'.dm .mid{width:calc(70px*var(--k));height:calc(70px*var(--k));background:rgba(217,67,12,.72);border:2px solid rgba(255,255,255,.85);font-size:12.5px}.dm .mid b{font-size:20px}'+
'.dm .on.sat{background:#ffd23f;color:#10233b;text-shadow:none;border-color:#fff}'+
'.dm .aus{opacity:.35}.dm .puls{animation:dmp .55s ease-in-out infinite alternate}@keyframes dmp{to{box-shadow:0 0 0 7px rgba(255,210,63,.6);border-color:#ffd23f}}'+
'.game-shell.menu .dm{visibility:hidden}.game-paused .dm{visibility:hidden}';
var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
window.Daumen=function(o){
  var shell=o.shell, W=0,H=0,k=1, T=0, touch=matchMedia('(pointer:coarse)').matches, swap=get('sb3d.hand')==='links', pads={}, acts={}, P=null, A=null, D={u:[0,-1],d:[0,1],l:[-1,0],r:[1,0]};
  function el(c,h,p,x,y){ var e=document.createElement('i'); e.className=c; e.innerHTML=h||''; e.style.setProperty('--x',x||0); e.style.setProperty('--y',y||0); p.appendChild(e); return e; }
  var pad=document.createElement('div'), act=document.createElement('div'); pad.className=act.className='dm'; pad.setAttribute('aria-hidden','true'); act.setAttribute('aria-hidden','true');
  el('ring','',pad); var knob=el('knob','',pad);
  Object.keys(D).forEach(function(q){ var a={u:'▲',d:'▼',l:'◀',r:'▶'}[q]; pads[q]=el('arr','',pad,D[q][0]*(q==='l'||q==='r'?47:50),D[q][1]*50); pads[q].dataset.a=a; });
  acts.tap=el('sat mid','',act); Object.keys(D).forEach(function(q){ acts[q]=el('sat','',act,D[q][0]*63,D[q][1]*63); });
  function lab(e,ic,t){ var h='<b>'+ic+'</b>'+(t?'<span>'+t+'</span>':''); if(e._h!==h){ e._h=h; e.innerHTML=h; } }
  function texts(){ Object.keys(D).forEach(function(q){ var t=o.pad&&o.pad[q]; pads[q].hidden=!t; pads[q].style.display=t?'':'none'; if(t) lab(pads[q],pads[q].dataset.a,q==='u'||q==='d'?(t===true?'':t):''); });
    ['tap','u','d','l','r'].forEach(function(q){ var a=o.act[q]; acts[q].style.display=a?'':'none'; if(a) lab(acts[q],a.ic,a.t); }); }
  shell.appendChild(pad); shell.appendChild(act);
  var home={p:[0,0],a:[0,0]};
  function layout(){ var r=shell.getBoundingClientRect(), cs=getComputedStyle(document.documentElement), sb=parseFloat(cs.getPropertyValue('--sbx'))||0; W=r.width; H=r.height; k=Math.max(.82,Math.min(1.25,Math.min(W,H)/390)); if(H<340) k=.82;
    var m=96*k, b=H-(98*k)-sb-(W<H?10:0); home.p=[swap?m:W-m,b]; home.a=[swap?W-m:m,b]; pad.style.setProperty('--k',k); act.style.setProperty('--k',k); if(!P) put(pad,home.p); if(!A) put(act,home.a); }
  function put(e,c){ e.style.left=c[0]+'px'; e.style.top=c[1]+'px'; }
  function side(x){ return (x>W/2)!==swap?'p':'a'; }
  function loc(e){ var r=shell.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; }
  function buzz(n){ if(navigator.vibrate&&get('sb3d.vibr')!=='aus') try{ navigator.vibrate(n); }catch(e){} }
  function fire(q,h){ var a=o.act[q]; if(!a||!A) return; A.fired=true; A.act=q; acts[q].classList.add('on'); var e=acts[q]; if(!(a.off)) setTimeout(function(){ e.classList.remove('on'); },180); else A.hold=(A.hold||[]).concat(q); if(q!=='tap') buzz(8); a.on(); T+=1; }
  function endA(){ if(!A) return; clearTimeout(A.to); (A.hold||[]).forEach(function(q){ acts[q].classList.remove('on'); o.act[q].off(); }); A=null; act.classList.remove('an'); put(act,home.a); }
  function endP(){ if(!P) return; if(P.g) o.still(false); clearInterval(P.iv); P=null; knob.style.setProperty('--x',0); knob.style.setProperty('--y',0); pad.classList.remove('an'); put(pad,home.p); mark(0,0); if(!o.eigen) o.onPad(0,0,false); }
  function rng(){ return typeof o.range==='function'?o.range():o.range||Math.max(50,Math.min(110,W*.16)); }
  function air(){ return !!(o.air&&o.air()); }
  function anker(c,n){ P.sx=c[0]; P.sy=c[1]; P.t=n; P.h=[[n,c[0],c[1]]]; }
  function wisch(c,n){ // Geste auswerten, liefert Lenkung und Tempo
    if(Math.abs(c[0]-P.x)+Math.abs(c[1]-P.y)>5) P.still=n; P.x=c[0]; P.y=c[1];
    var L=air(), g=rng(); if(L!==P.air){ P.air=L; P.used=false; anker(c,L?n:n-999); if(P.g){ P.g=false; o.still(false); } }
    var dx=c[0]-P.sx, dy=c[1]-P.sy, vert=Math.abs(dy)>Math.abs(dx), dir=vert?(dy<0?'u':'d'):(dx<0?'l':'r');
    if(P.air){ if(!P.used&&Math.max(Math.abs(dx),Math.abs(dy))>32){ P.used=true; o.flick(dir,true); } return [0,0]; }
    if(o.zug){ var G=72*k; if(dx>g) P.sx=c[0]-g; else if(dx<-g) P.sx=c[0]+g; if(dy>G) P.sy=c[1]-G; else if(dy<-G) P.sy=c[1]+G; dx=Math.max(-g,Math.min(g,dx)); dy=Math.max(-G,Math.min(G,dy));
      return [Math.abs(dx)<8?0:dx/g,Math.abs(dy)<9?0:(Math.abs(dy)-9)/(G-9)*(dy<0?-1:1)]; }
    if(!P.used&&vert&&Math.abs(dy)>42&&n-P.t<450){ P.used=true; P.fl=n; P.fd=dir; o.flick(dir,false); if(!o.mehr){ P.sy=c[1]; return [0,0]; } }
    if(o.mehr){ // laufen und springen mit einem Finger: jeder kurze Ruck zählt
      P.h.push([n,c[0],c[1]]); while(P.h.length>1&&n-P.h[1][0]>150) P.h.shift(); var vx=c[0]-P.h[0][1], vy=c[1]-P.h[0][2], d=vy<0?'u':'d';
      if((P.used||n-P.t>450)&&Math.abs(vy)>30&&Math.abs(vy)>1.2*Math.abs(vx)&&n-(P.fl||0)>(d===P.fd?170:d==='u'?240:420)){ P.fl=n; P.fd=d; P.h=[[n,c[0],c[1]]]; o.flick(d,false); }
      if(n-P.t>450) P.used=true; }
    if(dx>g) P.sx=c[0]-g; else if(dx<-g) P.sx=c[0]+g; if(!o.mehr){ if(dy>g) P.sy=c[1]-g; else if(dy<-g) P.sy=c[1]+g; } // Gegenlenken wirkt sofort
    dx=Math.max(-g,Math.min(g,dx)); dy=Math.max(-g,Math.min(g,dy));
    var Y=!o.mehr&&n-P.t<450&&!P.lang?0:Math.abs(dy)<g*.35?0:(Math.abs(dy)-g*.35)/(g*.65)*(dy<0?-1:1); if(Y) P.lang=true;
    return [Math.abs(dx)<8?0:dx/g,Y]; }
  function mark(x,y){ pads.l.classList.toggle('on',x<-.35); pads.r.classList.toggle('on',x>.35); pads.u.classList.toggle('on',y<-.45); pads.d.classList.toggle('on',y>.45); }
  function show(){ touch=true; shell.classList.add('daumen'); pad.hidden=act.hidden=false; }
  shell.addEventListener('pointerdown',function(e){
    if(!o.playing()||e.target.closest('button,a,input,.overlay,.settings-panel')) return; var c=loc(e), mouse=e.pointerType==='mouse';
    if(mouse){ if(!touch||e.button) return; if(Math.hypot(c[0]-home.a[0],c[1]-home.a[1])>95*k&&Math.hypot(c[0]-home.p[0],c[1]-home.p[1])>95*k) return; } else show();
    if(e.cancelable) e.preventDefault();
    if(side(c[0])==='p'){ if(P) return; var g=66*k, n=performance.now(), bx=Math.max(g*.7,Math.min(W-g*.7,c[0])), by=Math.max(g,Math.min(H-g*.8,c[1])); P={id:e.pointerId,x:c[0],y:c[1],sx:c[0],sy:c[1],vx:c[0],vy:c[1],dx:bx-c[0],dy:by-c[1],t:n,t0:n,still:n,h:[[n,c[0],c[1]]],air:air(),ts:e.timeStamp,x0:c[0],y0:c[1]}; put(pad,[bx,by]); pad.classList.add('an'); T+=1; if(!o.eigen){ o.onPad(0,0,true); if(o.still) P.iv=setInterval(function(){ if(!P) return; if(air()){ if(P.air&&!P.g&&performance.now()-P.still>220){ P.g=true; o.still(true); } } else if(P.g){ P.g=false; o.still(false); } },50); } return; }
    if(A) endA(); // zweiter Finger links zählt als neuer Tipp
    A={id:e.pointerId,x:c[0],y:c[1],t:performance.now(),far:0}; act.classList.add('an');
    for(var q in D){ if(o.act[q]&&Math.hypot(c[0]-home.a[0]-D[q][0]*63*k,c[1]-home.a[1]-D[q][1]*63*k)<27*k){ A.g=true; fire(q); return; } }
    if(Math.hypot(c[0]-home.a[0],c[1]-home.a[1])>40*k) put(act,[Math.max(60*k,Math.min(W-60*k,c[0])),Math.max(60*k,Math.min(H-60*k,c[1]))]);
    A.to=setTimeout(function(){ if(A&&!A.fired&&A.far<9) fire('tap'); else if(A&&!A.fired) A.to=setTimeout(function(){ if(A&&!A.fired) fire('tap'); },70); },42);
  });
  window.addEventListener('pointermove',function(e){ var c;
    if(P&&e.pointerId===P.id){ c=loc(e); var g=44*k, dx=c[0]-P.vx, dy=c[1]-P.vy, l=Math.hypot(dx,dy); if(l>g){ P.vx+=dx*(1-g/l); P.vy+=dy*(1-g/l); dx*=g/l; dy*=g/l; put(pad,[P.vx+P.dx,P.vy+P.dy]); } knob.style.setProperty('--x',dx/k); knob.style.setProperty('--y',dy/k); mark(dx/g,dy/g);
      if(!o.eigen){ var q=wisch(c,performance.now()); if(P&&o.zug){ knob.style.setProperty('--y',q[1]*44); mark(q[0],q[1]); } if(P) o.onPad(q[0],q[1],true); } }
    else if(A&&e.pointerId===A.id&&!A.g){ c=loc(e); var ax=c[0]-A.x, ay=c[1]-A.y, m=Math.max(Math.abs(ax),Math.abs(ay)); A.far=Math.max(A.far,m); if(m>20){ A.g=true; clearTimeout(A.to); fire(Math.abs(ax)>Math.abs(ay)?(ax<0?'l':'r'):(ay<0?'u':'d')); } }
  });
  ['pointerup','pointercancel'].forEach(function(v){ window.addEventListener(v,function(e){
    if(P&&e.pointerId===P.id){ var q=P; endP(); if(v==='pointerup'&&o.padTap&&e.timeStamp-q.ts<240){ var c=loc(e); if(Math.hypot(c[0]-q.x0,c[1]-q.y0)<12) o.padTap(e); }
      if(v==='pointerup'&&o.seit&&!q.used&&!q.air&&e.timeStamp-q.ts<260){ var c2=loc(e), sx=c2[0]-q.x0; if(Math.abs(sx)>45&&Math.abs(sx)>Math.abs(c2[1]-q.y0)) o.seit(sx<0?-1:1); } }
    else if(A&&e.pointerId===A.id){ if(!A.fired&&v==='pointerup'){ clearTimeout(A.to); fire('tap'); } endA(); } }); });
  shell.addEventListener('touchmove',function(e){ if(o.playing()&&e.cancelable&&!e.target.closest('.overlay,.settings-panel')) e.preventDefault(); },{passive:false});
  window.addEventListener('resize',function(){ endA(); endP(); layout(); }); window.addEventListener('blur',function(){ endA(); endP(); });
  if(window.ResizeObserver) new ResizeObserver(layout).observe(shell);
  pad.hidden=act.hidden=!touch; if(touch) shell.classList.add('daumen'); texts(); layout();
  var api={ reset:function(){ endA(); endP(); }, layout:layout, texts:texts, used:function(){ return T; }, quiet:function(b){ pad.classList.toggle('leise',b); act.classList.toggle('leise',b); },
    set:function(q,ic,t){ o.act[q].ic=ic; o.act[q].t=t; lab(acts[q],ic,t); }, dim:function(q,b){ acts[q].classList.toggle('aus',b); },
    pulse:function(q,ms){ var e=q[0]==='p'?pads[q[1]]:acts[q]; if(!e) return; e.classList.add('puls'); clearTimeout(e._p); e._p=setTimeout(function(){ e.classList.remove('puls'); },ms||2500); },
    swap:function(v){ if(v===undefined) return swap; swap=v; try{ localStorage.setItem('sb3d.hand',v?'links':'rechts'); }catch(e){} endA(); endP(); layout(); }, touch:function(){ return touch; }, rechts:function(e){ return side(loc(e)[0])==='p'; }, home:home };
  return api;
};
})();
