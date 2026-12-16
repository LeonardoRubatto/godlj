# Contact du GOJ — script Google à installer

**Destinataires décidés par le GOJ le 15 décembre 2026** (écrits dans `GOJ_DESTINATIONS`, en haut de `Code.gs`, et nulle part ailleurs) :

| Motif du formulaire | Boîte qui reçoit |
|---|---|
| `presse-partenariats` | `legrandoraldelajeunesse@gmail.com` (la boîte principale : tout ce qui n'est pas ambassadeur ni rediffusion, et la presse) |
| `ambassadeurs` | `rejoignezlegoj@gmail.com` |
| `rediffusion` | `rejoignezlegoj@gmail.com` |

Aucun destinataire par défaut : un motif inconnu est refusé, jamais routé quelque part. Une adresse vide ou mal formée bloque seulement le motif concerné. Orthographe : la boîte des bénévoles s'écrit `rejoignezlegoj` (36 occurrences dans les textes du GOJ) ; trois occurrences de la source disent `rejoingnezlegoj`, une faute de frappe, **non retenue**. À confirmer une fois avec le GOJ en envoyant l'essai.

Le code est prêt et testé localement ; aucun compte Google n'a été créé, aucun script déployé, aucun courriel envoyé. Tant que l'adresse du script n'est pas dans `contenu/site.json`, les trois formulaires du site restent des brouillons de messagerie qui ouvrent le courriel vers les mêmes adresses : rien ne casse.

**Pour le GOJ, pas à pas : [PROMPT-SETUP-CLIENT.md](PROMPT-SETUP-CLIENT.md)** (un texte à coller dans leur Claude, qui les guide dans leur compte Google).

## Ce qui reste à faire avec le compte Google du GOJ

1. Ouvrir [Google Apps Script](https://script.google.com/) **avec le compte propriétaire de la boîte** `legrandoraldelajeunesse@gmail.com` (c'est de là que partiront les courriels), créer un projet et coller **tout le contenu de [Code.gs](Code.gs)**.
2. Enregistrer, choisir **`autoriserContact`**, **Exécuter**, accepter les autorisations d'envoi de courriels. Cette fonction lit seulement le quota restant : **elle n'envoie aucun message**. Inutile d'exécuter `doPost` à la main.
3. **Déployer → Nouveau déploiement → Application Web** : exécuter en tant que **moi** (propriétaire du script) ; accès **Tout le monde / Anyone** (visiteurs déconnectés compris). Si la politique du compte interdit cet accès public, le branchement ne fonctionne pas en l'état.
4. Conserver l'URL publique `https://script.google.com/macros/s/…/exec` (jamais `/dev`). Elle n'est pas un secret. **La renvoyer à Leonardo (Telaventis), qui la branche** dans les trois motifs de `contenu/site.json` ; personne ne partage de mot de passe ni de clé.
5. Après branchement, un essai fictif par motif, dont un déconnecté de Google : arrivée dans la bonne boîte (voir le tableau), adresse du visiteur dans **Répondre**, confirmation et texte conservé sur le site. Supprimer ensuite ces courriels d'essai.
6. Toute modification du script publié demande ensuite **Gérer les déploiements → Modifier → Nouvelle version**. Enregistrer dans l'éditeur ne remplace pas la version publique.

## Fonctionnement et limites

Depuis le 16 décembre 2026, le site envoie sans quitter la page (`fetch` en `no-cors`) et affiche « Message envoyé » sous le bouton. La réponse du script n'est pas lisible depuis le site : un refus (quota épuisé) ne se voit pas (l'adresse e-mail reste affichée sous le formulaire) ; une coupure réseau, elle, est annoncée et le texte conservé. Sans JavaScript, le POST HTML normal ouvre la page de confirmation de Google. Une remise au service d'envoi ne garantit pas l'arrivée dans la boîte (spam ou rejet ultérieur possibles).

MailApp permet d'envoyer, sans lire Gmail. Le courriel vient du compte propriétaire du script ; `replyTo` reprend l'adresse du visiteur. Aucun accusé automatique au visiteur, aucun tableur, aucun journal volontaire des messages. Les données passent chez Google et restent dans les courriels reçus : faire valider les Mentions, la conservation et le contact pour les droits par le GOJ.

POST `application/x-www-form-urlencoded`, un exemplaire de chaque champ : `motif`, `organisation` (facultative, 160 caractères maximum), `email` (obligatoire), `message` (1 à 2500 caractères, texte conservé), `site_web` (piège à robots, vide), `demande_id` (UUID). Les champs inattendus ou multiples sont refusés. Sans JavaScript, l'UUID peut être vide : le serveur en crée un, sans déduplication entre deux POST distincts.

Un verrou et le cache Google empêchent de renvoyer la même demande avec le même UUID. Seuls UUID et empreinte SHA256 sont gardés, au plus six heures. Un même UUID avec un texte différent est refusé. Le cache peut être évincé plus tôt ; une coupure après envoi et avant écriture du cache peut aussi produire un doublon au réessai. Ce n'est pas une garantie d'envoi exactement une fois. Le piège à robots filtre seulement les robots simples ; un programme peut épuiser le quota.

Quotas Google vérifiés le 13 décembre 2026 : **100 destinataires par jour avec Gmail grand public**, **1 500 avec Google Workspace**, partagés entre les scripts du compte et susceptibles de changer. Ici un message vise une seule boîte. Le script vérifie le quota avant l'envoi et affiche un refus explicite s'il est épuisé. Les autres limites Google s'appliquent aussi.

## Vérification sans envoi

Dans le dossier de ce fichier : `node test.mjs`. Depuis la racine du dépôt GitHub : `node integration-google/test.mjs`. Les 18 contrôles utilisent de faux services Google : configuration livrée (deux boîtes, trois motifs, aucune autre adresse), autorisation sans envoi, routage, replyTo, texte intact, doublons, validation, quota et pannes. Aucun appel réseau ni courriel réel.

Restent non vérifiés : autorisation du vrai compte, déploiement Google, accès public déconnecté, navigation après POST dans Safari/iPhone/Instagram et réception réelle.

Sources officielles : [applications Web](https://developers.google.com/apps-script/guides/web), [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app), [quotas](https://developers.google.com/apps-script/guides/services/quotas), [restrictions HTML](https://developers.google.com/apps-script/guides/html/restrictions), [cache et éviction](https://developers.google.com/apps-script/reference/cache/cache).
