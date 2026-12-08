// La salle : 900 places dessinées sur un canvas. Plan symbolique, pas un plan de réservation.
// Utilisée sur l'accueil (les places se remplissent) et sur la page Mission (chaque étape allume un groupe).
window.SalleGOJ = class {
  constructor(canvas, { calme = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.calme = calme;
    this.places = this.disposer();
    this.scene = [];
    this.etape = 'vide';
    this.frame = 0;
    new ResizeObserver(() => { this.mesurer(); this.dessiner(); }).observe(canvas);
    this.mesurer();
  }

  disposer() {
    // 18 rangs, 900 sièges au total, trois allées.
    const rangs = 18, total = 900, places = [];
    const rayon = r => .42 + r * .58 / (rangs - 1);
    const somme = Array.from({ length: rangs }, (_, r) => rayon(r)).reduce((a, b) => a + b);
    let reste = total;
    for (let r = 0; r < rangs; r++) {
      const n = r === rangs - 1 ? reste : Math.round(total * rayon(r) / somme);
      reste -= n;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, bloc = Math.min(3, Math.floor(t * 4));
        const angle = Math.PI * (1.02 + .96 * (t * .91 + bloc * .03));
        places.push({ r, t, bloc, x: Math.cos(angle) * rayon(r), y: Math.sin(angle) * rayon(r), v: 0, c: 0, vise: 0, rouge: 0, retard: 0 });
      }
    }
    // Suite pseudo-aléatoire fixe : le tirage au sort donne le même dessin à chaque visite.
    let graine = 2027;
    places.forEach(p => { graine = (graine * 16807) % 2147483647; p.sort = graine / 2147483647; });
    // 80 lycéens en trois classes voisines (27, 27, 26), au centre des premiers rangs.
    [[.2, 27], [.5, 27], [.8, 26]].forEach(([centre, n], classe) => {
      places.filter(p => p.classe === undefined)
        .map(p => [Math.abs(p.t - centre) * 26 + Math.abs(p.r - 4), p]).sort((a, b) => a[0] - b[0])
        .slice(0, n).forEach(([, p]) => { p.classe = classe; });
    });
    // 30 établissements : 30 groupes de 30 places.
    [...places].sort((a, b) => a.bloc - b.bloc || Math.floor(a.r / 3) - Math.floor(b.r / 3) || a.t - b.t)
      .forEach((p, i) => { p.ecole = Math.floor(i / 30); });
    this.invite = places.filter(p => p.r === 9).sort((a, b) => Math.abs(a.t - .42) - Math.abs(b.t - .42))[0];
    return places;
  }

  mesurer() {
    const { clientWidth: w, clientHeight: h } = this.canvas, d = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = w * d; this.canvas.height = h * d;
    this.l = w; this.h = h; this.d = d;
    this.R = Math.min(w * .485, h * .9);
    this.cx = w / 2; this.cy = h * .97;
  }

  aller(etape) {
    if (etape === this.etape) return;
    this.etape = etape;
    for (const p of this.places) {
      let vise = 0, rouge = 0, retard = 0;
      if (etape === 'lyceens' && p.classe !== undefined) { vise = 1; rouge = 1; retard = p.classe * 260 + p.sort * 160; }
      if (etape === 'ecoles') { vise = p.ecole % 2 ? 1 : .5; retard = p.ecole * 32; }
      if (etape === 'tirage') { vise = p.sort < .075 ? 1 : 0; retard = p.sort * 7000; if (p === this.invite) { vise = 1; rouge = 1; retard = 0; } }
      if (etape === 'toutes') { vise = 1; rouge = p.classe !== undefined ? 1 : 0; retard = p.r * 55 + Math.abs(p.t - .5) * 420; }
      Object.assign(p, { vise, rouge, retard });
    }
    this.debut = performance.now();
    if (this.calme) return this.dessiner(true);
    cancelAnimationFrame(this.frame);
    const boucle = () => { if (this.dessiner()) this.frame = requestAnimationFrame(boucle); };
    this.frame = requestAnimationFrame(boucle);
  }

  dessiner(final = this.calme) {
    const { ctx, R, cx, cy, d } = this, t = performance.now() - (this.debut || 0);
    let bouge = false;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, this.l, this.h);
    const c = R * .0118;
    const siege = (x, y, k) => { ctx.beginPath(); ctx.roundRect(x - c * k, y - c * k, c * 2 * k, c * 2 * k, c * .55 * k); ctx.fill(); };
    for (const p of this.places) {
      const cible = t > p.retard || final ? p.vise : p.v;
      const ecart = cible - p.v;
      p.v = final ? p.vise : p.v + ecart * .16;
      p.c = final ? p.rouge : p.c + (p.rouge - p.c) * .2;
      if (Math.abs(p.vise - p.v) > .004) bouge = true;
      const x = cx + p.x * R, y = cy + p.y * R;
      ctx.fillStyle = `rgba(244,241,234,${.17 + .78 * p.v * (1 - p.c)})`;
      siege(x, y, .82 + .22 * p.v);
      if (p.c > .02 && p.v > .02) { ctx.fillStyle = `rgba(240,32,52,${p.v * p.c})`; siege(x, y, .82 + .32 * p.v); }
    }
    // Sur scène : des pupitres en attente ; six modérateurs ; le jeune de la Convention citoyenne.
    const vus = { moderateurs: 6 }[this.etape] || (this.etape === 'toutes' ? 6 : 0);
    this.mods = final ? vus : (this.mods || 0) + (vus - (this.mods || 0)) * .07;
    if (Math.abs(vus - this.mods) > .02) bouge = true;
    if (this.canvas.dataset.scene !== undefined) {
      ctx.strokeStyle = 'rgba(244,241,234,.55)'; ctx.lineWidth = Math.max(1.2, R * .0035);
      for (let i = 0; i < 5; i++) { // pupitres vides : aucun nombre de candidats n'est annoncé, les bords s'effacent
        ctx.globalAlpha = [.35, .75, 1, .75, .35][i];
        const x = cx + (i - 2) * R * .098, y = cy - R * .045, l = R * .027;
        ctx.beginPath(); ctx.moveTo(x - l, y - l * 1.1); ctx.lineTo(x + l, y - l * 1.1); ctx.lineTo(x + l * .62, y + l * 1.3); ctx.lineTo(x - l * .62, y + l * 1.3); ctx.closePath(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const k = Math.max(0, Math.min(1, this.mods * 1.15 - i)); if (!k) continue;
        const a = Math.PI * (1.2 + .6 * i / 5), x = cx + Math.cos(a) * R * .3, y = cy + Math.sin(a) * R * .3, s = R * .026 * k;
        ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.15, s, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - s * 1.02, y + s * .3); ctx.lineTo(x - s * 1.25, y + s * 1.45); ctx.lineTo(x - s * .1, y + s * .9); ctx.fill();
      }
      const but = this.etape === 'tirage' ? 1 : 0;
      this.monte = final ? but : (this.monte || 0) + ((but && t < 900 ? 0 : but) - (this.monte || 0)) * .05;
      if (Math.abs(but - this.monte) > .01) bouge = true;
      if (this.monte > .01) {
        const p = this.invite, x = cx + p.x * R * (1 - this.monte), y = cy + p.y * R * (1 - this.monte) - R * .2 * this.monte, s = c * (1.1 + 2.4 * this.monte);
        ctx.fillStyle = '#f02034'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.15, s, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - s * 1.02, y + s * .3); ctx.lineTo(x - s * 1.3, y + s * 1.5); ctx.lineTo(x - s * .1, y + s * .9); ctx.fill();
      }
    }
    return bouge;
  }
};
