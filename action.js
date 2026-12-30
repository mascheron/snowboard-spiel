/* Action-Baukasten für alle Spiele: Lebensenergie, Adrenalin-Rausch, Gegner zum Wegchecken, Bildeffekte und Leistungsregler.
   Action({shell,playing,diff,level,onLeer(warum),beep,whump,hell,glanz})   Energie, ohne 3D nutzbar (Monkey Jump)
   .init3d({renderer,scene,camera,container,resize,schatten})   Nachbearbeitung, Funken, Druckwellen, Leistungsregler
   .bande({...})   Gegner, die drängeln, blocken und rammen. Rechnet nur in "seitlich" (x) und "Meter voraus" (d), das Spiel stellt sie dar. */
(function(){
"use strict";
var REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches, MOBILE=matchMedia('(pointer:coarse)').matches;
var STUFE={ leicht:{zahl:1,takt:12,weh:.7,plus:.8,sink:.75,warn:.95}, normal:{zahl:2,takt:9,weh:1,plus:.6,sink:1,warn:.75}, schwer:{zahl:3,takt:7,weh:1.2,plus:.5,sink:1.2,warn:.6}, extrem:{zahl:3,takt:5,weh:1.45,plus:.45,sink:1.4,warn:.48} };
var css='.en{order:10;flex:1 1 100%;display:flex;justify-content:center;pointer-events:none}.hud .en-b{position:relative;width:min(340px,72%);height:19px;border-radius:10px;background:rgba(6,24,42,.82);border:1.5px solid rgba(255,255,255,.5);overflow:hidden;color:#fff;font:800 12px/16px "Nunito Sans",system-ui,sans-serif;text-align:center;box-sizing:border-box}'+
'.en-b i,.en-b u{position:absolute;inset:0;transform-origin:0 50%;border-radius:8px}.en-b u{background:#fff;opacity:.75}.en-b i{background:linear-gradient(90deg,#12b76a,#5df2a0)}.en-b span{position:relative;text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 3px rgba(0,0,0,.8)}'+
'.en-b.mittel i{background:linear-gradient(90deg,#f79009,#ffd23f)}.en-b.leer i{background:linear-gradient(90deg,#c01526,#ff5a4a)}.en-b.leer{border-color:#ff8a7a;animation:enp .5s ease-in-out infinite alternate}@keyframes enp{to{box-shadow:0 0 0 4px rgba(255,70,60,.5)}}'+
'.en-b.plus{border-color:#8dffb8;box-shadow:0 0 0 3px rgba(93,242,160,.45)}.en-b.rausch{border-color:#fff;box-shadow:0 0 16px 3px rgba(255,170,30,.9)}.en-b.rausch i{background:linear-gradient(90deg,#ff3d81,#ff9d1c,#ffe45c)}'+
'.en-v{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse at center,rgba(255,30,30,0) 55%,rgba(220,10,20,.62) 100%);transition:opacity .25s}'+
'.game-shell .trick-toast{top:calc(var(--enb,120px) + 6px)!important}.game-shell .hint{top:calc(var(--enb,120px) + 46px)!important;bottom:auto!important}.game-shell .float-txt{top:43%!important}@media (orientation:landscape){.hud .level{flex:0 1 auto!important}.hud .level~.en{flex:1 1 200px}}@media (orientation:portrait){.hud .en-b{width:100%}}'+
'.game-shell.menu .en-v{display:none}.en-w{position:absolute;z-index:6;bottom:30%;width:0;height:0;opacity:0;border:15px solid transparent;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}.en-w.l{left:12px;border-right:22px solid #ff4b3a;border-left:0}.en-w.r{right:12px;border-left:22px solid #ff4b3a;border-right:0}.en-w.an{animation:enw .22s linear infinite alternate}@keyframes enw{from{opacity:.35}to{opacity:1}}@media (max-height:480px){.en-b{height:17px;line-height:14px}}@media (prefers-reduced-motion:reduce){.en-b.leer,.en-w.an{animation:none;opacity:1}}';
var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function buzz(n){ var v=null; try{ v=localStorage.getItem('sb3d.vibr'); }catch(e){} if(navigator.vibrate&&v!=='aus') try{ navigator.vibrate(n); }catch(e){} }

// Ruhige Gangart (Option ruhig): Wo weniger auf der Strecke liegt, sinkt die Energie langsamer, jedes Item lädt mehr und Gegner kommen seltener
function sanft(s){ return {zahl:Math.max(1,s.zahl-1),takt:s.takt*1.9,weh:s.weh,plus:s.plus*1.6,sink:s.sink*.6,warn:s.warn}; }
var SANFT={}; Object.keys(STUFE).forEach(function(k){ SANFT[k]=sanft(STUFE[k]); });

window.Action=function(o){
  var ST=o.ruhig?SANFT:STUFE, ERST=o.ruhig?10:5, A={ e:80, rausch:0, kombo:0, koT:0, checks:0, stufe:function(){ return ST[o.diff()]||ST.normal; }, buzz:buzz }, hud=o.shell.querySelector('.hud'), row=document.createElement('div'), bar, fill, ghost, lab, veil=document.createElement('div'), gh=80, last='', plusT=0, langs=0, slowT=0, slowK=1;
  row.className='en'; row.innerHTML='<div class="en-b" role="meter" aria-label="Energie" aria-valuemin="0" aria-valuemax="100"><u></u><i></i><span></span></div>'; hud.appendChild(row); bar=row.firstChild; ghost=bar.children[0]; fill=bar.children[1]; lab=bar.children[2]; veil.className='en-v'; o.shell.appendChild(veil);
  var wl=document.createElement('div'), wr=document.createElement('div'); wl.className='en-w l'; wr.className='en-w r'; o.shell.appendChild(wl); o.shell.appendChild(wr);
  function mass(){ var a=row.getBoundingClientRect(), b=o.shell.getBoundingClientRect(); if(a.height) o.shell.style.setProperty('--enb',Math.round(a.bottom-b.top)+'px'); } window.addEventListener('resize',function(){ setTimeout(mass,60); }); if(window.ResizeObserver) new ResizeObserver(mass).observe(hud);
  function zeig(dt){
    gh+=(A.e-gh)*Math.min(1,dt*(gh>A.e?2.2:12)); plusT=Math.max(0,plusT-dt); var r=A.rausch>0;
    fill.style.transform='scaleX('+(r?clamp(A.rausch/7,0,1):A.e/100).toFixed(3)+')'; ghost.style.transform='scaleX('+(r?0:gh/100).toFixed(3)+')';
    var k='en-b'+(r?' rausch':A.e<25?' leer':A.e<50?' mittel':'')+(plusT>0?' plus':''), t=r?'ADRENALIN ×2':'Energie '+Math.ceil(A.e); if(k+t!==last){ last=k+t; bar.className=k; lab.textContent=t; bar.setAttribute('aria-valuenow',Math.ceil(A.e)); }
    var v=!r&&A.e<25&&o.playing()?(.35+.65*(1-A.e/25)).toFixed(2):'0'; if(veil._v!==v){ veil._v=v; veil.style.opacity=v; } }
  A.reset=function(){ A.e=gh=80; A.rausch=0; A.kombo=0; A.koT=0; A.checks=0; slowT=0; if(A.gang) A.gang.leeren(); zeig(1); };
  // Energie dazu. Wer den Balken ganz füllt, kommt in den Adrenalin-Rausch: doppelte Punkte, unverwundbar, Gegner fliegen bei Berührung.
  A.plus=function(n){ if(!o.playing()||A.rausch>0) return; A.e=Math.min(100,A.e+n*A.stufe().plus); plusT=.35; if(A.e>=100){ A.rausch=7; A.e=60; gh=60; buzz([20,30,60]); [523,659,784,1047,1319].forEach(function(f,i){ setTimeout(function(){ o.beep(f,.16,'triangle',.06); },i*65); }); if(o.toast) o.toast('ADRENALIN! PUNKTE ×2'); A.stoss(.6); } };
  // Fehler oder Treffer. Liefert false, wenn der Rausch schützt.
  A.weh=function(n,why){ if(!o.playing()||A.rausch>0) return false; A.e-=n*A.stufe().weh; A.kombo=0; bild.rot=Math.min(1,.35+n/60); buzz(n>25?70:35); if(A.e<=0) leer(why); return true; };
  function leer(why){ A.e=70; gh=70; o.onLeer(why||'Energie leer'); }
  A.mal=function(){ return A.rausch>0?2:1; };
  A.komboPlus=function(){ A.kombo=A.koT>0?A.kombo+1:1; A.koT=6; return A.kombo; };
  A.zeitlupe=function(k,t){ if(!REDUCED){ slowK=k; slowT=t; } };
  A.schritt=function(dt){ if(slowT>0){ slowT-=dt; return dt*slowK; } return dt; };
  A.tick=function(dt,f){ if(o.playing()){ A.koT=Math.max(0,A.koT-dt); if(!A.koT) A.kombo=0; if(A.rausch>0){ A.rausch=Math.max(0,A.rausch-dt); } else { A.e-=1.25*A.stufe().sink*(f===undefined?1:f)*dt; if(A.e<25&&(langs-=dt)<=0){ langs=1; o.beep(150,.12,'sine',.07); } if(A.e<=0) leer('Energie leer'); } } zeig(dt); if(A.fx) A.fx(dt); };
  A.warn=function(s){ wl.classList.toggle('an',s<0); wr.classList.toggle('an',s>0); };

  // ---------- Bild: Leuchten, Tempo-Unschärfe, Druckwelle, Farbsaum ----------
  var bild=A.bild={tempo:0,rot:0,saum:0,t:0,wx:.5,wy:.5,wr:9,wk:0};
  A.stoss=function(k){ if(!REDUCED) bild.saum=Math.max(bild.saum,k*.45); };
  A.init3d=function(c){
    var R=c.renderer, gl2=R.capabilities.isWebGL2, T=THREE, rt=null,b1,b2,W=0,H=0, qs=new T.Scene(), qc=new T.OrthographicCamera(-1,1,1,-1,0,1), quad=new T.Mesh(new T.PlaneGeometry(2,2)), v3=new T.Vector3(), sz=new T.Vector2(); quad.frustumCulled=false; qs.add(quad);
    var VS='varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
    function pass(u,f){ return new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:f,depthTest:false,depthWrite:false,toneMapped:false}); }
    var mB=pass({t:{value:null},s:{value:o.hell||.82}},'uniform sampler2D t; uniform float s; varying vec2 v; void main(){ vec3 c=texture2D(t,v).rgb; float l=max(c.r,max(c.g,c.b)), m=min(c.r,min(c.g,c.b)); float k=smoothstep(s,1.0,l)*(0.35+0.65*smoothstep(0.05,0.5,l-m)); gl_FragColor=vec4(c*k,1.0); }');
    var mG=pass({t:{value:null},d:{value:new T.Vector2()}},'uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 c=texture2D(t,v).rgb*0.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*0.316; c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*0.0703; gl_FragColor=vec4(c,1.0); }');
    var U={t:{value:null},b:{value:null},k:{value:o.glanz===undefined?.8:o.glanz},tempo:{value:0},rot:{value:0},saum:{value:0},rausch:{value:0},zeit:{value:0},asp:{value:1},w:{value:new T.Vector4(.5,.5,9,0)}};
    function mix(gross){ return pass(U,(gross?'#define GROSS\n':'')+'uniform sampler2D t,b; uniform float k,tempo,rot,saum,rausch,zeit,asp; uniform vec4 w; varying vec2 v; float h(float n){ return fract(sin(n*91.345)*47453.5453); }'+
      'void main(){ vec2 p=v-0.5, q=v; float r=length(p*vec2(min(asp,1.0),1.0/max(asp,1.0)))*1.42*max(1.0,1.0); r=length(p)*1.42;'+
      ' if(w.w>0.001){ vec2 a=(v-w.xy)*vec2(asp,1.0); float l=length(a)+1e-4, x=(l-w.z)*9.0; q-=a/l*exp(-x*x)*w.w*0.045/vec2(asp,1.0); }'+
      ' vec3 c;\n#ifdef GROSS\n float m=tempo*smoothstep(0.35,1.0,r)*0.05; vec2 e=p*(saum*0.022*r); c=vec3(texture2D(t,q+e).r,texture2D(t,q).g,texture2D(t,q-e).b); if(m>0.0005){ vec3 s=c; for(int i=1;i<5;i++) s+=texture2D(t,q-p*m*float(i)*0.5).rgb; c=s*0.2; }\n#else\n c=texture2D(t,q).rgb;\n#endif\n'+
      ' c=1.0-(1.0-clamp(c,0.0,1.0))*(1.0-clamp(texture2D(b,q).rgb*k*(1.0+rausch*0.7),0.0,1.0));'+
      ' float g=dot(c,vec3(0.299,0.587,0.114)); c=mix(vec3(g),c,1.12+rausch*0.18); c=mix(c,c*c*(3.0-2.0*c),0.16);'+
      ' float n=atan(p.y,p.x)*22.0, f=floor(n), z=h(f+floor(zeit*14.0)*7.0); c+=tempo*0.20*step(0.86,z)*smoothstep(0.62,1.05,r+z*0.12)*(1.0-abs(fract(n)-0.5)*2.0);'+
      ' c+=rausch*vec3(0.42,0.17,0.02)*smoothstep(0.62,1.1,r)*(0.75+0.25*sin(zeit*9.0)); c=mix(c,vec3(0.75,0.03,0.05),rot*0.55*smoothstep(0.45,1.1,r));'+
      ' c*=1.0-0.20*smoothstep(0.6,1.15,r); gl_FragColor=vec4(c,1.0); }'); }
    var mG2=mix(true), mK=mix(false);
    function bau(w,h){ if(rt){ rt.dispose(); b1.dispose(); b2.dispose(); } W=w; H=h; var p={minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,generateMipmaps:false,encoding:T.sRGBEncoding}, q={minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:false,generateMipmaps:false};
      if(gl2&&T.WebGLMultisampleRenderTarget){ rt=new T.WebGLMultisampleRenderTarget(w,h,p); rt.samples=4; } else rt=new T.WebGLRenderTarget(w,h,p); var a=Math.max(8,w>>2), d=Math.max(8,h>>2); b1=new T.WebGLRenderTarget(a,d,q); b2=new T.WebGLRenderTarget(a,d,q); }
    function voll(m,ziel){ quad.material=m; R.setRenderTarget(ziel); R.render(qs,qc); }
    A.info={calls:0,triangles:0};
    A.render=function(){ if(!stand.t){ if(rt){ rt.dispose(); b1.dispose(); b2.dispose(); rt=null; W=0; } R.render(c.scene,c.camera); return; }
      R.getDrawingBufferSize(sz); if(sz.x!==W||sz.y!==H) bau(sz.x,sz.y); R.setRenderTarget(rt); R.render(c.scene,c.camera); A.info.calls=R.info.render.calls; A.info.triangles=R.info.render.triangles;
      mB.uniforms.t.value=rt.texture; voll(mB,b1); [1,2.4].forEach(function(s){ mG.uniforms.t.value=b1.texture; mG.uniforms.d.value.set(s/b1.width,0); voll(mG,b2); mG.uniforms.t.value=b2.texture; mG.uniforms.d.value.set(0,s/b1.height); voll(mG,b1); });
      U.t.value=rt.texture; U.b.value=b1.texture; U.asp.value=W/H; U.tempo.value=REDUCED?0:bild.tempo; U.rot.value=bild.rot; U.saum.value=bild.saum; U.zeit.value=bild.t%100; U.rausch.value=bild.ra||0; U.w.value.set(bild.wx,bild.wy,bild.wr,bild.wk); voll(stand.t>1?mG2:mK,null); };

    // Leistungsregler: misst die Bildrate und nimmt erst Auflösung, dann Effekte, zuletzt Schatten zurück. Hilft das nicht (z. B. Energiesparmodus mit 30 Bildern), kommt die gute Grafik zurück.
    var Q=[{t:2,p:2,s:1},{t:2,p:1.5,s:1},{t:1,p:1.3,s:1},{t:0,p:1.3,s:1},{t:0,p:1.1,s:0},{t:0,p:.85,s:0}], q=0, stand=Q[0], n=0, tt=0, vor=0, ohne=0, fest=false, basis=0; try{ q=clamp((parseInt(localStorage.getItem('sb3d.quali'),10)||0)-1,0,4); }catch(e){}
    if(/[?&]q=(\d)/.test(location.search)){ q=clamp(+RegExp.$1,0,5); fest=true; }
    A.ratio=function(){ var w=c.container.clientWidth||960, h=c.container.clientHeight||600, max=MOBILE?2.3e6:4.2e6, p=Math.min(window.devicePixelRatio||1,stand.p,Math.sqrt(max/(w*h))); if(Math.abs(p-R.getPixelRatio())>.01) R.setPixelRatio(p); };
    function setQ(i){ q=i; stand=Q[i]; if(c.schatten) c.schatten(!!stand.s); A.ratio(); c.resize(); try{ localStorage.setItem('sb3d.quali',i); }catch(e){} }
    A.quali=function(i){ if(i!==undefined) setQ(i); return q; };
    A.messen=function(raw){ if(fest) return; if(raw>.4||!o.playing()){ n=tt=0; return; } n++; tt+=raw; if(tt<2) return; var f=n/tt; n=tt=0;
      if(vor){ if(f<vor*1.05) ohne++; else ohne=0; if(ohne>=2){ setQ(basis); fest=true; return; } } if(f>=50||q>=Q.length-1){ vor=0; ohne=0; return; } if(!vor||!ohne) basis=q; vor=f; setQ(q+1); };
    stand=Q[q]; A.ratio(); if(!stand.s&&c.schatten) c.schatten(false);

    // Funken: ein einziger Zeichenaufruf für alle Teilchen
    var N=MOBILE?220:360, P=[], pi=0, pos=new Float32Array(N*3), col=new Float32Array(N*4), sg=new T.BufferGeometry(), i; for(i=0;i<N;i++) P.push({l:0,m:1,p:[0,-999,0],v:[0,0,0],c:[1,1,1],s:1,g:9});
    sg.setAttribute('position',new T.BufferAttribute(pos,3)); sg.setAttribute('col',new T.BufferAttribute(col,4)); var gr=new Float32Array(N); sg.setAttribute('gr',new T.BufferAttribute(gr,1));
    var sm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{h:{value:600}},vertexShader:'attribute vec4 col; attribute float gr; varying vec4 c; uniform float h; void main(){ c=col; vec4 m=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*m; gl_PointSize=min(70.0,gr*h/max(0.5,-m.z)); }',fragmentShader:'varying vec4 c; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=max(0.0,1.0-d); gl_FragColor=vec4(c.rgb*(0.6+a),c.a*a*a*1.6); }'}), pts=new T.Points(sg,sm); pts.frustumCulled=false; pts.visible=false; pts.renderOrder=8; c.scene.add(pts);
    A.fluss=[0,0,0]; // so schnell zieht die Welt an der Kamera vorbei (Snowboard) bzw. so schnell fährt das Teilchen mit
    A.funke=function(x,y,z,vx,vy,vz,farbe,gross,leben,g){ var p=P[pi=(pi+1)%N], k=farbe; p.p[0]=x; p.p[1]=y; p.p[2]=z; p.v[0]=vx; p.v[1]=vy; p.v[2]=vz; p.c[0]=(k>>16&255)/255; p.c[1]=(k>>8&255)/255; p.c[2]=(k&255)/255; p.s=gross; p.l=p.m=leben; p.g=g===undefined?9:g; };
    var ringG=new T.RingGeometry(.86,1,48), rings=[]; for(i=0;i<4;i++){ var rm=new T.Mesh(ringG,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false,blending:T.AdditiveBlending})); rm.visible=false; rm.renderOrder=7; c.scene.add(rm); rings.push({m:rm,t:9}); }
    A.knall=function(x,y,z,farbe,k){ k=k||1; var F=A.fluss, n=Math.round((REDUCED?8:26)*k), i; for(i=0;i<n;i++){ var a=Math.random()*6.283, e=Math.random()*2-.6, s=(4+Math.random()*9)*k; A.funke(x,y,z,Math.cos(a)*s+F[0],e*s*.8+3,Math.sin(a)*s+F[2],i%3?farbe:0xffffff,.22+Math.random()*.3,.35+Math.random()*.45); }
      var r=rings[0]; rings.forEach(function(q){ if(q.t>r.t) r=q; }); r.t=0; r.k=k; r.m.position.set(x,y,z); r.m.material.color.setHex(farbe); r.m.visible=true;
      v3.set(x,y,z).project(c.camera); if(!REDUCED&&v3.z<1){ bild.wx=v3.x*.5+.5; bild.wy=v3.y*.5+.5; bild.wr=0; bild.wk=Math.min(1.4,k); } A.stoss(.7*k); };
    A.fx=function(dt){ bild.t+=dt; bild.rot=Math.max(0,bild.rot-dt*1.9); bild.saum=Math.max(0,bild.saum-dt*2.6); bild.ra=(bild.ra||0)+((A.rausch>0?1:0)-(bild.ra||0))*Math.min(1,dt*5); if(bild.wk>0){ bild.wr+=dt*2.1; bild.wk=Math.max(0,bild.wk-dt*2.4); }
      var F=A.fluss, any=false, i; for(i=0;i<N;i++){ var p=P[i]; if(p.l>0){ any=true; p.l-=dt; p.v[1]-=p.g*dt; p.p[0]+=p.v[0]*dt; p.p[1]+=p.v[1]*dt; p.p[2]+=p.v[2]*dt; var a=Math.max(0,p.l/p.m); pos[i*3]=p.p[0]; pos[i*3+1]=p.p[1]; pos[i*3+2]=p.p[2]; col[i*4]=p.c[0]; col[i*4+1]=p.c[1]; col[i*4+2]=p.c[2]; col[i*4+3]=a; gr[i]=p.s*(.5+a*.5); } else gr[i]=0; }
      pts.visible=any; if(any){ sm.uniforms.h.value=R.domElement.height/(2*Math.tan(c.camera.fov*Math.PI/360)); ['position','col','gr'].forEach(function(k){ sg.attributes[k].needsUpdate=true; }); }
      rings.forEach(function(r){ if(!r.m.visible) return; r.t+=dt; var k=r.t/.42; if(k>=1){ r.m.visible=false; r.t=9; return; } r.m.position.x+=F[0]*dt; r.m.position.z+=F[2]*dt; r.m.scale.setScalar(.4+k*4.2*r.k); r.m.material.opacity=.85*(1-k)*(1-k); r.m.quaternion.copy(c.camera.quaternion); });
      if(A.rausch>0&&o.playing()&&o.ort&&!REDUCED){ var q=o.ort(); for(i=0;i<2;i++) if(Math.random()<dt*70){ var w=Math.random()*6.283; A.funke(q[0]+Math.cos(w)*.8,q[1]+Math.random()*1.4,q[2]+Math.sin(w)*.8,(q[3]||0)*.9+Math.cos(w),2.5+Math.random()*2,(q[5]||0)*.9+Math.sin(w),[0xff9d1c,0xff3d81,0xffe45c][i+Math.floor(Math.random()*2)],.3+Math.random()*.25,.5,-2); } } };
    return A;
  };

  // Figur mit allen Teilen zu einem einzigen Netz backen und umfärben: ein Zeichenaufruf je Gegner statt über fünfzig
  A.backen=function(root,um,grund,zelle){ zelle=zelle||.037; root.updateMatrixWorld(true); var inv=new THREE.Matrix4().copy(root.matrixWorld).invert(), P=[],N=[],C=[], c=new THREE.Color(), hsl={}; root.traverse(function(m){ if(!m.isMesh||!m.geometry) return; for(var q=m;q&&q!==root;q=q.parent) if(!q.visible) return; var mt=Array.isArray(m.material)?m.material[0]:m.material; if(mt.transparent&&mt.map) return;
      var g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld)); if(!g.attributes.normal) g.computeVertexNormals(); var p=g.attributes.position, n=g.attributes.normal, k=mt.vertexColors&&g.attributes.color, i; for(i=0;i<p.count;i++){ P.push(p.getX(i),p.getY(i),p.getZ(i)); N.push(n.getX(i),n.getY(i),n.getZ(i)); if(mt.map) c.set(grund||0xc02a18).convertSRGBToLinear(); else c.copy(mt.color||c.set(0xffffff)); if(k){ c.r*=k.getX(i); c.g*=k.getY(i); c.b*=k.getZ(i); } if(um){ c.getHSL(hsl); um(hsl); c.setHSL(((hsl.h%1)+1)%1,clamp(hsl.s,0,1),clamp(hsl.l,0,1)); } C.push(c.r,c.g,c.b); } g.dispose(); });
    // Vereinfachen: Punkte auf ein feines Raster ziehen, zusammengefallene Dreiecke weglassen, gleiche Ecken teilen
    var E={},p2=[],n2=[],c2=[],ix=[],t,w,u; for(t=0;t<P.length;t+=9){ var I=[],Z=[]; for(w=0;w<3;w++){ u=t+w*3; var z=Math.round(P[u]/zelle)+'_'+Math.round(P[u+1]/zelle)+'_'+Math.round(P[u+2]/zelle), s=z+'_'+Math.round(N[u]*1.4)+Math.round(N[u+1]*1.4)+Math.round(N[u+2]*1.4)+'_'+Math.round(C[t]*12)+Math.round(C[t+1]*12)+Math.round(C[t+2]*12); Z.push(z); if(E[s]===undefined){ E[s]=p2.length/3; p2.push(P[u],P[u+1],P[u+2]); n2.push(N[u],N[u+1],N[u+2]); c2.push(C[t],C[t+1],C[t+2]); } I.push(E[s]); } if(Z[0]!==Z[1]&&Z[1]!==Z[2]&&Z[0]!==Z[2]) ix.push(I[0],I[1],I[2]); } P=p2; N=n2; C=c2;
    var o3=new THREE.BufferGeometry(); o3.setIndex(ix); o3.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); o3.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); o3.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); o3.computeBoundingSphere(); return o3; };
  // Kräftige Farben auf einen Farbton ziehen, Haut, Schwarz und Weiß bleiben
  A.farbton=function(h,hell){ return function(c){ if(c.s>.62&&c.l>.02){ c.h=h; c.s=Math.max(.8,c.s); c.l=clamp(c.l*(hell||1),.03,.55); } }; };
  var marke=null;
  function zeichen(t,f){ var c=document.createElement('canvas'), x; c.width=c.height=64; x=c.getContext('2d'); x.lineJoin='round'; x.lineWidth=7; x.strokeStyle='rgba(6,16,30,.95)'; x.fillStyle=f; if(t==='!'){ x.font='900 60px system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.strokeText('!',32,34); x.fillText('!',32,34); } else { x.beginPath(); x.moveTo(12,16); x.lineTo(52,16); x.lineTo(32,50); x.closePath(); x.stroke(); x.fill(); } var k=new THREE.CanvasTexture(c); k.encoding=THREE.sRGBEncoding; return new THREE.SpriteMaterial({map:k,transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false}); }

  /* ---------- Gegnerbande ----------
     b={scene, arten:[{id,geos:[normal,links,rechts],mat,hp,blockt,name}], ich():{x,vx,hoch,steer}, rand():[min,max], stell(f,dt), schub(dir,k), hoehe, abstand,
        ko(f,info), treffer(f,dir), hindernis(f) optional, max optional, frei() optional}
     drang:true = kein Check, sondern Abdrängen: Wer neben dir fährt und gegen wen du lenkst, der wird Richtung Rand geschoben und stürzt dort (rutsch, dreher, salto, abflug).
        Gegner drücken ebenso, dann musst du gegenhalten. Dafür zusätzlich: druck(v,dt,f) Seitentempo des Spielers angleichen, raus(f,dir) Spieler wurde vom Rand gedrängt,
        reib(f,dir,netto) optional je Bild bei Berührung, kante():[min,max] optional, wenn der Sturzrand nicht bei rand() liegt, stell() zeigt den Sturz mit G.pose(f,f.k,Körpermitte). schub, wank, treffer und daneben entfallen.
     Ablauf eines Dränglers: an (holt auf) > bei (neben dir) > droh (Warnung !) > ramm > zurück oder taumel, wenn er ins Leere rammt. */
  A.bande=function(b){
    marke=marke||{pfeil:zeichen('v','#ff4b3a'),ruf:zeichen('!','#ffd23f')}; var L=[], tNeu=ERST, dash={t:0,dir:0,cd:0,hit:0}, G={liste:L,dash:dash}, gap=1.7, neben=3, dyn=typeof b.abstand==='function'; function masse(){ gap=dyn?b.abstand():b.abstand||1.7; neben=b.neben||Math.max(gap*1.35,gap+1.4); } masse();
    function neu(art,x,d){ var a=b.arten[art===undefined?Math.floor(Math.random()*b.arten.length):art], ich=b.ich(), r=b.rand(), s=Math.random()<.5?-1:1, m=new THREE.Group(), k=new THREE.Mesh(a.geos[0],a.mat), z=new THREE.Sprite(marke.pfeil); k.castShadow=true; k.frustumCulled=false; m.add(k); z.position.y=b.hoehe||2.6; z.scale.setScalar(b.marke||.8); z.renderOrder=9; m.add(z); b.scene.add(m);
      if(ich.x+s*3>r[1]) s=-1; else if(ich.x+s*3<r[0]) s=1; var f={a:a,m:m,k:k,z:z,x:x===undefined?clamp(ich.x+s*5,r[0],r[1]):x,d:d===undefined?(a.blockt||Math.random()<.65?(b.weit||46):-11):d,vx:0,s:s,hp:a.hp||1,st:'an',t:0,al:0,h:0,vh:0,dreh:0,lean:0,rams:0}; L.push(f); b.stell(f,0); return f; }
    function weg(i){ L[i].tot=true; b.scene.remove(L[i].m); L.splice(i,1); }
    G.neu=neu; G.leeren=function(){ while(L.length) weg(0); tNeu=ERST; dash.t=dash.cd=0; A.warn(0); };
    function ko(f,dir,info){ if(f.st==='flug') return; info=info||{}; f.st='flug'; f.t=0; f.dir=dir; f.vx=dir*(10+Math.random()*4); f.vh=6.5+Math.random()*2; f.vd=-3-Math.random()*4; f.z.visible=false; info.kombo=A.komboPlus(); A.checks++; info.punkte=Math.round((info.konter?200:info.domino?150:100)*Math.min(5,info.kombo)); buzz(info.konter?[30,20,50]:40); A.zeitlupe(info.konter?.28:.45,info.konter?.34:.16); o.whump(.9,900,.3); o.beep(info.konter?990:660,.12,'square',.05); o.beep(180,.2,'sawtooth',.05); b.ko(f,info); A.plus(info.konter?24:15); }
    G.ko=ko; G.masse=function(){ return gap; };
    // Abdrängen: vier Stürze, die Lage steht in f.gier (Drehen), f.roll (seitlich), f.nick (vor/zurück) und f.lieg (liegt am Boden)
    function crash(f,dir,info){ if(f.st==='flug') return; ko(f,dir,info); var q=Math.random(); f.sturz=info&&info.falle?(q<.5?'salto':'abflug'):q<.28?'rutsch':q<.52?'dreher':q<.78?'salto':'abflug'; f.T=0; f.gier=f.roll=f.nick=f.lieg=0; f.auf=0; f.vd=3; f.vx=dir*{rutsch:8,dreher:6,salto:6.5,abflug:10}[f.sturz]; f.vh={rutsch:0,dreher:0,salto:5.5,abflug:9.5}[f.sturz]; }
    function sturzTick(f,dt){ f.T+=dt; var s=f.sturz, luft=f.h>0||f.vh>0, brems=luft?.4:2.2; f.vx*=Math.exp(-dt*brems); f.vd-=(luft?5:13)*dt; f.x+=f.vx*dt; f.d+=f.vd*dt; if(luft){ f.vh-=19*dt; f.h+=f.vh*dt; if(f.h<=0){ f.h=0; f.auf++; f.vh=f.auf<(s==='abflug'?3:2)?3.6/f.auf:0; if(b.auf) b.auf(f); } }
      var frei=f.h>0||f.vh>0, liegt=s==='rutsch'||s==='dreher'&&f.T>.65||(s==='salto'||s==='abflug')&&!frei; if(s==='dreher'&&liegt&&!f.auf){ f.auf=1; f.vh=2.6; }
      if(s==='rutsch') f.gier+=f.dir*3.2*Math.exp(-f.T*.8)*dt; else if(s==='dreher') f.gier+=f.dir*13*Math.exp(-f.T*1.1)*dt; else if(frei){ f.roll-=f.dir*(s==='salto'?9.5:5)*dt; if(s==='abflug'){ f.nick-=7*dt; f.gier+=f.dir*4*dt; } } else f.gier+=f.dir*2.5*Math.exp(-f.T)*dt;
      if(liegt){ var w=Math.min(1,dt*9), z=-f.dir*1.45+Math.round((f.roll+f.dir*1.45)/6.2832)*6.2832; f.roll+=(z-f.roll)*w; f.nick+=(Math.round(f.nick/6.2832)*6.2832-f.nick)*w; f.lieg+=(1-f.lieg)*w; } }
    G.crash=crash; G.pose=function(f,k,mitte){ if(f.st!=='flug'){ k.position.set(0,0,0); return; } k.rotation.set(f.nick,f.gier,f.roll,'YXZ'); var v=G.v||(G.v=new THREE.Vector3()); v.set(0,mitte,0).applyEuler(k.rotation); k.position.set(-v.x,mitte-v.y-f.lieg*mitte*.68,-v.z); };
    function draengen(f,i,r,dx,lv,dt){ if(b.kante) r=b.kante(); // Kräftemessen Schulter an Schulter. netto > 0: du schiebst ihn, netto < 0: er schiebt dich
      var sd=dx>=0?1:-1, dr=i.steer*sd, ram=f.st==='ramm', kr=(ram?.95:.42)*(1+.14*((f.a.hp||1)-1))*(1+.05*Math.min(lv-1,6))*({leicht:.72,schwer:1.08,extrem:1.16}[o.diff()]||1), netto=dr*(A.rausch>0?2.4:1.25)-kr;
      if(dr<.12&&!ram){ f.x=i.x+sd*gap; f.kon=0; return 0; }
      if(!f.kon){ o.whump(.45,800,.14); buzz(12); } f.kon=.25; netto=clamp(netto,-1,1.4); if(!ram&&netto<0) netto*=.25;
      if(b.druck) b.druck(sd*netto*(netto>0?4.4:6),dt,f); f.x+=sd*netto*(netto>0?4.4:6)*dt; if((f.x-i.x)*sd<gap||netto>0) f.x=i.x+sd*gap; if(b.reib) b.reib(f,sd,netto);
      if(netto>0&&(sd>0?f.x>=r[1]-.1:f.x<=r[0]+.1)){ f.kante=(f.kante||0)+dt; if(f.kante>.1){ crash(f,sd,{drang:true}); return sd; } } else f.kante=0;
      if(netto<0&&(sd>0?i.x<=r[0]+.3:i.x>=r[1]-.3)){ if(!f.press) o.beep(880,.09,'square',.04); f.press=(f.press||0)+dt; if(f.press>(o.diff()==='leicht'?1.3:.85)){ f.press=0; f.st='taumel'; f.t=1.4; f.vx=0; if(b.raus) b.raus(f,-sd); } } else f.press=0;
      return netto<0?sd:0; }
    function hau(f,dir,info){ f.hp--; if(f.hp>0&&!(A.rausch>0)&&!(info&&info.konter)){ f.st='taumel'; f.t=.9; f.vx=dir*9; b.wank&&b.wank(f); o.whump(.6,700,.2); buzz(25); A.zeitlupe(.5,.08); } else ko(f,dir,info); }
    G.hau=hau;
    // Check: Sprung zur Seite, ohne Richtung automatisch auf den nächsten Gegner
    G.check=function(dir){ if(b.drang||!o.playing()||dash.cd>0) return false; var i=b.ich(), best=null, bw=99; if(b.frei&&!b.frei()) return false; L.forEach(function(f){ if(f.st==='flug'||f.st==='fort') return; var dx=f.x-i.x; if(dir&&dx*dir<-.6) return; var w=Math.abs(dx)+Math.abs(f.d)*.6; if(f.d>-4&&f.d<10&&Math.abs(dx)<6.5+gap&&w<bw){ bw=w; best=f; } });
      if(!dir) dir=best?(best.x>=i.x?1:-1):(i.steer<-.1?-1:i.steer>.1?1:(i.vx<0?-1:1)); dash.t=.3; dash.cd=.55; dash.dir=dir; dash.f=best; b.schub(dir,best?clamp(Math.abs(best.x-i.x)/3,.55,1.6):.8); o.whump(.35,1500,.16); buzz(12); return true; };
    G.tick=function(dt){ if(dyn) masse(); var i=b.ich(), S=A.stufe(), r=b.rand(), lv=o.level(), n=0, warn=0, j,k,f,dx,blk; dash.t=Math.max(0,dash.t-dt); dash.cd=Math.max(0,dash.cd-dt); L.forEach(function(q){ if(q.st!=='flug'&&q.st!=='fort') n++; });
      var max=b.max?b.max():Math.min(S.zahl,1+Math.floor(lv/2)); if((!b.ruhe||!b.ruhe())&&n<max&&(tNeu-=dt)<=0){ neu(lv<2&&A.checks<2?0:undefined); tNeu=S.takt*(.7+Math.random()*.6)/(1+Math.min(.5,lv*.05)); }
      for(j=L.length-1;j>=0;j--){ f=L[j]; blk=f.a.blockt&&!b.drang; f.kon=Math.max(0,(f.kon||0)-dt); f.t-=dt; f.al+=dt; dx=f.x-i.x; var sd=dx>=0?1:-1, nah=Math.abs(f.d)<(b.lang||2.1), ziel=f.x, zug=3, lean=0;
        if(f.st==='flug'&&f.sturz){ sturzTick(f,dt); b.stell(f,dt); if(f.T>3||f.d<-22) weg(j); continue; }
        if(f.st==='flug'){ f.t+=2*dt; f.vh-=17*dt; f.h+=f.vh*dt; f.x+=f.vx*dt; f.d+=f.vd*dt; f.dreh+=dt*11*f.dir; if(f.h<0&&!f.auf){ f.auf=true; f.h=0; f.vh=3; f.vd-=8; if(b.auf) b.auf(f); } b.stell(f,dt);
          for(k=0;k<L.length;k++){ var g=L[k]; if(g!==f&&g.st!=='flug'&&Math.abs(g.x-f.x)<gap&&Math.abs(g.d-f.d)<2.6&&f.h<2.4) ko(g,f.dir,{domino:true}); } if(f.t>1.5||f.d<-22) weg(L.indexOf(f)); continue; }
        if(f.st==='fort'){ f.d+=(blk?16:-13)*dt; if(f.d>60||f.d<-16) { weg(j); continue; } b.stell(f,dt); continue; }
        if(f.al>(blk?15:20)&&f.st==='bei'){ f.st='fort'; f.z.visible=false; continue; }
        if(f.st==='an'){ var zd=blk?6.5:0, v=clamp(Math.abs(f.d-zd)*1.4,2.5,17); f.d+=clamp(zd-f.d,-v*dt,v*dt); if(blk||Math.abs(f.d)<14){ ziel=blk?i.x:i.x+f.s*(neben+.4); zug=2.2; } if(Math.abs(f.d-zd)<.7){ f.st='bei'; f.t=.5+Math.random()*.9; } }
        else if(blk){ ziel=i.x; zug=1.9; f.d+=(3.4-f.d)*Math.min(1,dt*.35); if(f.d<(b.lang||2.1)+1&&Math.abs(dx)<gap&&f.t<=0&&i.hoch<1.1&&!(dash.t>0)&&!(A.rausch>0)){ f.t=1.6; f.d+=2.6; b.treffer(f,0); if(!o.playing()) return; } }
        else if(f.st==='bei'&&b.drang&&i.steer*sd>.2&&Math.abs(dx)<neben+2){ ziel=f.x; f.d+=(0-f.d)*Math.min(1,dt*3); if(f.t<.3) f.t=.3; } // hält seine Linie, wenn du auf ihn zu lenkst
        else if(f.st==='bei'){ f.s=sd; if(i.x+f.s*neben>r[1]+.2||i.x+f.s*neben<r[0]-.2) f.s=-f.s; ziel=i.x+f.s*neben; zug=3.2; f.d+=(0-f.d)*Math.min(1,dt*2); if(f.t<=0&&Math.abs(dx)<neben+1.4&&Math.abs(dx)>gap*.85){ f.st='droh'; f.t=S.warn; o.beep(1320,.07,'square',.035); } }
        else if(f.st==='droh'){ ziel=i.x+sd*neben*1.12; zug=5; lean=.5*sd; warn=sd; if(f.t<=0){ f.st='ramm'; f.t=b.drang?2.2:.55; f.rd=-sd; } }
        else if(f.st==='ramm'&&b.drang){ if(!f.kon){ f.vx+=(-sd*6-f.vx)*Math.min(1,dt*8); f.x+=f.vx*dt; } f.d+=(0-f.d)*Math.min(1,dt*3); lean=-sd; if(f.t<=0||i.hoch>1.3){ f.st='bei'; f.t=2.5+Math.random()*2; } }
        else if(f.st==='ramm'){ f.vx+=(f.rd*12.5-f.vx)*Math.min(1,dt*12); f.x+=f.vx*dt; lean=f.rd; if(dx*f.rd>1.4||f.t<=0){ f.st='taumel'; f.t=1; f.vx=f.rd*5; o.beep(330,.1,'sine',.04); if(b.daneben) b.daneben(f); } }
        else if(f.st==='taumel'){ f.x+=f.vx*dt; f.vx*=Math.exp(-dt*3); lean=Math.sin(f.al*22)*.8; if(f.t<=0){ f.st='bei'; f.t=.8+Math.random(); } }
        if(f.st!=='ramm'&&f.st!=='taumel'){ var vz=clamp((ziel-f.x)*zug,-9,9); f.vx+=(vz-f.vx)*Math.min(1,dt*6); f.x+=f.vx*dt; if(!lean) lean=clamp(f.vx/8,-1,1); }
        if(!(b.drang&&f.kon&&b.kante)) f.x=clamp(f.x,r[0],r[1]); f.lean+=(lean-f.lean)*Math.min(1,dt*10);
        // Begegnung mit dem Spieler
        dx=f.x-i.x; var tief=i.hoch<1.3, trifft=false;
        if(dash.t>0&&tief){ var vor=dx*dash.dir, weit=blk?8:3.2; if(vor>-1.1&&vor<Math.max(3.1,gap*1.7)&&f.d>-3&&f.d<weit){ trifft=true; if(dash.f===f||nah||blk) { var kon=f.st==='droh'||f.st==='ramm'; dash.t=Math.min(dash.t,.06); hau(f,dash.dir,{konter:kon}); } } }
        if(b.drang){ if(f.st!=='flug'&&f.st!=='taumel'&&nah&&tief&&Math.abs(dx)<gap+(f.kon?.35:.08)) warn=draengen(f,i,r,dx,lv,dt)||warn; if(!o.playing()) return; if(f.kon&&f.st!=='flug') f.lean+=(-sd*.34-f.lean)*Math.min(1,dt*12); }
        else if(!trifft&&f.st!=='flug'&&nah&&tief&&Math.abs(dx)<gap){ if(A.rausch>0) ko(f,dx>=0?1:-1,{}); else if(f.st==='ramm'){ f.st='taumel'; f.t=.5; f.vx=-f.rd*7; f.rams++; b.treffer(f,f.rd); if(!o.playing()) return; if(f.rams>=3){ f.st='fort'; f.z.visible=false; } } else if(!blk&&i.vx*(dx>=0?1:-1)>(b.wucht||7)&&!(f.ab>f.al)){ f.ab=f.al+.6; hau(f,dx>=0?1:-1,{}); } else { f.x=i.x+(dx>=0?gap:-gap); } }
        if(f.st!=='flug'){ for(k=0;k<j;k++){ var h=L[k]; if(h.st!=='flug'&&Math.abs(h.d-f.d)<2.4&&Math.abs(h.x-f.x)<gap){ var pu=(gap-Math.abs(h.x-f.x))*.5*(f.x>=h.x?1:-1); f.x+=pu; h.x-=pu; } } if(b.hindernis&&f.st!=='an'&&b.hindernis(f)) (b.drang?crash:ko)(f,f.x>=0?1:-1,{falle:true}); }
        if(f.st!=='flug'){ var dr=f.st==='droh'; f.z.material=dr?marke.ruf:marke.pfeil; f.z.visible=dr||f.d<30; f.z.scale.setScalar((b.marke||.8)*(dr?1.5+.3*Math.sin(f.al*26):1+(f.d>8?f.d*.03:0))); f.k.geometry=f.a.geos[f.lean<-.35?1:f.lean>.35?2:0]||f.a.geos[0]; }
        b.stell(f,dt); }
      A.warn(warn); };
    G.nah=function(){ var i=b.ich(), k=false; L.forEach(function(f){ if(f.st!=='flug'&&f.st!=='fort'&&f.d>-4&&f.d<10&&Math.abs(f.x-i.x)<5.5+gap) k=true; }); return k; };
    A.gang=G; return G; };
  zeig(1); return A;
};
})();
