// Application Web Apps Script du GOJ. À copier dans le compte de l'association.
// Aucun accès à Gmail : MailApp envoie seulement. Aucun journal de messages.
var GOJ_DESTINATIONS = Object.freeze({
  // Routage décidé par le GOJ le 15 décembre 2026 : « tout + presse » vers la boîte principale, « ambassadeur + rediffusion » vers la boîte des bénévoles.
  // Une adresse par motif, écrite ici et nulle part ailleurs : aucun destinataire par défaut, aucune adresse venue du navigateur. Vide ou mal formée = aucun envoi pour ce motif.
  rediffusion: { adresse: 'rejoignezlegoj@gmail.com', titre: 'Organiser une rediffusion' },
  ambassadeurs: { adresse: 'rejoignezlegoj@gmail.com', titre: 'Devenir ambassadeur' },
  'presse-partenariats': { adresse: 'legrandoraldelajeunesse@gmail.com', titre: 'Presse et partenariats' }
});

// À exécuter une fois dans l'éditeur Google pour autoriser MailApp. Aucun courriel envoyé.
function autoriserContact() {
  var quota = MailApp.getRemainingDailyQuota();
  console.log('Autorisation du service de contact prête. Aucun message envoyé. Quota restant : ' + quota);
  return quota;
}

function pageContact_(titre, texte) {
  // Les deux arguments sont des textes fixes du programme, jamais des champs reçus.
  return HtmlService.createHtmlOutput('<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + titre +
    ' — Grand Oral de la Jeunesse</title><style>body{font-family:Arial,sans-serif;line-height:1.6;' +
    'max-width:38rem;margin:10vh auto;padding:1.5rem;color:#050606;background:#fff}h1{line-height:1.2}</style>' +
    '</head><body><main><h1>' + titre + '</h1><p>' + texte + '</p>' +
    '<p>Vous pouvez fermer cet onglet pour retrouver le formulaire du site. Votre texte y est conservé.</p>' +
    '</main></body></html>').setTitle(titre + ' — Grand Oral de la Jeunesse');
}

function doGet() {
  return pageContact_('Formulaire du Grand Oral de la Jeunesse', 'Pour nous écrire, utilisez la page Contact du site. Ouvrir cette adresse ne transmet aucun message.');
}

function doPost(e) {
  var verrou = null;
  try {
    var noms = ['motif', 'organisation', 'email', 'message', 'site_web', 'demande_id'];
    var p = e && e.parameters;
    if (!p || (e.postData && e.postData.length > 50000)) {
      return pageContact_('Demande non envoyée', 'Le formulaire reçu est incomplet ou trop volumineux. Revenez au site pour le vérifier.');
    }
    // Refuser les champs multiples : le navigateur et le serveur doivent lire le même message.
    if (Object.keys(p).some(function (nom) { return noms.indexOf(nom) < 0; }) ||
        noms.some(function (nom) { return nom === 'demande_id' && !p[nom] ? false : !Array.isArray(p[nom]) || p[nom].length !== 1 || typeof p[nom][0] !== 'string'; })) {
      return pageContact_('Demande non envoyée', 'Le formulaire reçu est incomplet. Revenez au site pour le vérifier.');
    }
    var motif = p.motif[0], organisation = p.organisation[0], email = p.email[0].trim();
    // Sans JavaScript, l'envoi reste possible ; chaque POST reçoit alors un nouvel UUID.
    var message = p.message[0], id = p.demande_id && p.demande_id[0] || Utilities.getUuid();
    if (!Object.prototype.hasOwnProperty.call(GOJ_DESTINATIONS, motif) ||
        organisation.length > 160 || !message.trim() || message.length > 2500 ||
        email.length > 254 || !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email) ||
        p.site_web[0] || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return pageContact_('Demande non envoyée', 'Vérifiez votre adresse de réponse et votre message dans le formulaire du site, puis réessayez.');
    }

    var destination = GOJ_DESTINATIONS[motif];
    if (typeof destination.adresse !== 'string' || destination.adresse.length > 254 ||
        !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(destination.adresse)) {
      return pageContact_('Contact non configuré', 'Les destinataires ne sont pas encore définis. Aucun message n’a été envoyé. Revenez à la page Contact du site pour utiliser les adresses qui y sont affichées.');
    }

    verrou = LockService.getScriptLock();
    if (!verrou.tryLock(5000)) {
      return pageContact_('Service occupé', 'Votre demande n’a pas été envoyée. Patientez quelques instants avant de réessayer depuis le site.');
    }
    var cache = CacheService.getScriptCache(), cle = 'goj-contact-' + id.toLowerCase();
    // Le cache ne garde que l'identifiant aléatoire et une empreinte, jamais le texte ou le courriel.
    var empreinte = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
      JSON.stringify([motif, organisation, email, message]), Utilities.Charset.UTF_8)
      .map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
    var precedent = cache.get(cle);
    if (precedent) {
      return precedent === empreinte
        ? pageContact_('Message déjà envoyé', 'Cette même demande a déjà été confiée au service d’envoi de Google. Aucun second courriel n’a été envoyé.')
        : pageContact_('Demande non envoyée', 'Le formulaire a changé depuis un précédent envoi. Revenez au site et préparez une nouvelle demande.');
    }
    if (MailApp.getRemainingDailyQuota() < 1) {
      return pageContact_('Service temporairement indisponible', 'La limite d’envoi de courriels est atteinte. Votre demande n’a pas été envoyée. Revenez au site pour utiliser l’adresse de contact affichée.');
    }
    MailApp.sendEmail({
      to: destination.adresse,
      replyTo: email,
      name: 'Grand Oral de la Jeunesse — Contact',
      subject: 'Contact GOJ — ' + destination.titre,
      body: 'Motif : ' + destination.titre + '\nAdresse de réponse : ' + email +
        '\nOrganisation : ' + organisation + '\n\n' + message
    });
    // Le succès de MailApp précède toute confirmation. Le cache n'est pas une garantie de livraison.
    try { cache.put(cle, empreinte, 21600); } catch (_) { /* message déjà confié à Google ; aucune donnée journalisée */ }
    return pageContact_('Message envoyé', 'Votre message a été confié au service d’envoi de Google à destination de l’équipe du GOJ. Cela ne garantit pas sa réception dans la boîte de destination.');
  } catch (_) {
    // Une coupure peut survenir après la remise à Google : ne pas affirmer que rien n'est parti.
    return pageContact_('Envoi non confirmé', 'Nous ne pouvons pas confirmer cet envoi. Votre texte reste dans le formulaire du site. Vous pouvez utiliser l’adresse de contact affichée ; si vous réessayez, un doublon reste possible.');
  } finally {
    if (verrou && verrou.hasLock()) verrou.releaseLock();
  }
}
