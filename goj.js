(() => {
  'use strict';
  const racine = document.documentElement;
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const bas = matchMedia('(max-height: 479px)');
  const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const anime = () => !calme.matches && !bas.matches;

  // Navigation
  const tete = $('.tete'), menu = $('.menu');
  const fermer = () => { menu.setAttribute('aria-expanded', 'false'); tete.classList.remove('ouvert'); menu.textContent = 'Menu'; };
  menu.addEventListener('click', () => {
    const ouvert = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', ouvert); tete.classList.toggle('ouvert', ouvert); menu.textContent = ouvert ? 'Fermer' : 'Menu';
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && tete.classList.contains('ouvert')) { fermer(); menu.focus(); } });
  $$('nav a', tete).forEach(a => a.addEventListener('click', fermer));

  // Compteurs : la valeur finale est dans le HTML. Les chiffres qui roulent sont décoratifs.
  const compteurs = $$('.compteur').map(el => {
    const valeur = el.textContent.trim();
    el.innerHTML = `<span class="sr">${valeur}</span><span class="rouleaux" aria-hidden="true">${[...valeur].map((c, i, t) => {
      if (!/\d/.test(c)) return `<span class="signe">${c}</span>`;
      const tours = 1 + (t.length - i) % 3, suite = Array.from({ length: tours * 10 + +c + 1 }, (_, n) => `<i>${n % 10}</i>`).join('');
      return `<span class="rouleau" style="--n:${tours * 10 + +c};--i:${i}"><b>${c}</b><span>${suite}</span></span>`;
    }).join('')}</span>`;
    return el;
  });

  // Entrées : une seule fois, quand l'élément est vraiment à l'écran.
  const entree = new IntersectionObserver(liste => liste.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('la'); entree.unobserve(e.target);
  }), { rootMargin: '0px 0px -3% 0px', threshold: .12 });
  [...compteurs, ...$$('[data-entre]')].forEach(el => entree.observe(el));

  // Scènes liées au défilement : --p va de 0 à 1 et dépend seulement de la position.
  const scenes = $$('[data-scene-defilee]'), passages = $$('[data-passage]');
  const porte = $('.porte');
  function poserPorte(p) {
    if (!porte) return;
    const b = porte.getBoundingClientRect(), w = b.width, h = b.height, tel = w < 700;
    const s0 = Math.min(w * (tel ? .86 : .56) / 2427, h * .34 / 630), s1 = Math.max(w / 86, h / 78) * 1.25;
    const ox = 1671, oy = 139.5, x0 = (w - 2427 * s0) / 2 + ox * s0, y0 = h * (tel ? .2 : .17) + oy * s0;
    const q = p * p * (3 - 2 * p), s = s0 * Math.pow(s1 / s0, q), g = borne(q * 2.2);
    porte.setAttribute('viewBox', `0 0 ${w} ${h}`);
    porte.firstElementChild.setAttribute('transform', `translate(${x0 + (w / 2 - x0) * g} ${y0 + (h / 2 - y0) * g}) scale(${s}) translate(${-ox} ${-oy})`);
    porte.style.visibility = p >= 1 ? 'hidden' : '';
  }
  // Accueil : un seul logo. Grand dans le premier écran, il rejoint sa place dans l'en-tête au défilement.
  const marque = $('.marque'), grand = $('.hero-logo');
  function poserLogo(p, surplus, actif) {
    if (!grand) return;
    const parti = actif || scrollY > grand.offsetTop + grand.offsetHeight;
    marque.classList.toggle('visible', parti);
    if (!actif) { marque.style.transform = ''; return; }
    const t = borne(p / .24), r = 1 - t * t * (3 - 2 * t), k = grand.offsetWidth / marque.offsetWidth;
    const haut = marque.offsetTop + (marque.offsetHeight - marque.offsetWidth * 630 / 2427) / 2;
    marque.style.transform = r ? `translate(${(grand.offsetLeft - marque.offsetLeft) * r}px, ${(grand.offsetTop - Math.min(scrollY, surplus) - haut) * r}px) scale(${1 + (k - 1) * r})` : '';
  }
  let dernier = scrollY;
  function suivre() {
    const y = scrollY, vh = innerHeight, actif = anime();
    racine.classList.toggle('anime', actif);
    for (const s of scenes) {
      const b = s.getBoundingClientRect();
      const course = parseFloat(getComputedStyle(s).getPropertyValue('--course')) * vh || b.height - vh;
      const surplus = actif && s.matches('.ouverture') ? Math.max(0, $('.hero', s).offsetHeight - vh) : 0;
      if (s.matches('.ouverture')) s.style.setProperty('--surplus', surplus + 'px');
      const p = actif ? borne((-b.top - surplus) / course) : 1;
      s.style.setProperty('--p', p.toFixed(4));
      if (s.matches('.entree')) poserPorte(actif ? borne(p / .62) : 0);
      if (s.matches('.ouverture')) { s.classList.toggle('passee', actif && p > .4); tete.style.setProperty('--p', p.toFixed(4)); tete.classList.toggle('posee', actif ? p > (innerWidth > 900 ? .5 : .03) : y > 40); poserLogo(p, surplus, actif); }
    }
    for (const s of passages) { const b = s.getBoundingClientRect(); s.style.setProperty('--q', actif ? borne((vh - b.top) / (vh + b.height)).toFixed(4) : .5); }
    const seuil = actif && grand ? Math.max(0, $('.hero').offsetHeight - vh) + 1.35 * vh + 20 : 200; // sur l'accueil, l'en-tête reste jusqu'à la carte
    if (!grand) tete.classList.toggle('posee', y > 40);
    if (Math.abs(y - dernier) > 6) { tete.classList.toggle('cachee', y > dernier && y > seuil && !tete.classList.contains('ouvert')); dernier = y; }
  }
  let prevu = false;
  const demander = () => { if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; suivre(); }); } };
  addEventListener('scroll', demander, { passive: true });
  addEventListener('resize', demander);
  calme.addEventListener('change', suivre); bas.addEventListener('change', suivre);
  tete.addEventListener('focusin', () => tete.classList.remove('cachee'));

  // Ouverture de l'accueil : le clavier et l'ancre mènent toujours à un état lisible.
  const ouverture = $('.ouverture');
  if (ouverture) {
    const finale = () => ouverture.offsetTop + parseFloat(getComputedStyle(ouverture).getPropertyValue('--course')) * innerHeight + Math.max(0, $('.hero').offsetHeight - innerHeight);
    const versCarte = focus => {
      if (!anime()) { $('#carte').scrollIntoView(); } else scrollTo({ top: finale(), behavior: 'instant' });
      suivre(); if (focus) $('#titre-carte').focus({ preventScroll: true });
    };
    $$('a[href="#carte"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', '#carte'); versCarte(true); }));
    $('.carte-scene').addEventListener('focusin', e => { if (anime() && scrollY < finale() - 4 && e.target.matches(':focus-visible')) versCarte(false); });
    $('.hero').addEventListener('focusin', e => { const pose = Math.max(0, $('.hero').offsetHeight - innerHeight); if (anime() && scrollY > pose && e.target.matches(':focus-visible')) { scrollTo({ top: pose, behavior: 'instant' }); suivre(); } });
    if (location.hash === '#carte') requestAnimationFrame(() => versCarte(false));
  }

  // Les repères arrivent du nord au sud.
  $$('.goj-map__pins').forEach(zone => {
    const ordonner = () => $$('button', zone).sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top)).forEach((b, i) => b.style.setProperty('--o', i));
    new MutationObserver(ordonner).observe(zone, { childList: true });
    requestAnimationFrame(() => requestAnimationFrame(ordonner));
  });

  // Vidéos : sans son, sous-titres incrustés, chargées au moment utile.
  const jouer = v => { const s = $('source', v); if (!s.src) { s.src = s.dataset.src; v.load(); } return v.play().catch(() => {}); };
  $$('[data-dialogue]').forEach(zone => {
    const voix = $$('video', zone), bouton = $('.relire', zone); let joue = false;
    const etat = oui => { joue = oui; zone.classList.toggle('joue', oui); bouton.setAttribute('aria-label', oui ? 'Mettre les vidéos en pause' : 'Lire les vidéos'); };
    // L'état suit ce que le navigateur a vraiment fait : si la lecture automatique est refusée (iPhone en économie d'énergie), le symbole lecture reste visible.
    const lancer = () => { etat(true); Promise.all(voix.map(v => jouer(v))).then(() => { if (voix.every(v => v.paused)) etat(false); }); };
    const arreter = () => { voix.forEach(v => v.pause()); etat(false); };
    // Les vidéos du premier écran tournent en boucle (attribut loop) : elles ne s'arrêtent qu'au clic ou hors de l'écran.
    bouton.addEventListener('click', () => joue ? arreter() : lancer());
    let auto = !calme.matches; // relancées en revenant, sauf si la personne les a arrêtées
    bouton.addEventListener('click', () => { auto = joue; });
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && joue) arreter(); else if (e.isIntersecting && !joue && auto) lancer(); }).observe(zone);
  });

  // Récits : une étape active à la fois, l'illustration tenue suit.
  $$('[data-recit]').forEach(recit => {
    const etapes = $$('[data-etape]', recit), toile = $('canvas', recit), videos = $$('.bulle-video video', recit), bouton = $('.relire', recit);
    const salle = toile && new SalleGOJ(toile, { calme: calme.matches });
    const activer = n => {
      etapes.forEach((e, i) => e.classList.toggle('active', i === n));
      const nom = etapes[n].dataset.etape; recit.dataset.etat = nom; salle?.aller(nom);
      videos.forEach(v => { const oui = v.dataset.pour === nom; v.classList.toggle('visible', oui); if (!oui) v.pause(); else if (!calme.matches) { v.currentTime = 0; jouer(v); } });
    };
    const io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) activer(etapes.indexOf(e.target)); }), { rootMargin: matchMedia('(max-width: 900px)').matches ? '-68% 0px -31% 0px' : '-50% 0px -49% 0px' });
    etapes.forEach(e => io.observe(e));
    activer(0);
    bouton?.addEventListener('click', () => { const v = videos.find(x => x.classList.contains('visible')); if (v) v.paused ? jouer(v) : v.pause(); });
    videos.forEach(v => ['play', 'pause', 'ended'].forEach(n => v.addEventListener(n, () => {
      const oui = videos.some(x => !x.paused && !x.ended); recit.classList.toggle('joue', oui); bouton.setAttribute('aria-label', oui ? 'Mettre la vidéo en pause' : 'Lire la vidéo');
    })));
  });

  // Accueil : les 900 places se remplissent quand la salle arrive.
  $$('canvas[data-remplir]').forEach(toile => {
    const salle = new SalleGOJ(toile, { calme: calme.matches });
    if (calme.matches) return salle.aller('toutes');
    salle.dessiner();
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { salle.aller('toutes'); io.disconnect(); } }, { threshold: .35 });
    io.observe(toile);
  });

  // Bande des associations : défilement automatique, arrêt possible.
  $$('.bande').forEach(b => {
    const piste = $('ul', b), copie = piste.cloneNode(true);
    copie.setAttribute('aria-hidden', 'true'); $$('a', copie).forEach(a => a.tabIndex = -1); $('.bande-piste', b).append(copie);
    const bouton = $('.relire', b);
    const etat = arret => { b.classList.toggle('arret', arret); bouton.classList.toggle('en-pause', arret); bouton.setAttribute('aria-label', arret ? 'Faire défiler les logos' : 'Arrêter le défilement des logos'); };
    bouton.addEventListener('click', () => etat(!b.classList.contains('arret')));
  });

  suivre();
  document.fonts?.ready.then(suivre);
  addEventListener('load', suivre);
})();
