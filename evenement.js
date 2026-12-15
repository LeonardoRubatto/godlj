// Contenu éditable de la page d’accueil. Mettre à jour, prévisualiser, puis republier.
const chiffresGOJ = { jeunes: "+100", associations: "+20", etablissements: "+30", relais: "+20", places: "900", moderateurs: "6", lyceens: "80", ecoles: "30", billetterie: "40 000" };  // écrit par .verify/v3-pages.py depuis contenu/chiffres.json
for (const node of document.querySelectorAll("[data-stat]")) {
  const chiffre = chiffresGOJ[node.dataset.stat];
  if (chiffre) node.textContent = chiffre;
}

// La date affichée demeure celle de l’événement. Les appels évoluent après le 15 janvier.
if (Date.now() >= Date.parse("2027-01-16T00:00:00+01:00")) {
  document.documentElement.dataset.eventPast = "true";
  document.querySelectorAll("[data-before-event]").forEach(node => { node.hidden = true; });
  document.querySelectorAll("[data-after-event]").forEach(node => { node.hidden = false; });
}
