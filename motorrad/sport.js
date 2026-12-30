/* Motorradrennen, Teil 2b: Rennmotorräder für die Straße.
   Alle teilen sich Fahrwerk und Sitzhaltung der H2R, Verkleidung, Rahmen, Auspuff, Leuchten und Lackierung sind je Modell eigen (form).
   motor beschreibt den Klang (siehe klang.js): Zündzeitpunkte als Anteil eines Arbeitsspiels von 720 Grad. */
(function(){
"use strict";
var M=window.MOTO, B=M.bau, T=THREE, V=function(x,y,z){ return new T.Vector3(x,y,z); }, mix=M.mix, weich=M.weich, loft=B.loft, platte=B.platte, rohr=B.rohr, stab=B.stab, walze=B.walze, kasten=B.kasten;
var STR={art:'strasse',gaenge:6,grip:1};
function modell(o){ return Object.assign({},STR,o); }
Object.assign(M.MODELLE,{
  rsv4:modell({ name:'Aprilia RSV4 Factory', ps:217, kg:204, vmax:84.5, drehmax:13600, leerlauf:1350, kurz:'65°-V4, 1.077 cm³', wesen:'Rau grollender V4, stabil auf der Bremse', balken:[.76,.52,.85], zyl:4, sanft:1.05,
    motor:{ zuend:[0,.25,.59,.84], laut:[1,.9,.97,.84], ton:150, tief:.75, rau:.55, knall:1 },
    form:{ licht:'drei', fluegel:1, auspuff:'seite', heck:'spitz', streifen:'keil' }, farbe:{ lack:0x17191c, akzent:0xd3121c, zweit:0xc8ccd0, rahmen:0xa9aeb4, felge:0xb01018, kombi:0x17191c, kombi2:0xd3121c, helm:0xd3121c, schrift:'aprilia', schriftf:'#ffffff', typ:'RSV4' } }),
  gsxr:modell({ name:'Suzuki GSX-R1000R', ps:202, kg:203, vmax:83, drehmax:14200, leerlauf:1250, kurz:'Reihenvierzylinder, 1.000 cm³', wesen:'Der Klassiker: gleichmäßig und gutmütig', balken:[.71,.52,.83], zyl:4, grip:1.01, sanft:1.1,
    motor:{ zuend:[0,.25,.5,.75], laut:[1,.95,1,.93], ton:235, tief:.35, rau:.25, knall:.5 },
    form:{ licht:'hoch', fluegel:0, auspuff:'seite', heck:'voll', streifen:'welle' }, farbe:{ lack:0x0d3fae, akzent:0xf3f5f6, zweit:0x0a1c48, rahmen:0x25282c, felge:0x1a49c0, kombi:0x0d3fae, kombi2:0xf3f5f6, helm:0xf3f5f6, schrift:'SUZUKI', schriftf:'#ffffff', typ:'GSX-R' } }),
  m1000rr:modell({ name:'BMW M 1000 RR', ps:218, kg:194, vmax:87.2, drehmax:15100, leerlauf:1300, kurz:'Reihenvierzylinder, 999 cm³', wesen:'Große Flügel, hohe Drehzahl, sehr schnell', balken:[.77,.56,.88], zyl:4, grip:1.02,
    motor:{ zuend:[0,.25,.5,.75], laut:[1,.80,.96,.86], ton:195, tief:.5, rau:.45, knall:1.3 },
    form:{ licht:'paar', fluegel:2, auspuff:'seite', heck:'spitz', streifen:'drei' }, farbe:{ lack:0xf4f5f6, akzent:0x1c3f94, zweit:0x5fb0e6, dritt:0xd8202c, rahmen:0x1c1e21, felge:0x1a1c1f, kombi:0xf4f5f6, kombi2:0x1c3f94, helm:0xf4f5f6, schrift:'BMW', schriftf:'#1c3f94', typ:'M' } }),
  panigale:modell({ name:'Ducati Panigale V4', ps:216, kg:191, vmax:84.5, drehmax:14500, leerlauf:1450, kurz:'90°-V4, 1.103 cm³', wesen:'Leicht und bissig, Gegenlauf-Kurbelwelle', balken:[.76,.57,.85], zyl:4, grip:1.02, zug:1.03,
    motor:{ zuend:[0,.125,.4028,.5278], laut:[1,.86,.96,.84], ton:128, tief:.95, rau:.5, knall:1.4 },
    form:{ licht:'schlitz', fluegel:1, auspuff:'unten', heck:'spitz', streifen:'keine', einarm:true }, farbe:{ lack:0xc90d14, akzent:0x1a1c1f, zweit:0xe8eaec, rahmen:0x2a2d31, felge:0x1a1c1f, kombi:0xc90d14, kombi2:0xf0f1f2, helm:0xc90d14, schrift:'DUCATI', schriftf:'#ffffff', typ:'V4' } }),
  r1:modell({ name:'Yamaha YZF-R1', ps:200, kg:201, vmax:83, drehmax:14000, leerlauf:1300, kurz:'Crossplane-Vierzylinder, 998 cm³', wesen:'Unrunder Bass wie ein V4, viel Gefühl am Gas', balken:[.70,.53,.83], zyl:4, grip:1.015,
    motor:{ zuend:[0,.375,.625,.75], laut:[1,.92,.88,.97], ton:142, tief:.8, rau:.4, knall:.8 },
    form:{ licht:'schlitz', fluegel:0, auspuff:'seite', heck:'hoch', streifen:'keil' }, farbe:{ lack:0x0f2fb8, akzent:0x111318, zweit:0xdfe3e6, rahmen:0xb9bec4, felge:0x1238c8, kombi:0x0f2fb8, kombi2:0x111318, helm:0x111318, schrift:'YAMAHA', schriftf:'#ffffff', typ:'R1' } }),
  fireblade:modell({ name:'Honda Fireblade RR-R', ps:217, kg:201, vmax:83, drehmax:14900, leerlauf:1250, kurz:'Reihenvierzylinder, 1.000 cm³', wesen:'Kreischt ganz oben, präzise in der Kurve', balken:[.76,.53,.83], zyl:4, grip:1.025,
    motor:{ zuend:[0,.25,.5,.75], laut:[1,.98,1,.97], ton:290, tief:.2, rau:.2, knall:.7 },
    form:{ licht:'paar', fluegel:1, auspuff:'seite', heck:'spitz', streifen:'welle' }, farbe:{ lack:0xcf1020, akzent:0xf4f5f6, zweit:0x14307c, rahmen:0x9aa0a6, felge:0x1a1c1f, kombi:0xcf1020, kombi2:0x14307c, helm:0xf4f5f6, schrift:'HONDA', schriftf:'#ffffff', typ:'CBR' } }),
  duc916:modell({ name:'Ducati 916', ps:114, kg:204, vmax:72, drehmax:9800, leerlauf:1100, kurz:'90°-V2, 916 cm³, Klassiker ab 1994', wesen:'Bollernder Zweizylinder mit Druck von unten', balken:[.42,.52,.72], zyl:2, zug:1.02,
    motor:{ zuend:[0,.375], laut:[1,.93], ton:92, tief:1, rau:.5, knall:.9 },
    form:{ licht:'zwei', fluegel:0, auspuff:'heck', heck:'voll', streifen:'keine', voll:true, gitter:true, einarm:true }, farbe:{ lack:0xd01018, akzent:0xe8c23a, zweit:0xd01018, rahmen:0xb9a878, felge:0xb8965a, kombi:0xd01018, kombi2:0xf0f1f2, helm:0xf0f1f2, schrift:'DUCATI', schriftf:'#ffe9a0', typ:'916' } }),
  rgv500:modell({ name:'Suzuki RGV500', ps:185, kg:130, vmax:86, drehmax:13200, leerlauf:2200, kurz:'Zweitakt-V4, 498 cm³, GP-Klassiker', wesen:'Federleicht und giftig: Leistung kommt schlagartig', balken:[.65,.82,.86], zyl:4, zug:1.04, ca:true,
    motor:{ zuend:[0,.25,.5,.75], laut:[1,.72,.96,.7], ton:330, tief:.1, rau:.7, knall:.5, zwei:true },
    form:{ licht:'nummer', fluegel:0, auspuff:'vier', heck:'voll', streifen:'welle', voll:true }, farbe:{ lack:0xf3f5f6, akzent:0x1450c8, zweit:0x57b8f0, rahmen:0xb9bec4, felge:0xf3f5f6, kombi:0xf3f5f6, kombi2:0x1450c8, helm:0x1450c8, schrift:'SUZUKI', schriftf:'#1450c8', typ:'RGV' } })
});
Object.assign(M.MODELLE.h2r,{ motor:{ zuend:[0,.25,.5,.75], laut:[1,.9,.97,.87], ton:215, tief:.55, rau:.35, knall:1.5, kompressor:1 } });
M.MODELLE.ktm.motor={ zuend:[0,.5], laut:[1,.95], ton:250, tief:.35, rau:.8, knall:.4, zwei:true };
M.MODELLE.husky.motor={ zuend:[0,.5], laut:[1,.95], ton:228, tief:.45, rau:.7, knall:.4, zwei:true };
M.MODELLE.yamaha.motor={ zuend:[0,.5], laut:[1,.97], ton:272, tief:.3, rau:.9, knall:.5, zwei:true };
M.ORDNUNG=['h2r','rsv4','gsxr','m1000rr','panigale','r1','fireblade','duc916','rgv500','ktm','husky','yamaha'];

M.bauSport=function(F,t,lenkT,fest,nr,form){ var L=F.lack, A=F.akzent, Z=F.zweit||A, R=F.rahmen, voll=form.voll, br=voll?1.05:1, i;
  // Tank und Sitz
  t.add('lack',loft([[-.36,.86,.98,.09],[-.27,.84,1.05,.16],[-.12,.82,1.09,.185],[.05,.80,1.06,.165],[.19,.80,.97,.115],[.27,.81,.90,.08]],22),L);
  t.add('matt',loft([[.18,.79,.875,.085,3],[.34,.79,.885,.135,3],[.52,.82,.93,.13,3]],16),0x1a1b1d);
  var H={ spitz:[[.44,.80,.95,.125,2.6],[.60,.87,1.03,.10,2.6],[.78,.97,1.07,.062,2.6],[.93,1.05,1.10,.022,2.6]], voll:[[.44,.78,.97,.135,2.6],[.62,.82,1.03,.135,2.6],[.82,.90,1.03,.115,2.8],[.95,.95,1.01,.08,3]], hoch:[[.44,.80,.95,.12,2.6],[.62,.90,1.05,.10,3],[.80,1.0,1.10,.075,3],[.90,1.05,1.11,.05,3]] }[form.heck];
  t.add('lack',loft(H,16),L); t.add('lack',loft(H.map(function(h){ return [h[0]+.01,h[1]-.012,h[1]+(h[2]-h[1])*.34,h[3]*1.03,h[4]]; }),12),A); t.add('spiegel',kasten(form.heck==='voll'?.10:.05,.022,.02,0,H[3][2]-.03,H[3][0]+.004),0xd01818);
  // Kanzel
  t.add('lack',loft(voll?[[-1.06,.80,.86,.05,2.4],[-1.0,.75,.93,.125,2.6],[-.88,.72,.99,.18,2.8],[-.72,.70,1.03,.21,3],[-.56,.70,1.05,.22,3],[-.40,.73,.98,.20,3]]:[[-1.08,.785,.815,.03,2.6],[-1.02,.755,.86,.09,3],[-.90,.73,.935,.148,3.2],[-.74,.71,1.005,.188,3.4],[-.56,.70,1.055,.208,3.4],[-.40,.73,.98,.195,3]],22),L);
  t.add('glas',loft([[-.86,.92,.955,.07,2.8],[-.72,.98,1.09,.13,2.8],[-.54,1.02,1.20,.158,2.8],[-.44,1.03,1.225,.152,2.8]],16),0x0c1114);
  if(form.licht==='nummer'){ t.add('lack',loft([[-1.066,.80,.90,.10,3.2],[-1.0,.78,.94,.135,3.2]],14),0xf6d21c); var ng=new T.Mesh(new T.PlaneGeometry(.15,.09),B.schrift(String(nr),'#111',.15,.09)); ng.position.set(0,.85,-1.072); ng.rotation.y=Math.PI; fest.add(ng); }
  else t.add('matt',loft([[-1.088,.788,.803,.035,2.6],[-1.0,.785,.808,.095,3]],8),0x050607);
  [-1,1].forEach(function(v){ var hell=0xf2f8ff, q=function(w,h,x,y,z,dz){ t.add('spiegel',kasten(w,h,.03,0,0,0),0x0a0c0e,M.mat4(v*x,y,z+.012,-.35,v*-.62,v*(dz||0))); t.add('lack',kasten(w*.74,h*.62,.034,0,0,0),hell,M.mat4(v*x,y,z,-.35,v*-.62,v*(dz||0))); };
    if(form.licht==='paar') q(.10,.045,.082,.845,-.985,.25); else if(form.licht==='schlitz') q(.115,.022,.078,.875,-.965,.30); else if(form.licht==='drei'){ q(.085,.038,.088,.85,-.975,-.18); if(v>0) t.add('lack',kasten(.05,.036,.03,0,.85,-1.028),hell); } else if(form.licht==='hoch'&&v>0){ t.add('spiegel',kasten(.105,.085,.03,0,.85,-1.012,-.3),0x0a0c0e); t.add('lack',kasten(.075,.062,.034,0,.85,-1.017,-.3),hell); } else if(form.licht==='zwei') q(.095,.05,.075,.855,-1.012,0); });
  // Seitenverkleidung
  var bauch=function(z,y){ return voll?.232-.012*weich(-.1,.1,z)-.035*weich(.50,.28,y):.218-.05*weich(-.1,.05,z)-.07*weich(.56,.36,y); }, U=voll?[[-.80,.94],[-.62,.99],[-.38,.94],[-.10,.83],[.07,.72],[.09,.50],[.13,.34],[.05,.25],[-.34,.235],[-.45,.42],[-.54,.62],[-.72,.77]]:[[-.78,.93],[-.62,.985],[-.40,.93],[-.14,.80],[.04,.69],[-.04,.60],[-.16,.42],[-.28,.27],[-.42,.27],[-.47,.44],[-.55,.62],[-.70,.76]];
  function streif(pts,f,d,v){ t.add('lack',platte(pts,.008,.003,function(z,y){ return v*(bauch(z,y)+(d||.014)); }),f); }
  [-1,1].forEach(function(v){ var fn=function(z,y){ return v*bauch(z,y); }; t.add('lack',platte(U,.018,.008,fn),L);
    if(form.streifen==='keil'){ streif([[-.60,.72],[-.30,.60],[-.07,.60],[-.16,.44],[-.28,.29],[-.41,.29],[-.46,.44]],A,.014,v); streif([[-.70,.80],[-.34,.665],[-.05,.655],[-.09,.625],[-.33,.625],[-.62,.745]],Z,.015,v); }
    if(form.streifen==='welle'){ streif([[-.72,.83],[-.44,.745],[-.16,.715],[0,.68],[-.05,.61],[-.18,.62],[-.42,.62],[-.60,.70]],A,.014,v); streif([[-.58,.66],[-.40,.58],[-.17,.575],[-.09,.56],[-.14,.50],[-.36,.51],[-.52,.60]],Z,.015,v); if(voll) streif([[-.42,.46],[-.1,.45],[.08,.46],[.09,.41],[-.36,.40]],A,.014,v); }
    if(form.streifen==='drei') [[0,Z],[.075,A],[.15,F.dritt]].forEach(function(s){ var d=s[0]; streif([[-.50+d,.90-d*.35],[-.44+d,.88-d*.35],[-.38+d*.8,.50],[-.43+d*.8,.50]],s[1],.015,v); });
    if(form.fluegel) (form.fluegel>1?[[.90,-.72,.24,.15,.02],[.80,-.68,.22,.13,.10]]:[[.80,-.64,.17,.15,-.10]]).forEach(function(w){ t.add('matt',kasten(w[2],.012,w[3],0,0,0),0x0c0d0f,new T.Matrix4().makeTranslation(v*(.195+w[2]*.45),w[0],w[1]).multiply(M.mat4(0,0,0,.12,v*.2,v*w[4]))); t.add(form.fluegel>1?'matt':'lack',kasten(.010,.05,w[3],0,0,0),form.fluegel>1?0x0c0d0f:A,M.mat4(v*(.195+w[2]*.93),w[0]+w[4]*.16,w[1]+.02,.1,v*.15,0)); });
    B.aufkleber(fest,F.schrift,F.schriftf,F.schrift.length>4?.35:.17,.085,form.streifen==='drei'?-.555:-.37,form.streifen==='drei'?.70:.80,v,function(z,y){ return bauch(z,y)+.022; },form.streifen==='drei'?0:.24,null,form.streifen!=='drei');
    B.aufkleber(fest,F.typ,F.schriftf,.16,.066,.61,.95,v,function(z){ return H[1][3]+.020-.045*weich(.60,.78,z); },-.22,null,true);
    if(nr!==undefined&&nr!==7||voll) B.aufkleber(fest,String(nr),'#111',.17,.14,-.14,.50,v,function(z,y){ return bauch(z,y)+.021; },0,'#f4f4f0',false);
    // Rahmen: Gitterrohr oder Aluminiumbrücke
    if(form.gitter) [[[.09,.93,-.43],[.175,.76,-.12],[.165,.56,.27]],[[.09,.80,-.47],[.185,.62,-.16],[.165,.46,.28]],[[.175,.76,-.12],[.185,.62,-.16]],[[.175,.76,-.12],[.178,.53,.06]],[[.15,.70,.20],[.10,.86,.62]]].forEach(function(p){ t.add('lack',rohr(p.map(function(q){ return [q[0]*v,q[1],q[2]]; }),.0165,p.length>2?8:1,7),R); });
    else { t.add('metall',platte([[-.44,.97],[-.36,.97],[-.10,.82],[.16,.72],[.28,.62],[.30,.44],[.20,.44],[.16,.58],[.02,.68],[-.20,.74],[-.42,.84]],.03,.010,function(z){ return v*(.105+.075*weich(-.42,-.1,z)); }),R); t.add('metall',rohr([[.12*v,.70,.20],[.095*v,.87,.60]],.017,1,7),0x2a2d31); }
    t.add('metall',walze(v*.17,.42,.08,.105,.05,20),0x3c4046); t.add('metall',walze(v*.17,.40,-.12,.075,.04,18),0x4a4e54); t.add('metall',kasten(.05,.02,.10,v*.20,.40,.34),0x70767c); });
  t.add('lack',loft([[-.46,.24,.36,.10,3],[-.34,.18,.36,.165*br,3],[.10,.16,.31,.17*br,3],[.30,.19,.27,.10,3]],16),form.streifen==='drei'||form.streifen==='welle'?A:L); if(!voll) t.add('lack',loft([[-.35,.305,.33,.176,3.4],[.08,.255,.28,.181,3.4]],14),Z);
  t.add('matt',loft([[-.30,.34,.64,.155,5],[.26,.34,.60,.165,5]],16),0x24272b); for(i=0;i<4;i++) t.add('metall',kasten(.36,.008,.24,0,.60+i*.028,-.14,.25),0x5a5f65); t.add('matt',kasten(.34,.28,.04,0,.56,-.37,.12),0x0d0e10);
  [-.10,-.035,.035,.10].forEach(function(x){ t.add('metall',rohr([[x,.56,-.30],[x,.40,-.40],[x*.8,.24,-.32],[x*.4+.03,.20,-.05],[.08,.22,.18]],.019,12,6),0x9a7a58); });
  // Auspuff
  function topf(p,r,f,loch){ t.add('metall',rohr(p,1,18,12,function(u){ return mix(.028,r,weich(.3,.52,u)); }),f||0x9aa1a8); var a=p[p.length-1], b=p[p.length-2], d=V(a[0]-b[0],a[1]-b[1],a[2]-b[2]).normalize(); t.add('matt',walze(0,0,0,(loch||r*.72),.02,14),0x070707,new T.Matrix4().compose(V(a[0],a[1],a[2]).addScaledVector(d,.004),new T.Quaternion().setFromUnitVectors(V(1,0,0),d),V(1,1,1))); }
  if(form.auspuff==='seite') topf([[.08,.22,.14],[.15,.28,.32],[.20,.38,.46],[.225,.48,.62],[.245,.57,.78]],.066);
  if(form.auspuff==='unten'){ topf([[.03,.22,.10],[.13,.215,.26],[.165,.24,.40],[.175,.27,.52]],.055,0x4a4e54); topf([[-.03,.22,.10],[-.13,.215,.26],[-.165,.24,.40],[-.175,.27,.52]],.055,0x4a4e54); }
  if(form.auspuff==='heck') [-1,1].forEach(function(v){ topf([[.05*v,.40,.30],[.08*v,.66,.40],[.075*v,.82,.58],[.075*v,.885,.76],[.075*v,.935,.97]],.055,0x33363b); });
  if(form.auspuff==='vier'){ [-1,1].forEach(function(v){ topf([[.06*v,.24,.10],[.14*v,.27,.30],[.20*v,.38,.50],[.205*v,.47,.72],[.20*v,.52,.90]],.042,0xb8bec4); topf([[.05*v,.60,.24],[.10*v,.74,.42],[.115*v,.82,.62],[.11*v,.87,.82],[.105*v,.905,.98]],.036,0xb8bec4); }); }
  // Schwinge, Federbein
  [-1,1].forEach(function(v){ if(form.einarm&&v>0) return; t.add('metall',platte([[.22,.50],[.30,.56],[.62,.43],[.80,.385],[.82,.29],[.70,.265],[.46,.33],[.24,.40]],form.einarm?.06:.032,.010,function(){ return v*.135; }),form.einarm?0x33363b:0xa4aab0); }); t.add('metall',rohr([[0,.44,.34],[0,.72,.24]],.032,1,10),0xc9a227); t.add('lack',rohr([[0,.48,.32],[0,.68,.255]],.04,1,8),0xe0b020);
  // Gabel, Stummel, Schutzblech
  function l(g,s,f){ lenkT.add(s,g,f); }
  [-1,1].forEach(function(v){ l(stab([v*.105,.325,-.73],[v*.105,.66,-.573],.021),'metall',0xbfc4c8); l(stab([v*.105,.62,-.592],[v*.105,1.0,-.414],.028),'metall',form.voll?0xb9a05a:0xc79a35); l(stab([v*.10,.94,-.44],[v*.34,.915,-.40],.014),'matt',0x121315); l(stab([v*.22,.917,-.42],[v*.345,.912,-.397],.02),'matt',0x0b0b0c); l(stab([v*.20,.935,-.45],[v*.34,.925,-.47],.006),'metall',0xaaaeb2); l(kasten(.03,.11,.07,v*.088,.41,-.80),'metall',0xc9a227); });
  l(kasten(.27,.03,.07,0,.72,-.545),'metall',0x2b2d31); l(kasten(.27,.028,.07,0,.975,-.425),'metall',0x2b2d31); l(kasten(.20,.11,.015,0,1.03,-.50,-.7),'matt',0x0a0c0e);
  l(loft([[-1.03,.55,.60,.055,3],[-.92,.62,.665,.075,3],[-.74,.655,.695,.08,3],[-.56,.62,.665,.075,3],[-.46,.55,.60,.06,3]],14),'lack',form.streifen==='drei'?A:L); };
})();
