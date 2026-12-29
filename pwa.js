/* Macht die Spiele als App installierbar: Service Worker anmelden und
   "App installieren" zeigen, sobald Chrome die Installation anbietet. */
(function () {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('Service Worker:', e); });
    });
  }

  var angebot = null, knoepfe = [];
  function knopf(ziel, klasse, text) {
    if (!ziel) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = klasse; b.textContent = text; b.setAttribute('aria-label', 'App installieren'); b.hidden = true; b.style.display = 'none';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!angebot) return;
      var a = angebot; angebot = null; zeigen(false); // ein Angebot gilt nur einmal, Chrome schickt danach ein neues
      a.prompt();
    });
    ziel.appendChild(b);
    knoepfe.push(b);
  }
  function zeigen(an) { knoepfe.forEach(function (b) { b.hidden = !an; b.style.display = an ? '' : 'none'; }); }

  knopf(document.querySelector('.su-links'), 'su-install', 'Installieren');
  var hand = document.getElementById('setHand');
  if (hand) { knopf(hand.parentNode, 'btn navy', 'App installieren'); knoepfe[knoepfe.length - 1].style.gridColumn = '1/-1'; }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); angebot = e; zeigen(true); });
  window.addEventListener('appinstalled', function () { angebot = null; zeigen(false); });
})();
