# Contact du GOJ — script Google à installer

**Décision de Leonardo, 13 décembre 2026 : ne pas encore choisir les adresses de réception.** Les trois `adresse` de `GOJ_DESTINATIONS` dans `Code.gs` sont volontairement vides. Aucun message ne peut être envoyé pour un motif sans destinataire renseigné. Reprendre ce choix avec Leonardo avant tout branchement du site. Les adresses de contact historiques du site ne sont pas un choix de routage du script.

Le code est prêt et testé localement ; aucun compte Google n'a été créé, aucun script déployé, aucun courriel envoyé.

## Ce que tu peux faire maintenant sur ton compte Google

1. Ouvrir [Google Apps Script](https://script.google.com/), créer un projet et coller **tout le contenu de [Code.gs](Code.gs)** dans le fichier `Code.gs` de l'éditeur.
2. Enregistrer, sélectionner **`autoriserContact`** dans la liste des fonctions et cliquer **Exécuter**. Accepter les autorisations Google d'envoi de courriels si tu souhaites donner ce droit au script. Cette fonction lit seulement le quota restant : **elle n'envoie aucun message et ne choisit aucun destinataire**. Inutile d'exécuter `doPost` à la main.
3. Laisser les trois adresses vides pour l'instant. Le script peut rester ainsi dans le compte, prêt pour la suite. **Ne pas encore brancher les formulaires du site.**

## Après le choix des destinataires avec Leonardo

1. Renseigner une adresse par motif dans `GOJ_DESTINATIONS` : `rediffusion`, `ambassadeurs`, `presse-partenariats`. Ces adresses sont décidées côté serveur, jamais fournies par le visiteur. Une adresse vide ou invalide bloque seulement le motif concerné.
2. **Déployer → Nouveau déploiement → Application Web** : exécuter en tant que propriétaire du script ; accès **Tout le monde / Anyone** (visiteurs déconnectés compris). Autoriser le service quand Google le demande. Si la politique du compte interdit cet accès public, le branchement ne fonctionne pas en l'état.
3. Conserver l'URL publique `https://script.google.com/macros/s/…/exec`. Ne pas utiliser `/dev`. L'URL n'est pas un secret. Le site sera branché sur cette URL après le choix des destinataires et la mise à jour des Mentions.
4. Après autorisation, faire un essai réel fictif par motif, dont un déconnecté de Google : arrivée dans la bonne boîte, adresse du visiteur dans **Répondre**, confirmation et texte conservé sur le site. Supprimer ensuite ces courriels d'essai.
5. Toute modification du script publié demande ensuite **Gérer les déploiements → Modifier → Nouvelle version**. Enregistrer dans l'éditeur ne remplace pas la version publique.

## Fonctionnement et limites

Le site fait un POST HTML normal dans un nouvel onglet. Le texte reste dans l'onglet du site, même sur refus ou panne. La confirmation Google n'arrive qu'après `MailApp.sendEmail`. Une remise au service d'envoi ne garantit pas l'arrivée dans la boîte (spam ou rejet ultérieur possibles).

MailApp permet d'envoyer, sans lire Gmail. Le courriel vient du compte propriétaire du script ; `replyTo` reprend l'adresse du visiteur. Aucun accusé automatique au visiteur, aucun tableur, aucun journal volontaire des messages. Les données passent chez Google et restent dans les courriels reçus : faire valider les Mentions, la conservation et le contact pour les droits par le GOJ.

POST `application/x-www-form-urlencoded`, un exemplaire de chaque champ : `motif`, `organisation` (facultative, 160 caractères maximum), `email` (obligatoire), `message` (1 à 2500 caractères, texte conservé), `site_web` (piège à robots, vide), `demande_id` (UUID). Les champs inattendus ou multiples sont refusés. Sans JavaScript, l'UUID peut être vide : le serveur en crée un, sans déduplication entre deux POST distincts.

Un verrou et le cache Google empêchent de renvoyer la même demande avec le même UUID. Seuls UUID et empreinte SHA256 sont gardés, au plus six heures. Un même UUID avec un texte différent est refusé. Le cache peut être évincé plus tôt ; une coupure après envoi et avant écriture du cache peut aussi produire un doublon au réessai. Ce n'est pas une garantie d'envoi exactement une fois. Le piège à robots filtre seulement les robots simples ; un programme peut épuiser le quota.

Quotas Google vérifiés le 13 décembre 2026 : **100 destinataires par jour avec Gmail grand public**, **1 500 avec Google Workspace**, partagés entre les scripts du compte et susceptibles de changer. Ici un message vise une seule boîte. Le script vérifie le quota avant l'envoi et affiche un refus explicite s'il est épuisé. Les autres limites Google s'appliquent aussi.

## Vérification sans envoi

Dans le dossier de ce fichier : `node test.mjs`. Depuis la racine du dépôt GitHub : `node integration-google/test.mjs`. Les 17 contrôles utilisent de faux services Google et des adresses fictives : configuration livrée vide, autorisation sans envoi, routage, replyTo, texte intact, doublons, validation, quota et pannes. Aucun appel réseau ni courriel réel.

Restent non vérifiés : autorisation du vrai compte, déploiement Google, accès public déconnecté, navigation après POST dans Safari/iPhone/Instagram et réception réelle.

Sources officielles : [applications Web](https://developers.google.com/apps-script/guides/web), [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app), [quotas](https://developers.google.com/apps-script/guides/services/quotas), [restrictions HTML](https://developers.google.com/apps-script/guides/html/restrictions), [cache et éviction](https://developers.google.com/apps-script/reference/cache/cache).
