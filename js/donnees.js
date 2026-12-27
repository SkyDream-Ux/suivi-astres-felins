const CLE = "suivi-astres-felins";

function donneesVides() {

  return {

    chats: [],

    portees: [],

    rendezVous: [],

    pieces: [],

    relevesTemperature: [],

    relevesPoids: [],

    tachesNettoyage: []

  };

}

function chargerDonnees() {
  const brut = localStorage.getItem(CLE);
  if (brut) return JSON.parse(brut);
  return { chats: [], portees: [], rendezVous: [] };
}

function sauvegarderDonnees(donnees) {
  localStorage.setItem(CLE, JSON.stringify(donnees));
}