/* Format und Stummtaste für alle Spiele. Einbinden vor daumen.js, mehr ist nicht nötig.
   Braucht im Spiel: #shell, #btnPauseGame (nur beim Spielen sichtbar), #pauseOverlay .over-row und #btnPauseSound.

   Format: Beim Losfahren wird festgehalten, wie das Handy gerade gehalten wird. Danach dreht sich nichts mehr von selbst,
   gewechselt wird nur mit der Taste im Pausenmenü. Die Wahl gilt für alle Spiele und bleibt gespeichert.
   Im Vollbild und in der installierten App sperrt der Browser die Ausrichtung selbst. Wo er das nicht kann (iPhone, Vollbild aus),
   dreht dieses Skript die Spielfläche und rechnet Finger, Größe, Neigungswinkel und Medienabfragen um. Die Spiele merken davon nichts.

   Stummtaste: sitzt klein und durchsichtig oben rechts und löst dieselbe Umschaltung aus wie der Ton-Knopf im Pausenmenü. */
(function(){
"use strict";
var shell=document.getElementById('shell'), pauseTaste=document.getElementById('btnPauseGame'), tonKnopf=document.getElementById('btnPauseSound'), reihe=document.querySelector('#pauseOverlay .over-row');
if(!shell||!pauseTaste||!tonKnopf||!reihe) return;
function lesen(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function merken(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }

var css=document.createElement('style');
css.textContent=
'.game-shell.gedreht{position:fixed!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;margin:0!important;max-height:none!important;width:var(--gw)!important;height:var(--gh)!important;transform-origin:0 0;transform:var(--gt);z-index:999;border:0;border-radius:0}'+
'.game-shell.gedreht :is(.overlay,.settings-panel){touch-action:pan-x pan-y!important}'+
'.game-shell .hud{padding-right:48px}'+
'.als-app body{overflow:hidden}.als-app .game-shell:not(.gedreht){position:fixed!important;z-index:999;inset:0!important;margin:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-height:none!important;border:0;border-radius:0}.als-app #game3d{width:100%!important;height:100%!important;aspect-ratio:auto!important}'+
'.als-app :is(#btnPauseFs,#setFs,#setFull,#setFullscreen,#fsStatus){display:none!important}'+ // Vollbild ist hier immer an
'@media (orientation:landscape) and (max-height:560px){.game-shell #pauseOverlay .over-row .btn{flex:1 1 22%;padding:6px 4px;font-size:.84rem;line-height:1.2}}'+ // eine Taste mehr, trotzdem ohne Scrollen
'.stumm-taste{position:absolute;z-index:11;top:calc(4px + var(--st,env(safe-area-inset-top,0px)));right:calc(4px + var(--sr,env(safe-area-inset-right,0px)));width:48px;height:48px;padding:0;border:0;background:none;color:#fff;opacity:.5;cursor:pointer;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;transition:opacity .2s}'+
'.stumm-taste::before{content:"";position:absolute;inset:6px;border-radius:50%;background:rgba(6,24,42,.4)}'+
'.stumm-taste svg{position:relative;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'+
'.stumm-taste[aria-pressed="true"]{opacity:.75}.stumm-taste:active,.stumm-taste:focus-visible{opacity:1}@media (hover:hover){.stumm-taste:hover{opacity:1}}'+
'.stumm-taste .x{display:none}.stumm-taste[aria-pressed="true"] .x{display:inline}.stumm-taste[aria-pressed="true"] .w{display:none}';
document.head.appendChild(css);

// ---------- Installierte App ----------
// Als App läuft alles schon im Vollbild. Ein zusätzlicher Vollbild-Aufruf bringt dort nichts, außer dass Android jedes Mal
// "Streiche vom oberen Bildschirmbereich nach unten ..." einblendet. Im normalen Browser-Tab lässt sich der Hinweis nicht abschalten.
if(matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches&&!document.fullscreenElement&&matchMedia('(pointer:coarse)').matches){
  shell.requestFullscreen=shell.webkitRequestFullscreen=function(){ return Promise.resolve(); };
  document.documentElement.classList.add('als-app');
}

// ---------- Stummtaste ----------
var stumm=document.createElement('button');
stumm.type='button'; stumm.className='stumm-taste'; stumm.id='btnStumm'; stumm.setAttribute('aria-label','Stumm'); stumm.title='Ton an/aus (M)';
stumm.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path class="w" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/><path class="x" d="M16 9.500l5 5M21 9.500l-5 5"/></svg>';
shell.appendChild(stumm);
var tonAlt=document.getElementById('btnSound');
function istStumm(){ return /einschalten/.test(tonAlt?tonAlt.getAttribute('aria-label'):tonKnopf.textContent); }
function zeigeTon(){ stumm.setAttribute('aria-pressed',String(istStumm())); }
stumm.addEventListener('click',function(e){ e.stopPropagation(); tonKnopf.click(); stumm.blur(); }); // sonst schaltet die Leertaste beim Spielen den Ton um
new MutationObserver(function(){ zeigeTon(); merken('sb3d.mute',istStumm()?'1':'0'); }).observe(tonAlt||tonKnopf,tonAlt?{attributes:true,attributeFilter:['aria-label']}:{childList:true,characterData:true,subtree:true});
window.addEventListener('load',function(){ if(lesen('sb3d.mute')==='1'&&!istStumm()) tonKnopf.click(); zeigeTon(); });

// ---------- Format ----------
if(!matchMedia('(pointer:coarse)').matches) return; // am Rechner gibt es nichts zu drehen
var so=window.screen&&screen.orientation, gewaehlt=lesen('sb3d.format'), format=gewaehlt==='hoch'||gewaehlt==='quer'?gewaehlt:null;
var gefahren=false, gesperrt=false, versuch=0, wartet=false, dreh=0;
function echt(obj,name){ var d=null, o=obj; while(o&&!d){ d=Object.getOwnPropertyDescriptor(o,name); o=Object.getPrototypeOf(o); } return function(){ return d?(d.get?d.get.call(obj):d.value):undefined; }; }
var breite=echt(window,'innerWidth'), hoehe=echt(window,'innerHeight'), winkelObj=so?so:window, winkelName=so?'angle':'orientation', winkelEcht=echt(winkelObj,winkelName);
function winkel(){ return ((winkelEcht()||0)+360)%360; }
function lage(){ return breite()>hoehe()?'quer':'hoch'; }
function ersetze(obj,name,f){ try{ Object.defineProperty(obj,name,{configurable:true,get:f}); }catch(e){} }
ersetze(window,'innerWidth',function(){ return dreh?hoehe():breite(); });
ersetze(window,'innerHeight',function(){ return dreh?breite():hoehe(); });
ersetze(winkelObj,winkelName,function(){ return dreh?(winkel()+dreh+360)%360:winkelEcht(); });

[shell,document.getElementById('game3d')].forEach(function(el){ if(!el) return; var alt=el.getBoundingClientRect; el.getBoundingClientRect=function(){ return dreh?new DOMRect(0,0,hoehe(),breite()):alt.call(el); }; });
function umrechnen(p){ var X=p.clientX, Y=p.clientY, x=dreh>0?Y:hoehe()-Y, y=dreh>0?breite()-X:X; try{ Object.defineProperty(p,'clientX',{value:x,configurable:true}); Object.defineProperty(p,'clientY',{value:y,configurable:true}); }catch(e){} }
['pointerdown','pointermove','pointerup','pointercancel','mousedown','mousemove','mouseup','click'].forEach(function(n){ window.addEventListener(n,function(e){ if(dreh) umrechnen(e); },true); });
['touchstart','touchmove','touchend','touchcancel'].forEach(function(n){ window.addEventListener(n,function(e){ if(!dreh) return; var alle=new Set(); [e.touches,e.changedTouches,e.targetTouches].forEach(function(l){ for(var i=0;i<l.length;i++) alle.add(l[i]); }); alle.forEach(function(t){ if(!Object.prototype.hasOwnProperty.call(t,'clientX')) umrechnen(t); }); },{capture:true,passive:true}); });

var original=new Map(), TAUSCH={'width':'height','height':'width','portrait':'landscape','landscape':'portrait'};
function medien(an){ // Regeln für Hoch- und Querformat fragen das Fenster ab, gedreht müssen sie das Gegenteil fragen
  function gehe(regeln){ for(var i=0;i<regeln.length;i++){ var r=regeln[i]; if(r.media&&/width|height|orientation/.test(original.get(r)||r.media.mediaText)){ if(!original.has(r)) original.set(r,r.media.mediaText); var t=original.get(r); r.media.mediaText=an?t.replace(/\b(width|height|portrait|landscape)\b/g,function(w){ return TAUSCH[w]; }):t; } if(r.cssRules) gehe(r.cssRules); } }
  for(var i=0;i<document.styleSheets.length;i++){ try{ gehe(document.styleSheets[i].cssRules); }catch(e){} }
}
var RAND={t:'top',r:'right',b:'bottom',l:'left'};
function pruefen(){
  var neu=0, voll=document.fullscreenElement||document.webkitFullscreenElement;
  if(format&&gefahren&&!gesperrt&&!wartet&&voll!==shell&&lage()!==format){
    var w=winkel(), natur=w%180?(lage()==='quer'?'hoch':'quer'):lage(), ziel=format===natur?0:90; neu=(ziel-w+360)%360===90?90:-90;
  }
  if(neu){ var s=shell.style; s.setProperty('--gw',hoehe()+'px'); s.setProperty('--gh',breite()+'px'); s.setProperty('--gt',neu>0?'translate('+breite()+'px,0) rotate(90deg)':'translate(0,'+hoehe()+'px) rotate(-90deg)'); }
  beschriften();
  if(neu===dreh) return;
  dreh=neu; shell.classList.toggle('gedreht',!!dreh); medien(!!dreh); document.body.style.overflow=dreh?'hidden':'';
  var k=dreh>0?{t:'r',r:'b',b:'l',l:'t'}:{t:'l',l:'b',b:'r',r:'t'}; // Aussparungen am Displayrand wandern mit
  Object.keys(k).forEach(function(q){ if(dreh) shell.style.setProperty('--s'+q,'env(safe-area-inset-'+RAND[k[q]]+',0px)'); else shell.style.removeProperty('--s'+q); });
  if(dreh) document.documentElement.style.setProperty('--sbx','env(safe-area-inset-'+RAND[k.b]+',0px)'); else document.documentElement.style.removeProperty('--sbx');
  window.dispatchEvent(new Event('resize'));
}
function anwenden(){
  if(!format||!so||!so.lock){ pruefen(); return; }
  var n=++versuch, p; wartet=true; pruefen();
  function fertig(ok){ if(n!==versuch) return; wartet=false; gesperrt=ok; pruefen(); }
  try{ p=so.lock(format==='quer'?'landscape':'portrait'); }catch(e){} // geht nur im Vollbild und in der installierten App
  if(p&&p.then) p.then(function(){ fertig(true); },function(){ fertig(false); }); else fertig(false);
}

var taste=document.createElement('button');
taste.type='button'; taste.className='btn'; taste.id='btnPauseFormat';
function beschriften(){ taste.textContent=(format||lage())==='quer'?'Hochformat':'Querformat'; }
taste.addEventListener('click',function(e){ e.stopPropagation(); format=(format||lage())==='quer'?'hoch':'quer'; merken('sb3d.format',format); gesperrt=false; anwenden(); });
reihe.insertBefore(taste,document.getElementById('btnStop')); beschriften();

new MutationObserver(function(){ if(pauseTaste.hidden||gefahren) return; gefahren=true; if(!format) format=lage(); anwenden(); }).observe(pauseTaste,{attributes:true,attributeFilter:['hidden']});
['fullscreenchange','webkitfullscreenchange'].forEach(function(n){ document.addEventListener(n,function(){ gesperrt=false; anwenden(); }); });
window.addEventListener('resize',function(e){ if(e.isTrusted) pruefen(); });
if(format) anwenden(); // in der installierten App gilt die gespeicherte Wahl schon auf dem Startbildschirm
})();
