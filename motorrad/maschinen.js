/* Motorradrennen, Teil 2: Motorräder und Fahrer.
   Alles entsteht aus Querschnitten, Platten und Rohren, Maße in Metern, Blickrichtung -z, Boden bei y=0.
   MOTO.Maschine(modell, farbe, einfach) liefert Räder, Lenkung und Fahrer als eigene Knoten.
   einfach:true backt den Fahrer in eine feste Haltung (Gegner), sonst bewegt er sich. */
(function(){
"use strict";
var M=window.MOTO, T=THREE, V=function(x,y,z){ return new T.Vector3(x,y,z); }, clamp=M.clamp, mix=M.mix, weich=M.weich;

/* Werte: Leistung und Gewicht nach Herstellerangaben und Datenblättern (250er-Leistung ca., Hersteller nennen sie nicht) */
M.MODELLE={
  h2r:{ name:'Kawasaki Ninja H2R', art:'strasse', ps:310, kg:216, vmax:111, gaenge:6, drehmax:14000, leerlauf:1300, kurz:'Kompressor-Vierzylinder, 998 cm³', wesen:'Brachialer Schub, braucht lange Bremswege', grip:1, balken:[1,.45,1], zyl:4,
    farbe:{ lack:0x23262b, akzent:0x4fd11c, rahmen:0x4fd11c, kombi:0x17191d, kombi2:0x4fd11c, helm:0x1b1d20 } },
  ktm:{ name:'KTM 250 SX', art:'cross', ps:50, kg:99, vmax:30.5, gaenge:5, drehmax:8900, leerlauf:1600, kurz:'Zweitakter, 249 cm³', wesen:'Spritzig, kräftiger Antritt aus der Kurve', grip:1, zug:1.05, balken:[.55,.95,.5], zyl:1,
    farbe:{ lack:0xff6a00, akzent:0x16181b, rahmen:0xff6a00, sitz:0x16181b, felge:0x16181b, gabel:0x2a2c30, platte:0xf4f4f0, kombi:0xff6a00, kombi2:0x16181b, helm:0xff6a00, schrift:'KTM', schriftf:'#fff' } },
  husky:{ name:'Husqvarna TC 250', art:'cross', ps:50, kg:100, vmax:30.5, gaenge:5, drehmax:8900, leerlauf:1600, kurz:'Zweitakter, 249 cm³', wesen:'Ruhig und spurtreu, verzeiht harte Landungen', grip:1.03, sanft:1.35, balken:[.55,.94,.5], zyl:1,
    farbe:{ lack:0xf3f4f2, akzent:0x1c2c4c, rahmen:0x1c2c4c, sitz:0x1c2c4c, felge:0x16181b, gabel:0x2a2c30, platte:0xf2e21a, kombi:0xf3f4f2, kombi2:0x1c2c4c, helm:0xf2e21a, schrift:'HUSQVARNA', schriftf:'#1c2c4c' } },
  yamaha:{ name:'Yamaha YZ250', art:'cross', ps:49, kg:103, vmax:31, gaenge:5, drehmax:8800, leerlauf:1600, kurz:'Zweitakter, 249 cm³', wesen:'Der Klassiker: satter Durchzug, stabil in Wellen', grip:1.015, wellen:1.25, balken:[.54,.9,.52], zyl:1,
    farbe:{ lack:0x1240d8, akzent:0x0c1430, rahmen:0xb8bec4, sitz:0x1240d8, felge:0x1240d8, gabel:0xb9803a, platte:0xf4f4f0, kombi:0x1240d8, kombi2:0xf4f4f0, helm:0xf4f4f0, schrift:'YAMAHA', schriftf:'#fff' } }
};
M.ORDNUNG=['h2r','ktm','husky','yamaha'];

/* ---- Bausteine ---- */
function loft(st,seg){ // st: [z, y unten, y oben, halbe Breite, Kantigkeit, x]
  seg=seg||16; var P=[],I=[],n=st.length; st.forEach(function(s){ var h=(s[2]-s[1])/2, m=(s[2]+s[1])/2, e=2/(s[4]||2.4); for(var j=0;j<seg;j++){ var a=j/seg*Math.PI*2, c=Math.cos(a), t=Math.sin(a); P.push((s[5]||0)+Math.sign(c)*Math.pow(Math.abs(c),e)*s[3],m+Math.sign(t)*Math.pow(Math.abs(t),e)*h,s[0]); } });
  for(var i=0;i<n-1;i++) for(var j=0;j<seg;j++){ var a=i*seg+j,b=i*seg+(j+1)%seg,c=a+seg,d=b+seg; I.push(a,b,c,b,d,c); }
  [0,n-1].forEach(function(i){ var s=st[i], k=P.length/3; P.push(s[5]||0,(s[1]+s[2])/2,s[0]); for(var j=0;j<seg;j++){ var a=i*seg+j,b=i*seg+(j+1)%seg; if(i) I.push(k,a,b); else I.push(k,b,a); } });
  var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return g; }
function platte(pts,d,b,fn){ // Umriss in [z,y], Dicke entlang x
  var s=new T.Shape(); pts.forEach(function(p,i){ if(i) s.lineTo(-p[0],p[1]); else s.moveTo(-p[0],p[1]); }); s.closePath();
  var g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:2,steps:1}); g.translate(0,0,-d/2); g.rotateY(Math.PI/2); if(fn){ var p=g.attributes.position; for(var i=0;i<p.count;i++) p.setX(i,p.getX(i)+fn(p.getZ(i),p.getY(i))); g.computeVertexNormals(); } return g; }
function rohr(pts,r,seg,rund,f){ var c=new T.CatmullRomCurve3(pts.map(function(p){ return V(p[0],p[1],p[2]); }),false,'centripetal'), n=seg||Math.max(1,(pts.length-1)*5), g=new T.TubeGeometry(c,n,f?1:r,rund||7,false); if(f){ var p=g.attributes.position, m=(rund||7)+1, o=V(0,0,0); for(var i=0;i<=n;i++){ c.getPointAt(i/n,o); var k=f(i/n); for(var j=0;j<m;j++){ var q=i*m+j; p.setXYZ(q,o.x+(p.getX(q)-o.x)*k,o.y+(p.getY(q)-o.y)*k,o.z+(p.getZ(q)-o.z)*k); } } g.computeVertexNormals(); } return g; }
function stab(a,b,r){ return rohr([a,b],r,1,7); }
function walze(x,y,z,r,b,seg){ var g=new T.CylinderGeometry(r,r,b,seg||18); g.rotateZ(Math.PI/2); g.translate(x,y,z); return g; }
function kasten(w,h,d,x,y,z,rx){ var g=new T.BoxGeometry(w,h,d); if(rx) g.rotateX(rx); g.translate(x,y,z); return g; }

M.bau={ loft:loft, platte:platte, rohr:rohr, stab:stab, walze:walze, kasten:kasten, schrift:function(){ return schrift.apply(null,arguments); }, aufkleber:function(){ aufkleber.apply(null,arguments); } };
var stoffe=null;
M.stoffe=function(){ return stoffe||(stoffe={ lack:new T.MeshStandardMaterial({vertexColors:true,metalness:.25,roughness:.28,envMapIntensity:1}), spiegel:new T.MeshStandardMaterial({vertexColors:true,metalness:.9,roughness:.2,envMapIntensity:1.25}), matt:new T.MeshStandardMaterial({vertexColors:true,metalness:.05,roughness:.78,envMapIntensity:.6}), metall:new T.MeshStandardMaterial({vertexColors:true,metalness:.85,roughness:.34,envMapIntensity:1.1}), glas:new T.MeshStandardMaterial({color:0x0c1114,metalness:.3,roughness:.08,transparent:true,opacity:.62,envMapIntensity:1.4,side:T.DoubleSide}) }); };
function Teile(){ var s={}; return { add:function(stoff,g,f,m){ (s[stoff]=s[stoff]||M.Sammler()).add(g,f,m); return this; }, bau:function(ziel,schatten){ var mt=M.stoffe(); Object.keys(s).forEach(function(k){ var m=new T.Mesh(s[k].geo(),mt[k]); m.castShadow=!!schatten; m.receiveShadow=!!schatten; ziel.add(m); }); return ziel; }, s:s }; }
var schriftBild={};
function schrift(txt,f,b,h,grund,kursiv){ var k=[txt,f,b,h,grund].join('|'); if(!schriftBild[k]) schriftBild[k]=new T.MeshStandardMaterial({map:M.tex(M.leinwand(512,Math.round(512*h/b),function(g,w,hh){ if(grund){ g.fillStyle=grund; g.fillRect(0,0,w,hh); } g.fillStyle=f; g.font=(kursiv?'italic ':'')+'800 '+Math.round(hh*(grund?.86:.8))+'px "Bricolage Grotesque",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,w/2,hh/2+hh*.05,w-14); })),transparent:!grund,metalness:0,roughness:.45,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,envMapIntensity:.5}); return schriftBild[k]; }
function aufkleber(ziel,txt,f,b,h,z,y,v,fn,dreh,grund,kursiv){ // Schrift auf einer Seite (v=-1 links, 1 rechts), folgt der Wölbung fn
  var g=new T.PlaneGeometry(b,h,10,2); g.rotateZ((dreh||0)*v*-1); g.rotateY(v*Math.PI/2); g.translate(0,y,z); var p=g.attributes.position; for(var i=0;i<p.count;i++) p.setX(i,v*fn(p.getZ(i),p.getY(i))); g.computeVertexNormals(); var m=new T.Mesh(g,schrift(txt,f,b,h,grund,kursiv)); ziel.add(m); }

/* ---- Räder ---- */
function rad(r,b,cross,felge,hinten){ var t=Teile(), prof=[], n=9, ri=r-(cross?.075:.068), i;
  prof.push(new T.Vector2(ri,-b*.36)); for(i=0;i<=n;i++){ var a=-Math.PI/2+i/n*Math.PI; prof.push(new T.Vector2(r-(cross?.052:.058)*(1-Math.pow(Math.cos(a),.75))-(cross?.012:0),Math.sin(a)*b*.5)); } prof.push(new T.Vector2(ri,b*.36));
  var g=new T.LatheGeometry(prof,cross?28:36); g.rotateZ(Math.PI/2); g.computeVertexNormals(); t.add('matt',g,cross?0x1d1b19:0x17181a);
  if(cross){ var k=hinten?30:34; for(i=0;i<k;i++) for(var j=-1;j<=1;j++){ var w=(i+(j?.5:0))/k*Math.PI*2, m=new T.Matrix4().makeRotationX(w).multiply(M.mat4(j*b*.31,r-.012,0,0,0,-j*.42)); t.add('matt',new T.BoxGeometry(b*.24,.026,.028),0x25221f,m); } }
  var fg=new T.LatheGeometry([new T.Vector2(ri+.004,-b*.38),new T.Vector2(ri-.016,-b*.36),new T.Vector2(ri-.026,-b*.12),new T.Vector2(ri-.026,b*.12),new T.Vector2(ri-.016,b*.36),new T.Vector2(ri+.004,b*.38)],32); fg.rotateZ(Math.PI/2); var f2=fg.toNonIndexed(), inv=f2.clone(), P=inv.attributes.position; for(i=0;i<P.count;i+=3){ var x=P.getX(i),y=P.getY(i),z=P.getZ(i); P.setXYZ(i,P.getX(i+1),P.getY(i+1),P.getZ(i+1)); P.setXYZ(i+1,x,y,z); } inv.computeVertexNormals(); f2.computeVertexNormals(); t.add('lack',f2,felge); t.add('lack',inv,felge);
  if(cross){ for(i=0;i<18;i++){ var a1=i/18*Math.PI*2, a2=a1+(i%2?.5:-.5), v=i%4<2?1:-1; t.add('metall',rohr([[v*.035,Math.cos(a2)*.04,Math.sin(a2)*.04],[0,Math.cos(a1)*(ri-.02),Math.sin(a1)*(ri-.02)]],.0035,1,3),0xd8dce0); } t.add('metall',walze(0,0,0,.034,.13,10),0x9aa0a6); t.add('metall',walze(hinten?.075:-.065,0,0,hinten?.11:.13,.005,20),0xaab0b6); if(hinten) t.add('metall',walze(-.075,0,0,.115,.008,20),0x8a9096); }
  else { for(i=0;i<(hinten?5:6);i++){ var q=i/(hinten?5:6)*Math.PI*2; [-.10,.10].forEach(function(dv){ t.add('lack',rohr([[0,Math.cos(q)*.03,Math.sin(q)*.03],[hinten?.02:0,Math.cos(q+dv)*(ri-.02),Math.sin(q+dv)*(ri-.02)]],.013,1,5),felge); }); } t.add('metall',walze(0,0,0,.05,.16,14),0x51565c); (hinten?[-.07]:[-.075,.075]).forEach(function(x){ t.add('metall',walze(x,0,0,hinten?.11:.165,.006,28),0xb2b8bc); t.add('metall',walze(x*1.02,0,0,hinten?.06:.095,.007,20),0x3a3d42); }); }
  return t; }

/* ---- Fahrer ---- */
var LAENGE={ ober:.45, unter:.45, arm1:.31, arm2:.30, rumpf:.50 };
function glied(r1,r2,l){ var g=loft([[-.001,-r1*.75,r1*.75,r1*.72,2],[l*.06,-r1,r1,r1*.98,2],[l*.45,-r1*1.04,r1*1.04,r1*1.0,2],[l*.9,-r2,r2,r2,2],[l,-r2*.8,r2*.8,r2*.8,2]],9); return g; }
function Fahrer(F,cross,nr){ // Glieder zeigen entlang +z ihres Knotens
  var g=new T.Group(), f={ g:g }, k=F.kombi, k2=F.kombi2;
  function kn(fn){ var n=new T.Group(), t=Teile(); fn(t); t.bau(n,true); g.add(n); return n; }
  f.rumpf=kn(function(t){ t.add('matt',loft([[-.06,-.10,.10,.13,2.6],[.06,-.115,.115,.165,2.6],[.22,-.11,.12,.165,2.5],[.40,-.11,.13,.20,2.5],[.50,-.09,.10,.17,2.3],[.56,-.05,.06,.08,2]],14),k); t.add('matt',loft([[.10,.085,.125,.10,3],[.28,.10,.135,.14,3],[.46,.085,.12,.13,3]],12),k2); if(!cross) t.add('matt',loft([[.34,.08,.14,.06,2.4],[.44,.08,.19,.07,2.4],[.54,.06,.14,.05,2.4]],10),k); t.add('matt',loft([[.52,-.05,.05,.055,2],[.64,-.05,.05,.055,2]],8),0x16181a); });
  if(nr!==undefined){ var pl=new T.Mesh(new T.PlaneGeometry(.2,.16),schrift(String(nr),cross?'#111':'#fff',.2,.16)); pl.position.set(0,.142,.30); pl.rotation.set(-Math.PI/2,0,Math.PI); pl.userData.nummer=true; f.rumpf.add(pl); }
  f.kopf=kn(function(t){ var h=F.helm; // Blick entlang -z
    t.add('lack',loft([[-.150,-.075,.055,.06,2.2],[-.125,-.11,.10,.105,2.2],[-.06,-.12,.135,.128,2.2],[.02,-.115,.145,.132,2.2],[.09,-.09,.13,.115,2.2],[.14,-.04,.08,.065,2]],18),h);
    if(cross){ t.add('lack',loft([[-.225,-.12,-.055,.04,2.6],[-.17,-.125,-.03,.085,2.6],[-.09,-.12,-.02,.115,2.6]],14),k2); t.add('lack',loft([[-.32,.125,.135,.075,3],[-.2,.12,.145,.10,3],[-.05,.11,.15,.10,3]],12),k2); t.add('spiegel',loft([[-.166,-.022,.066,.075,3],[-.12,-.028,.075,.112,3],[-.07,-.02,.066,.127,3]],14),0x6a3a12); }
    else { t.add('spiegel',loft([[-.163,-.026,.052,.062,2.4],[-.13,-.035,.078,.103,2.4],[-.06,-.03,.085,.1315,2.4],[-.02,-.01,.06,.133,2.4]],16),0x101418); t.add('lack',loft([[-.02,.10,.153,.03,2.4],[.10,.09,.147,.035,2.4],[.20,.05,.09,.02,2.4]],8),k2); } });
  f.huefte=kn(function(t){ t.add('matt',loft([[-.13,-.09,.10,.13,2.4],[0,-.12,.12,.165,2.4],[.12,-.09,.10,.14,2.4]],12),k); });
  f.beine=[-1,1].map(function(){ return { ob:kn(function(t){ t.add('matt',glied(.088,.066,LAENGE.ober),k); if(cross) t.add('matt',glied(.05,.05,LAENGE.ober*.7),k2,M.mat4(0,.042,.05)); }), un:kn(function(t){ t.add('matt',glied(.066,.05,LAENGE.unter),cross?0x1b1d20:k); t.add('lack',loft([[-.05,-.03,.075,.055,2.4],[.03,-.01,.09,.062,2.4],[.12,.0,.07,.045,2.4]],10),cross?k2:0x2a2c30); t.add(cross?'lack':'matt',loft([[LAENGE.unter*.42,-.065,.062,.062,2.6],[LAENGE.unter*.8,-.062,.056,.056,2.6],[LAENGE.unter,-.055,.05,.05,2.6]],10),cross?k2:0x14161a); }), fu:kn(function(t){ t.add('matt',loft([[-.20,-.045,.0,.035,2.6],[-.10,-.05,.03,.046,2.6],[.02,-.05,.055,.045,2.6],[.075,-.045,.04,.038,2.6]],10),cross?0x23262b:0x121417); }) }; });
  f.arme=[-1,1].map(function(){ return { ob:kn(function(t){ t.add('matt',glied(.058,.045,LAENGE.arm1),k); }), un:kn(function(t){ t.add('matt',glied(.048,.034,LAENGE.arm2),cross?k:k2); }), ha:kn(function(t){ t.add('matt',loft([[-.05,-.035,.03,.04,2.6],[.03,-.035,.04,.048,2.6],[.075,-.025,.025,.035,2.6]],9),cross?k2:0x111316); }) }; });
  return f; }
var oben=V(0,1,0), tmp=V(0,0,0), mm=new T.Matrix4();
function richte(n,a,b,up){ n.position.copy(a); mm.lookAt(b,a,up||oben); n.quaternion.setFromRotationMatrix(mm); } // +z zeigt von a nach b
function gelenk(a,b,l1,l2,pol,out){ var d=tmp.copy(b).sub(a), l=Math.min(d.length(),(l1+l2)*.999); d.normalize(); var x=(l1*l1-l2*l2+l*l)/(2*l), h=Math.sqrt(Math.max(0,l1*l1-x*x)), p=pol.clone().addScaledVector(d,-pol.dot(d)).normalize(); return out.copy(a).addScaledVector(d,x).addScaledVector(p,h); }
var kA=V(0,0,0), kB=V(0,0,0), kC=V(0,0,0), kD=V(0,0,0);
/* Haltung: h=Hüfte, n=Rumpfneigung, k=Kopf zusätzlich, seite=Körper zur Kurveninnenseite, hand/fuss: Punkte je Seite */
function haltung(f,H,hand,fuss,knieRaus){ var s=H.seite||0, hp=kC.set(s*.16,H.h[0],H.h[1]), sch=kD.set(s*(.16+.12*(H.ober===undefined?1:H.ober)),H.h[0]+Math.sin(H.n)*LAENGE.rumpf,H.h[1]-Math.cos(H.n)*LAENGE.rumpf);
  f.huefte.position.copy(hp); f.huefte.rotation.set(H.n*.4,0,-s*.12); richte(f.rumpf,hp,sch); f.rumpf.rotateZ(Math.PI*0-s*.18);
  var ko=sch.clone().sub(hp).normalize(); f.kopf.position.copy(sch).addScaledVector(ko,.10).add(V(s*.05,.10,-.05)); f.kopf.rotation.set(H.k||0,-s*.35,s*.12);
  [-1,1].forEach(function(v,i){ var B=f.beine[i], A=f.arme[i], a=V(hp.x+v*.10,hp.y-.03,hp.z-.02), z=fuss[i], kn=gelenk(a,V(z[0],z[1]+.07,z[2]+.03),LAENGE.ober,LAENGE.unter,V(v*(.35+(knieRaus&&v===Math.sign(s)?Math.abs(s)*1.5:0)),.5,-1),kA); richte(B.ob,a,kn); richte(B.un,kn,V(z[0],z[1]+.05,z[2]+.03)); B.fu.position.set(z[0],z[1]+.045,z[2]); B.fu.rotation.set(z[3]||-.12,-v*.15,0);
    var q=V(sch.x+v*.185,sch.y-.02+s*v*-.04,sch.z+.03), h=hand[i], e=gelenk(q,h,LAENGE.arm1,LAENGE.arm2,V(v*1.0,.25,.35),kB); richte(A.ob,q,e); richte(A.un,e,h); A.ha.position.copy(h); A.ha.rotation.set(-.25,0,0); }); }

/* ---- Maschinen ---- */
function bauH2R(F,koe,lenkT,fest,lenkF){ var L=F.lack, A=F.akzent, R=F.rahmen, dunkel=0x15171a, t=koe;
  t.add('spiegel',loft([[-.36,.86,.98,.09],[-.27,.84,1.05,.16],[-.12,.82,1.09,.187],[.05,.80,1.06,.168],[.19,.80,.97,.115],[.27,.81,.90,.08]],22),L);
  t.add('matt',loft([[.18,.79,.875,.085,3],[.34,.79,.885,.135,3],[.52,.82,.93,.13,3]],16),0x1a1b1d);
  t.add('spiegel',loft([[.44,.80,.95,.125,2.6],[.60,.86,1.03,.108,2.6],[.78,.95,1.06,.07,2.6],[.90,1.02,1.075,.025,2.6]],16),L); t.add('lack',loft([[.60,.85,.875,.09,3],[.80,.94,.955,.06,3]],10),A);
  // Kanzel mit Nase, Luftschlitzen, Scheibe
  t.add('spiegel',loft([[-1.08,.785,.805,.018,2.6],[-1.02,.755,.845,.075,3.4],[-.90,.73,.925,.138,3.6],[-.74,.71,1.005,.185,3.6],[-.56,.70,1.055,.208,3.4],[-.40,.73,.98,.195,3]],22),L);
  t.add('glas',loft([[-.86,.92,.945,.07,2.8],[-.72,.98,1.075,.128,2.8],[-.54,1.02,1.185,.155,2.8],[-.45,1.03,1.215,.152,2.8]],16),0x0c1114);
  t.add('matt',loft([[-1.088,.788,.80,.03,2.6],[-1.0,.785,.805,.092,3]],8),0x050607);
  var bauch=function(z,y){ return .218-.05*weich(-.1,.05,z)-.07*weich(.56,.36,y); };
  [-1,1].forEach(function(v){ var fn=function(z,y){ return v*bauch(z,y); };
    t.add('spiegel',platte([[-.78,.93],[-.62,.985],[-.40,.93],[-.14,.80],[.04,.69],[-.04,.60],[-.16,.42],[-.28,.27],[-.42,.27],[-.47,.44],[-.55,.62],[-.70,.76]],.018,.008,fn),L);
    t.add('lack',platte([[-.60,.72],[-.36,.60],[-.16,.545],[-.20,.50],[-.38,.55],[-.56,.655]],.010,.004,function(z,y){ return v*(bauch(z,y)+.016); }),A);
    [[.92,-.66,.17,.24,.20],[.69,-.50,.13,.18,-.12]].forEach(function(w){ t.add('matt',kasten(w[2],.012,w[3],0,0,0),0x0b0c0d,new T.Matrix4().makeTranslation(v*(.225+w[2]*.42),w[0],w[1]).multiply(M.mat4(0,0,0,.12,v*.25,v*w[4]))); t.add('lack',kasten(.010,.07,w[3]*.9,0,0,0),A,M.mat4(v*(.225+w[2]*.88),w[0]+v*0+w[4]*.16,w[1]+.03,.12,v*.2,0)); }); // Flügel
    aufkleber(fest,'Kawasaki','#dfe5e8',.30,.062,-.36,.795,v,function(z,y){ return bauch(z,y)+.021; },.30,null,true); aufkleber(fest,'H2R',F.schriftf||'#4fd11c',.17,.075,.62,.955,v,function(z){ return .138-.06*weich(.50,.80,z); },-.32,null,true);
    // Gitterrohrrahmen
    [[[.09,.93,-.43],[.175,.76,-.12],[.165,.56,.27]],[[.09,.80,-.47],[.185,.60,-.16],[.165,.46,.28]],[[.13,.85,-.28],[.185,.60,-.16]],[[.175,.76,-.12],[.185,.60,-.16]],[[.175,.76,-.12],[.178,.53,.06]],[[.17,.66,.08],[.178,.53,.06]],[[.17,.66,.08],[.165,.46,.28]],[[.12,.70,.20],[.105,.86,.62]],[[.15,.56,.26],[.10,.80,.62]]].forEach(function(p){ t.add('lack',rohr(p.map(function(q){ return [q[0]*v,q[1],q[2]]; }),.0165,p.length>2?8:1,7),R); });
    t.add('metall',walze(v*.17,.42,.08,.105,.05,20),0x3c4046); t.add('metall',walze(v*.17,.40,-.12,.075,.04,18),0x4a4e54); t.add('metall',kasten(.05,.02,.10,v*.20,.40,.34),0x70767c); });
  t.add('spiegel',loft([[-.46,.24,.36,.10,3],[-.34,.18,.36,.165,3],[.10,.16,.31,.17,3],[.30,.19,.27,.10,3]],16),L); t.add('lack',loft([[-.35,.305,.33,.176,3.4],[.08,.255,.28,.181,3.4]],14),A);
  t.add('matt',loft([[-.30,.34,.64,.155,5],[.26,.34,.60,.165,5]],16),0x24272b); for(var i=0;i<4;i++) t.add('metall',kasten(.37,.008,.24,0,.60+i*.028,-.14,.25),0x5a5f65); t.add('matt',kasten(.36,.30,.04,0,.56,-.37,.12),0x0d0e10);
  t.add('metall',walze(-.15,.66,.10,.075,.10,20),0xa8adb2); t.add('metall',walze(-.205,.66,.10,.04,.03,16),0x5df22a); // Kompressor
  [-.12,-.04,.04,.12].forEach(function(x){ t.add('metall',rohr([[x,.56,-.30],[x,.40,-.40],[x*.8,.24,-.32],[x*.4+.03,.20,-.05],[.08,.22,.18]],.021,14,7),0x9a7a58); });
  t.add('metall',rohr([[.08,.22,.14],[.15,.29,.34],[.205,.42,.50],[.235,.56,.70],[.26,.70,.92]],1,20,12,function(u){ return mix(.032,.072,weich(.25,.5,u)); }),0x8b93a6); t.add('matt',walze(0,0,0,.055,.02,14),0x0a0a0a,new T.Matrix4().compose(V(.262,.708,.925),new T.Quaternion().setFromUnitVectors(V(1,0,0),V(.09,.54,.84).normalize()),V(1,1,1)));
  t.add('metall',platte([[.22,.50],[.30,.56],[.62,.43],[.80,.385],[.82,.29],[.70,.265],[.46,.33],[.24,.40]],.045,.012,function(){ return -.135; }),0x33363b); t.add('metall',rohr([[0,.44,.34],[0,.72,.24]],.032,1,10),0xc9a227); t.add('lack',rohr([[0,.48,.32],[0,.68,.255]],.04,1,8),R);
  // Gabel und Lenker
  lenkF=function(g,s,f){ lenkT.add(s,g,f); };
  [-1,1].forEach(function(v){ lenkF(stab([v*.105,.325,-.73],[v*.105,.66,-.573],.021),'metall',0xbfc4c8); lenkF(stab([v*.105,.62,-.592],[v*.105,1.0,-.414],.028),'metall',0x2b2d31); lenkF(stab([v*.10,.94,-.44],[v*.34,.915,-.40],.014),'matt',0x121315); lenkF(stab([v*.22,.917,-.42],[v*.345,.912,-.397],.02),'matt',0x0b0b0c); lenkF(stab([v*.20,.935,-.45],[v*.34,.925,-.47],.006),'metall',0xaaaeb2); lenkF(kasten(.03,.11,.07,v*.088,.41,-.80),'metall',0xb5262a); });
  lenkF(kasten(.27,.03,.07,0,.72,-.545),'metall',0x2b2d31); lenkF(kasten(.27,.028,.07,0,.975,-.425),'metall',0x2b2d31); lenkF(kasten(.20,.11,.015,0,1.03,-.50,-.7),'matt',0x0a0c0e);
  var ko=loft([[-1.03,.55,.60,.055,3],[-.92,.62,.665,.075,3],[-.74,.655,.695,.08,3],[-.56,.62,.665,.075,3],[-.46,.55,.60,.06,3]],14); lenkF(ko,'spiegel',L); }

function bauCross(F,koe,lenkT,fest,lenkFest,nr){ var L=F.lack, A=F.akzent, R=F.rahmen, t=koe;
  var bauch=function(z){ return .098+.115*weich(.14,-.42,z); };
  t.add('lack',loft([[-.44,.86,.94,.045],[-.32,.80,.985,.10],[-.12,.78,.97,.115],[.06,.80,.93,.085]],16),A);
  t.add('matt',loft([[-.24,.90,.975,.065,3],[0,.87,.955,.085,3],[.30,.86,.95,.09,3],[.62,.90,.975,.075,3]],14),F.sitz);
  [-1,1].forEach(function(v){
    t.add('lack',platte([[-.60,.86],[-.55,.965],[-.24,.955],[.14,.875],[.02,.80],[-.14,.72],[-.22,.55],[-.32,.50],[-.40,.62]],.012,.006,function(z){ return v*bauch(z); }),L);
    t.add('lack',platte([[-.50,.80],[-.22,.80],[.02,.835],[-.02,.80],[-.18,.70],[-.40,.66]],.008,.004,function(z){ return v*(bauch(z)+.010); }),F.akzent2||A);
    t.add('matt',kasten(.055,.27,.13,v*.115,.70,-.40),0x101113);
    t.add('lack',platte([[.16,.85],[.40,.885],[.66,.925],[.72,.86],[.60,.70],[.34,.63],[.18,.70]],.010,.005,function(z){ return v*(.118+.02*weich(.2,.45,z)); }),F.platte);
    aufkleber(fest,F.schrift,F.schriftf,F.schrift.length>5?.30:.25,F.schrift.length>5?.058:.10,-.27,.885,v,function(z){ return bauch(z)+.017; },.08,null,false);
    aufkleber(fest,String(nr),'#111',.17,.15,.44,.775,v,function(z){ return .1285+.02*weich(.2,.45,z); },0,null,false);
    [[[.03,.93,-.43],[.11,.72,-.22],[.105,.45,.22]],[[.03,.80,-.49],[.07,.46,-.36],[.09,.30,-.20],[.10,.29,.10],[.105,.45,.22]],[[.07,.78,.0],[.08,.86,.55]],[[.105,.52,.20],[.085,.82,.58]]].forEach(function(p){ t.add('lack',rohr(p.map(function(q){ return [q[0]*v,q[1],q[2]]; }),.017,8,7),R); });
    t.add('metall',platte([[.18,.49],[.30,.50],[.80,.365],[.82,.315],[.70,.30],[.22,.40]],.022,.006,function(){ return v*.095; }),0xb7bcc1); t.add('metall',kasten(.09,.015,.05,v*.20,.375,.16),0x868b90); });
  t.add('matt',loft([[-.24,.32,.50,.095,4],[-.02,.30,.54,.115,4],[.18,.34,.52,.10,4]],14),0x3a3d42); t.add('metall',walze(.12,.41,.03,.095,.035,20),0x6a6f75); t.add('metall',walze(-.115,.40,-.06,.07,.03,18),0x585d63);
  for(var i=0;i<6;i++) t.add('metall',kasten(.17,.013,.18,0,.555+i*.031,-.115-i*.006,.12),0x8c9197); t.add('metall',kasten(.13,.2,.14,0,.62,-.12,.12),0x4c5056); t.add('metall',walze(0,.76,-.13,.03,.06,10),0x33363a);
  t.add('metall',rohr([[.02,.60,-.20],[.0,.55,-.38],[.05,.40,-.47],[.13,.33,-.34],[.16,.42,-.12],[.145,.56,.10],[.135,.68,.28]],1,34,12,function(u){ return u<.2?mix(.024,.03,u/.2):u<.5?mix(.03,.066,weich(.2,.5,u)):u<.66?.066:mix(.066,.018,weich(.66,1,u)); }),0xb4a994); // Auspuffbirne
  t.add('metall',rohr([[.135,.68,.27],[.15,.735,.42],[.165,.81,.80]],1,12,10,function(u){ return mix(.016,.04,weich(.05,.3,u)); }),0xc6cbd0); t.add('metall',rohr([[0,.42,.26],[0,.78,.16]],.028,1,9),0x9ea3a8); t.add('lack',rohr([[0,.48,.243],[0,.68,.188]],.042,1,9),A);
  t.add('metall',rohr([[-.075,.455,.22],[-.082,.40,.74]],.006,1,4),0x7d7f82); t.add('metall',rohr([[-.075,.39,.22],[-.082,.285,.74]],.006,1,4),0x7d7f82);
  t.add('lack',loft([[.52,.895,.95,.085,3],[.74,.95,.985,.098,3],[.95,1.005,1.03,.085,3],[1.05,1.035,1.05,.05,3]],14),L);
  function l(s,g,f){ lenkT.add(s,g,f); }
  [-1,1].forEach(function(v){ l('metall',stab([v*.10,.345,-.745],[v*.10,.76,-.565],.024),0xc2c7cb); l('metall',stab([v*.10,.70,-.591],[v*.10,1.04,-.444],.030),F.gabel); l('lack',platte([[-.80,.33],[-.76,.62],[-.70,.66],[-.63,.62],[-.70,.32]],.012,.005,function(){ return v*.135; }),F.schutz||L);
    l('matt',rohr([[0,1.10,-.42],[v*.12,1.115,-.415],[v*.23,1.16,-.38],[v*.40,1.165,-.33]],.0135,10,7),0x17181a); l('matt',stab([v*.29,1.163,-.362],[v*.405,1.166,-.328],.019),F.griff||0x0d0d0e); l('metall',rohr([[v*.26,1.155,-.40],[v*.38,1.15,-.43]],.005,1,5),0xb5babf); });
  l('lack',kasten(.17,.045,.045,0,1.165,-.40),L); l('metall',kasten(.25,.03,.075,0,1.05,-.44),A); l('metall',kasten(.25,.03,.075,0,.80,-.545),A);
  l('lack',loft([[-1.27,.775,.79,.035,3],[-1.10,.835,.862,.075,3],[-.86,.865,.90,.085,3],[-.60,.84,.885,.075,3],[-.42,.77,.80,.05,3]],14),F.kotf||L);
  l('lack',kasten(.20,.24,.018,0,1.02,-.565,-.38),F.platte); var pl=new T.Mesh(new T.PlaneGeometry(.16,.15),schrift(String(nr),'#111',.16,.15)); pl.position.set(0,1.02+.0045,-.576); pl.rotation.set(.38,Math.PI,0); lenkFest.push(pl); }

M.Maschine=function(modell,farbe,einfach,nr){
  var D=M.MODELLE[modell], cross=D.art==='cross', F=Object.assign({},D.farbe,farbe||{}); nr=nr||7;
  var wurzel=new T.Group(), neig=new T.Group(), nick=new T.Group(), koerper=new T.Group(), lenk=new T.Group(), dreh=new T.Group(), rv=new T.Group(), rh=new T.Group();
  wurzel.add(neig); neig.add(nick); nick.add(koerper); nick.add(rh); koerper.add(lenk); lenk.add(dreh);
  var GEO=cross?{ vz:-.745,hz:.74,vr:.345,hr:.335,kopf:V(0,.96,-.478),rake:.409,hand:[.385,1.17,-.335],fuss:[.205,.385,.17] }:{ vz:-.73,hz:.725,vr:.325,hr:.33,kopf:V(0,.95,-.437),rake:.438,hand:[.315,.925,-.405],fuss:[.185,.41,.36] };
  lenk.position.copy(GEO.kopf); lenk.rotation.x=GEO.rake; var inv=new T.Matrix4().compose(GEO.kopf,new T.Quaternion().setFromEuler(new T.Euler(GEO.rake,0,0)),V(1,1,1)).invert();
  var kt=Teile(), lt0=Teile(), lt={ add:function(s,g,f){ lt0.add(s,g,f,inv); } }, lf=[];
  if(cross) bauCross(F,kt,lt,koerper,lf,nr); else if(D.form) M.bauSport(F,kt,lt,koerper,nr,D.form); else bauH2R(F,kt,lt,koerper);
  kt.bau(koerper,true); lt0.bau(dreh,!einfach); lf.forEach(function(m){ m.updateMatrix(); m.matrix.premultiply(inv); m.matrix.decompose(m.position,m.quaternion,m.scale); dreh.add(m); });
  rad(GEO.vr,cross?.09:.125,cross,F.felge||0x1a1c1f,false).bau(rv,!einfach); rad(GEO.hr,cross?.115:.2,cross,F.felge||0x1a1c1f,true).bau(rh,!einfach);
  var va=V(0,GEO.vr,GEO.vz).applyMatrix4(inv), radV=new T.Group(); radV.position.copy(va); radV.rotation.x=-GEO.rake; radV.add(rv); dreh.add(radV); rh.position.set(0,GEO.hr,GEO.hz);
  var fa=Fahrer(F,cross,nr), fuss=[[-GEO.fuss[0],GEO.fuss[1],GEO.fuss[2]],[GEO.fuss[0],GEO.fuss[1],GEO.fuss[2]]], hv=[V(0,0,0),V(0,0,0)];
  function haende(st){ [-1,1].forEach(function(v,i){ hv[i].set(v*GEO.hand[0],GEO.hand[1],GEO.hand[2]); if(st){ hv[i].applyMatrix4(inv); hv[i].applyAxisAngle(oben,st); hv[i].applyEuler(lenk.rotation).add(GEO.kopf); } }); return hv; }
  var P=cross?{ h:[1.02,.26], n:1.12, k:-.02 }:{ h:[.93,.33], n:.60, k:.0 };
  function pose(o){ o=o||{}; var H, d=o.ducken||0, st=o.stehen||0, br=o.bremsen||0, s=o.seite||0, f=[fuss[0].slice(),fuss[1].slice()];
    if(cross){ H={ h:[P.h[0]+.20*st-(o.stauchen||0)*.10,P.h[1]+.08*st+.10*br], n:P.n-.38*st-.12*br, k:.05+.2*st-.1*br, seite:-s*.45, ober:-.5 }; if(Math.abs(s)>.45&&!st){ var i=s>0?1:0, q=weich(.45,.9,Math.abs(s)); f[i][0]=mix(f[i][0],(s>0?1:-1)*.46,q); f[i][1]=mix(f[i][1],.42,q); f[i][2]=mix(f[i][2],-.42,q); f[i][3]=.25; } }
    else H={ h:[P.h[0]-.01*d,P.h[1]+.05*d+.02*br], n:mix(P.n,.30,d)+.24*br, k:mix(0,.16,d), seite:s*.95 };
    haltung(fa,H,haende(o.lenk||0),f,!cross); }
  pose({});
  var fahrer=fa.g;
  if(einfach){ // Fahrer in fester Haltung zusammenfassen, das spart je Gegner rund zwanzig Zeichenaufrufe
    if(!cross) pose({ducken:.45}); else pose({stehen:.25}); fahrer=new T.Group(); fa.g.updateMatrixWorld(true); var bt=Teile(), mt=M.stoffe(); fa.g.traverse(function(m){ if(!m.isMesh) return; var s=Object.keys(mt).find(function(k){ return mt[k]===m.material; }); if(s) bt.add(s==='spiegel'?'lack':s,m.geometry,undefined,m.matrixWorld); else { var c=new T.Mesh(m.geometry,m.material); c.userData.nummer=m.userData.nummer; m.matrixWorld.decompose(c.position,c.quaternion,c.scale); fahrer.add(c); } }); bt.bau(fahrer,true); }
  // Drehpunkt des Fahrers nahe der Körpermitte, damit er sich beim Sturz um sich selbst dreht
  var fk=new T.Group(), mitte=V(0,1.0,.1); fahrer.position.copy(mitte).negate(); fk.position.copy(mitte); fk.add(fahrer); koerper.add(fk);
  return { modell:modell, D:D, cross:cross, g:wurzel, neig:neig, nick:nick, koerper:koerper, dreh:dreh, radV:rv, radH:rh, naV:radV, vy:va.y, fahrer:fk, teile:einfach?null:fa, mitte:mitte, geo:GEO, pose:einfach?function(){}:pose, einfach:!!einfach,
    weg:function(){ wurzel.traverse(function(o){ if(o.geometry) o.geometry.dispose(); }); } };
};
})();
