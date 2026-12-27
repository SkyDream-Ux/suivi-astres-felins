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
  if (!brut) return donneesVides();
  return Object.assign(donneesVides(), JSON.parse(brut));
}

function sauvegarderDonnees(donnees) {
  localStorage.setItem(CLE, JSON.stringify(donnees));
}