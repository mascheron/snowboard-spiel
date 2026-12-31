"""Erzeugt die Musik des Snowboard-Spiels: sechs eigene Stücke, komplett aus Rechenklängen.
Aufruf:  python3 werkzeuge/snowboard_musik.py [nummer ...]     (braucht numpy, scipy und ffmpeg)
Ergebnis: snowboard/*.mp3. Wer ein Stück ändert, gibt ihm in snowboard/klang.js einen neuen Dateinamen,
denn die App behält gespeicherte Musik über Updates hinweg."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'snowboard')
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)

# ---------- Grundbausteine ----------
def filt(x, art, f, ordnung=2):
    return sosfilt(butter(ordnung, np.clip(f, 20, SR * .47), art, fs=SR, output='sos'), x)

def zeit(d): return np.arange(int(d * SR)) / SR

def huelle(n, an, ab):
    e = np.ones(n); a = min(int(an * SR), n); r = min(int(ab * SR), n)
    if a: e[:a] *= .5 - .5 * np.cos(np.linspace(0, np.pi, a))
    if r: e[-r:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, r))
    return e

def saege(f, n, phase=0.0):
    """Sägezahn ohne Aliasing (PolyBLEP), f als Zahl oder Verlauf"""
    dt = np.broadcast_to(np.asarray(f, float) / SR, (n,))
    p = (np.cumsum(dt) + phase) % 1
    y = 2 * p - 1
    a = p < dt; t = p[a] / dt[a]; y[a] -= t + t - t * t - 1
    b = p > 1 - dt; t = (p[b] - 1) / dt[b]; y[b] -= t * t + t + t + 1
    return y

class Stueck:
    def __init__(self, bpm, takte, saat):
        self.beat = 60 / bpm; self.takt = 4 * self.beat; self.takte = takte
        self.n = int((takte * self.takt + 5) * SR)
        self.spuren = {}; self.z = np.random.default_rng(saat); self.cache = {}; self.kicks = []
    def spur(self, name):
        if name not in self.spuren: self.spuren[name] = np.zeros((2, self.n), np.float32)
        return self.spuren[name]
    def setze(self, name, t, x, g=1.0, pan=0.0):
        s = self.spur(name); i = int(t * SR)
        if i >= self.n or i < 0: return
        x = np.atleast_2d(x); m = min(x.shape[1], self.n - i)
        l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
        s[0, i:i + m] += x[0, :m] * g * l; s[1, i:i + m] += x[-1, :m] * g * r
    def einmal(self, key, f):
        if key not in self.cache: self.cache[key] = f()
        return self.cache[key]

    # ---------- Schlagzeug ----------
    def kick(self, t, g=1.0, f=47, d=.34, klick=.25):
        def bau():
            u = zeit(d); ph = 2 * np.pi * np.cumsum(f + 105 * np.exp(-u * 38)) / SR
            return np.tanh(1.5 * np.sin(ph) * np.exp(-u * 7)) * huelle(len(u), .001, .05) + klick * filt(np.random.default_rng(1).standard_normal(len(u)), 'highpass', 2500) * np.exp(-u * 300)
        self.setze('kick', t, self.einmal(('k', f, d, klick), bau), g); self.kicks.append(t)
    def rausch(self, spur, t, g, lo, hi, ab, d=.3, pan=0, an=0.0):
        k = int(self.z.integers(4))
        def bau():
            u = zeit(d); x = np.random.default_rng(k + 10).standard_normal(len(u))
            return filt(filt(x, 'highpass', lo), 'lowpass', hi) * np.exp(-u * ab) * huelle(len(u), an, .02)
        self.setze(spur, t, self.einmal(('r', lo, hi, ab, d, an, k), bau), g, pan)
    def hat(self, t, g=.3, offen=False, pan=.15): self.rausch('hats', t, g, 7000, 14000, 14 if offen else 55, .3 if offen else .12, pan)
    def shaker(self, t, g=.2, pan=-.3): self.rausch('hats', t, g, 4500, 10500, 38, .14, pan, .018)
    def clap(self, t, g=.5):
        for dt, q in ((0, .5), (.011, .6), (.023, 1)): self.rausch('snare', t + dt, g * q, 900, 5200, 24, .25, .05)
    def besen(self, t, g=.4):
        self.rausch('snare', t, g, 1200, 6500, 13, .35, .1, .004)
        u = zeit(.16); self.setze('snare', t, np.sin(2 * np.pi * 185 * u) * np.exp(-u * 26) * huelle(len(u), .001, .02), g * .6)
    def holz(self, t, g=.3, f=820, pan=.35):
        u = zeit(.09); self.setze('perc', t, (np.sin(2 * np.pi * f * u) + .5 * np.sin(2 * np.pi * f * 1.51 * u)) * np.exp(-u * 60) * huelle(len(u), .0008, .02), g, pan)
    def trommel(self, t, g=.4, f=130, pan=-.3):
        u = zeit(.4); ph = 2 * np.pi * np.cumsum(f * (1 + .45 * np.exp(-u * 30))) / SR
        self.setze('perc', t, np.sin(ph) * np.exp(-u * 13) * huelle(len(u), .002, .05), g, pan)

    # ---------- Töne ----------
    def zupf(self, spur, t, m, d=.6, g=.2, hell=6.0, ab=3.0, pan=0.0, ungerade=False):
        """Gezupfter Synth: hohe Obertöne verklingen schneller, das klingt wie ein zugehendes Filter"""
        def bau():
            u = zeit(d); x = np.zeros((2, len(u))); f = hz(m)
            for k in range(1, 26, 2 if ungerade else 1):
                if f * k > 12000: break
                h = np.exp(-u * (ab + hell * .22 * (k - 1))) / k ** 1.1 * np.exp(-(k - 1) * .5 / max(.5, hell) )
                x[0] += np.sin(2 * np.pi * f * k * 1.0012 * u) * h; x[1] += np.sin(2 * np.pi * f * k * .9988 * u + .3 * k) * h
            return x * huelle(len(u), .003, .06)
        self.setze(spur, t, self.einmal(('z', m, d, hell, ab, ungerade), bau), g, pan)
    def glocke(self, spur, t, m, d=1.6, g=.2, pan=0.0, idx=1.6, verh=3.5, ab=3.2):
        """Weiches E-Piano / Kalimba (FM)"""
        def bau():
            u = zeit(d); f = hz(m); x = []
            for v in (1.0009, .9991):
                mod = np.sin(2 * np.pi * f * verh * v * u) * idx * np.exp(-u * 9) + .35 * np.sin(2 * np.pi * f * u) * np.exp(-u * 2)
                x.append((np.sin(2 * np.pi * f * v * u + mod)) * np.exp(-u * ab))
            return np.array(x) * huelle(len(u), .003, .12)
        self.setze(spur, t, self.einmal(('g', m, d, idx, verh, ab), bau), g, pan)
    def klavier(self, spur, t, m, d=2.5, g=.2, pan=0.0):
        """Gedämpftes Klavier mit weichem Filzanschlag"""
        def bau():
            u = zeit(d); f = hz(m); x = np.zeros((2, len(u))); r = np.random.default_rng(m)
            for k in range(1, 13):
                fk = f * k * np.sqrt(1 + .00035 * k * k)
                if fk > 7000: break
                a = np.exp(-(k - 1) * .62) * (np.exp(-u * (1.1 + .55 * k)) * .7 + np.exp(-u * (4 + 1.6 * k)) * .5)
                for c, v in ((0, 1.0004), (1, .9996)): x[c] += a * np.sin(2 * np.pi * fk * v * u + r.random() * 6)
            x += filt(r.standard_normal(len(u)), 'lowpass', 900) * np.exp(-u * 45) * .35
            return x * huelle(len(u), .004, .35)
        self.setze(spur, t, self.einmal(('p', m, d), bau), g, pan)
    def gitarre(self, spur, t, m, d=3.0, g=.2, pan=0.0):
        """Saubere E-Gitarre: Saite an der Seite gezupft, sanfter Choreffekt"""
        def bau():
            u = zeit(d); f = hz(m); x = np.zeros((2, len(u)))
            for k in range(1, 18):
                if f * k > 6500: break
                a = np.sin(np.pi * k * .21) / k ** .85 * np.exp(-u * (.75 + .16 * k * (f / 200) ** .4)) * np.exp(-k * .07)
                for c, s in ((0, 0), (1, 1.9)): x[c] += a * np.sin(2 * np.pi * f * k * (u + .00075 * np.sin(2 * np.pi * .63 * u + s)))
            return x * huelle(len(u), .004, .5)
        self.setze(spur, t, self.einmal(('gi', m, d), bau), g, pan)
    def flaeche(self, spur, t, noten, d, g=.1, lo=500, hi=1400, an=.8, ab=1.2, stimmen=4):
        """Breite Synthfläche: verstimmte Sägezähne, Filter öffnet von lo nach hi und schließt wieder"""
        n = int((d + ab * .8) * SR); x = np.zeros((2, n))
        for m in noten:
            for v in range(stimmen):
                c = (v / (stimmen - 1) - .5) * 2; f = hz(m) * 2 ** (c * 9 / 1200) * (1 + .0008 * np.sin(2 * np.pi * (.17 + .05 * v) * np.arange(n) / SR + v))
                y = saege(f, n, self.z.random()); x[0] += y * (1 - .6 * c) ; x[1] += y * (1 + .6 * c)
        a, b = filt(x, 'lowpass', lo), filt(x, 'lowpass', hi); w = np.sin(np.linspace(0, np.pi, n)) ** 1.3
        self.setze(spur, t, (a * (1 - w) + b * w) * huelle(n, an, ab) / len(noten) ** .7, g)
    def bass(self, t, m, d, g=.4, hell=320, an=.008):
        def bau():
            n = int(d * SR); u = np.arange(n) / SR; f = hz(m)
            s = filt(saege(f, n) + saege(f * 1.004, n, .4), 'lowpass', hell) * (.55 + .45 * np.exp(-u * 5))
            return np.tanh(1.1 * (np.sin(2 * np.pi * f * u) * .8 + s * .38)) * huelle(n, an, .05)
        self.setze('bass', t, self.einmal(('b', m, round(d, 3), hell, an), bau), g)
    def stimme(self, spur, t, linie, g=.12, vokal='u', pan=0.0):
        """Gesummte Melodie ohne Text: linie = [(Note, Sekunden)], mit Gleiten, Vibrato und Vokalfiltern"""
        d = sum(x[1] for x in linie); n = int(d * SR); f = np.empty(n); i = 0
        laut = np.empty(n)
        for m, s in linie:
            j = min(n, i + int(s * SR)); f[i:j] = m; laut[i:j] = .75 + .25 * np.exp(-np.arange(j - i) / SR * 2); i = j
        f[i:] = linie[-1][0]; laut[i:] = .75
        k = np.hanning(int(.09 * SR)); k /= k.sum(); pad = len(k)
        glatt = lambda q: np.convolve(np.pad(q, pad, 'edge'), k, 'same')[pad:-pad]
        u = np.arange(n) / SR; m = glatt(f) + .16 * np.sin(2 * np.pi * 5.1 * u) * np.clip(u * 1.2 - .3, 0, 1); laut = glatt(laut)
        F = {'u': ((330, 1.0, 120), (760, .35, 160), (2300, .05, 400)), 'a': ((620, 1.0, 180), (1080, .6, 200), (2500, .12, 450)), 'o': ((430, 1.0, 140), (860, .55, 170), (2400, .07, 420))}[vokal]
        out = np.zeros((2, n))
        for c, det in ((0, .05), (1, -.05), (0, -.09), (1, .09)):
            q = saege(hz(m + det), n, self.z.random()); q = filt(q, 'lowpass', 2600, 1) + .02 * self.z.standard_normal(n)
            for fr, a, bw in F: out[c] += a * filt(q, 'bandpass', (fr - bw / 2, fr + bw / 2), 1)
        self.setze(spur, t, out * laut * huelle(n, .09, .28), g, pan)
    def lead(self, spur, t, linie, g=.1, hell=1800, pan=0.0):
        """Warmer Sololauf mit Gleiten"""
        d = sum(x[1] for x in linie); n = int(d * SR); m = np.empty(n); i = 0
        for q, s in linie: j = min(n, i + int(s * SR)); m[i:j] = q; i = j
        m[i:] = linie[-1][0]; k = np.hanning(int(.05 * SR)); k /= k.sum(); pad = len(k); m = np.convolve(np.pad(m, pad, 'edge'), k, 'same')[pad:-pad]
        u = np.arange(n) / SR; m += .1 * np.sin(2 * np.pi * 4.6 * u) * np.clip(u - .4, 0, 1)
        x = np.array([saege(hz(m + .06), n) + .6 * np.sin(2 * np.pi * np.cumsum(hz(m)) / SR), saege(hz(m - .06), n, .5) + .6 * np.sin(2 * np.pi * np.cumsum(hz(m)) / SR)])
        self.setze(spur, t, filt(x, 'lowpass', hell) * huelle(n, .06, .35), g, pan)
    def steigen(self, t, d, g=.1):
        """Rauschen, das vor einem neuen Teil anschwillt"""
        n = int(d * SR); x = self.z.standard_normal((2, n)); w = np.linspace(0, 1, n)
        self.setze('luft', t, (filt(x, 'bandpass', (400, 1500)) * (1 - w) + filt(x, 'bandpass', (1800, 7000)) * w) * w ** 2 * huelle(n, .1, .03), g)
    def welle(self, t, g=.12, d=3.5):
        """Ausklingendes Rauschen auf dem ersten Schlag"""
        n = int(d * SR); u = np.arange(n) / SR; self.setze('luft', t, filt(self.z.standard_normal((2, n)), 'bandpass', (1500, 9000)) * np.exp(-u * 1.6) * huelle(n, .004, .5), g)

    # ---------- Mischung ----------
    def hall(self, laenge=2.6, dunkel=4200, vor=.02, saat=5):
        r = np.random.default_rng(saat); n = int(laenge * SR); u = np.arange(n) / SR; x = r.standard_normal((2, n))
        ir = filt(x, 'lowpass', dunkel) * np.exp(-u * 6.9 / laenge) + .5 * filt(x, 'lowpass', dunkel * .35) * np.exp(-u * 4.8 / laenge)
        ir = filt(ir, 'highpass', 180) * huelle(n, .012, .2); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
        return np.pad(ir, ((0, 0), (int(vor * SR), 0)))
    def echo(self, x, schlaege=.75, rueck=.45, hell=3000):
        d = int(schlaege * self.beat * SR); out = np.zeros_like(x); q = filt(x.mean(0), 'bandpass', (250, hell)); g = 1.0
        for k in range(1, 8):
            g *= rueck
            if k * d >= self.n: break
            out[k % 2, k * d:] += q[:self.n - k * d] * g * 1.5; out[1 - k % 2, k * d:] += q[:self.n - k * d] * g * .4
        return out
    def ducken(self, tiefe, zurueck=.26):
        e = np.ones(self.n); m = int(zurueck * SR * 1.5); u = np.arange(m) / SR; k = 1 - tiefe * np.exp(-(u / zurueck) ** 2 * 3)
        k[:int(.006 * SR)] = np.linspace(1, k[int(.006 * SR)], int(.006 * SR))
        for t in self.kicks:
            i = int(t * SR); j = min(self.n, i + m)
            if i < self.n: e[i:j] = np.minimum(e[i:j], k[:j - i])
        return e
    def mische(self, pegel, hall, echo, duck, datei, hall_an=None, ziel=-15.5):
        """pegel/hall/echo/duck: je Spur ein Wert"""
        summe = np.zeros((2, self.n)); send = np.zeros((2, self.n))
        for name, x in self.spuren.items():
            y = x.astype(float) * pegel.get(name, 1)
            if name not in ('kick', 'bass'): y = filt(y, 'highpass', 110)
            if echo.get(name): y = y + self.echo(y, *(echo[name] if isinstance(echo[name], tuple) else (.75, echo[name])))
            if duck.get(name): y = y * self.ducken(duck[name])
            summe += y; send += y * hall.get(name, 0)
        ir = hall_an if hall_an is not None else self.hall()
        nass = np.array([fftconvolve(send[c], ir[c])[:self.n] for c in (0, 1)])
        summe += nass * self.ducken(.35) if self.kicks else nass
        m = summe.mean(0); s = filt((summe[0] - summe[1]) / 2, 'highpass', 140); summe = np.array([m + s, m - s])  # Bass in die Mitte
        summe = filt(summe, 'highpass', 28)
        summe = summe - .3 * filt(summe, 'lowpass', 80, 1) + 1.1 * filt(summe, 'highpass', 2200, 1)  # Handylautsprecher: weniger Tiefbass, mehr Höhen
        env = np.sqrt(np.maximum(filt((summe ** 2).mean(0), 'lowpass', .25, 1), 1e-9)); ref = np.sqrt((summe ** 2).mean())
        summe = summe * np.clip(ref / env, .6, 6) ** .45  # ruhige Teile leicht anheben, damit sie neben dem Fahrgeräusch hörbar bleiben
        summe *= .16 / np.sqrt((summe ** 2).mean()); summe = np.tanh(summe * 1.15) / 1.15
        ende = int(self.takte * self.takt * SR); summe = summe[:, :min(self.n, ende + int(3.5 * SR))]
        aus = int(5 * SR); summe[:, -aus:] *= np.cos(np.linspace(0, np.pi / 2, aus)) ** 1.5
        os.makedirs(ZIEL, exist_ok=True); pfad = os.path.join(ZIEL, datei)
        roh = (summe.T * .9).astype('<f4').tobytes(); rein = ['ffmpeg', '-v', 'info', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']
        mess = subprocess.run(rein + ['-af', 'ebur128', '-f', 'null', '-'], input=roh, capture_output=True).stderr.decode()
        lufs = float(mess.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0])
        subprocess.run(rein[:1] + ['-y', '-v', 'error'] + rein[3:] + ['-af', 'volume=%.2fdB,alimiter=limit=0.84:attack=4:release=120:level=false' % (ziel - lufs), '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', pfad], input=roh, check=True)
        print('%-22s %5.1f s  %4d KB  vorher %.1f LUFS' % (datei, summe.shape[1] / SR, os.path.getsize(pfad) // 1024, lufs), flush=True)

def teile(plan):
    """[(Takte, 'Spuren')] -> je Takt (Spurenmenge, Takt im Teil, Länge des Teils)"""
    return [(set(s.split()), i, n) for n, s in plan for i in range(n)]

# ---------- 1: melodischer Deep House, 121 bpm, a-Moll ----------
def erstes_licht():
    P = teile([(8, 'pad arp'), (8, 'pad arp kick hat bass'), (16, 'pad arp kick hat clap bass shk glocke'), (8, 'pad glocke lead'), (16, 'pad arp kick hat clap bass shk lead'), (8, 'pad arp kick hat bass'), (4, 'pad arp')])
    S = Stueck(121, len(P), 11); b = S.beat; A = [(33, [57, 60, 64, 71]), (29, [57, 60, 64, 67]), (36, [55, 60, 64, 71]), (31, [55, 59, 62, 69])]
    muster = [0, 2, 1, 3, 2, 0, 3, 1, 0, 2, 3, 1, 2, 3, 0, 2]; melodie = [[(76, 3), (74, 1)], [(72, 2.5), (71, 1.5)], [(67, 3), (69, 1)], [(71, 2), (74, 2)], [(76, 2), (79, 2)], [(74, 2.5), (76, 1.5)], [(74, 3), (71, 1)], [(69, 4)]]
    for i, (L, k, N) in enumerate(P):
        t = i * S.takt; w, ak = A[(i // 2) % 4]; offen = min(1, i / 24)
        if 'pad' in L and i % 2 == 0: S.flaeche('pad', t, ak + [ak[0] - 12], 2 * S.takt, .1, 380 + 200 * offen, 1000 + 1300 * offen, .5, .9)
        if 'arp' in L:
            for s in range(16):
                m = ak[muster[s]] + (12 if (s + i) % 5 == 0 else 0); auf = k / N if i < 8 else 1
                S.zupf('arp', t + s * b / 4, m + 12, .55, .15 * (.5 + .5 * auf) * (1 if s % 4 == 0 else .72), 3 + 5 * offen, 4.5, .5 * np.sin(s * 1.7 + i))
        if 'kick' in L:
            for s in range(4): S.kick(t + s * b, .95)
            if k == N - 1: S.trommel(t + 3.5 * b, .35, 110)
        if 'bass' in L:
            for s, m, d in ((.5, w, .4), (1.25, w, .22), (1.75, w + 12, .2), (2.5, w, .42), (3.25, w, .22), (3.5, w + 7, .3)): S.bass(t + s * b, m, d * b + .1, .42, 300 + 160 * offen)
        if 'hat' in L:
            for s in range(4): S.hat(t + (s + .5) * b, .2, True)
        if 'shk' in L:
            for s in range(16): S.shaker(t + s * b / 4 + (.012 if s % 2 else 0), (.13, .05, .1, .07)[s % 4])
        if 'clap' in L: S.clap(t + b, .26); S.clap(t + 3 * b, .26)
        if 'glocke' in L:
            for s, q in ((0, 3), (1.5, 2), (2.75, 1)): S.glocke('glocke', t + s * b, ak[q] + 12, 1.8, .1, .4 - s * .25)
        if 'lead' in L and i % 8 == 0 or 'lead' in L and k == 0:
            for r in range(min(8, N - k)): S.lead('lead', t + r * S.takt, [(m, d * b) for m, d in melodie[r]], .085, 1300 + 900 * offen)
        if k == 0 and i: S.welle(t, .06)
        if k == N - 2 and i < len(P) - 6: S.steigen(t, 2 * S.takt, .07)
    S.mische({'pad': .75, 'arp': .95, 'bass': .82, 'kick': .85}, {'pad': .35, 'arp': .3, 'glocke': .5, 'lead': .45, 'snare': .25, 'hats': .05, 'luft': .3, 'perc': .3}, {'arp': (.75, .42), 'glocke': (.75, .4), 'lead': (.75, .35)}, {'pad': .6, 'bass': .55, 'arp': .3, 'lead': .2}, 'erstes-licht.mp3', S.hall(3.0, 5000))

# ---------- 2: verträumter Downtempo, 104 bpm, D-Dur ----------
def polarblau():
    P = teile([(4, 'keys pad'), (8, 'keys pad beat bass'), (8, 'keys pad beat bass arp shk'), (8, 'keys pad beat bass arp shk lead'), (6, 'pad arp keys stimme'), (12, 'keys pad beat bass arp shk lead stimme'), (8, 'keys pad beat bass arp'), (4, 'keys pad')])
    S = Stueck(104, len(P), 22); b = S.beat; A = [(38, [57, 61, 66, 69]), (35, [57, 62, 66, 69]), (31, [55, 59, 62, 66]), (33, [57, 59, 64, 69])]
    mel = [[(78, 1.5), (76, .5), (74, 2)], [(73, 1.5), (74, .5), (69, 2)], [(71, 1), (74, 1), (78, 2)], [(76, 3), (73, 1)]]
    for i, (L, k, N) in enumerate(P):
        t = i * S.takt; w, ak = A[i % 4]; sw = .035
        if 'pad' in L: S.flaeche('pad', t, ak, S.takt, .085, 450, 1500, .35, .7)
        if 'keys' in L:
            for s, g in ((0, 1), (1.5, .7), (2.75, .8)):
                for q, m in enumerate(ak): S.glocke('keys', t + s * b + q * .008, m, 1.5, .1 * g, -.25 + .15 * q, 1.1, 2.0, 2.6)
        if 'beat' in L:
            for s in (0, 1.75, 2.5): S.kick(t + s * b, .9 if s == 0 else .7, 50, .3)
            S.besen(t + b, .3); S.besen(t + 3 * b, .32)
            if k % 4 == 3: S.besen(t + 3.75 * b, .14)
            for s in range(8): S.hat(t + s * b / 2 + (sw if s % 2 else 0), .16 if s % 2 else .1, s == 7)
        if 'shk' in L:
            for s in range(16): S.shaker(t + s * b / 4 + (.02 if s % 2 else 0), (.06, .04, .1, .05)[s % 4])
        if 'bass' in L:
            for s, m, d in ((0, w, .9), (1.5, w, .3), (1.75, w + 12, .3), (2.5, w, .6), (3.5, w + 7, .4)): S.bass(t + s * b, m, d * b, .44, 420)
        if 'arp' in L:
            for s in range(12): S.zupf('arp', t + s * b / 3, ak[(s * 3) % 4] + 12 + (12 if s % 6 == 4 else 0), .4, .1, 5, 6, .6 * (-1) ** s, True)
        if 'lead' in L: S.lead('lead', t, [(m, d * b) for m, d in mel[i % 4]], .08, 1700)
        if 'stimme' in L: S.stimme('stimme', t, [(ak[3], 2 * b), (ak[2] , 2 * b)] if i % 2 else [(ak[2], 1 * b), (ak[3], 3 * b)], .3, 'o')
        if k == 0 and i: S.welle(t, .05)
        if k == N - 1 and i < len(P) - 5: S.steigen(t, S.takt, .05)
    S.mische({'bass': .85, 'stimme': .6}, {'pad': .3, 'keys': .28, 'arp': .4, 'lead': .4, 'stimme': .6, 'snare': .22, 'luft': .3}, {'keys': (.75, .25), 'arp': (1, .4), 'lead': (.75, .35)}, {'pad': .4, 'bass': .3}, 'polarblau.mp3', S.hall(2.4, 5200))

# ---------- 3: dunkler, warmer Organic House, 117 bpm, e-Moll ----------
def goldene_stunde():
    P = teile([(8, 'pad perc'), (8, 'pad perc kick bass'), (12, 'pad perc kick bass clap riff'), (8, 'pad stimme riff'), (16, 'pad perc kick bass clap riff stimme hat'), (8, 'pad stimme kick perc bass'), (6, 'pad perc')])
    S = Stueck(117, len(P), 33); b = S.beat; A = [(28, [55, 59, 64, 66]), (28, [55, 59, 64, 66]), (36, [55, 60, 64, 67]), (38, [57, 62, 66, 69])]
    linien = [[(71, 2), (74, 1), (71, 1)], [(69, 3), (67, 1)], [(67, 1.5), (69, .5), (71, 2)], [(74, 1), (71, 1), (69, 2)]]
    for i, (L, k, N) in enumerate(P):
        t = i * S.takt; w, ak = A[i % 4]
        if 'pad' in L: S.flaeche('pad', t, [ak[0] - 12] + ak, S.takt, .1, 300, 800 + 700 * min(1, i / 28), .4, .8, 5)
        if 'perc' in L:
            for s, f, g, p in ((0, 98, .3, -.2), (.75, 147, .22, -.4), (1.5, 196, .18, .3), (2.25, 147, .24, -.4), (2.75, 131, .18, .4), (3.5, 220, .17, .25)): S.trommel(t + s * b, g * (1 if (i + int(s * 4)) % 7 else .5), f, p)
            for s in range(16): S.shaker(t + s * b / 4 + (.014 if s % 2 else 0), (.05, .06, .12, .07)[s % 4], .3)
            for s in (1.25, 3): S.holz(t + s * b, .13, 700 if s < 2 else 930, .45)
        if 'kick' in L:
            for s in range(4): S.kick(t + s * b, .95, 45, .36, .12)
        if 'bass' in L:
            for s, m, d in ((.25, w, .25), (.5, w, .25), (1.5, w, .4), (2.25, w, .25), (2.5, w + 12, .22), (3.5, w + (7 if i % 2 else 10 if w == 28 else 7), .35)): S.bass(t + s * b, m, d * b + .06, .46, 380)
        if 'clap' in L: S.clap(t + b, .24); S.clap(t + 3 * b, .24)
        if 'hat' in L:
            for s in range(4): S.hat(t + (s + .5) * b, .15, True)
        if 'riff' in L:
            for s, q in ((0, 3), (.75, 2), (1.5, 1), (2, 3), (2.75, 2), (3.25, 0)): S.zupf('riff', t + s * b, ak[q] + 12, .7, .15, 5, 3.5, .35 - s * .2)
        if 'stimme' in L: S.stimme('stimme', t, [(m - 12, d * b) for m, d in linien[i % 4]], .42, 'a' if i % 8 > 3 else 'o')
        if k == 0 and i: S.welle(t, .06)
        if k == N - 2 and i < len(P) - 7: S.steigen(t, 2 * S.takt, .06)
    S.mische({'pad': .85, 'bass': .8, 'kick': .85, 'stimme': .68}, {'pad': .3, 'riff': .45, 'stimme': .55, 'snare': .3, 'perc': .35, 'hats': .06, 'luft': .3}, {'riff': (.75, .45), 'stimme': (1, .28), 'perc': (.75, .2)}, {'pad': .6, 'bass': .5, 'riff': .25}, 'goldene-stunde.mp3', S.hall(3.2, 4200))

# ---------- 4: gefühlvoller Electronic mit Klavier und Stimmschnipseln, 122 bpm, f-Moll ----------
def zwei_spuren():
    P = teile([(8, 'klavier'), (8, 'klavier chop kick'), (16, 'klavier chop kick garage bass pad'), (8, 'klavier pad stimme'), (16, 'klavier chop kick garage bass pad stimme'), (8, 'klavier chop kick bass pad'), (6, 'klavier')])
    S = Stueck(122, len(P), 44); b = S.beat; A = [(29, [56, 60, 63, 67]), (37, [56, 60, 63, 65]), (32, [55, 60, 63, 68]), (39, [55, 58, 61, 65])]
    lied = [[(68, 1.5), (67, .5), (63, 2)], [(65, 3), (63, 1)], [(67, 1), (68, 1), (72, 2)], [(70, 1.5), (68, .5), (67, 2)]]
    for i, (L, k, N) in enumerate(P):
        t = i * S.takt; w, ak = A[i % 4]
        if 'klavier' in L:
            for s, g in ((0, 1), (1.5, .7), (2.5, .85), (3.25, .5)):
                for q, m in enumerate(ak):
                    if (q + int(s * 4)) % 5 < 4: S.klavier('klavier', t + s * b + q * .006 + S.z.random() * .006, m, 2.2, .17 * g, -.3 + .2 * q)
            S.klavier('klavier', t, w + 12, 2.6, .16, -.2)
        if 'pad' in L: S.flaeche('pad', t, ak, S.takt, .075, 400, 1300, .3, .7)
        if 'chop' in L:
            for s, q, v in ((.5, 2, 'a'), (.75, 3, 'a'), (1.75, 1, 'o'), (2.75, 3, 'a'), (3.5, 2, 'o')):
                if (i % 2 == 0) or s > 1: S.stimme('chop', t + s * b, [(ak[q] + 12, .26 * b + .1)], .4, v, .5 - s * .28)
        if 'kick' in L:
            for s in ((0, 1, 2, 3) if 'garage' in L else (0, 2)): S.kick(t + s * b, .92, 48, .32, .2)
        if 'garage' in L:
            S.clap(t + b, .27); S.clap(t + 3 * b, .27)
            for s, g in ((.5, .19), (1.5, .19), (2.5, .19), (3.5, .19)): S.hat(t + s * b, g, True)
            for s, g in ((.25, .06), (.8, .12), (1.3, .07), (1.8, .12), (2.3, .07), (2.8, .12), (3.3, .07), (3.8, .12)): S.hat(t + s * b, g, False, -.3)
            S.holz(t + 1.75 * b, .1, 1050, -.45); S.holz(t + 3.75 * b, .08, 880, .4)
        if 'bass' in L:
            for s, m, d in ((0, w, .55), (.75, w, .35), (1.75, w + 12, .2), (2.5, w, .5), (3.25, w + 7, .4)): S.bass(t + s * b, m, d * b, .42, 340)
        if 'stimme' in L: S.stimme('stimme', t, [(m - 12, d * b) for m, d in lied[i % 4]], .42, 'o' if i % 2 else 'u')
        if k == 0 and i: S.welle(t, .05)
        if k == N - 1 and i < len(P) - 7: S.steigen(t, S.takt, .06)
    S.mische({'klavier': 1.1, 'bass': .8, 'kick': .85, 'stimme': .8}, {'klavier': .28, 'pad': .3, 'chop': .5, 'stimme': .5, 'snare': .25, 'perc': .3, 'luft': .3}, {'chop': (.75, .45), 'stimme': (1, .25), 'klavier': (.75, .15)}, {'pad': .55, 'bass': .5, 'klavier': .3}, 'zwei-spuren.mp3', S.hall(2.6, 4600))

# ---------- 5: langsamer Dream Pop mit Hallgitarre, 74 bpm, G-Dur ----------
def langsam_fallen():
    P = teile([(4, 'git'), (8, 'git bass besen'), (8, 'git bass besen solo pad'), (4, 'git pad stimme'), (12, 'git bass besen solo pad stimme'), (4, 'git pad')])
    S = Stueck(74, len(P), 55); b = S.beat; A = [(31, [55, 59, 62, 66]), (28, [55, 59, 62, 67]), (36, [55, 60, 64, 67]), (38, [57, 60, 62, 66])]
    zupfen = [0, 1, 2, 3, 2, 1, 3, 2]; solo = [[(74, 2), (71, 1), (69, 1)], [(71, 3), (67, 1)], [(69, 1), (71, 1), (76, 2)], [(74, 2), (72, 1), (69, 1)]]
    for i, (L, k, N) in enumerate(P):
        t = i * S.takt; w, ak = A[i % 4]
        if 'git' in L:
            S.gitarre('git', t, w + 12, 3.2, .17, -.15)
            for s, q in enumerate(zupfen): S.gitarre('git', t + s * b / 2 + S.z.random() * .012, ak[q], 2.6, .15 * (1 if s % 2 == 0 else .75), -.35 + .1 * q)
        if 'solo' in L:
            z = 0
            for m, d in solo[i % 4]: S.gitarre('solo', t + z * b, m, 3.4, .2, .3); z += d
        if 'bass' in L:
            for s, m, d in ((0, w, 1.4), (1.5, w, .45), (2, w + (7 if w < 33 else 0), 1.3), (3.5, w, .45)): S.bass(t + s * b, m, d * b, .42, 260, .015)
        if 'besen' in L:
            S.kick(t, .7, 46, .34, .05); S.kick(t + 2.5 * b, .5, 46, .34, .05); S.besen(t + b, .22); S.besen(t + 3 * b, .24)
            for s in range(8): S.hat(t + s * b / 2, .07 if s % 2 else .1, False, .3)
        if 'pad' in L: S.flaeche('pad', t, ak, S.takt, .075, 350, 1000, .7, 1.1)
        if 'stimme' in L: S.stimme('stimme', t, [(ak[2], 2 * b), (ak[1], 2 * b)] if i % 2 else [(ak[1], 1.5 * b), (ak[2], 2.5 * b)], .34, 'u')
        if k == 0 and i: S.welle(t, .035, 5)
    S.mische({'git': 1.1, 'bass': .8, 'kick': .8, 'stimme': .5}, {'git': .55, 'solo': .85, 'pad': .4, 'stimme': .7, 'snare': .4, 'hats': .15, 'luft': .3}, {'solo': (1, .38), 'git': (.75, .16)}, {'pad': .15}, 'langsam-fallen.mp3', S.hall(4.2, 3800))

# ---------- 6: schwebender Broken Beat mit Kalimba, 96 bpm, h-Moll ----------
def ueber_den_wolken():
    P = teile([(4, 'kal pad'), (8, 'kal pad beat'), (12, 'kal pad beat bass shk'), (6, 'kal pad lead'), (14, 'kal pad beat bass shk lead'), (6, 'kal pad beat bass'), (4, 'kal pad')])
    S = Stueck(96, len(P), 66); b = S.beat; A = [(35, [59, 62, 66, 69]), (31, [59, 62, 66, 67]), (38, [57, 62, 66, 69]), (33, [57, 61, 64, 71])]
    folge = [0, None, 2, 3, None, 1, 3, None, 2, 0, None, 3, 1, None, 2, 3]; mel = [[(73, 1), (74, 3)], [(71, 2), (69, 1), (66, 1)], [(69, 1.5), (74, 2.5)], [(76, 2), (73, 2)]]
    for i, (L, k, N) in enumerate(P):
        t = i * S.takt; w, ak = A[i % 4]
        if 'kal' in L:
            for s, q in enumerate(folge):
                if q is not None: S.glocke('kal', t + s * b / 4 + (.018 if s % 2 else 0), ak[q] + 12 + (12 if (s + i * 3) % 11 == 0 else 0), 1.0, .15 * (1 if s % 4 == 0 else .7), .55 * np.sin(s * 2.1), .9, 5.4, 5)
        if 'pad' in L: S.flaeche('pad', t, [ak[0] - 12] + ak, S.takt, .09, 380, 1500, .4, .9)
        if 'beat' in L:
            for s in ((0, 1.25, 2.5) if i % 2 else (0, 1.75, 2.75)): S.kick(t + s * b, .92 if s == 0 else .7, 48, .32, .15)
            S.besen(t + b, .3); S.besen(t + 3 * b, .32); S.holz(t + 2.25 * b, .1, 760)
            for s in range(8): S.hat(t + s * b / 2 + (.02 if s % 2 else 0), .09 if s % 2 else .14, s == 5)
            if k % 4 == 3: S.trommel(t + 3.5 * b, .24, 165); S.trommel(t + 3.75 * b, .24, 123, .3)
        if 'shk' in L:
            for s in range(16): S.shaker(t + s * b / 4 + (.018 if s % 2 else 0), (.05, .04, .09, .05)[s % 4])
        if 'bass' in L:
            for s, m, d in ((0, w, 1.1), (1.25, w + 12, .25), (1.75, w, .6), (2.75, w, .5), (3.5, w + 7, .4)): S.bass(t + s * b, m, d * b, .44, 360)
        if 'lead' in L: S.lead('lead', t, [(m, d * b) for m, d in mel[i % 4]], .085, 1500)
        if k == 0 and i: S.welle(t, .05)
        if k == N - 1 and i < len(P) - 5: S.steigen(t, S.takt, .05)
    S.mische({'bass': .8}, {'kal': .4, 'pad': .35, 'lead': .5, 'snare': .28, 'perc': .35, 'luft': .3}, {'kal': (.75, .38), 'lead': (.75, .38)}, {'pad': .4, 'bass': .3}, 'ueber-den-wolken.mp3', S.hall(3.0, 4800))

STUECKE = [erstes_licht, polarblau, goldene_stunde, zwei_spuren, langsam_fallen, ueber_den_wolken]
if __name__ == '__main__':
    for k in ([int(a) - 1 for a in sys.argv[1:]] or range(len(STUECKE))): STUECKE[k]()
