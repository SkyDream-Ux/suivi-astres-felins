const CLE = "suivi-astres-felins";

function chargerDonnees() {
  const brut = localStorage.getItem(CLE);
  if (brut) return JSON.parse(brut);
  return { chats: [], portees: [], rendezVous: [] };
}

function sauvegarderDonnees(donnees) {
  localStorage.setItem(CLE, JSON.stringify(donnees));
}