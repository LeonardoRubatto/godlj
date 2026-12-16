// Bouton « Je soutiens » : un seul script pour les trois endroits où il apparaît (bandeau de l'accueil, bas de « Notre mission », pop-up).
// Il parle à un petit service (soutien-service/ dans le dossier du projet). Principes, expliqués dans soutien-service/LISEZ-MOI.md :
//  - rien ne s'affiche tant que le service n'a pas répondu : jamais de bouton qui ne marche pas ;
//  - le nombre affiché est « base + soutiens » : la base de départ (40 000, demande du client du 15 décembre 2026) est lue sur la page (data-base-secours, contenu/site.json) ; plus de seuil depuis le 15 décembre 2026 ;
//    le site retire la base annoncée par le service (n − base = soutiens réels) et ajoute la sienne : un service pas encore redéployé (ancienne base, ou pas de base du tout) ne change donc jamais le chiffre affiché ; jamais un « 1 » à la place de 40 000 ;
//  - le nombre se rafraîchit seul toutes les 60 s tant que l'onglet est visible (compteur vivant), sans jamais reculer ;
//  - un seul soutien compté par personne : un clic à un endroit remplace le bouton partout (bandeau, bas de Mission, pop-up) ;
//  - le pop-up : une seule fois par visiteur, après un temps de défilement, jamais tant qu'on voit déjà le bouton dans la page ;
//  - aucun cookie, aucun nom, aucune donnée personnelle ici.
(() => {
  const blocs = [...document.querySelectorAll('[data-soutien]')];
  if (!blocs.length) return;
  const api = blocs[0].dataset.api, baseSecours = Number(blocs[0].dataset.baseSecours) || 0;
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const CLE = 'goj-soutien', CLE_POPUP = 'goj-soutien-popup';
  const lire = k => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
  const ecrire = k => { try { localStorage.setItem(k, '1'); } catch { /* navigation privée : tant pis, le service limite déjà */ } };
  const stockageOk = () => { try { localStorage.setItem('goj-essai', '1'); localStorage.removeItem('goj-essai'); return true; } catch { return false; } };
  // Nombre exact : chaque clic s'ajoute, on le voit (le total réel de soutiens n'est jamais arrondi à la hausse).
  const fr = n => n.toLocaleString('fr-FR');
  const parts = el => ({ el, popup: el.hasAttribute('data-popup'), bouton: el.querySelector('[data-soutien-bouton]'), nombre: el.querySelector('[data-soutien-compte]'), valeur: el.querySelector('[data-soutien-valeur]'), phrase: el.querySelector('[data-soutien-phrase]'), merci: el.querySelector('[data-soutien-merci]'), erreur: el.querySelector('[data-soutien-erreur]'), vu: false, anime: false, visible: false });
  const tous = blocs.map(parts), pop = tous.find(i => i.popup);
  let affiche = 0;  // le chiffre ne recule jamais à l'écran, même si le service répond un total un peu plus ancien
  let fait = false, enCours = false, ouvert = false;

  // Le chiffre « monte » jusqu'à sa valeur quand le bloc entre à l'écran. En mouvement réduit : valeur finale tout de suite.
  // La phrase complète, lue par les lecteurs d'écran, porte toujours la valeur finale.
  const animer = i => {
    if (i.anime || i.nombre.hidden) return;
    i.anime = true;
    if (calme.matches) { i.valeur.textContent = fr(affiche); i.fin = true; return; }
    const t0 = performance.now(), duree = 1300;
    const pas = t => {
      const k = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - k, 3);
      i.valeur.textContent = (k < 1 ? Math.round(affiche * (.9 + .1 * e)) : affiche).toLocaleString('fr-FR');  // monte de 90 % à 100 % : jamais de « 0 » à l'écran
      if (k < 1) requestAnimationFrame(pas); else { i.fin = true; i.el.classList.add('fini'); }  // petit rebond d'arrivée (CSS)
    };
    requestAnimationFrame(pas);
  };
  const montrer = n => {
    n = Math.max(n, affiche); affiche = n;
    const visible = n > 0;  // sans total lisible, rien ne s'affiche
    tous.forEach(i => {
      i.nombre.hidden = !visible; i.el.classList.toggle('a-chiffre', visible);
      if (!visible) return;
      i.phrase.textContent = `+${fr(n)} personnes soutiennent déjà`;
      i.nombre.style.setProperty('--lg', String(fr(n).length));  // la taille du chiffre s'adapte à sa longueur (CSS), il ne déborde jamais
      if (i.fin) i.valeur.textContent = fr(n);  // décompte fini : le chiffre suit le nouveau total (ex. après un clic)
      if (!i.anime) i.valeur.textContent = fr(n);  // jamais « 0 » : si l'animation ne tourne pas (onglet en arrière-plan), la valeur finale est déjà là
      if (i.visible) animer(i);
    });
  };
  // Le bouton disparaît au clic : sans cela, le clavier perdrait sa place. On donne le focus au message de remerciement de l'endroit où l'on a cliqué.
  const termine = (i, focus) => { i.bouton.hidden = true; i.erreur.hidden = true; i.merci.hidden = false; if (focus) i.merci.focus({ preventScroll: true }); };
  // Une réponse qui n'arrive jamais ne doit pas laisser le bouton bloqué : 8 secondes au plus.
  const delai = () => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? { signal: AbortSignal.timeout(8000) } : {};
  // Le service renvoie { n, base } (base déjà comprise dans n) : soutiens réels = n − base ; le site affiche SA base (contenu/site.json) + ces soutiens.
  // Ancienne version du service (sans « base ») : n = soutiens seuls. Sans base sur la page (cas de repli), on prend n tel que le service le donne.
  const valide = ({ n, base }) => { if (!Number.isFinite(n) || n < 0) throw 0; const reel = Number.isFinite(base) ? n - base : n; if (reel < 0) throw 0; return baseSecours ? baseSecours + reel : n; };

  const soutenir = i => {
    if (fait || enCours || lire(CLE)) return;  // un seul envoi : ni double clic, ni troisième bouton, ni mémoire qui dit déjà « soutenu »
    enCours = true; tous.forEach(x => { x.bouton.disabled = true; x.erreur.hidden = true; });
    fetch(api, { method: 'POST', ...delai() })
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(r => { const n = valide(r); fait = true; ecrire(CLE); montrer(n); tous.forEach(x => termine(x, x === i)); })
      .catch(() => { enCours = false; tous.forEach(x => { x.bouton.disabled = false; }); i.erreur.hidden = false; i.bouton.focus({ preventScroll: true }); })  // échec : on le dit, et le clavier garde sa place (le bouton doit être réactivé AVANT de recevoir le focus)
      .finally(() => { enCours = false; });
  };
  tous.forEach(i => i.bouton.addEventListener('click', () => soutenir(i)));
  // Soutien fait dans un autre onglet : celui-ci l'apprend tout de suite (le bouton disparaît).
  addEventListener('storage', e => { if (e.key === CLE && e.newValue === '1' && !fait) { fait = true; tous.forEach(i => termine(i, false)); } });

  // Pop-up : carte basse, non bloquante. Ouvert une seule fois, jamais avant le seuil de défilement ET de temps.
  const fermer = (rendreLeFocus) => {
    if (!ouvert) return;
    const dedans = pop.el.contains(document.activeElement);
    ouvert = false; pop.el.hidden = true; pop.visible = false; ecrire(CLE_POPUP);
    document.removeEventListener('keydown', surTouche); document.removeEventListener('click', surDehors, true);
    if (dedans && rendreLeFocus && precedent && precedent.isConnected && precedent !== document.body) precedent.focus({ preventScroll: true });
  };
  let precedent = null;
  const surTouche = e => { if (e.key === 'Escape') fermer(true); };
  const surDehors = e => { if (!pop.el.contains(e.target)) fermer(false); };  // au clic (et non au toucher) : un geste de défilement sur téléphone ne le ferme pas
  let auClavier = false;
  addEventListener('keydown', e => { if (e.key === 'Tab') auClavier = true; }, true); addEventListener('pointerdown', () => { auClavier = false; }, true);
  const ouvrir = () => {
    ouvert = true; precedent = document.activeElement; ecrire(CLE_POPUP);  // « une fois » dès l'ouverture, pas seulement à la fermeture : sinon il revient sur chaque page tant qu'on ne le ferme pas
    removeEventListener('scroll', verifier); document.removeEventListener('visibilitychange', verifier);
    pop.el.hidden = false; pop.visible = true; animer(pop);
    const saisie = precedent?.matches('input, textarea, select') || precedent?.isContentEditable;
    if (auClavier && !saisie) pop.el.focus({ preventScroll: true });  // préserver le curseur d'une saisie en cours, notamment sur Contact
    document.addEventListener('keydown', surTouche); document.addEventListener('click', surDehors, true);
  };
  const verifier = () => {
    if (ouvert || fait) return;
    const max = document.documentElement.scrollHeight - innerHeight, pct = max > 0 ? scrollY / max * 100 : 0;
    const ecoule = performance.now() - t0 >= (Number(pop.el.dataset.secondes) || 0) * 1000;
    const dejaSousLesYeux = tous.some(i => !i.popup && i.visible);  // le bouton est déjà là : inutile de le doubler
    if (pct >= (Number.isFinite(Number(pop.el.dataset.defilement)) ? Number(pop.el.dataset.defilement) : 40) && ecoule && !document.hidden && !dejaSousLesYeux && !document.querySelector('.tete.ouvert')) ouvrir();
  };
  let t0 = 0;
  const armer = () => {
    // Pas de mémoire possible (stockage bloqué) = pas de pop-up : on ne peut pas promettre « une seule fois ».
    if (!pop || fait || lire(CLE_POPUP) || !stockageOk()) return;
    t0 = performance.now();
    addEventListener('scroll', verifier, { passive: true });
    document.addEventListener('visibilitychange', verifier);  // ouvert dans un onglet en arrière-plan : l'invitation attend que la page soit vue
    setTimeout(verifier, (Number(pop.el.dataset.secondes) || 0) * 1000 + 100);
  };
  if (pop) pop.el.querySelector('[data-soutien-fermer]').addEventListener('click', () => fermer(true));

  // Les blocs de la page : le décompte part à leur entrée à l'écran.
  const vue = 'IntersectionObserver' in window ? new IntersectionObserver(liste => liste.forEach(e => {
    const i = tous.find(x => x.el === e.target); i.visible = e.isIntersecting;
    if (e.isIntersecting) animer(i);
  }), { threshold: .25 }) : null;

  fetch(api, { cache: 'no-store', ...delai() })
    .then(r => { if (!r.ok) throw 0; return r.json(); })
    .then(r => {
      const n = valide(r);
      if (!vue) tous.forEach(i => { i.visible = true; });
      montrer(n);
      if (lire(CLE)) { fait = true; tous.forEach(i => termine(i, false)); }
      // Total illisible (on n'arrive pas ici) : bandeau et bas de Mission restent entièrement cachés, sans trou dans la page.
      if (affiche > 0) tous.filter(i => !i.popup).forEach(i => { i.el.hidden = false; if (vue) vue.observe(i.el); });
      armer();
      // Compteur vivant : on relit le total toutes les 60 s tant que l'onglet est visible (une lecture, pas d'écriture).
      setInterval(() => {
        if (document.hidden) return;
        fetch(api, { cache: 'no-store', ...delai() }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(r => montrer(valide(r))).catch(() => {});
      }, 60000);
    })
    .catch(() => { /* service absent ou hors ligne : rien ne s'affiche, la page n'a rien perdu */ });
})();
