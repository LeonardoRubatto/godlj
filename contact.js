"use strict";

function openContactSection() {
  const section = document.getElementById(location.hash.slice(1));
  if (section instanceof HTMLDetailsElement) section.open = true;
}

openContactSection();
window.addEventListener("hashchange", openContactSection);

document.querySelectorAll("form[data-compose]").forEach((form) => {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    const values = new FormData(form);
    const organisation = values.get("organisation").trim();
    const message = values.get("message").trim();

    if (!message) {
      form.elements.message.setCustomValidity("Ajoutez un message avant d’ouvrir le brouillon.");
      form.elements.message.reportValidity();
      return;
    }

    const context = organisation ? `${button.dataset.context} : ${organisation}\r\n\r\n` : "";
    const subject = encodeURIComponent(button.dataset.subject);
    const body = encodeURIComponent(`Bonjour,\r\n\r\n${context}${message}\r\n\r\nMerci`);
    window.location.href = `mailto:${button.dataset.address}?subject=${subject}&body=${body}`;
  });

  form.elements.message.addEventListener("input", () => {
    form.elements.message.setCustomValidity("");
  });
});

// Un motif qui s'ouvre ferme l'autre : sur téléphone, garder à l'écran celui qu'on vient de choisir.
document.querySelectorAll(".choix details").forEach((motif) => {
  motif.addEventListener("toggle", () => {
    if (motif.open && motif.getBoundingClientRect().top < 0) motif.scrollIntoView({ block: "start" });
  });
});
