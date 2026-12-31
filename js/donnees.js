const CLE = "suivi-astres-felins";

function donneesVides() {

  return {

    chats: [],

    portees: [],

    rendezVous: [],

    pieces: [],

    relevesTemperature: [],
    relevesHygrometrie: [],

    relevesPoids: [],

    tachesNettoyage: [],

    registre: [],

    sanitaire: [],

    parametres: { nom: "", contact: "", veterinaire: "" }

  };

}

function chargerDonnees() {
  const brut = localStorage.getItem(CLE);
  if (!brut) return donneesVides();
  const donnees = Object.assign(donneesVides(), JSON.parse(brut));

  // Migration : reserve (vrai/faux) devient statut (libre/reserve/garde)
  donnees.portees.forEach(function (portee) {
    portee.chatons.forEach(function (chaton) {
      if (!chaton.id) chaton.id = "chaton-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
      if (!chaton.statut) {
        chaton.statut = chaton.reserve ? "reserve" : "libre";
        delete chaton.reserve;
      }
    });
  });

  return donnees;
}

function sauvegarderDonnees(donnees) {
  donnees.modifieLe = new Date().toISOString();
  localStorage.setItem(CLE, JSON.stringify(donnees));
  if (typeof planifierSynchro === "function") planifierSynchro();
}