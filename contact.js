"use strict";

function openContactSection() {
  const section = document.getElementById(location.hash.slice(1));
  if (section instanceof HTMLDetailsElement) section.open = true;
}

openContactSection();
window.addEventListener("hashchange", openContactSection);

document.querySelectorAll("form[data-compose]").forEach((form) => {
  form.addEventListener("submit", (event) => {
    const button = form.querySelector("button[type=submit]");
    const values = new FormData(form);
    const organisation = values.get(form.dataset.champOrganisation || "organisation");
    const message = values.get(form.dataset.champMessage || "message");
    const messageField = form.querySelector("textarea");

    if (!message.trim()) {
      event.preventDefault();
      messageField.setCustomValidity("Ajoutez un message.");
      messageField.reportValidity();
      return;
    }

    if (form.dataset.envoi) {
      const etat = form.querySelector(".envoi-etat");
      if (values.get("site_web")) { event.preventDefault(); return; }
      const requestId = form.elements.demande_id;
      if (requestId) {
        const content = JSON.stringify([organisation, values.get("email"), message]);
        if (form._lastContent !== content) {
          requestId.value = crypto.randomUUID();
          form._lastContent = content;
        }
      }
      etat.hidden = false;
      if (!requestId || !window.fetch) {  // autre service : POST natif, la confirmation s'ouvre dans un autre onglet
        etat.textContent = "Consultez la confirmation dans le nouvel onglet. Votre message reste ici si vous devez réessayer.";
        return;
      }
      // Script Google (16 décembre 2026) : envoi sans quitter la page, confirmation sous le bouton. La réponse de Google n'est pas lisible depuis le site (no-cors) :
      // « envoyé » veut dire que la demande est partie ; l'adresse e-mail reste donc donnée en repli. Sans JavaScript, le POST natif ci-dessus reste le parcours.
      event.preventDefault();
      if (button.disabled) return;
      const adresse = button.dataset.address, envoye = new URLSearchParams(new FormData(form));
      button.disabled = true;
      etat.textContent = "Envoi en cours…";
      const delai = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(20000) } : {};
      fetch(form.action, { method: "POST", mode: "no-cors", credentials: "omit", body: envoye, ...delai })
        .then(() => {
          etat.textContent = "Message envoyé, merci !";
          messageField.value = "";
          form._lastContent = null;
        })
        .catch(() => { etat.textContent = `L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez, ou écrivez à ${adresse}.`; })
        .finally(() => { button.disabled = false; });
      return;
    }
    event.preventDefault();
    const context = organisation ? `${button.dataset.context} : ${organisation}\r\n\r\n` : "";
    const subject = encodeURIComponent(button.dataset.subject);
    const body = encodeURIComponent(`Bonjour,\r\n\r\n${context}${message}\r\n\r\nMerci`);
    window.location.href = `mailto:${button.dataset.address}?subject=${subject}&body=${body}`;
  });

  form.querySelector("textarea").addEventListener("input", (event) => {
    event.target.setCustomValidity("");
  });
});

// Un motif qui s'ouvre ferme l'autre : sur téléphone, garder à l'écran celui qu'on vient de choisir.
document.querySelectorAll(".choix details").forEach((motif) => {
  motif.addEventListener("toggle", () => {
    if (motif.open && motif.getBoundingClientRect().top < 0) motif.scrollIntoView({ block: "start" });
  });
});
