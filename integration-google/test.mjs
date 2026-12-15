// Essais du vrai Code.gs avec services Google remplacés : aucun courriel ni réseau.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const code = fs.readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');
const id = 'a0b1c2d3-1234-4abc-8def-123456789abc';
const autreId = 'a0b1c2d3-1234-4abc-8def-123456789abd';
function setup(configurer = true) {
  const etat = { envoyes: [], cache: new Map(), quota: 100, libre: true, verrouille: false, erreurMail: false, erreurCache: false };
  const ctx = {
    HtmlService: { createHtmlOutput: html => ({ html, setTitle() { return this; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => etat.verrouille = etat.libre, hasLock: () => etat.verrouille, releaseLock: () => { etat.verrouille = false; } }) },
    CacheService: { getScriptCache: () => ({ get: k => etat.cache.get(k), put(k, v, ttl) { if (etat.erreurCache) throw Error('DONNEE_PRIVEE'); assert.equal(ttl, 21600); etat.cache.set(k, v); } }) },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (algo, texte, enc) => [...crypto.createHash(algo).update(texte, enc).digest()] },
    MailApp: { getRemainingDailyQuota: () => etat.quota, sendEmail: mail => { assert.equal(etat.verrouille, true); if (etat.erreurMail) throw Error('DONNEE_PRIVEE'); etat.envoyes.push(mail); } },
    console: { log() {} }
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  if (configurer) for (const [motif, destination] of Object.entries(ctx.GOJ_DESTINATIONS)) destination.adresse = motif + '@example.invalid';
  const post = (extra = {}, multiples = {}) => {
    const params = { motif: 'rediffusion', organisation: ' Lycée fictif ', email: 'fictif@example.test', message: '  Bonjour,\nnotre texte « intact ».\n ', site_web: '', demande_id: id, ...extra };
    return ctx.doPost({ parameters: { ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, [v]])), ...multiples }, postData: { length: 1000 } }).html;
  };
  return { etat, ctx, post };
}
let n = 0;
const test = (nom, fn) => { fn(); n++; console.log('ok :', nom); };
test('GET ne transmet rien', () => { const { etat, ctx } = setup(); assert.match(ctx.doGet().html, /ne transmet aucun/); assert.equal(etat.envoyes.length, 0); });
test('configuration livrée : trois motifs, deux boîtes décidées par le GOJ, adresses bien formées, aucune autre', () => {
  const { ctx } = setup(false);
  assert.deepEqual(Object.keys(ctx.GOJ_DESTINATIONS).sort(), ['ambassadeurs', 'presse-partenariats', 'rediffusion']);
  assert.deepEqual(Object.fromEntries(Object.entries(ctx.GOJ_DESTINATIONS).map(([m, d]) => [m, d.adresse])), {
    rediffusion: 'rejoignezlegoj@gmail.com', ambassadeurs: 'rejoignezlegoj@gmail.com', 'presse-partenariats': 'legrandoraldelajeunesse@gmail.com' });
  for (const d of Object.values(ctx.GOJ_DESTINATIONS)) assert.match(d.adresse, /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/);
  assert.equal((code.match(/@gmail\.com/g) || []).length, 3, 'les adresses ne sont écrites qu\'à un seul endroit (la table), jamais ailleurs dans le script');
});
test('configuration livrée, faux services Google : chaque motif part vers sa boîte, jamais vers une autre', () => {
  const attendu = { rediffusion: 'rejoignezlegoj@gmail.com', ambassadeurs: 'rejoignezlegoj@gmail.com', 'presse-partenariats': 'legrandoraldelajeunesse@gmail.com' };
  for (const [motif, adresse] of Object.entries(attendu)) {
    const { etat, post } = setup(false); assert.match(post({ motif }), /<h1>Message envoyé/); assert.equal(etat.envoyes.length, 1); assert.equal(etat.envoyes[0].to, adresse);
  }
  const { etat, post } = setup(false); assert.match(post({ motif: 'autre' }), /Demande non envoyée/); assert.equal(etat.envoyes.length, 0);  // pas de destinataire par défaut pour un motif inconnu
});
test('autoriserContact prépare les droits sans envoyer de message', () => {
  const { etat, ctx } = setup(false); assert.equal(ctx.autoriserContact(), 100); assert.equal(etat.envoyes.length, 0);
});
test('adresse de destination invalide ou multiple : aucun envoi', () => {
  for (const adresse of ['mauvais', 'a@example.invalid,b@example.invalid', 'x@example.invalid\r\nBcc:autre@example.invalid']) {
    const { etat, post, ctx } = setup(); ctx.GOJ_DESTINATIONS.rediffusion.adresse = adresse;
    assert.match(post(), /Contact non configuré/); assert.equal(etat.envoyes.length, 0);
  }
});
test('trois motifs routés uniquement côté serveur, replyTo et texte intacts', () => {
  for (const motif of ['rediffusion', 'ambassadeurs', 'presse-partenariats']) {
    const adresse = motif + '@example.invalid';
    const { etat, post } = setup(); assert.match(post({ motif }), /<h1>Message envoyé/);
    const mail = etat.envoyes[0]; assert.equal(mail.to, adresse); assert.equal(mail.replyTo, 'fictif@example.test');
    assert.ok(mail.body.endsWith('  Bonjour,\nnotre texte « intact ».\n ')); assert.ok(mail.body.includes('Organisation :  Lycée fictif ')); assert.equal(etat.verrouille, false);
  }
});
test('double envoi même UUID = un courriel ; UUID insensible à la casse', () => {
  const { etat, post } = setup(); post(); assert.match(post({ demande_id: id.toUpperCase() }), /<h1>Message déjà envoyé/); assert.equal(etat.envoyes.length, 1);
});
test('même UUID avec texte différent refusé ; nouvelle demande indépendante', () => {
  const { etat, post } = setup(); post(); assert.match(post({ message: 'Autre texte' }), /Demande non envoyée/); assert.equal(etat.envoyes.length, 1); post({ message: 'Autre texte', demande_id: autreId }); assert.equal(etat.envoyes.length, 2);
});
test('motifs inattendus, doublons de champs, destinataire navigateur refusés', () => {
  for (const [extra, multiples] of [[{ motif: '__proto__' }, {}], [{ destinataire: 'pirate@example.test' }, {}], [{}, { motif: ['rediffusion', 'presse-partenariats'] }]]) {
    const { etat, post } = setup(); assert.match(post(extra, multiples), /Demande non envoyée/); assert.equal(etat.envoyes.length, 0);
  }
});
test('validation serveur et piège à robots sans aucun envoi', () => {
  for (const extra of [{ email: 'mauvais' }, { email: 'x@example.test\r\nBcc:pirate@example.test' }, { message: '   ' }, { message: 'x'.repeat(2501) }, { organisation: 'x'.repeat(161) }, { site_web: 'robot' }, { demande_id: 'mauvais' }]) {
    const { etat, post } = setup(); assert.match(post(extra), /Demande non envoyée/); assert.equal(etat.envoyes.length, 0);
  }
});
test('sans JavaScript : UUID vide ou absent accepté, sans déduplication des POST distincts', () => {
  const { etat, post, ctx } = setup(); post({ demande_id: '' }); post({ demande_id: '' });
  const params = { motif: ['ambassadeurs'], organisation: [''], email: ['fictif@example.test'], message: ['Texte fictif'], site_web: [''] };
  assert.match(ctx.doPost({ parameters: params }).html, /<h1>Message envoyé/); assert.equal(etat.envoyes.length, 3);
});
test('requête absente ou trop volumineuse refusée', () => {
  const { etat, ctx } = setup(); assert.match(ctx.doPost().html, /Demande non envoyée/); assert.match(ctx.doPost({ parameters: {}, postData: { length: 50001 } }).html, /Demande non envoyée/); assert.equal(etat.envoyes.length, 0);
});
test('quota nul : aucun envoi, aucun faux succès', () => { const { etat, post } = setup(); etat.quota = 0; assert.match(post(), /limite d’envoi/); assert.equal(etat.envoyes.length, 0); assert.equal(etat.verrouille, false); });
test('verrou occupé : aucun envoi', () => { const { etat, post } = setup(); etat.libre = false; assert.match(post(), /Service occupé/); assert.equal(etat.envoyes.length, 0); });
test('échec MailApp : aucune confirmation, aucun détail privé ni cache succès', () => {
  const { etat, post } = setup(); etat.erreurMail = true; const html = post(); assert.match(html, /Envoi non confirmé/); assert.ok(!html.includes('DONNEE_PRIVEE')); assert.equal(etat.cache.size, 0); assert.equal(etat.verrouille, false);
});
test('cache : seulement UUID et empreinte ; pas de texte ni email', () => {
  const { etat, post } = setup(); post(); const cache = JSON.stringify([...etat.cache]); assert.ok(!cache.includes('fictif')); assert.ok(!cache.includes('Bonjour')); assert.match([...etat.cache.values()][0], /^[a-f0-9]{64}$/);
});
test('cache défaillant après envoi : confirmation honnête, limite doublon documentée', () => {
  const { etat, post } = setup(); etat.erreurCache = true; assert.match(post(), /<h1>Message envoyé/); assert.equal(etat.envoyes.length, 1);
});
test('aucune injection HTML dans la confirmation et courriel en texte seul', () => {
  const { etat, post } = setup(); const html = post({ message: '<script>danger()</script>' }); assert.ok(!html.includes('danger()')); assert.equal(etat.envoyes[0].htmlBody, undefined); assert.ok(etat.envoyes[0].body.endsWith('<script>danger()</script>'));
});
console.log(`\n${n} contrôles passés, services Google simulés, aucun courriel réel.`);
