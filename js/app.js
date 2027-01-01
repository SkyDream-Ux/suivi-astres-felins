// ============================================================
// Suivi Astres Félins — app.js
// Organisation : état global, utilitaires, puis un bloc par
// fonctionnalité, initialisation en fin de fichier.
// ============================================================

// Version de l'app : majeure.mineure.correctif. Mineure à chaque
// fonctionnalité, correctif à chaque correction de bug. Le journal
// des versions est dans le README du dépôt.
const VERSION_APP = "1.3.0";

// ===== État global =====
let donnees = chargerDonnees();
let chatEnModification = null; // id du chat en cours d'édition, ou null
let chatAffiche = null; // id du chat dont la fiche est ouverte
let pieceEnModification = null;
let pieceAffichee = null;
let porteeEnModification = null;

// ===== Utilitaires =====
function nouvelId(prefixe) {
  return prefixe + "-" + Date.now();
}

function formaterDate(iso) {
  if (!iso) return "non renseignée";
  const parties = iso.split("-");
  return parties[2] + "/" + parties[1] + "/" + parties[0];
}

function calculerAge(iso) {
  if (!iso) return "";
  const naissance = new Date(iso + "T00:00:00");
  const aujourdHui = new Date();
  aujourdHui.setHours(0, 0, 0, 0);
  const jours = Math.floor((aujourdHui - naissance) / 86400000);
  if (jours < 0) return "à naître";
  if (jours < 7) return jours + " jour" + (jours > 1 ? "s" : "");
  if (jours < 60) {
    const semaines = Math.floor(jours / 7);
    return semaines + " semaine" + (semaines > 1 ? "s" : "") + ", " + jours + " jour" + (jours > 1 ? "s" : "");
  }
  let mois = (aujourdHui.getFullYear() - naissance.getFullYear()) * 12
           + (aujourdHui.getMonth() - naissance.getMonth());
  if (aujourdHui.getDate() < naissance.getDate()) mois--;
  if (mois < 24) return mois + " mois";
  const ans = Math.floor(mois / 12);
  const reste = mois % 12;
  return ans + " an" + (ans > 1 ? "s" : "") + (reste ? " et " + reste + " mois" : "");
}

function nomChat(id) {
  const chat = donnees.chats.find(function (c) { return c.id === id; });
  if (chat) return chat.nom;
  for (const portee of donnees.portees) {
    const chaton = portee.chatons.find(function (c) { return c.id === id; });
    if (chaton) return (chaton.nom || "Chaton") + " (portée de " + nomChat(portee.mereId) + ")";
  }
  return "chat supprimé";
}

// ===== Navigation par onglets =====

// ===== Session 31 : historique et bouton précédent du téléphone =====
let ecranCourant = "ecran-accueil";
let navigationHistorique = false;

function montrerEcran(idEcran) {
  document.querySelectorAll("main section").forEach(function (section) {
    section.hidden = section.id !== idEcran;
  });
  boutons.forEach(function (b) {
    b.classList.toggle("actif", b.dataset.ecran === idEcran);
  });
  if (idEcran === "ecran-accueil") afficherTableauBord();
  if (idEcran === "ecran-registre") afficherRegistre();
  if (idEcran === "ecran-archive") afficherArchive();
  if (idEcran === "ecran-sanitaire") afficherSanitaire();
  ecranCourant = idEcran;
}

function allerEcran(idEcran) {
  if (idEcran === ecranCourant) return;
  montrerEcran(idEcran);
  if (!navigationHistorique) {
    history.pushState({ ecran: idEcran }, "", "#" + idEcran.replace("ecran-", ""));
  }
}

window.addEventListener("popstate", function (evenement) {
  const cible = (evenement.state && evenement.state.ecran) || "ecran-accueil";
  navigationHistorique = true;
  montrerEcran(cible);
  navigationHistorique = false;
});



const boutons = document.querySelectorAll("#menu-lateral button");
const menuLateral = document.getElementById("menu-lateral");
const voile = document.getElementById("voile");

function ouvrirMenu() {
  menuLateral.classList.add("ouvert");
  voile.hidden = false;
}

function fermerMenu() {
  menuLateral.classList.remove("ouvert");
  voile.hidden = true;
}

boutons.forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    allerEcran(bouton.dataset.ecran);
majBoutonNotifications();
notifierSiBesoin();
    fermerMenu();
  });
});

document.getElementById("bouton-menu").addEventListener("click", ouvrirMenu);
voile.addEventListener("click", fermerMenu);


// ===== Formulaires repliables =====
document.querySelectorAll(".bouton-ajouter, .bouton-voir-soins").forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    const formulaireCible = document.getElementById(bouton.dataset.formulaire);
    formulaireCible.hidden = !formulaireCible.hidden;
    if (!formulaireCible.hidden) formulaireCible.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
});

// ===== Chats : liste et formulaire =====
const formulaire = document.getElementById("formulaire-chat");

let filtreSexe = "";

function basculerFiltreSexe(sexe) {
  filtreSexe = filtreSexe === sexe ? "" : sexe;
  document.getElementById("filtre-femelles").classList.toggle("actif", filtreSexe === "femelle");
  document.getElementById("filtre-males").classList.toggle("actif", filtreSexe === "male");
  afficherChats();
}
document.getElementById("filtre-femelles").addEventListener("click", function () {
  basculerFiltreSexe("femelle");
});
document.getElementById("filtre-males").addEventListener("click", function () {
  basculerFiltreSexe("male");
});

function afficherChats() {
  const liste = document.getElementById("liste-chats");
  const messageVide = document.getElementById("chats-vide");
  liste.innerHTML = "";
  const recherche = (document.getElementById("recherche-chats").value || "").toLowerCase();
  const chatsAffiches = chatsActifs().filter(function (chat) {
    if (filtreSexe && chat.sexe !== filtreSexe) return false;
    if (recherche && !(chat.nom + " " + chat.statut).toLowerCase().includes(recherche)) return false;
    return true;
  });
  messageVide.hidden = chatsAffiches.length > 0;
  messageVide.textContent = donnees.chats.length === 0
    ? "Aucun chat pour le moment."
    : "Aucun chat ne correspond au filtre.";

  chatsAffiches.forEach(function (chat) {
    const li = document.createElement("li");

    const texte = document.createElement("button");
    texte.className = "nom-chat";
    texte.textContent = (chat.sexe === "femelle" ? "♀ " : "♂ ") + chat.nom + " — " + chat.statut;
    texte.addEventListener("click", function () {
    ouvrirFiche(chat.id);
    });
    li.appendChild(texte);

    const boutonModifier = document.createElement("button");
    boutonModifier.textContent = "Modifier";
    boutonModifier.addEventListener("click", function () {
      commencerModification(chat);
    });
    li.appendChild(boutonModifier);

    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      confirmerDansApp("Supprimer", "Supprimer " + chat.nom + " ?", "Supprimer", function () {
        donnees.chats = donnees.chats.filter(function (c) { return c.id !== chat.id; });
        sauvegarderDonnees(donnees);
        afficherChats();
      });
    });
    li.appendChild(boutonSupprimer);

    liste.appendChild(li);
    
    remplirSelectMeres()
    remplirSelectChatsRdv()
  });
}

function commencerModification(chat) {
  chatEnModification = chat.id;
  document.getElementById("champ-nom").value = chat.nom;
  document.getElementById("champ-sexe").value = chat.sexe;
  document.getElementById("champ-naissance").value = chat.dateNaissance || "";
  document.getElementById("champ-robe").value = chat.robe || "";
  document.getElementById("champ-puce").value = chat.puce || "";
  document.getElementById("champ-statut").value = chat.statut;
  document.getElementById("champ-sterilise").value = chat.sterilise || "";
  document.getElementById("titre-formulaire").textContent = "Modifier " + chat.nom;
  document.getElementById("bouton-valider").textContent = "Enregistrer";
  document.getElementById("bouton-annuler").hidden = false;
  formulaire.hidden = false;
  formulaire.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

formulaire.addEventListener("submit", function (evenement) {
  evenement.preventDefault(); // empêcher le rechargement de la page

  const valeurs = {
    nom: document.getElementById("champ-nom").value.trim(),
    sexe: document.getElementById("champ-sexe").value,
    dateNaissance: document.getElementById("champ-naissance").value,
    robe: document.getElementById("champ-robe").value.trim(),
    puce: document.getElementById("champ-puce").value.trim(),
    statut: document.getElementById("champ-statut").value,
    sterilise: document.getElementById("champ-sterilise").value
  };

  if (chatEnModification) {
    const chat = donnees.chats.find(function (c) { return c.id === chatEnModification; });
    Object.assign(chat, valeurs);
    // La puce renseignée après coup complète les lignes du registre
    // où elle manquait, y compris comme mère sur les naissances.
    majPuceRegistre(chat.id, valeurs.puce);
    if (valeurs.puce) {
      (donnees.registre || []).forEach(function (m) {
        if (m.motif === "naissance" && m.mereNom === chat.nom && !m.merePuce
            && !m.verrouillee) {
          m.merePuce = valeurs.puce;
        }
      });
    }
  } else {
    valeurs.id = nouvelId("chat");
    valeurs.notes = "";
    donnees.chats.push(valeurs);
    setTimeout(function () {
      ajouterMouvementRegistre({
        date: new Date().toISOString().slice(0, 10),
        sens: "entree", motif: "achat",
        animalId: valeurs.id, nom: valeurs.nom,
        sexe: valeurs.sexe, robe: valeurs.robe || "", race: raceElevage(),
        puce: valeurs.puce || "", naissance: valeurs.dateNaissance || "",
        sterilise: valeurs.sterilise || "",
        tiers: "", adresse: "", notes: ""
      });
    }, 0);
  }

  sauvegarderDonnees(donnees);
  afficherChats();
  reinitialiserFormulaire();
});

function reinitialiserFormulaire() {
  formulaire.reset();
  formulaire.hidden = true;
  chatEnModification = null;
  document.getElementById("titre-formulaire").textContent = "Ajouter un chat";
  document.getElementById("bouton-valider").textContent = "Ajouter";
  document.getElementById("bouton-annuler").hidden = true;
}

document.getElementById("bouton-annuler").addEventListener("click", reinitialiserFormulaire);

// ===== Fiche chat : détails, notes, relevés de poids =====
function ouvrirFiche(id) {
  const chat = donnees.chats.find(function (c) { return c.id === id; });
  if (!chat) return;
  chatAffiche = id;

  document.getElementById("fiche-nom").textContent = chat.nom;
  const libellesArchive = { deces: "Décédé", vente: "Vendu", don: "Donné" };
  const bandeau = document.getElementById("fiche-archive-info");
  if (chat.archive) {
    bandeau.textContent = "🗄️ " + (libellesArchive[chat.archive.motif] || chat.archive.motif)
      + " le " + formaterDate(chat.archive.date)
      + (chat.archive.notes ? " — " + chat.archive.notes : "");
    bandeau.hidden = false;
  } else {
    bandeau.hidden = true;
  }
  document.getElementById("bouton-archiver-chat").hidden = !!chat.archive;
  document.getElementById("bouton-desarchiver-chat").hidden = !chat.archive;
  document.getElementById("formulaire-archiver-chat").hidden = true;
  document.getElementById("champ-date-poids").value = new Date().toISOString().slice(0, 10);
  reinitialiserBilan("chat");
  remplirChoixComparaison();
  afficherReleves();

  const details = document.getElementById("fiche-details");
  details.innerHTML = "";
  const lignes = [
    ["Sexe", chat.sexe === "femelle" ? "♀ Femelle" : "♂ Mâle"],
    ["Statut", chat.statut],
    ["Robe", chat.robe || "non renseignée"],
    ["Naissance", formaterDate(chat.dateNaissance)],
    ["Âge", calculerAge(chat.dateNaissance) || "inconnu"],
    ["Puce", chat.puce || "non renseignée"],
    ["Statut reproducteur", libelleSterilise(chat.sterilise)]
  ];
  if (chat.mereNom || chat.pereNom) {
    lignes.push(["Mère", chat.mereNom || "inconnue"]);
    lignes.push(["Père", chat.pereNom || "inconnu"]);
  }
  lignes.forEach(function (ligne) {
    const dt = document.createElement("dt");
    dt.textContent = ligne[0];
    const dd = document.createElement("dd");
    dd.textContent = ligne[1];
    details.appendChild(dt);
    details.appendChild(dd);
  });

  const aujourdHui = new Date().toISOString().slice(0, 10);
  const prochains = soinsPourAnimal(id)
    .filter(function (r) { return !r.fait; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const prochain = prochains[0];
  document.getElementById("fiche-prochain-rdv").textContent = prochain
    ? "Prochain soin : " + prochain.type + " le " + formaterDate(prochain.date)
      + (prochain.date < aujourdHui ? " (en retard)" : "")
    : "Aucun soin planifié.";

  document.getElementById("fiche-notes").value = chat.notes || "";
  remplirSoinsFiche("soins-fiche-chat", id);

  allerEcran("ecran-fiche-chat");
}

// ===== Session 39 : poids, différences et bilans =====
function formaterPoids(grammes) {
  if (grammes >= 1000) return (grammes / 1000).toFixed(3).replace(".", ",") + " kg";
  return grammes + " g";
}
function differencePoids(relevesTries, index) {
  if (index === 0) return null;
  return relevesTries[index].grammes - relevesTries[index - 1].grammes;
}
function texteDifference(dif) {
  if (dif === null) return "—";
  if (dif === 0) return "stable";
  return (dif > 0 ? "+" : "−") + Math.abs(dif) + " g";
}
function ligneRelevePoids(relevesTries, releve, apresSuppression) {
  const index = relevesTries.indexOf(releve);
  const dif = differencePoids(relevesTries, index);
  const li = document.createElement("li");
  const texte = document.createElement("span");
  texte.textContent = formaterDate(releve.date) + " — " + formaterPoids(releve.grammes) + " — ";
  const spanDif = document.createElement("span");
  spanDif.textContent = texteDifference(dif);
  spanDif.className = dif === null || dif === 0 ? "dif-neutre" : (dif > 0 ? "dif-prise" : "dif-perte");
  texte.appendChild(spanDif);
  li.appendChild(texte);
  const boutonSupprimer = document.createElement("button");
  boutonSupprimer.textContent = "✕";
  boutonSupprimer.className = "bouton-supprimer";
  boutonSupprimer.title = "Supprimer";
  boutonSupprimer.addEventListener("click", function () {
    donnees.relevesPoids = donnees.relevesPoids.filter(function (r) { return r.id !== releve.id; });
    sauvegarderDonnees(donnees);
    apresSuppression();
  });
  li.appendChild(boutonSupprimer);
  return li;
}
const bilanCourant = { chat: null, chaton: null };

function genererBilan(idAnimal, zone, jours, debut, fin, typeAnimal) {
  comparaisonCourante[typeAnimal] = "";
  const blocComparaison = document.querySelector(
    '.comparaison-poids[data-animal="' + typeAnimal + '"]');
  if (blocComparaison) {
    blocComparaison.querySelector(".choix-comparaison").value = "";
    blocComparaison.querySelector(".legende-comparaison").hidden = true;
  }
  bilanCourant[typeAnimal] = { jours: jours, debut: debut, fin: fin, html: "" };
  let releves = donnees.relevesPoids
    .filter(function (r) { return r.chatId === idAnimal; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  let titre;
  if (jours) {
    const limite = new Date();
    limite.setDate(limite.getDate() - jours);
    const limiteIso = limite.toISOString().slice(0, 10);
    releves = releves.filter(function (r) { return r.date >= limiteIso; });
    titre = "Bilan des " + jours + " derniers jours";
  } else {
    releves = releves.filter(function (r) {
      return (!debut || r.date >= debut) && (!fin || r.date <= fin);
    });
    titre = "Bilan du " + (debut ? formaterDate(debut) : "début")
      + " au " + (fin ? formaterDate(fin) : "aujourd'hui");
  }
  zone.hidden = false;
  if (releves.length === 0) {
    zone.innerHTML = "<h4>" + titre + "</h4><p>Aucun relevé sur la période.</p>";
    bilanCourant[typeAnimal].html = zone.innerHTML;
    redessinerCourbePoids(typeAnimal);
    return;
  }
  const premier = releves[0];
  const dernier = releves[releves.length - 1];
  const variation = dernier.grammes - premier.grammes;
  const nbJours = Math.max(1, Math.round(
    (new Date(dernier.date) - new Date(premier.date)) / 86400000));
  const parJour = Math.round(variation / nbJours * 10) / 10;
  let html = "<h4>" + titre + "</h4>"
    + "<p>" + releves.length + " relevé" + (releves.length > 1 ? "s" : "")
    + " — de " + formaterPoids(premier.grammes) + " le " + formaterDate(premier.date)
    + " à " + formaterPoids(dernier.grammes) + " le " + formaterDate(dernier.date) + "</p>"
    + "<p>Variation : <strong class=\""
    + (variation > 0 ? "dif-prise" : variation < 0 ? "dif-perte" : "dif-neutre") + "\">"
    + texteDifference(variation) + "</strong>"
    + " (" + (parJour > 0 ? "+" : "") + String(parJour).replace(".", ",") + " g/jour en moyenne)</p>"
    + "<table><tr><th>Date</th><th>Poids</th><th>Différence</th></tr>";
  releves.forEach(function (r, i) {
    const dif = differencePoids(releves, i);
    html += "<tr><td>" + formaterDate(r.date) + "</td><td>" + formaterPoids(r.grammes)
      + "</td><td class=\""
      + (dif === null || dif === 0 ? "dif-neutre" : dif > 0 ? "dif-prise" : "dif-perte")
      + "\">" + texteDifference(dif) + "</td></tr>";
  });
  zone.innerHTML = html + "</table>";
  bilanCourant[typeAnimal].html = zone.innerHTML;
  redessinerCourbePoids(typeAnimal);
}


document.querySelectorAll(".bouton-bilan").forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    const zone = document.querySelector('.zone-bilan[data-animal="' + bouton.dataset.animal + '"]');
    if (zone) zone.classList.toggle("ouverte");
  });
});

function reinitialiserBilan(typeAnimal) {
  bilanCourant[typeAnimal] = null;
  comparaisonCourante[typeAnimal] = "";
  const zoneBilan = document.querySelector('.zone-bilan[data-animal="' + typeAnimal + '"]');
  if (zoneBilan) zoneBilan.classList.remove("ouverte");
  const bloc = document.querySelector('.filtre-bilan[data-animal="' + typeAnimal + '"]');
  if (bloc) {
    const zone = bloc.parentElement.querySelector(".bilan-poids");
    zone.hidden = true;
    zone.innerHTML = "";
    bloc.querySelector(".bilan-debut").value = "";
    bloc.querySelector(".bilan-fin").value = "";
  }
}

function relevesDansBilan(releves, bilan) {
  if (!bilan) return releves;
  if (bilan.jours) {
    const limite = new Date();
    limite.setDate(limite.getDate() - bilan.jours);
    const limiteIso = limite.toISOString().slice(0, 10);
    return releves.filter(function (r) { return r.date >= limiteIso; });
  }
  return releves.filter(function (r) {
    return (!bilan.debut || r.date >= bilan.debut) && (!bilan.fin || r.date <= bilan.fin);
  });
}


// ===== Session 40 : comparer deux courbes de poids =====
const comparaisonCourante = { chat: "", chaton: "" };

// Par défaut, seuls les animaux présents : les archivés n'apparaissent
// que sur demande (case des formulaires de registre), ou quand on
// modifie une ligne qui les concerne déjà (idAGarder).
function tousLesAnimaux(inclureArchives, idAGarder) {
  const animaux = donnees.chats
    .filter(function (c) {
      return inclureArchives || !c.archive || c.id === idAGarder;
    })
    .map(function (c) {
      return { id: c.id, nom: (c.sexe === "femelle" ? "♀ " : "♂ ") + c.nom
        + (c.archive ? " (archivé)" : "") };
    });
  donnees.portees.forEach(function (portee) {
    portee.chatons.forEach(function (chaton) {
      if (chaton.promu) return;
      animaux.push({
        id: chaton.id,
        nom: (chaton.sexe === "femelle" ? "♀ " : "♂ ")
          + (chaton.nom || "Chaton") + " (portée de " + nomChat(portee.mereId) + ")"
      });
    });
  });
  return animaux;
}

function remplirChoixComparaison() {
  document.querySelectorAll(".comparaison-poids").forEach(function (bloc) {
    const type = bloc.dataset.animal;
    const idCourant = type === "chat" ? chatAffiche : chatonAffiche;
    const select = bloc.querySelector(".choix-comparaison");
    select.innerHTML = '<option value="">Aucun</option>';
    tousLesAnimaux()
      .filter(function (a) { return a.id !== idCourant; })
      .forEach(function (a) {
        const option = document.createElement("option");
        option.value = a.id;
        option.textContent = a.nom;
        select.appendChild(option);
      });
    select.value = comparaisonCourante[type] || "";
  });
}

document.querySelectorAll(".comparaison-poids").forEach(function (bloc) {
  bloc.querySelector(".choix-comparaison").addEventListener("change", function (evenement) {
    comparaisonCourante[bloc.dataset.animal] = evenement.target.value;
    redessinerCourbePoids(bloc.dataset.animal);
  });
});


function dateNaissanceAnimal(idAnimal) {
  const chat = donnees.chats.find(function (c) { return c.id === idAnimal; });
  if (chat) return chat.dateNaissance || null;
  for (const portee of donnees.portees) {
    if (portee.chatons.some(function (c) { return c.id === idAnimal; })) {
      return portee.dateNaissance || null;
    }
  }
  return null;
}

function pointsEnAge(releves, naissance) {
  return releves
    .map(function (r) {
      return {
        temps: Math.round((new Date(r.date) - new Date(naissance)) / 86400000),
        valeur: r.grammes,
        date: r.date
      };
    })
    .filter(function (p) { return p.temps >= 0; });
}

function dessinerComparaison(canvas, series) {
  const ctx = canvas.getContext("2d");
  const largeur = canvas.width;
  const hauteur = canvas.height;
  const marge = 70;
  ctx.clearRect(0, 0, largeur, hauteur);
  const tous = series[0].points.concat(series[1].points);
  if (tous.length < 2) return;
  const temps = tous.map(function (p) { return p.temps; });
  const valeurs = tous.map(function (p) { return p.valeur; });
  const tempsMin = Math.min.apply(null, temps);
  const tempsMax = Math.max.apply(null, temps);
  let valeurMin = Math.min.apply(null, valeurs);
  let valeurMax = Math.max.apply(null, valeurs);
  const amplitude = (valeurMax - valeurMin) || 1;
  valeurMin -= amplitude * 0.1;
  valeurMax += amplitude * 0.1;
  function x(t) {
    if (tempsMax === tempsMin) return largeur / 2;
    return marge + (t - tempsMin) / (tempsMax - tempsMin) * (largeur - marge * 1.4);
  }
  function y(v) {
    return hauteur - marge - (v - valeurMin) / (valeurMax - valeurMin) * (hauteur - marge * 2);
  }
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marge, marge / 2);
  ctx.lineTo(marge, hauteur - marge);
  ctx.lineTo(largeur - marge / 2, hauteur - marge);
  ctx.stroke();
  ctx.fillStyle = "#666";
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText(formaterPoids(Math.round(valeurMax)), 2, marge / 2 + 8);
  ctx.fillText(formaterPoids(Math.max(0, Math.round(valeurMin))), 2, hauteur - marge);
  const tries = tous.slice().sort(function (a, b) { return a.temps - b.temps; });
  ctx.fillText(tries[0].temps + " j", marge, hauteur - marge + 32);
  const dernierAge = tries[tries.length - 1].temps + " j";
  ctx.fillText(dernierAge, largeur - marge / 2 - ctx.measureText(dernierAge).width, hauteur - marge + 32);
  series.forEach(function (serie) {
    if (serie.points.length === 0) return;
    ctx.strokeStyle = serie.couleur;
    ctx.lineWidth = 4;
    ctx.beginPath();
    serie.points.forEach(function (point, i) {
      const px = x(point.temps);
      const py = y(point.valeur);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = serie.couleur;
    serie.points.forEach(function (point) {
      ctx.beginPath();
      ctx.arc(x(point.temps), y(point.valeur), 7, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

function redessinerCourbePoids(typeAnimal) {
  const idAnimal = typeAnimal === "chat" ? chatAffiche : chatonAffiche;
  const idCanvas = typeAnimal === "chat" ? "courbe-poids" : "courbe-poids-chaton";
  let releves = donnees.relevesPoids
    .filter(function (r) { return r.chatId === idAnimal; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const idComparePre = comparaisonCourante[typeAnimal];
  if (!idComparePre) releves = relevesDansBilan(releves, bilanCourant[typeAnimal]);
  const canvas = document.getElementById(idCanvas);
  const points = releves.map(function (r) {
    return { temps: new Date(r.date).getTime(), valeur: r.grammes, date: r.date };
  });
  const idCompare = comparaisonCourante[typeAnimal];
  const bloc = document.querySelector('.comparaison-poids[data-animal="' + typeAnimal + '"]');
  const legende = bloc ? bloc.querySelector(".legende-comparaison") : null;
  if (idCompare) {
    let relevesCompare = donnees.relevesPoids
      .filter(function (r) { return r.chatId === idCompare; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    const naissance = dateNaissanceAnimal(idAnimal);
    const naissanceCompare = dateNaissanceAnimal(idCompare);
    const pointsAge = naissance ? pointsEnAge(releves, naissance) : [];
    const pointsCompare = naissanceCompare ? pointsEnAge(relevesCompare, naissanceCompare) : [];
    canvas.hidden = pointsAge.length + pointsCompare.length < 2;
    dessinerComparaison(canvas, [
      { points: pointsAge, couleur: "#e67e22" },
      { points: pointsCompare, couleur: "#2b7cd3" }
    ]);
    if (legende) {
      const animal = tousLesAnimaux().find(function (a) { return a.id === idCompare; });
      legende.hidden = false;
      legende.innerHTML = '<span class="agenda-point">●</span> '
        + echapperHtml(nomChat(idAnimal) || "Cet animal")
        + ' &nbsp; <span class="agenda-point agenda-point-nettoyage">●</span> '
        + echapperHtml(animal ? animal.nom : "Comparaison")
        + " — âge en jours";
    }
  } else {
    canvas.hidden = releves.length < 2;
    dessinerCourbe(canvas, points, "g", null);
    if (legende) legende.hidden = true;
  }
}
document.querySelectorAll(".filtre-bilan").forEach(function (bloc) {
  const zone = bloc.parentElement.querySelector(".bilan-poids");
  function idAnimal() {
    return bloc.dataset.animal === "chat" ? chatAffiche : chatonAffiche;
  }
  bloc.querySelectorAll("button[data-bilan]").forEach(function (bouton) {
    bouton.addEventListener("click", function () {
      genererBilan(idAnimal(), zone, Number(bouton.dataset.bilan), null, null, bloc.dataset.animal);
    });
  });
  bloc.querySelector(".bilan-perso").addEventListener("click", function () {
    genererBilan(idAnimal(), zone, null,
      bloc.querySelector(".bilan-debut").value,
      bloc.querySelector(".bilan-fin").value,
      bloc.dataset.animal);
  });
});

function relevesDuChat() {
  return donnees.relevesPoids
    .filter(function (r) { return r.chatId === chatAffiche; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
}

function afficherReleves() {
  const releves = relevesDuChat();
  const liste = document.getElementById("liste-releves");
  liste.innerHTML = "";
  document.getElementById("poids-vide").hidden = releves.length > 0;
  document.getElementById("courbe-poids").hidden = releves.length < 2;

  releves.slice().reverse().forEach(function (releve) {
    liste.appendChild(ligneRelevePoids(releves, releve, afficherReleves));
  });
  const points = releves.map(function (r) {
    return { temps: new Date(r.date).getTime(), valeur: r.grammes, date: r.date };
  });
  dessinerCourbe(document.getElementById("courbe-poids"), points, "g", null);
}

document.getElementById("bouton-enregistrer-notes").addEventListener("click", function () {
  const chat = donnees.chats.find(function (c) { return c.id === chatAffiche; });
  if (!chat) return;
  chat.notes = document.getElementById("fiche-notes").value;
  sauvegarderDonnees(donnees);
  informerDansApp("Notes enregistrées pour " + chat.nom + ".");
});

document.getElementById("bouton-retour-chats").addEventListener("click", function () {
  chatAffiche = null;
  allerEcran("ecran-chats");
});

document.getElementById("formulaire-poids").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  if (!chatAffiche) return;

  donnees.relevesPoids.push({
    id: nouvelId("poids"),
    chatId: chatAffiche,
    date: document.getElementById("champ-date-poids").value,
    grammes: Number(document.getElementById("champ-poids").value)
  });

  sauvegarderDonnees(donnees);
  document.getElementById("champ-poids").value = "";
  remplirChoixComparaison();
  afficherReleves();
});

// ===== Courbe générique (poids et températures) =====
function dessinerCourbe(canvas, points, unite, cible) {
  // points : [{ temps: millisecondes, valeur: nombre, date: "AAAA-MM-JJ" }, ...] triés
  const ctx = canvas.getContext("2d");
  const largeur = canvas.width;
  const hauteur = canvas.height;
  const marge = 60;
  ctx.clearRect(0, 0, largeur, hauteur);
  if (points.length < 2) return;

  const temps = points.map(function (p) { return p.temps; });
  const valeurs = points.map(function (p) { return p.valeur; });
  const tempsMin = Math.min.apply(null, temps);
  const tempsMax = Math.max.apply(null, temps);
  let valeurMin = Math.min.apply(null, valeurs);
  let valeurMax = Math.max.apply(null, valeurs);
  if (cible !== null && cible !== undefined) {
    valeurMin = Math.min(valeurMin, cible);
    valeurMax = Math.max(valeurMax, cible);
  }
  const amplitude = (valeurMax - valeurMin) || 1;
  valeurMin -= amplitude * 0.1;
  valeurMax += amplitude * 0.1;

  function x(t) {
    if (tempsMax === tempsMin) return largeur / 2;
    return marge + (t - tempsMin) / (tempsMax - tempsMin) * (largeur - marge * 2);
  }
  function y(v) {
    return hauteur - marge - (v - valeurMin) / (valeurMax - valeurMin) * (hauteur - marge * 2);
  }

  // Axes
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marge, marge / 2);
  ctx.lineTo(marge, hauteur - marge);
  ctx.lineTo(largeur - marge / 2, hauteur - marge);
  ctx.stroke();

  // Étiquettes
  ctx.fillStyle = "#666";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText(Math.round(valeurMax * 10) / 10 + " " + unite, 4, marge / 2 + 8);
  ctx.fillText(Math.round(valeurMin * 10) / 10 + " " + unite, 4, hauteur - marge);
  ctx.fillText(formaterDate(points[0].date), marge, hauteur - marge + 32);
  const derniereDate = formaterDate(points[points.length - 1].date);
  ctx.fillText(derniereDate, largeur - marge - ctx.measureText(derniereDate).width, hauteur - marge + 32);

  // Ligne de cible en pointillés, si elle existe
  if (cible !== null && cible !== undefined) {
    ctx.strokeStyle = "#2e9e5b";
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(marge, y(cible));
    ctx.lineTo(largeur - marge / 2, y(cible));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // La courbe
  ctx.strokeStyle = "#e67e22";
  ctx.lineWidth = 4;
  ctx.beginPath();
  points.forEach(function (point, i) {
    const px = x(point.temps);
    const py = y(point.valeur);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();

  // Les points
  ctx.fillStyle = "#e67e22";
  points.forEach(function (point) {
    ctx.beginPath();
    ctx.arc(x(point.temps), y(point.valeur), 7, 0, Math.PI * 2);
    ctx.fill();
  });
}


function dessinerCourbesPiece(canvas, pointsTemp, cibleTemp, pointsHygro, cibleHygro) {
  const ctx = canvas.getContext("2d");
  const largeur = canvas.width;
  const hauteur = canvas.height;
  const marge = 60;
  ctx.clearRect(0, 0, largeur, hauteur);
  const tous = pointsTemp.concat(pointsHygro);
  if (tous.length < 2) return;
  const temps = tous.map(function (p) { return p.temps; });
  const tempsMin = Math.min.apply(null, temps);
  const tempsMax = Math.max.apply(null, temps);
  function x(t) {
    if (tempsMax === tempsMin) return largeur / 2;
    return marge + (t - tempsMin) / (tempsMax - tempsMin) * (largeur - marge * 2);
  }
  function echelle(points, cible) {
    const valeurs = points.map(function (p) { return p.valeur; });
    let min = Math.min.apply(null, valeurs);
    let max = Math.max.apply(null, valeurs);
    if (cible !== null && cible !== undefined) {
      min = Math.min(min, cible);
      max = Math.max(max, cible);
    }
    const amplitude = (max - min) || 1;
    min -= amplitude * 0.1;
    max += amplitude * 0.1;
    const y = function (v) {
      return hauteur - marge - (v - min) / (max - min) * (hauteur - marge * 2);
    };
    y.min = min;
    y.max = max;
    return y;
  }
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marge, marge / 2);
  ctx.lineTo(marge, hauteur - marge);
  ctx.lineTo(largeur - marge / 2, hauteur - marge);
  ctx.stroke();
  const tries = tous.slice().sort(function (a, b) { return a.temps - b.temps; });
  ctx.fillStyle = "#666";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText(formaterDate(tries[0].date), marge, hauteur - marge + 32);
  const derniereDate = formaterDate(tries[tries.length - 1].date);
  ctx.fillText(derniereDate, largeur - marge - ctx.measureText(derniereDate).width, hauteur - marge + 32);
  function tracer(points, cible, couleur, cote, unite) {
    if (points.length === 0) return;
    const y = echelle(points, cible);
    ctx.fillStyle = couleur;
    ctx.font = "bold 20px system-ui, sans-serif";
    const etiquetteMax = Math.round(y.max * 10) / 10 + " " + unite;
    const etiquetteMin = Math.round(y.min * 10) / 10 + " " + unite;
    if (cote === "gauche") {
      ctx.fillText(etiquetteMax, 2, marge / 2 + 8);
      ctx.fillText(etiquetteMin, 2, hauteur - marge);
    } else {
      ctx.fillText(etiquetteMax, largeur - ctx.measureText(etiquetteMax).width - 2, marge / 2 + 8);
      ctx.fillText(etiquetteMin, largeur - ctx.measureText(etiquetteMin).width - 2, hauteur - marge);
    }
    if (cible !== null && cible !== undefined) {
      ctx.strokeStyle = couleur;
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(marge, y(cible));
      ctx.lineTo(largeur - marge / 2, y(cible));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = couleur;
    ctx.lineWidth = 4;
    ctx.beginPath();
    points.forEach(function (point, i) {
      const px = x(point.temps);
      const py = y(point.valeur);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = couleur;
    points.forEach(function (point) {
      ctx.beginPath();
      ctx.arc(x(point.temps), y(point.valeur), 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  tracer(pointsTemp, cibleTemp, "#e67e22", "gauche", "°C");
  tracer(pointsHygro, cibleHygro, "#2b7cd3", "droite", "%");
}

// ===== Pièces : liste et formulaire =====
const formulairePiece = document.getElementById("formulaire-piece");

function afficherPieces() {
  const liste = document.getElementById("liste-pieces");
  const messageVide = document.getElementById("pieces-vide");
  const recherchePieces = (document.getElementById("recherche-pieces").value || "").toLowerCase();
  liste.innerHTML = "";
  messageVide.hidden = donnees.pieces.length > 0;

  donnees.pieces.filter(function (piece) {
    return !recherchePieces || (piece.nom + " " + piece.usage).toLowerCase().includes(recherchePieces);
  }).forEach(function (piece) {
    const li = document.createElement("li");

    const texte = document.createElement("button");
    texte.className = "nom-piece";
    texte.textContent = piece.nom + " — " + piece.usage
      + (piece.temperatureCible ? " — cible " + piece.temperatureCible + " °C" : "");
    texte.addEventListener("click", function () {
      ouvrirFichePiece(piece.id);
    });
    li.appendChild(texte);

    const boutonModifier = document.createElement("button");
    boutonModifier.textContent = "Modifier";
    boutonModifier.addEventListener("click", function () {
      commencerModificationPiece(piece);
    });
    li.appendChild(boutonModifier);

    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      confirmerDansApp("Supprimer", "Supprimer la pièce " + piece.nom + " ?", "Supprimer", function () {
        donnees.pieces = donnees.pieces.filter(function (p) { return p.id !== piece.id; });
        // Nettoyer aussi ses relevés et tâches, pour ne pas laisser d'orphelins
        donnees.relevesTemperature = donnees.relevesTemperature.filter(function (r) { return r.pieceId !== piece.id; });
        donnees.tachesNettoyage = donnees.tachesNettoyage.filter(function (t) { return t.pieceId !== piece.id; });
        sauvegarderDonnees(donnees);
        afficherPieces();
      });
    });
    li.appendChild(boutonSupprimer);

    liste.appendChild(li);
  });
}

formulairePiece.addEventListener("submit", function (evenement) {
  evenement.preventDefault();

  const temperature = document.getElementById("champ-piece-temperature").value;
  const valeurs = {
    nom: document.getElementById("champ-piece-nom").value.trim(),
    usage: document.getElementById("champ-piece-usage").value,
    temperatureCible: temperature === "" ? null : Number(temperature),
    hygrometrieCible: document.getElementById("champ-piece-hygrometrie").value === ""
      ? null : Number(document.getElementById("champ-piece-hygrometrie").value),
    notes: document.getElementById("champ-piece-notes").value
  };

  if (pieceEnModification) {
    const piece = donnees.pieces.find(function (p) { return p.id === pieceEnModification; });
    Object.assign(piece, valeurs);
  } else {
    valeurs.id = nouvelId("piece");
    donnees.pieces.push(valeurs);
  }

  sauvegarderDonnees(donnees);
  afficherPieces();
  reinitialiserFormulairePiece();
});

function reinitialiserFormulairePiece() {
  formulairePiece.reset();
  formulairePiece.hidden = true;
  pieceEnModification = null;
  document.getElementById("titre-formulaire-piece").textContent = "Ajouter une pièce";
  document.getElementById("bouton-valider-piece").textContent = "Ajouter";
  document.getElementById("bouton-annuler-piece").hidden = true;
}

function commencerModificationPiece(piece) {
  pieceEnModification = piece.id;
  document.getElementById("champ-piece-nom").value = piece.nom;
  document.getElementById("champ-piece-usage").value = piece.usage;
  document.getElementById("champ-piece-temperature").value = piece.temperatureCible ?? "";
  document.getElementById("champ-piece-hygrometrie").value = piece.hygrometrieCible ?? "";
  document.getElementById("champ-piece-notes").value = piece.notes || "";
  document.getElementById("titre-formulaire-piece").textContent = "Modifier " + piece.nom;
  document.getElementById("bouton-valider-piece").textContent = "Enregistrer";
  document.getElementById("bouton-annuler-piece").hidden = false;
  formulairePiece.hidden = false;
  formulairePiece.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

document.getElementById("bouton-annuler-piece").addEventListener("click", reinitialiserFormulairePiece);

// ===== Fiche pièce et relevés de température =====
function ouvrirFichePiece(id) {
  const piece = donnees.pieces.find(function (p) { return p.id === id; });
  if (!piece) return;
  pieceAffichee = id;

  document.getElementById("fiche-piece-nom").textContent = piece.nom;
  const details = document.getElementById("fiche-piece-details");
  details.innerHTML = "";
  const lignes = [
    ["Usage", piece.usage],
    ["Température cible", piece.temperatureCible ? piece.temperatureCible + " °C" : "non définie"],
    ["Hygrométrie cible", piece.hygrometrieCible ? piece.hygrometrieCible + " %" : "non définie"],
    ["Notes", piece.notes || "—"]
  ];
  lignes.forEach(function (ligne) {
    const dt = document.createElement("dt");
    dt.textContent = ligne[0];
    const dd = document.createElement("dd");
    dd.textContent = ligne[1];
    details.appendChild(dt);
    details.appendChild(dd);
  });

  const maintenant = new Date();
  document.getElementById("champ-date-temperature").value = maintenant.toISOString().slice(0, 10);
  document.getElementById("champ-heure-temperature").value =
    String(maintenant.getHours()).padStart(2, "0") + ":" + String(maintenant.getMinutes()).padStart(2, "0");

  afficherTemperatures();
  afficherHygrometries();
  afficherNettoyage();

  allerEcran("ecran-fiche-piece");
}

document.getElementById("bouton-retour-pieces").addEventListener("click", function () {
  pieceAffichee = null;
  allerEcran("ecran-pieces");
});

document.getElementById("formulaire-temperature").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  if (!pieceAffichee) return;

  donnees.relevesTemperature.push({
    id: nouvelId("temp"),
    pieceId: pieceAffichee,
    date: document.getElementById("champ-date-temperature").value,
    heure: document.getElementById("champ-heure-temperature").value,
    valeur: Number(document.getElementById("champ-temperature").value)
  });

  const hygrometrie = document.getElementById("champ-hygrometrie").value;
  if (hygrometrie !== "") {
    donnees.relevesHygrometrie.push({
      id: nouvelId("hygro"),
      pieceId: pieceAffichee,
      date: document.getElementById("champ-date-temperature").value,
      heure: document.getElementById("champ-heure-temperature").value,
      valeur: Number(hygrometrie)
    });
  }
  sauvegarderDonnees(donnees);
  document.getElementById("champ-temperature").value = "";
  document.getElementById("champ-hygrometrie").value = "";
  afficherTemperatures();
  afficherHygrometries();
});

let periodeReleves = { type: "7", debut: "", fin: "" };

function dansPeriode(date) {
  if (periodeReleves.type === "tout") return true;
  if (periodeReleves.type === "perso") {
    if (periodeReleves.debut && date < periodeReleves.debut) return false;
    if (periodeReleves.fin && date > periodeReleves.fin) return false;
    return true;
  }
  const limite = new Date();
  limite.setDate(limite.getDate() - Number(periodeReleves.type));
  return date >= limite.toISOString().slice(0, 10);
}

document.querySelectorAll(".filtre-periode button").forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    periodeReleves.type = bouton.dataset.periode;
    document.querySelectorAll(".filtre-periode button").forEach(function (b) {
      b.classList.toggle("periode-actif", b === bouton);
    });
    afficherTemperatures();
  });
});
["periode-debut", "periode-fin"].forEach(function (id) {
  document.getElementById(id).addEventListener("change", function () {
    periodeReleves.type = "perso";
    periodeReleves.debut = document.getElementById("periode-debut").value;
    periodeReleves.fin = document.getElementById("periode-fin").value;
    document.querySelectorAll(".filtre-periode button").forEach(function (b) {
      b.classList.remove("periode-actif");
    });
    afficherTemperatures();
  });
});

function afficherTemperatures() {
  const releves = donnees.relevesTemperature
    .filter(function (r) { return r.pieceId === pieceAffichee && dansPeriode(r.date); })
    .sort(function (a, b) {
      const cleA = a.date + " " + a.heure;
      const cleB = b.date + " " + b.heure;
      return cleA < cleB ? -1 : 1;
    });

  const liste = document.getElementById("liste-temperatures");
  liste.innerHTML = "";
  document.getElementById("temperature-vide").hidden = releves.length > 0;
  document.getElementById("courbe-temperature").hidden = releves.length < 2;

  releves.slice().reverse().forEach(function (releve) {
    const li = document.createElement("li");
    const texte = document.createElement("span");
    const hygro = donnees.relevesHygrometrie.find(function (r) {
      return r.pieceId === pieceAffichee && r.date === releve.date && r.heure === releve.heure;
    });
    texte.textContent = formaterDate(releve.date) + " " + releve.heure + " — " + releve.valeur + " °C"
      + (hygro ? " — " + hygro.valeur + "%" : "");
    li.appendChild(texte);

    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      donnees.relevesTemperature = donnees.relevesTemperature.filter(function (r) { return r.id !== releve.id; });
      donnees.relevesHygrometrie = donnees.relevesHygrometrie.filter(function (r) {
        return !(r.pieceId === pieceAffichee && r.date === releve.date && r.heure === releve.heure);
      });
      sauvegarderDonnees(donnees);
      afficherTemperatures();
      afficherHygrometries();
    });
    li.appendChild(boutonSupprimer);
    liste.appendChild(li);
  });

  const piece = donnees.pieces.find(function (p) { return p.id === pieceAffichee; });
  const points = releves.map(function (r) {
    return { temps: new Date(r.date + "T" + r.heure).getTime(), valeur: r.valeur, date: r.date };
  });
  const pointsHygro = donnees.relevesHygrometrie
    .filter(function (r) { return r.pieceId === pieceAffichee && dansPeriode(r.date); })
    .sort(function (a, b) { return (a.date + a.heure) < (b.date + b.heure) ? -1 : 1; })
    .map(function (r) {
      return { temps: new Date(r.date + "T" + r.heure).getTime(), valeur: r.valeur, date: r.date };
    });
  dessinerCourbesPiece(
    document.getElementById("courbe-temperature"),
    points,
    piece ? piece.temperatureCible : null,
    pointsHygro,
    piece ? piece.hygrometrieCible : null
  );
}



function afficherHygrometries() {
  afficherTemperatures();
}

// ===== Portées et chatons =====
const formulairePortee = document.getElementById("formulaire-portee");

function remplirSelectMeres() {
  const select = document.getElementById("champ-portee-mere");
  const valeurActuelle = select.value;
  select.innerHTML = "";

  const femelles = donnees.chats.filter(function (c) { return c.sexe === "femelle"; });
  if (femelles.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Ajoute d'abord une chatte dans l'onglet Chats";
    select.appendChild(option);
    return;
  }

  femelles.forEach(function (chatte) {
    const option = document.createElement("option");
    option.value = chatte.id;
    option.textContent = chatte.nom + " (" + chatte.statut + ")";
    select.appendChild(option);
  });
  if (valeurActuelle) select.value = valeurActuelle;
}

function remplirSelectPeres() {
  const select = document.getElementById("champ-portee-pere-choix");
  const valeurActuelle = select.value;
  select.innerHTML = "";
  const aucun = document.createElement("option");
  aucun.value = "";
  aucun.textContent = "Non renseigné";
  select.appendChild(aucun);
  donnees.chats
    .filter(function (c) { return c.sexe === "male" && c.statut === "reproducteur"; })
    .forEach(function (chat) {
      const option = document.createElement("option");
      option.value = chat.id;
      option.textContent = chat.nom + " (élevage)";
      select.appendChild(option);
    });
  const autre = document.createElement("option");
  autre.value = "autre";
  autre.textContent = "Autre (saisie manuelle)";
  select.appendChild(autre);
  if (valeurActuelle) select.value = valeurActuelle;
  document.getElementById("pere-autre").hidden = select.value !== "autre";
}

document.getElementById("champ-portee-pere-choix").addEventListener("change", function (evenement) {
  document.getElementById("pere-autre").hidden = evenement.target.value !== "autre";
});

formulairePortee.addEventListener("submit", function (evenement) {
  evenement.preventDefault();

  const choixPere = document.getElementById("champ-portee-pere-choix").value;
  const pereElevage = choixPere && choixPere !== "autre"
    ? donnees.chats.find(function (c) { return c.id === choixPere; }) : null;
  const valeurs = {
    numero: document.getElementById("champ-portee-numero").value.trim(),
    mereId: document.getElementById("champ-portee-mere").value,
    pereId: pereElevage ? pereElevage.id : null,
    pereNom: pereElevage ? pereElevage.nom
      : document.getElementById("champ-portee-pere").value.trim(),
    pereElevage: pereElevage ? ""
      : document.getElementById("champ-portee-pere-elevage").value.trim(),
    dateNaissance: document.getElementById("champ-portee-naissance").value
  };
  if (!valeurs.mereId) {
    informerDansApp("Choisis une mère parmi tes chattes.");
    return;
  }

  if (porteeEnModification) {
    const portee = donnees.portees.find(function (p) { return p.id === porteeEnModification; });
    Object.assign(portee, valeurs);
  } else {
    valeurs.id = nouvelId("portee");
    valeurs.chatons = [];
    donnees.portees.push(valeurs);
  }

  sauvegarderDonnees(donnees);
  afficherPortees();
  reinitialiserFormulairePortee();
});

function reinitialiserFormulairePortee() {
  formulairePortee.reset();
  formulairePortee.hidden = true;
  remplirSelectMeres();
  porteeEnModification = null;
  document.getElementById("titre-formulaire-portee").textContent = "Déclarer une portée";
  document.getElementById("bouton-valider-portee").textContent = "Déclarer la portée";
  document.getElementById("bouton-annuler-portee").hidden = true;
}

const porteesOuvertes = new Set();

function afficherPortees() {
  const conteneur = document.getElementById("liste-portees");
  const recherchePortees = (document.getElementById("recherche-portees").value || "").toLowerCase();
  conteneur.innerHTML = "";
  document.getElementById("portees-vide").hidden = donnees.portees.length > 0;

  const porteesTriees = donnees.portees.slice().sort(function (a, b) {
    return a.dateNaissance < b.dateNaissance ? 1 : -1;
  });

  porteesTriees.filter(function (portee) {
    if (!recherchePortees) return true;
    const texte = (portee.numero || "") + " " + nomChat(portee.mereId) + " " + (portee.pereNom || "") + " "
      + portee.chatons.map(function (c) { return c.nom || ""; }).join(" ");
    return texte.toLowerCase().includes(recherchePortees);
  }).forEach(function (portee) {
    const carte = document.createElement("div");
    carte.className = "carte-portee";

    const titre = document.createElement("button");
    titre.className = "titre-portee";
    titre.textContent = (portee.numero ? "Portée " + portee.numero + " — " : "Portée de ")
      + nomChat(portee.mereId)
      + " — née le " + formaterDate(portee.dateNaissance)
      + " (" + calculerAge(portee.dateNaissance) + ") "
      + (porteesOuvertes.has(portee.id) ? "▾" : "▸");
    if (porteesOuvertes.has(portee.id)) carte.classList.add("ouverte");
    carte.appendChild(titre);
    const corps = document.createElement("div");
    corps.className = "corps-portee";
    carte.appendChild(corps);
    titre.addEventListener("click", function () {
      const ouvert = carte.classList.toggle("ouverte");
      if (ouvert) porteesOuvertes.add(portee.id);
      else porteesOuvertes.delete(portee.id);
      titre.textContent = titre.textContent.replace(ouvert ? "▸" : "▾", ouvert ? "▾" : "▸");
    });

    if (portee.pereNom) {
      const pere = document.createElement("p");
      pere.textContent = "Père : " + portee.pereNom
        + (portee.pereElevage ? " (" + portee.pereElevage + ")" : "");
      corps.appendChild(pere);
    }

    const listeChatons = document.createElement("ul");
    if (portee.chatons.length === 0) {
      const li = document.createElement("li");
      li.textContent = "Aucun chaton enregistré.";
      listeChatons.appendChild(li);
    }
    portee.chatons.forEach(function (chaton, index) {
      const li = document.createElement("li");
      const libelles = { libre: "libre", reserve: "réservé", garde: "gardé par l'élevage", vendu: "vendu" };
      if (chaton.promu) li.className = "statut-promu";
      li.className = "statut-" + chaton.statut;
      const texte = document.createElement("button");
      texte.className = "nom-chaton";
      texte.addEventListener("click", function () {
        ouvrirFicheChaton(portee.id, chaton.id);
      });
      texte.textContent = (chaton.nom || "Chaton " + (index + 1))
        + " — " + (chaton.sexe === "femelle" ? "♀ femelle" : "♂ mâle")
        + (chaton.robe ? ", " + chaton.robe : "")
        + (chaton.collier ? ", collier " + chaton.collier : "") + " — ";
      const pastille = document.createElement("span");
      pastille.className = "pastille pastille-" + chaton.statut;
      pastille.textContent = chaton.promu ? "promu" : libelles[chaton.statut];
      texte.appendChild(pastille);
      li.appendChild(texte);

      const boutonStatut = document.createElement("button");
      boutonStatut.textContent = "Statut";
      if (chaton.promu) boutonStatut.disabled = true;
      boutonStatut.addEventListener("click", function () {
        const ordre = ["libre", "reserve", "vendu", "garde"];
        const suivant = (ordre.indexOf(chaton.statut) + 1) % ordre.length;
        chaton.statut = ordre[suivant];
        sauvegarderDonnees(donnees);
        if (chaton.statut === "vendu") {
          ajouterMouvementRegistre({
            date: new Date().toISOString().slice(0, 10),
            sens: "sortie", motif: "vente",
            animalId: chaton.id,
            nom: chaton.nom || "Chaton",
            sexe: chaton.sexe, robe: chaton.robe || "", race: raceElevage(),
            puce: chaton.puce || "", naissance: portee.dateNaissance,
            sterilise: "non", tiers: "", adresse: "", notes: ""
          });
        }
        afficherPortees();
        remplirSelectChatsRdv();
      });
      li.appendChild(boutonStatut);

      const boutonSupprimer = document.createElement("button");
      boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
      boutonSupprimer.addEventListener("click", function () {
        confirmerDansApp("Retirer", "Retirer ce chaton de la portée ?", "Retirer", function () {
          portee.chatons.splice(index, 1);
          sauvegarderDonnees(donnees);
          afficherPortees();
        });
      });
      li.appendChild(boutonSupprimer);

      listeChatons.appendChild(li);
    });
    corps.appendChild(listeChatons);

    // Mini-formulaire d'ajout de chaton, propre à cette portée
    const boutonAjouterChaton = document.createElement("button");
    boutonAjouterChaton.className = "bouton-ajouter-chaton";
    boutonAjouterChaton.textContent = "+ Ajouter un chaton";
    corps.appendChild(boutonAjouterChaton);
    const formChaton = document.createElement("form");
    formChaton.hidden = true;
    boutonAjouterChaton.addEventListener("click", function () {
      formChaton.hidden = !formChaton.hidden;
      if (!formChaton.hidden) formChaton.querySelector(".chaton-nom").focus();
    });
    formChaton.innerHTML =
      '<input type="text" placeholder="Nom (optionnel)" class="chaton-nom"> ' +
      '<select class="chaton-sexe"><option value="femelle">Femelle</option><option value="male">Mâle</option></select> ' +
      '<input type="text" placeholder="Robe" class="chaton-robe"> ' +
      '<label class="chaton-collier-case"><input type="checkbox" class="chaton-collier-actif"> Chatons de même couleur</label> ' +
      '<label class="chaton-collier-label" hidden>Couleur du collier : ' +
      '<input type="text" placeholder="ex : rouge" class="chaton-collier"></label> ' +
      '<button type="submit">Ajouter le chaton</button>';
    formChaton.querySelector(".chaton-collier-actif").addEventListener("change", function (evenement) {
      formChaton.querySelector(".chaton-collier-label").hidden = !evenement.target.checked;
    });
    formChaton.addEventListener("submit", function (evenement) {
      evenement.preventDefault();
      const nouveauChaton = {
        id: nouvelId("chaton"),
        nom: formChaton.querySelector(".chaton-nom").value.trim(),
        sexe: formChaton.querySelector(".chaton-sexe").value,
        robe: formChaton.querySelector(".chaton-robe").value.trim(),
        collier: formChaton.querySelector(".chaton-collier-actif").checked
          ? formChaton.querySelector(".chaton-collier").value.trim() : "",
        statut: "libre"
      };
      portee.chatons.push(nouveauChaton);
      sauvegarderDonnees(donnees);
      const mere = donnees.chats.find(function (c) { return c.id === portee.mereId; });
      const pere = portee.pereId
        ? donnees.chats.find(function (c) { return c.id === portee.pereId; }) : null;
      ajouterMouvementRegistre({
        date: portee.dateNaissance,
        sens: "entree", motif: "naissance",
        animalId: nouveauChaton.id,
        nom: nouveauChaton.nom || "Chaton",
        sexe: nouveauChaton.sexe, robe: nouveauChaton.robe, race: raceElevage(),
        puce: "", naissance: portee.dateNaissance, sterilise: "non",
        mereNom: mere ? mere.nom : nomChat(portee.mereId),
        merePuce: mere ? (mere.puce || "") : "",
        pereNom: pere ? pere.nom
          : (portee.pereNom ? portee.pereNom
            + (portee.pereElevage ? " (" + portee.pereElevage + ")" : "") : ""),
        tiers: "Né à l'élevage, portée de " + nomChat(portee.mereId),
        adresse: "", notes: ""
      });
      afficherPortees();
    });
    corps.appendChild(formChaton);

    const actions = document.createElement("p");
    const boutonModifier = document.createElement("button");
    boutonModifier.textContent = "Modifier la portée";
    boutonModifier.addEventListener("click", function () {
      porteeEnModification = portee.id;
      remplirSelectMeres();
      remplirSelectPeres();
      document.getElementById("champ-portee-numero").value = portee.numero || "";
      document.getElementById("champ-portee-mere").value = portee.mereId;
      document.getElementById("champ-portee-pere-choix").value =
        portee.pereId || (portee.pereNom ? "autre" : "");
      document.getElementById("pere-autre").hidden =
        document.getElementById("champ-portee-pere-choix").value !== "autre";
      document.getElementById("champ-portee-pere").value = portee.pereId ? "" : (portee.pereNom || "");
      document.getElementById("champ-portee-pere-elevage").value = portee.pereElevage || "";
      document.getElementById("champ-portee-naissance").value = portee.dateNaissance;
      document.getElementById("titre-formulaire-portee").textContent = "Modifier la portée";
      document.getElementById("bouton-valider-portee").textContent = "Enregistrer";
      document.getElementById("bouton-annuler-portee").hidden = false;
      formulairePortee.hidden = false;
      formulairePortee.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    actions.appendChild(boutonModifier);

    const boutonSupprimerPortee = document.createElement("button");
    boutonSupprimerPortee.textContent = "Supprimer la portée";
    boutonSupprimerPortee.addEventListener("click", function () {
      confirmerDansApp("Supprimer", "Supprimer cette portée et ses chatons ?", "Supprimer", function () {
        donnees.portees = donnees.portees.filter(function (p) { return p.id !== portee.id; });
        sauvegarderDonnees(donnees);
        afficherPortees();
      });
    });
    actions.appendChild(boutonSupprimerPortee);
    corps.appendChild(actions);

    conteneur.appendChild(carte);
  });
}

// ===== Calendrier et plannification =====

function remplirSelectChatsRdv() {
  const select = document.getElementById("champ-rdv-chat");
  const valeurActuelle = select.value;
  select.innerHTML = "";

  const optionTous = document.createElement("option");
  optionTous.value = "";
  optionTous.textContent = "Tous les chats";
  select.appendChild(optionTous);

  const groupeChats = document.createElement("optgroup");
  groupeChats.label = "Chats";
  chatsActifs().forEach(function (chat) {
    const option = document.createElement("option");
    option.value = chat.id;
    option.textContent = chat.nom;
    groupeChats.appendChild(option);
  });
  select.appendChild(groupeChats);

  // Chatons encore à l'élevage : libres ou gardés, pas les réservés
  const groupeChatons = document.createElement("optgroup");
  groupeChatons.label = "Chatons";
  donnees.portees.forEach(function (portee) {
    portee.chatons
      .filter(function (chaton) { return chaton.statut !== "reserve" && chaton.statut !== "vendu" && !chaton.promu; })
      .forEach(function (chaton) {
        const option = document.createElement("option");
        option.value = chaton.id;
        option.textContent = (chaton.nom || "Chaton") + " (portée de " + nomChat(portee.mereId) + ")";
        groupeChatons.appendChild(option);
      });
  });
  if (groupeChatons.children.length > 0) select.appendChild(groupeChatons);
  select.value = valeurActuelle;
}

document.getElementById("formulaire-rendez-vous").addEventListener("submit", function (evenement) {
  evenement.preventDefault();

  donnees.rendezVous.push({
    id: nouvelId("rdv"),
    chatId: document.getElementById("champ-rdv-chat").value || null,
    type: document.getElementById("champ-rdv-type").value,
    date: document.getElementById("champ-rdv-date").value,
    motif: document.getElementById("champ-rdv-motif").value.trim(),
    fait: false
  });

  sauvegarderDonnees(donnees);
  evenement.target.reset();
  evenement.target.hidden = true;
  remplirSelectChatsRdv();
  afficherCalendrier();
});


// ===== Session 33 : agenda mensuel =====
let moisAffiche = new Date();
let jourFiltre = null;

function nettoyageDusLe(date) {
  return donnees.tachesNettoyage.filter(function (t) {
    if (!t.derniereFois) return false;
    const prochaine = new Date(t.derniereFois + "T00:00:00");
    prochaine.setDate(prochaine.getDate() + t.frequenceJours);
    return prochaine.toISOString().slice(0, 10) === date;
  });
}
moisAffiche.setDate(1);

// Glissement horizontal sur l'agenda : vers la gauche, mois suivant ;
// vers la droite, mois précédent. Le défilement vertical reste normal,
// et le clic qui suit un glissement ne sélectionne pas de jour.
let debutGlissement = null;
let glissementFait = false;
const zoneAgenda = document.getElementById("agenda-mois");
zoneAgenda.addEventListener("pointerdown", function (evenement) {
  debutGlissement = { x: evenement.clientX, y: evenement.clientY };
  glissementFait = false;
});
zoneAgenda.addEventListener("pointerup", function (evenement) {
  if (!debutGlissement) return;
  const dx = evenement.clientX - debutGlissement.x;
  const dy = evenement.clientY - debutGlissement.y;
  debutGlissement = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    glissementFait = true;
    moisAffiche.setMonth(moisAffiche.getMonth() + (dx < 0 ? 1 : -1));
    afficherAgenda();
    const grille = zoneAgenda.querySelector(".agenda-grille");
    if (grille) {
      grille.classList.add(dx < 0 ? "agenda-glisse-gauche" : "agenda-glisse-droite");
    }
  }
});
zoneAgenda.addEventListener("pointercancel", function () {
  debutGlissement = null;
});
zoneAgenda.addEventListener("click", function (evenement) {
  if (glissementFait) {
    evenement.preventDefault();
    evenement.stopPropagation();
    glissementFait = false;
  }
}, true);

function afficherAgenda() {
  const zone = document.getElementById("agenda-mois");
  zone.innerHTML = "";
  const annee = moisAffiche.getFullYear();
  const mois = moisAffiche.getMonth();
  const aujourdHui = new Date().toISOString().slice(0, 10);

  const entete = document.createElement("div");
  entete.className = "agenda-entete";
  const precedent = document.createElement("button");
  precedent.textContent = "‹";
  precedent.addEventListener("click", function () {
    moisAffiche.setMonth(moisAffiche.getMonth() - 1);
    afficherAgenda();
  });
  const titre = document.createElement("h3");
  titre.textContent = moisAffiche.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const suivant = document.createElement("button");
  suivant.textContent = "›";
  suivant.addEventListener("click", function () {
    moisAffiche.setMonth(moisAffiche.getMonth() + 1);
    afficherAgenda();
  });
  entete.appendChild(precedent);
  entete.appendChild(titre);
  entete.appendChild(suivant);
  zone.appendChild(entete);

  const grille = document.createElement("div");
  grille.className = "agenda-grille";
  ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].forEach(function (jour) {
    const cellule = document.createElement("div");
    cellule.className = "agenda-jour-semaine";
    cellule.textContent = jour;
    grille.appendChild(cellule);
  });

  const premierJour = new Date(annee, mois, 1);
  const decalage = (premierJour.getDay() + 6) % 7;
  const nbJours = new Date(annee, mois + 1, 0).getDate();
  for (let i = 0; i < decalage; i++) {
    grille.appendChild(document.createElement("div"));
  }
  for (let jour = 1; jour <= nbJours; jour++) {
    const date = annee + "-" + String(mois + 1).padStart(2, "0") + "-" + String(jour).padStart(2, "0");
    const cellule = document.createElement("button");
    cellule.className = "agenda-jour";
    if (date === aujourdHui) cellule.classList.add("agenda-aujourdhui");
    if (date === jourFiltre) cellule.classList.add("agenda-selectionne");
    const numero = document.createElement("span");
    numero.textContent = jour;
    cellule.appendChild(numero);
    const soins = donnees.rendezVous.filter(function (r) { return r.date === date; });
    if (soins.length > 0) {
      const point = document.createElement("span");
      point.className = "agenda-point" + (soins.some(function (r) { return !r.fait && date < aujourdHui; }) ? " agenda-point-retard" : "");
      point.textContent = soins.length > 1 ? soins.length : "●";
      cellule.appendChild(point);
    }
    if (nettoyageDusLe(date).length > 0) {
      const pointNettoyage = document.createElement("span");
      pointNettoyage.className = "agenda-point agenda-point-nettoyage";
      pointNettoyage.textContent = "●";
      cellule.appendChild(pointNettoyage);
    }
    cellule.addEventListener("click", function () {
      jourFiltre = date;
      document.getElementById("champ-rdv-date").value = date;
      afficherCalendrier();
    });
    grille.appendChild(cellule);
  }
  zone.appendChild(grille);
  const legende = document.createElement("p");
  legende.className = "agenda-legende";
  legende.textContent = "● soin   ● en retard   ● nettoyage";
  legende.innerHTML = '<span class="agenda-point">●</span> soin &nbsp; <span class="agenda-point agenda-point-retard">●</span> en retard &nbsp; <span class="agenda-point agenda-point-nettoyage">●</span> nettoyage';
  zone.appendChild(legende);
}

function afficherCalendrier() {
  afficherAgenda();
  const liste = document.getElementById("liste-rendez-vous");
  liste.innerHTML = "";
  document.getElementById("calendrier-vide").hidden = donnees.rendezVous.length > 0;

  const aujourdHui = new Date().toISOString().slice(0, 10);

  const bandeau = document.getElementById("filtre-jour");
  bandeau.hidden = !jourFiltre;
  if (jourFiltre) {
    document.getElementById("filtre-jour-texte").textContent =
      "Tâches du " + formaterDate(jourFiltre);
  }
  const source = jourFiltre
    ? donnees.rendezVous.filter(function (r) { return r.date === jourFiltre; })
    : donnees.rendezVous;
  if (jourFiltre) {
    nettoyageDusLe(jourFiltre).forEach(function (tache) {
      const piece = donnees.pieces.find(function (p) { return p.id === tache.pieceId; });
      const li = document.createElement("li");
      li.className = "ligne-nettoyage";
      const texte = document.createElement("span");
      texte.textContent = "🧹 Nettoyage — " + tache.libelle
        + (piece ? " (" + piece.nom + ")" : "");
      li.appendChild(texte);
      const boutonFait = document.createElement("button");
      boutonFait.textContent = "Fait aujourd'hui";
      boutonFait.addEventListener("click", function () {
        tache.derniereFois = new Date().toISOString().slice(0, 10);
        sauvegarderDonnees(donnees);
        afficherCalendrier();
        afficherTableauBord();
      });
      li.appendChild(boutonFait);
      liste.appendChild(li);
    });
  }
  const tries = source.slice().sort(function (a, b) {
    // Les non-faits d'abord, puis par date croissante
    if (a.fait !== b.fait) return a.fait ? 1 : -1;
    return a.date < b.date ? -1 : 1;
  });

  tries.forEach(function (rdv) {
    const li = document.createElement("li");
    if (rdv.fait) li.className = "fait";
    else if (rdv.date < aujourdHui) li.className = "retard";
    else if (rdv.date === aujourdHui) li.className = "aujourdhui";

    const texte = document.createElement("span");
    texte.textContent = formaterDate(rdv.date) + " — " + rdv.type
      + " — " + (rdv.chatId ? nomChat(rdv.chatId) : "tous les chats")
      + (rdv.motif ? " (" + rdv.motif + ")" : "")
      + (!rdv.fait && rdv.date < aujourdHui ? " — EN RETARD" : "")
      + (!rdv.fait && rdv.date === aujourdHui ? " — aujourd'hui" : "");
    li.appendChild(texte);

    const boutonFait = document.createElement("button");
    boutonFait.textContent = rdv.fait ? "À refaire" : "Fait";
    boutonFait.addEventListener("click", function () {
      rdv.fait = !rdv.fait;
      sauvegarderDonnees(donnees);
      if (rdv.fait) {
        const typesSanitaire = {
          "Vaccin": "vaccin", "Vermifuge": "vermifuge",
          "Antiparasitaire": "antiparasitaire",
          "Rendez-vous véto": "visite-veto", "Soin": "soin"
        };
        const description = rdv.chatId ? descriptionAnimalRegistre(rdv.chatId) : null;
        ajouterEvenementSanitaire({
          date: rdv.date,
          type: typesSanitaire[rdv.type] || "autre",
          animalId: rdv.chatId || "",
          nom: rdv.chatId ? nomChat(rdv.chatId) : "Tous les chats",
          sexe: description ? description.sexe : "",
          robe: description ? description.robe : "",
          puce: description ? description.puce : "",
          naissance: description ? description.naissance : "",
          details: rdv.motif || ""
        });
      }
      afficherCalendrier();
    });
    li.appendChild(boutonFait);

    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      confirmerDansApp("Supprimer", "Supprimer ce rendez-vous ?", "Supprimer", function () {
        donnees.rendezVous = donnees.rendezVous.filter(function (r) { return r.id !== rdv.id; });
        sauvegarderDonnees(donnees);
        afficherCalendrier();
      });
    });
    li.appendChild(boutonSupprimer);

    liste.appendChild(li);
  });
}



document.getElementById("bouton-annuler-portee").addEventListener("click", reinitialiserFormulairePortee);


// ===== Fiche chaton : détails, poids, prochain soin =====
let porteeAffichee = null;
let chatonAffiche = null;

function trouverChaton() {
  const portee = donnees.portees.find(function (p) { return p.id === porteeAffichee; });
  if (!portee) return null;
  return portee.chatons.find(function (c) { return c.id === chatonAffiche; }) || null;
}

function ouvrirFicheChaton(porteeId, chatonId) {
  porteeAffichee = porteeId;
  chatonAffiche = chatonId;
  const portee = donnees.portees.find(function (p) { return p.id === porteeId; });
  const chaton = trouverChaton();
  if (!portee || !chaton) return;

  const libelles = { libre: "libre", reserve: "réservé", garde: "gardé par l'élevage", vendu: "vendu" };
  document.getElementById("fiche-chaton-nom").textContent = chaton.nom || "Chaton";
  const details = document.getElementById("fiche-chaton-details");
  details.innerHTML = "";
  const lignes = [
    ["Mère", nomChat(portee.mereId)],
    ["Naissance", formaterDate(portee.dateNaissance)],
    ["Âge", calculerAge(portee.dateNaissance) || "inconnu"],
    ["Sexe", chaton.sexe === "femelle" ? "♀ Femelle" : "♂ Mâle"],
    ["Robe", chaton.robe || "non renseignée"],
    ["Collier", chaton.collier || "aucun"],
    ["Statut", libelles[chaton.statut] || chaton.statut],
    ["Puce", chaton.puce || "non renseignée"]
  ];
  lignes.forEach(function (ligne) {
    const dt = document.createElement("dt");
    dt.textContent = ligne[0];
    const dd = document.createElement("dd");
    dd.textContent = ligne[1];
    details.appendChild(dt);
    details.appendChild(dd);
  });

  const aujourdHui = new Date().toISOString().slice(0, 10);
  const prochains = soinsPourAnimal(chaton.id)
    .filter(function (r) { return !r.fait; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const prochain = prochains[0];
  document.getElementById("fiche-chaton-prochain-rdv").textContent = prochain
    ? "Prochain soin : " + prochain.type + " le " + formaterDate(prochain.date)
      + (prochain.date < aujourdHui ? " (en retard)" : "")
    : "Aucun soin planifié.";

  document.getElementById("champ-date-poids-chaton").value = aujourdHui;
  reinitialiserBilan("chaton");
  remplirChoixComparaison();
  afficherRelevesChaton();
  remplirSoinsFiche("soins-fiche-chaton", chatonAffiche);

  allerEcran("ecran-fiche-chaton");
}

function afficherRelevesChaton() {
  const releves = donnees.relevesPoids
    .filter(function (r) { return r.chatId === chatonAffiche; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const liste = document.getElementById("liste-releves-chaton");
  liste.innerHTML = "";
  document.getElementById("poids-chaton-vide").hidden = releves.length > 0;
  document.getElementById("courbe-poids-chaton").hidden = releves.length < 2;

  releves.slice().reverse().forEach(function (releve) {
    liste.appendChild(ligneRelevePoids(releves, releve, afficherRelevesChaton));
  });

  const points = releves.map(function (r) {
    return { temps: new Date(r.date).getTime(), valeur: r.grammes, date: r.date };
  });
  dessinerCourbe(document.getElementById("courbe-poids-chaton"), points, "g", null);
}

document.getElementById("bouton-retour-portees").addEventListener("click", function () {
  porteeAffichee = null;
  chatonAffiche = null;
  allerEcran("ecran-portees");
});

document.getElementById("formulaire-poids-chaton").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  if (!chatonAffiche) return;
  donnees.relevesPoids.push({
    id: nouvelId("poids"),
    chatId: chatonAffiche,
    date: document.getElementById("champ-date-poids-chaton").value,
    grammes: Number(document.getElementById("champ-poids-chaton").value)
  });
  sauvegarderDonnees(donnees);
  document.getElementById("champ-poids-chaton").value = "";
  reinitialiserBilan("chaton");
  remplirChoixComparaison();
  afficherRelevesChaton();
});


// ===== Session 18 : soins repliables, nettoyage, recherche, sauvegarde, PDF, paramètres =====

function soinsPourAnimal(idAnimal) {
  let exclureTous = false;
  donnees.portees.forEach(function (portee) {
    portee.chatons.forEach(function (chaton) {
      if (chaton.id === idAnimal && (chaton.promu || chaton.statut === "vendu" || chaton.statut === "reserve")) {
        exclureTous = true;
      }
    });
  });
  return donnees.rendezVous.filter(function (r) {
    return r.chatId === idAnimal || (r.chatId === null && !exclureTous);
  });
}

function remplirSoinsFiche(idListe, idAnimal) {
  const liste = document.getElementById(idListe);
  liste.innerHTML = "";
  const soins = soinsPourAnimal(idAnimal)
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (soins.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Aucun soin enregistré.";
    liste.appendChild(li);
    return;
  }
  const aujourdHui = new Date().toISOString().slice(0, 10);
  soins.forEach(function (r) {
    const li = document.createElement("li");
    li.textContent = formaterDate(r.date) + " — " + r.type
      + (r.motif ? " (" + r.motif + ")" : "")
      + (r.fait ? " — fait" : (r.date < aujourdHui ? " — EN RETARD" : " — à venir"));
    liste.appendChild(li);
  });
}

["recherche-chats", "recherche-portees", "recherche-pieces"].forEach(function (id) {
  document.getElementById(id).addEventListener("input", function () {
    if (id === "recherche-chats") afficherChats();
    if (id === "recherche-portees") afficherPortees();
    if (id === "recherche-pieces") afficherPieces();
  });
});

function afficherNettoyage() {
  const liste = document.getElementById("liste-nettoyage");
  liste.innerHTML = "";
  const taches = donnees.tachesNettoyage.filter(function (t) { return t.pieceId === pieceAffichee; });
  if (taches.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Aucune tâche de nettoyage.";
    liste.appendChild(li);
    return;
  }
  const aujourdHui = new Date(); aujourdHui.setHours(0, 0, 0, 0);
  taches.forEach(function (tache) {
    const li = document.createElement("li");
    const texte = document.createElement("span");
    let etat = "jamais fait";
    let retard = true;
    if (tache.derniereFois) {
      const prochaine = new Date(tache.derniereFois);
      prochaine.setDate(prochaine.getDate() + tache.frequenceJours);
      retard = prochaine <= aujourdHui;
      etat = "dernier : " + formaterDate(tache.derniereFois)
        + ", prochain : " + formaterDate(prochaine.toISOString().slice(0, 10));
    }
    texte.textContent = tache.libelle + " (tous les " + tache.frequenceJours + " j) — " + etat;
    if (retard) texte.className = "tache-retard";
    li.appendChild(texte);
    const boutonFait = document.createElement("button");
    boutonFait.textContent = "Fait aujourd'hui";
    boutonFait.addEventListener("click", function () {
      tache.derniereFois = new Date().toISOString().slice(0, 10);
      sauvegarderDonnees(donnees);
      afficherNettoyage();
      afficherTableauBord();
    });
    li.appendChild(boutonFait);
    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      donnees.tachesNettoyage = donnees.tachesNettoyage.filter(function (t) { return t.id !== tache.id; });
      sauvegarderDonnees(donnees);
      afficherNettoyage();
    });
    li.appendChild(boutonSupprimer);
    liste.appendChild(li);
  });
}

document.getElementById("formulaire-nettoyage").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  if (!pieceAffichee) return;
  donnees.tachesNettoyage.push({
    id: nouvelId("nettoyage"),
    pieceId: pieceAffichee,
    libelle: document.getElementById("champ-nettoyage-libelle").value.trim(),
    frequenceJours: Number(document.getElementById("champ-nettoyage-frequence").value),
    derniereFois: null
  });
  sauvegarderDonnees(donnees);
  evenement.target.reset();
  document.getElementById("champ-nettoyage-frequence").value = 1;
  afficherNettoyage();
});

function appliquerParametres() {
  const p = donnees.parametres || {};
  const titre = "Suivi - " + (p.nom || "Astres Félins");
  document.getElementById("titre-app").textContent = titre;
  document.title = titre;
  const zone = document.getElementById("menu-veterinaire");
  zone.innerHTML = "";
  if (p.veterinaireTel) {
    const appel = document.createElement("a");
    appel.href = "tel:" + p.veterinaireTel.replace(/[^+0-9]/g, "");
    appel.className = "lien-veterinaire";
    appel.textContent = "📞 Appeler le vétérinaire";
    zone.appendChild(appel);
  }
  if (p.veterinaireEmail) {
    const mail = document.createElement("a");
    mail.href = "mailto:" + p.veterinaireEmail;
    mail.className = "lien-veterinaire";
    mail.textContent = "✉️ Écrire au vétérinaire";
    zone.appendChild(mail);
  }
}

function remplirParametres() {
  const p = donnees.parametres || {};
  document.getElementById("champ-param-nom").value = p.nom || "";
  document.getElementById("champ-param-contact").value = p.contact || "";
  document.getElementById("champ-param-race").value = p.race || "";
  document.getElementById("champ-param-veterinaire").value = p.veterinaire || "";
  document.getElementById("champ-param-veterinaire-tel").value = p.veterinaireTel || "";
  document.getElementById("champ-param-veterinaire-email").value = p.veterinaireEmail || "";
  document.getElementById("champ-param-pesee-chaton").value = p.peseeChatonJours || "";
  document.getElementById("champ-param-pesee-chat").value = p.peseeChatJours || "";
  appliquerParametres();
}

document.getElementById("formulaire-parametres").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  donnees.parametres = {
    nom: document.getElementById("champ-param-nom").value.trim(),
    contact: document.getElementById("champ-param-contact").value.trim(),
    race: document.getElementById("champ-param-race").value.trim(),
    veterinaire: document.getElementById("champ-param-veterinaire").value.trim(),
    veterinaireTel: document.getElementById("champ-param-veterinaire-tel").value.trim(),
    veterinaireEmail: document.getElementById("champ-param-veterinaire-email").value.trim(),
    peseeChatonJours: Number(document.getElementById("champ-param-pesee-chaton").value) || 2,
    peseeChatJours: Number(document.getElementById("champ-param-pesee-chat").value) || 30
  };
  sauvegarderDonnees(donnees);
  appliquerParametres();
  informerDansApp("Paramètres enregistrés.");
});

document.getElementById("bouton-exporter").addEventListener("click", function () {
  const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: "application/json" });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = "sauvegarde-astres-felins-" + new Date().toISOString().slice(0, 10) + ".json";
  lien.click();
  URL.revokeObjectURL(lien.href);
});

document.getElementById("champ-importer").addEventListener("change", function (evenement) {
  const fichier = evenement.target.files[0];
  if (!fichier) return;
  confirmerDansApp("Importer", "Remplacer toutes les données actuelles par cette sauvegarde ?",
    "Remplacer", function () {
      fichier.text().then(function (texte) {
        try {
          const importees = JSON.parse(texte);
          if (!importees || !Array.isArray(importees.chats)) throw new Error("format");
          localStorage.setItem(CLE, JSON.stringify(importees));
          location.reload();
        } catch (e) {
          informerDansApp("Fichier de sauvegarde illisible.");
        }
      });
    });
  evenement.target.value = "";
});

function echapperHtml(texte) {
  return String(texte == null ? "" : texte)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function exporterPdf(titre, corpsHtml, paysage, fenetrePreouverte) {
  const p = donnees.parametres || {};
  const fenetre = fenetrePreouverte || window.open("", "_blank");
  if (!fenetre) {
    informerDansApp("Le navigateur a bloqué l'ouverture de l'export. Autorise les fenêtres pop-up pour ce site, puis réessaie.");
    return;
  }
  fenetre.document.write("<!DOCTYPE html><html lang='fr'><head><meta charset='utf-8'><title>"
    + echapperHtml(titre) + "</title><style>"
    + (paysage ? "@page{size:A4 landscape;margin:12mm}" : "")
    + "body{font-family:sans-serif;margin:40px;color:#222}"
    + "h1{color:#e67e22}table{border-collapse:collapse;width:100%}"
    + "td,th{border:1px solid #ccc;padding:6px;text-align:left}</style></head><body>"
    + "<h1>" + echapperHtml(p.nom || "Astres Félins") + "</h1>"
    + (p.contact ? "<p>" + echapperHtml(p.contact) + "</p>" : "")
    + (p.veterinaire ? "<p>Vétérinaire : " + echapperHtml(p.veterinaire) + "</p>" : "")
    + "<h2>" + echapperHtml(titre) + "</h2>" + corpsHtml
    + "<p>Exporté le " + formaterDate(new Date().toISOString().slice(0, 10)) + "</p>"
    + "</body></html>");
  fenetre.document.close();
  fenetre.focus();
  fenetre.print();
}

document.getElementById("bouton-pdf-chats").addEventListener("click", function () {
  let html = "<table><tr><th>Nom</th><th>Sexe</th><th>Naissance</th><th>Robe</th><th>Statut</th></tr>";
  chatsActifs().forEach(function (chat) {
    html += "<tr><td>" + echapperHtml(chat.nom) + "</td><td>" + echapperHtml(chat.sexe)
      + "</td><td>" + echapperHtml(formaterDate(chat.dateNaissance)) + "</td><td>"
      + echapperHtml(chat.robe) + "</td><td>" + echapperHtml(chat.statut) + "</td></tr>";
  });
  exporterPdf("Liste des chats", html + "</table>");
});

document.getElementById("bouton-pdf-portees").addEventListener("click", function () {
  const libelles = { libre: "libre", reserve: "réservé", garde: "gardé par l'élevage", vendu: "vendu" };
  let html = "";
  donnees.portees.forEach(function (portee) {
    html += "<h3>Portée de " + echapperHtml(nomChat(portee.mereId))
      + " — née le " + echapperHtml(formaterDate(portee.dateNaissance)) + "</h3><ul>";
    portee.chatons.forEach(function (chaton) {
      html += "<li>" + echapperHtml(chaton.nom || "Chaton") + " — " + echapperHtml(chaton.sexe)
        + (chaton.robe ? ", " + echapperHtml(chaton.robe) : "")
        + " — " + echapperHtml(libelles[chaton.statut] || chaton.statut) + "</li>";
    });
    html += "</ul>";
  });
  exporterPdf("Portées et chatons", html || "<p>Aucune portée.</p>");
});

document.getElementById("bouton-pdf-pieces").addEventListener("click", function () {
  let html = "<table><tr><th>Pièce</th><th>Usage</th><th>Cible</th><th>Dernier relevé</th></tr>";
  donnees.pieces.forEach(function (piece) {
    const releves = donnees.relevesTemperature
      .filter(function (r) { return r.pieceId === piece.id; })
      .sort(function (a, b) { return (a.date + a.heure) < (b.date + b.heure) ? -1 : 1; });
    const dernier = releves[releves.length - 1];
    html += "<tr><td>" + echapperHtml(piece.nom) + "</td><td>" + echapperHtml(piece.usage)
      + "</td><td>" + (piece.temperatureCible != null ? piece.temperatureCible + " °C" : "—")
      + "</td><td>" + (dernier ? dernier.valeur + " °C le " + formaterDate(dernier.date) : "aucun")
      + "</td></tr>";
  });
  exporterPdf("Pièces et températures", html + "</table>");
});


// ===== Session 20 : export PDF par fiche, courbe comprise =====
function imageCourbe(idCanvas) {
  const canvas = document.getElementById(idCanvas);
  if (!canvas || canvas.hidden) return "";
  return "<p><img src='" + canvas.toDataURL("image/png")
    + "' style='max-width:100%' alt='Courbe'></p>";
}

function lignesDetails(idDl) {
  let html = "<table>";
  const enfants = document.getElementById(idDl).children;
  for (let i = 0; i < enfants.length; i += 2) {
    html += "<tr><th>" + echapperHtml(enfants[i].textContent) + "</th><td>"
      + echapperHtml(enfants[i + 1] ? enfants[i + 1].textContent : "") + "</td></tr>";
  }
  return html + "</table>";
}

function listeSoinsHtml(idAnimal) {
  const soins = soinsPourAnimal(idAnimal)
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (soins.length === 0) return "<p>Aucun soin enregistré.</p>";
  let html = "<ul>";
  soins.forEach(function (r) {
    html += "<li>" + formaterDate(r.date) + " — " + echapperHtml(r.type)
      + (r.motif ? " (" + echapperHtml(r.motif) + ")" : "")
      + (r.fait ? " — fait" : " — à venir") + "</li>";
  });
  return html + "</ul>";
}

function relevesPoidsHtml(idAnimal) {
  const releves = donnees.relevesPoids
    .filter(function (r) { return r.chatId === idAnimal; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (releves.length === 0) return "<p>Aucun relevé de poids.</p>";
  let html = "<table><tr><th>Date</th><th>Poids</th><th>Différence</th></tr>";
  releves.forEach(function (r, i) {
    const dif = differencePoids(releves, i);
    html += "<tr><td>" + formaterDate(r.date) + "</td><td>" + formaterPoids(r.grammes)
      + "</td><td style=\"color:" + (dif === null || dif === 0 ? "#888" : dif > 0 ? "#2e9e5b" : "#c0392b")
      + "\">" + texteDifference(dif) + "</td></tr>";
  });
  return html + "</table>";
}

document.getElementById("bouton-pdf-fiche-chat").addEventListener("click", function () {
  const chat = donnees.chats.find(function (c) { return c.id === chatAffiche; });
  if (!chat) return;
  exporterPdf("Fiche de " + chat.nom,
    lignesDetails("fiche-details")
    + (chat.notes ? "<h3>Notes</h3><p>" + echapperHtml(chat.notes) + "</p>" : "")
    + "<h3>Soins</h3>" + listeSoinsHtml(chat.id)
    + "<h3>Relevés de poids</h3>" + imageCourbe("courbe-poids") + relevesPoidsHtml(chat.id)
    + (bilanCourant.chat && bilanCourant.chat.html
      ? "<h3>Bilan</h3>" + bilanCourant.chat.html : ""));
});

document.getElementById("bouton-pdf-fiche-chaton").addEventListener("click", function () {
  const chaton = trouverChaton();
  if (!chaton) return;
  exporterPdf("Fiche de " + (chaton.nom || "Chaton"),
    lignesDetails("fiche-chaton-details")
    + "<h3>Soins</h3>" + listeSoinsHtml(chaton.id)
    + "<h3>Relevés de poids</h3>" + imageCourbe("courbe-poids-chaton") + relevesPoidsHtml(chaton.id)
    + (bilanCourant.chaton && bilanCourant.chaton.html
      ? "<h3>Bilan</h3>" + bilanCourant.chaton.html : ""));
});

document.getElementById("bouton-pdf-fiche-piece").addEventListener("click", function () {
  const piece = donnees.pieces.find(function (p) { return p.id === pieceAffichee; });
  if (!piece) return;
  const releves = donnees.relevesTemperature
    .filter(function (r) { return r.pieceId === piece.id && dansPeriode(r.date); })
    .sort(function (a, b) { return (a.date + a.heure) < (b.date + b.heure) ? -1 : 1; });
  let htmlTemp = "<p>Aucun relevé de température.</p>";
  if (releves.length > 0) {
    htmlTemp = "<table><tr><th>Date</th><th>Heure</th><th>Température</th><th>Hygrométrie</th></tr>";
    releves.forEach(function (r) {
      const hygro = donnees.relevesHygrometrie.find(function (h) {
        return h.pieceId === piece.id && h.date === r.date && h.heure === r.heure;
      });
      htmlTemp += "<tr><td>" + formaterDate(r.date) + "</td><td>" + echapperHtml(r.heure)
        + "</td><td>" + r.valeur + " °C</td><td>"
        + (hygro ? hygro.valeur + "%" : "—") + "</td></tr>";
    });
    htmlTemp += "</table>";
  }
  const taches = donnees.tachesNettoyage.filter(function (t) { return t.pieceId === piece.id; });
  let htmlNettoyage = "<p>Aucune tâche de nettoyage.</p>";
  if (taches.length > 0) {
    htmlNettoyage = "<ul>";
    taches.forEach(function (t) {
      htmlNettoyage += "<li>" + echapperHtml(t.libelle) + " (tous les " + t.frequenceJours + " j)"
        + (t.derniereFois ? " — dernier : " + formaterDate(t.derniereFois) : " — jamais fait") + "</li>";
    });
    htmlNettoyage += "</ul>";
  }
  exporterPdf("Fiche de la pièce " + piece.nom,
    lignesDetails("fiche-piece-details")
    + "<h3>Température et hygrométrie</h3>" + imageCourbe("courbe-temperature") + htmlTemp
    + "<h3>Nettoyage</h3>" + htmlNettoyage);
});


// ===== Session 23 : planifier un soin et promotion du chaton gardé =====
document.getElementById("bouton-toutes-taches").addEventListener("click", function () {
  jourFiltre = null;
  afficherCalendrier();
});

document.getElementById("bouton-planifier-soin-chat").addEventListener("click", function () {
  if (!chatAffiche) return;
  allerEcran("ecran-calendrier");
  const formulaire = document.getElementById("formulaire-rendez-vous");
  formulaire.hidden = false;
  remplirSelectChatsRdv();
  document.getElementById("champ-rdv-chat").value = chatAffiche;
  formulaire.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

document.getElementById("bouton-planifier-soin-chaton").addEventListener("click", function () {
  if (!chatonAffiche) return;
  allerEcran("ecran-calendrier");
  const formulaire = document.getElementById("formulaire-rendez-vous");
  formulaire.hidden = false;
  remplirSelectChatsRdv();
  document.getElementById("champ-rdv-chat").value = chatonAffiche;
  formulaire.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

document.getElementById("bouton-promouvoir-chaton").addEventListener("click", function () {
  const portee = donnees.portees.find(function (p) { return p.id === porteeAffichee; });
  const chaton = trouverChaton();
  if (!portee || !chaton) return;
  if (chaton.promu) { informerDansApp("Ce chaton est déjà promu."); return; }
  if (chaton.statut !== "garde") {
    informerDansApp("Pour promouvoir un chaton, son statut doit être « gardé par l'élevage ».");
    return;
  }
  const statutRepro = chaton.sexe === "femelle" ? "reproductrice" : "reproducteur";
  const promouvoir = function (statut) {
    confirmerDansApp("Promouvoir",
      "Promouvoir " + (chaton.nom || "ce chaton") + " en " + statut
        + " ? Il restera visible, grisé, dans sa portée.",
      "Promouvoir", function () {
        donnees.chats.push({
          id: chaton.id,
          nom: chaton.nom || "Chaton",
          sexe: chaton.sexe,
          dateNaissance: portee.dateNaissance,
          robe: chaton.robe || "",
          statut: statut,
          puce: chaton.puce || "",
          mereNom: nomChat(portee.mereId),
          pereNom: portee.pereNom || "",
          notes: "Né dans la portée" + (portee.numero ? " " + portee.numero : "")
            + " de " + nomChat(portee.mereId) + "."
        });
        chaton.promu = true;
        sauvegarderDonnees(donnees);
        afficherChats();
        afficherPortees();
        remplirSelectMeres();
        remplirSelectChatsRdv();
        informerDansApp((chaton.nom || "Le chaton")
          + " est maintenant dans la liste des chats, en " + statut + ".");
      });
  };
  choisirDansApp("Promouvoir",
    "Promouvoir " + (chaton.nom || "ce chaton") + " en :",
    [
      { libelle: statutRepro, action: function () { promouvoir(statutRepro); } },
      { libelle: "compagnie", action: function () { promouvoir("compagnie"); } }
    ]);
});

document.getElementById("bouton-puce-chaton").addEventListener("click", function () {
  const chaton = trouverChaton();
  if (!chaton) return;
  demanderDansApp("Numéro de puce",
    "Numéro de puce de " + (chaton.nom || "ce chaton") + " :",
    chaton.puce || "", function (valeur) {
      chaton.puce = valeur.trim();
      majPuceRegistre(chaton.id, chaton.puce);
      sauvegarderDonnees(donnees);
      ouvrirFicheChaton(porteeAffichee, chatonAffiche);
    });
});





// ===== Session 54 : archivage semestriel des registres =====
// Chaque semestre, une version numérotée et datée du registre est
// archivée : les lignes incluses sont verrouillées et ne se corrigent
// plus que par une ligne de correction motivée.
function versionsArchivees(cle) {
  if (!donnees.archivesRegistres) donnees.archivesRegistres = {};
  if (!donnees.archivesRegistres[cle]) donnees.archivesRegistres[cle] = [];
  return donnees.archivesRegistres[cle];
}

function semestreDe(dateIso) {
  const annee = Number(dateIso.slice(0, 4));
  const mois = Number(dateIso.slice(5, 7));
  const numero = mois <= 6 ? 1 : 2;
  return {
    cle: annee + "-S" + numero,
    libelle: (numero === 1 ? "premier" : "second") + " semestre " + annee
  };
}

// Archivage dû quand une ligne non verrouillée date d'avant le
// semestre en cours : le semestre écoulé n'a pas été archivé.
function archivageDu(lignes) {
  if (!lignes || !lignes.length) return false;
  const maintenant = new Date();
  const debutSemestre = maintenant.getFullYear() + "-"
    + (maintenant.getMonth() < 6 ? "01-01" : "07-01");
  return lignes.some(function (l) {
    return !l.verrouillee && l.date < debutSemestre;
  });
}

function texteDerniereVersion(cle) {
  const versions = versionsArchivees(cle);
  if (!versions.length) return "Aucune version archivée pour le moment.";
  const derniere = versions[versions.length - 1];
  return "Dernière version archivée : n° " + derniere.numero
    + ", le " + formaterDate(derniere.dateEdition)
    + " (" + derniere.semestreLibelle + ", "
    + derniere.nombreLignes + " ligne"
    + (derniere.nombreLignes > 1 ? "s" : "") + "). À conserver 3 ans.";
}

// Fenêtres de l'app, à la place des confirm/alert/prompt du
// navigateur. Le clic sur le bouton de la fenêtre est un vrai geste
// utilisateur : un onglet ouvert ensuite n'est pas bloqué en popup.
function fenetreApp(titre, message, boutons, champ) {
  const voile = document.createElement("div");
  voile.className = "voile-confirmation";
  const boite = document.createElement("div");
  boite.className = "boite-confirmation";
  const titreEl = document.createElement("h3");
  titreEl.textContent = titre;
  const messageEl = document.createElement("p");
  messageEl.textContent = message;
  boite.appendChild(titreEl);
  boite.appendChild(messageEl);
  let saisie = null;
  if (champ) {
    saisie = document.createElement("input");
    saisie.type = "text";
    saisie.value = champ.valeur || "";
    if (champ.inputmode) saisie.inputMode = champ.inputmode;
    saisie.className = "saisie-confirmation";
    boite.appendChild(saisie);
  }
  const actions = document.createElement("div");
  actions.className = "actions-confirmation";
  boutons.forEach(function (bouton) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = bouton.libelle;
    if (bouton.principal) el.className = "bouton-confirmer";
    el.addEventListener("click", function () {
      voile.remove();
      if (bouton.action) bouton.action(saisie ? saisie.value : null);
    });
    actions.appendChild(el);
  });
  boite.appendChild(actions);
  voile.appendChild(boite);
  voile.addEventListener("click", function (evenement) {
    if (evenement.target === voile) voile.remove();
  });
  document.body.appendChild(voile);
  if (saisie) saisie.focus();
}

function confirmerDansApp(titre, message, libelleConfirmer, action) {
  fenetreApp(titre, message, [
    { libelle: "Annuler" },
    { libelle: libelleConfirmer, principal: true, action: action }
  ]);
}

function informerDansApp(message) {
  fenetreApp("Astres Félins", message, [
    { libelle: "OK", principal: true }
  ]);
}

function demanderDansApp(titre, message, valeur, action) {
  fenetreApp(titre, message, [
    { libelle: "Annuler" },
    { libelle: "Valider", principal: true, action: action }
  ], { valeur: valeur, inputmode: "numeric" });
}

function choisirDansApp(titre, message, choix) {
  fenetreApp(titre, message,
    choix.map(function (c) {
      return { libelle: c.libelle, principal: true, action: c.action };
    }).concat([{ libelle: "Annuler" }]));
}

function archiverRegistre(cle, lignes, nomRegistre, genererHtml, nbIncompletes) {
  if (!lignes.length) { informerDansApp("Le registre est vide, rien à archiver."); return; }
  const message = (nbIncompletes > 0
      ? "⚠️ " + nbIncompletes + " ligne(s) incomplète(s) (coordonnées du "
        + "tiers manquantes) : une fois archivées, elles ne pourront plus "
        + "être complétées que par une ligne de correction. "
      : "")
    + "Le PDF numéroté et daté va s'ouvrir dans un nouvel onglet : "
    + "enregistre-le hors de l'app et conserve-le 3 ans. Les "
    + lignes.length + " lignes incluses seront verrouillées 🔒.";
  confirmerDansApp("Archiver la version semestrielle", message, "Archiver",
    function () { executerArchivage(cle, lignes, nomRegistre, genererHtml); });
}

function executerArchivage(cle, lignes, nomRegistre, genererHtml) {
  const aujourdHui = new Date().toISOString().slice(0, 10);
  // Le semestre couvert est celui de la dernière ligne incluse :
  // archiver début janvier couvre le second semestre écoulé.
  const derniereLigne = lignes.slice()
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    .pop();
  const semestre = semestreDe(derniereLigne ? derniereLigne.date : aujourdHui);
  const version = {
    numero: versionsArchivees(cle).length + 1,
    dateEdition: aujourdHui,
    semestre: semestre.cle,
    semestreLibelle: semestre.libelle,
    nombreLignes: lignes.length,
    lignesIncluses: lignes.map(function (l) { return l.id; })
  };
  versionsArchivees(cle).push(version);
  lignes.forEach(function (l) { l.verrouillee = true; });
  sauvegarderDonnees(donnees);
  exporterPdf(nomRegistre, genererHtml(version), true);
  afficherRegistre();
  afficherSanitaire();
  afficherTableauBord();
}

function enteteVersionArchivee(nomRegistre, version, lignes) {
  const derniere = lignes.length
    ? lignes[lignes.length - 1].date : version.dateEdition;
  return "<p>" + nomRegistre + " — <strong>version n° " + version.numero
    + "</strong>, éditée le " + formaterDate(version.dateEdition)
    + " (" + version.semestreLibelle + "). "
    + version.nombreLignes + " lignes, dernière ligne du "
    + formaterDate(derniere) + ". Version à conserver 3 ans.</p>";
}

// ===== Session 48 : registre de suivi sanitaire =====
const LIBELLES_SANITAIRE = {
  "etat-entree": "État général à l'entrée",
  "etat-sortie": "État général à la sortie",
  soin: "Soin / traitement",
  "visite-veto": "Visite vétérinaire",
  "visite-sanitaire": "Visite du vétérinaire sanitaire",
  vaccin: "Vaccin", vermifuge: "Vermifuge",
  antiparasitaire: "Antiparasitaire",
  chirurgie: "Chirurgie", isolement: "Isolement sanitaire",
  maladie: "Maladie / suspicion",
  certificat: "Certificat vétérinaire",
  deces: "Décès", autre: "Autre"
};
let evenementSanitaireEnModification = null;
let evenementSanitaireEnCorrection = null;

function ajouterEvenementSanitaire(evenement) {
  if (!donnees.sanitaire) donnees.sanitaire = [];
  donnees.sanitaire.push(Object.assign({ id: nouvelId("sanitaire") }, evenement));
  sauvegarderDonnees(donnees);
  afficherSanitaire();
}

function ouvrirFormulaireSanitaire(e, correction) {
  evenementSanitaireEnModification = correction ? null : e.id;
  evenementSanitaireEnCorrection = correction ? e.id : null;
  document.getElementById("label-sanitaire-motif-correction").hidden = !correction;
  document.getElementById("champ-sanitaire-motif-correction").value = "";
  document.getElementById("champ-sanitaire-date").value = e.date;
  document.getElementById("champ-sanitaire-type").value = e.type;
  remplirSelectAnimaux("sanitaire", e.animalId || "");
  document.getElementById("champ-sanitaire-nom").value = e.animalId ? "" : e.nom;
  document.getElementById("champ-sanitaire-details").value = e.details || "";
  const formulaire = document.getElementById("formulaire-sanitaire");
  formulaire.hidden = false;
  formulaire.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function afficherSanitaire() {
  const liste = document.getElementById("liste-sanitaire");
  if (!liste) return;
  liste.innerHTML = "";
  const evenements = (donnees.sanitaire || []).slice()
    .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  document.getElementById("sanitaire-vide").hidden = evenements.length > 0;
  evenements.forEach(function (e) {
    const li = document.createElement("li");
    li.className = "ligne-registre";
    const texte = document.createElement("span");
    texte.textContent = formaterDate(e.date) + " — "
      + (LIBELLES_SANITAIRE[e.type] || e.type)
      + (e.correctionDe ? " (correction)" : "")
      + " — " + e.nom
      + (e.details ? " — " + e.details : "")
      + (e.verrouillee ? " 🔒" : "");
    li.appendChild(texte);
    const boutonModifier = document.createElement("button");
    boutonModifier.textContent = "✏️";
    boutonModifier.title = e.verrouillee ? "Corriger (ligne verrouillée)" : "Modifier";
    boutonModifier.addEventListener("click", function () {
      ouvrirFormulaireSanitaire(e, !!e.verrouillee);
    });
    li.appendChild(boutonModifier);
    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      confirmerDansApp("Supprimer", "Supprimer cet événement du registre sanitaire ?", "Supprimer", function () {
        donnees.sanitaire = donnees.sanitaire.filter(function (x) { return x.id !== e.id; });
        sauvegarderDonnees(donnees);
        afficherSanitaire();
      });
    });
    if (!e.verrouillee) li.appendChild(boutonSupprimer);
    liste.appendChild(li);
  });
  document.getElementById("sanitaire-derniere-version").textContent =
    texteDerniereVersion("sanitaire");
  remplirSelectAnimaux("sanitaire");
}

function remplirSelectAnimaux(registre, idAGarder) {
  const select = document.getElementById("champ-" + registre + "-animal");
  const caseArchives = document.getElementById("champ-" + registre + "-archives");
  const selection = idAGarder !== undefined ? idAGarder : select.value;
  select.innerHTML = '<option value="">Animal absent de la liste</option>';
  tousLesAnimaux(caseArchives && caseArchives.checked, selection)
    .forEach(function (a) {
      const option = document.createElement("option");
      option.value = a.id;
      option.textContent = a.nom;
      select.appendChild(option);
    });
  select.value = selection;
}

["registre", "sanitaire"].forEach(function (registre) {
  document.getElementById("champ-" + registre + "-archives")
    .addEventListener("change", function () {
      remplirSelectAnimaux(registre);
    });
});

document.getElementById("formulaire-sanitaire").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const idAnimal = document.getElementById("champ-sanitaire-animal").value;
  const description = idAnimal ? descriptionAnimalRegistre(idAnimal) : null;
  const nom = description ? description.nom
    : document.getElementById("champ-sanitaire-nom").value.trim();
  if (!nom) { informerDansApp("Choisis un animal ou saisis son nom."); return; }
  const valeurs = {
    date: document.getElementById("champ-sanitaire-date").value,
    type: document.getElementById("champ-sanitaire-type").value,
    animalId: idAnimal || "",
    nom: nom,
    sexe: description ? description.sexe : "",
    robe: description ? description.robe : "",
    puce: description ? description.puce : "",
    naissance: description ? description.naissance : "",
    details: document.getElementById("champ-sanitaire-details").value.trim()
  };
  if (evenementSanitaireEnCorrection) {
    const motifCorrection = document.getElementById("champ-sanitaire-motif-correction").value.trim();
    if (!motifCorrection) { informerDansApp("Le motif de la correction est obligatoire."); return; }
    const original = (donnees.sanitaire || []).find(function (x) {
      return x.id === evenementSanitaireEnCorrection;
    });
    const correction = Object.assign({}, original, valeurs, {
      date: new Date().toISOString().slice(0, 10),
      correctionDe: evenementSanitaireEnCorrection,
      motifCorrection: motifCorrection
    });
    delete correction.id;
    delete correction.verrouillee;
    evenementSanitaireEnCorrection = null;
    ajouterEvenementSanitaire(correction);
  } else if (evenementSanitaireEnModification) {
    const e = (donnees.sanitaire || []).find(function (x) {
      return x.id === evenementSanitaireEnModification;
    });
    if (e) Object.assign(e, valeurs);
    evenementSanitaireEnModification = null;
    sauvegarderDonnees(donnees);
    afficherSanitaire();
  } else {
    ajouterEvenementSanitaire(valeurs);
  }
  evenement.target.reset();
  evenement.target.hidden = true;
});

function htmlSanitaire(version) {
  const evenements = (donnees.sanitaire || []).slice()
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  let html = (version
    ? enteteVersionArchivee("Registre de suivi sanitaire", version, evenements)
    : "<p>Registre de suivi sanitaire et de santé des animaux, édité le "
      + formaterDate(new Date().toISOString().slice(0, 10)) + ".</p>")
    + "<table><tr><th>Date</th><th>Événement</th><th>Animal</th>"
    + "<th>Sexe</th><th>Robe</th><th>Identification</th><th>Naissance</th>"
    + "<th>Détails</th></tr>";
  evenements.forEach(function (e) {
    html += "<tr><td>" + formaterDate(e.date) + "</td>"
      + "<td>" + echapperHtml(LIBELLES_SANITAIRE[e.type] || e.type)
      + (e.correctionDe ? " (correction)" : "") + "</td>"
      + "<td>Chat — " + echapperHtml(e.nom) + "</td>"
      + "<td>" + (e.sexe === "femelle" ? "♀" : e.sexe === "male" ? "♂" : "") + "</td>"
      + "<td>" + echapperHtml(e.robe || "") + "</td>"
      + "<td>" + echapperHtml(e.puce || "non renseignée") + "</td>"
      + "<td>" + (e.naissance ? formaterDate(e.naissance) : "") + "</td>"
      + "<td>" + echapperHtml([
          e.correctionDe ? "Correction de la ligne du "
            + formaterDate(((donnees.sanitaire || []).find(function (x) {
                return x.id === e.correctionDe;
              }) || {}).date || "") + " — motif : " + (e.motifCorrection || "") : "",
          e.details || ""
        ].filter(Boolean).join(" — ")) + "</td></tr>";
  });
  return html + "</table>";
}

document.getElementById("bouton-pdf-sanitaire").addEventListener("click", function () {
  exporterPdf("Registre de suivi sanitaire", htmlSanitaire(null), true);
});

document.getElementById("bouton-archiver-sanitaire").addEventListener("click", function () {
  archiverRegistre("sanitaire", donnees.sanitaire || [],
    "Registre de suivi sanitaire", htmlSanitaire, 0);
});

// ===== Session 47 : archivage des chats =====
function chatsActifs() {
  return donnees.chats.filter(function (c) { return !c.archive; });
}

function afficherArchive() {
  const liste = document.getElementById("liste-archive");
  if (!liste) return;
  liste.innerHTML = "";
  const archives = donnees.chats.filter(function (c) { return c.archive; })
    .sort(function (a, b) { return a.archive.date < b.archive.date ? 1 : -1; });
  document.getElementById("archive-vide").hidden = archives.length > 0;
  const libelles = { deces: "Décédé", vente: "Vendu", don: "Donné" };
  archives.forEach(function (chat) {
    const li = document.createElement("li");
    li.className = "ligne-registre";
    const bouton = document.createElement("button");
    bouton.className = "nom-cliquable";
    bouton.textContent = (chat.sexe === "femelle" ? "♀ " : "♂ ") + chat.nom
      + " — " + (libelles[chat.archive.motif] || chat.archive.motif)
      + " le " + formaterDate(chat.archive.date);
    bouton.addEventListener("click", function () { ouvrirFiche(chat.id); });
    li.appendChild(bouton);
    liste.appendChild(li);
  });
}

document.getElementById("bouton-archiver-chat").addEventListener("click", function () {
  document.getElementById("champ-archive-date").value =
    new Date().toISOString().slice(0, 10);
  const formulaire = document.getElementById("formulaire-archiver-chat");
  formulaire.hidden = !formulaire.hidden;
  if (!formulaire.hidden) {
    formulaire.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

document.getElementById("formulaire-archiver-chat").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const chat = donnees.chats.find(function (c) { return c.id === chatAffiche; });
  if (!chat) return;
  const motif = document.getElementById("champ-archive-motif").value;
  const date = document.getElementById("champ-archive-date").value;
  const notes = document.getElementById("champ-archive-notes").value.trim();
  confirmerDansApp("Archiver",
    "Archiver " + chat.nom + " ? Il sortira de la liste des chats, sa fiche restera dans l'Archive.",
    "Archiver", function () {
  chat.archive = { motif: motif, date: date, notes: notes };
  sauvegarderDonnees(donnees);
  ajouterMouvementRegistre({
    date: date, sens: "sortie", motif: motif,
    animalId: chat.id, nom: chat.nom,
    sexe: chat.sexe, robe: chat.robe || "", race: chat.race || raceElevage(),
    puce: chat.puce || "", naissance: chat.dateNaissance || "",
    sterilise: chat.sterilise || "",
    tiers: "", adresse: "", notes: notes
  });
  evenement.target.hidden = true;
  afficherChats();
  remplirSelectChatsRdv();
  allerEcran("ecran-archive");
    });
});

document.getElementById("bouton-desarchiver-chat").addEventListener("click", function () {
  const chat = donnees.chats.find(function (c) { return c.id === chatAffiche; });
  if (!chat || !chat.archive) return;
  confirmerDansApp("Désarchiver",
    "Désarchiver " + chat.nom + " ? Il reviendra dans la liste des chats.",
    "Désarchiver", function () {
  const motif = chat.archive.motif;
  const date = chat.archive.date;
  delete chat.archive;
  const ligneSortie = (donnees.registre || []).find(function (m) {
    return m.animalId === chat.id && m.sens === "sortie"
      && m.motif === motif && m.date === date;
  });
  if (ligneSortie && ligneSortie.verrouillee) {
    // Ligne verrouillée par un archivage semestriel : on ne la
    // supprime pas, on inscrit une ligne d'annulation.
    donnees.registre.push(Object.assign({}, ligneSortie, {
      id: nouvelId("registre"),
      date: new Date().toISOString().slice(0, 10),
      sens: "entree", motif: "autre",
      correctionDe: ligneSortie.id,
      motifCorrection: "Annulation de la sortie du " + formaterDate(date)
        + " : désarchivage de l'animal",
      tiers: "", adresse: "", notes: ""
    }));
    delete donnees.registre[donnees.registre.length - 1].verrouillee;
  } else {
    donnees.registre = (donnees.registre || []).filter(function (m) {
      return m !== ligneSortie;
    });
  }
  sauvegarderDonnees(donnees);
  afficherChats();
  remplirSelectChatsRdv();
  ouvrirFiche(chat.id);
    });
});

// ===== Session 46 : registre des entrées et sorties =====
let mouvementEnModification = null;
let mouvementEnCorrection = null;
function raceElevage() {
  return (donnees.parametres && donnees.parametres.race) || "British Shorthair";
}

function libelleSterilise(valeur) {
  return {
    "non": "Non stérilisé",
    "chirurgical": "Stérilisé chirurgicalement",
    "chimique": "Stérilisé chimiquement",
    "oui": "Stérilisé"
  }[valeur] || "Non renseigné";
}

// Coordonnées du tiers obligatoires : provenance à l'entrée
// (hors naissance à l'élevage), destination à la vente ou au don.
function coordonneesTiersManquantes(m) {
  const tiersRequis = (m.sens === "entree" && m.motif !== "naissance")
    || m.motif === "vente" || m.motif === "don";
  return tiersRequis && (!m.tiers || !m.adresse);
}

function descriptionAnimalRegistre(idAnimal) {
  const chat = donnees.chats.find(function (c) { return c.id === idAnimal; });
  if (chat) {
    return {
      nom: chat.nom, sexe: chat.sexe, robe: chat.robe || "",
      race: chat.race || raceElevage(),
      puce: chat.puce || "", naissance: chat.dateNaissance || "",
      sterilise: chat.sterilise || ""
    };
  }
  for (const portee of donnees.portees) {
    const chaton = portee.chatons.find(function (c) { return c.id === idAnimal; });
    if (chaton) {
      return {
        nom: chaton.nom || "Chaton", sexe: chaton.sexe, robe: chaton.robe || "",
        race: raceElevage(),
        puce: chaton.puce || "", naissance: portee.dateNaissance || "",
        sterilise: "non"
      };
    }
  }
  return null;
}

function majPuceRegistre(idAnimal, puce) {
  if (!puce) return;
  const verrouillees = [];
  (donnees.registre || []).forEach(function (m) {
    if (m.animalId === idAnimal && !m.puce) {
      if (m.verrouillee) verrouillees.push(m);
      else m.puce = puce;
    }
  });
  if (verrouillees.length) {
    confirmerDansApp("Registre",
      verrouillees.length + " ligne(s) du registre déjà archivée(s) 🔒 sans ce numéro "
        + "d'identification. Créer une ligne de correction pour chacune ?",
      "Créer les corrections", function () {
    verrouillees.forEach(function (m) {
      const correction = Object.assign({}, m, {
        id: nouvelId("registre"),
        date: new Date().toISOString().slice(0, 10),
        puce: puce,
        correctionDe: m.id,
        motifCorrection: "Numéro d'identification renseigné après archivage"
      });
      delete correction.verrouillee;
      donnees.registre.push(correction);
    });
    sauvegarderDonnees(donnees);
    afficherRegistre();
      });
  }
}

function ajouterMouvementRegistre(mouvement) {
  if (!donnees.registre) donnees.registre = [];
  donnees.registre.push(Object.assign({ id: nouvelId("registre") }, mouvement));
  sauvegarderDonnees(donnees);
  afficherRegistre();
}

function remplirFormulaireRegistre(m, correction) {
  mouvementEnModification = correction ? null : m.id;
  mouvementEnCorrection = correction ? m.id : null;
  document.getElementById("label-registre-motif-correction").hidden = !correction;
  document.getElementById("champ-registre-motif-correction").value = "";
  document.getElementById("champ-registre-date").value = m.date;
  document.getElementById("champ-registre-sens").value = m.sens;
  document.getElementById("champ-registre-motif").value = m.motif;
  remplirSelectAnimaux("registre", m.animalId || "");
  document.getElementById("champ-registre-nom").value = m.animalId ? "" : m.nom;
  document.getElementById("champ-registre-sexe").value = m.sexe || "";
  document.getElementById("champ-registre-race").value = m.race || raceElevage();
  document.getElementById("champ-registre-robe").value = m.robe || "";
  document.getElementById("champ-registre-puce").value = m.puce || "";
  document.getElementById("champ-registre-naissance").value = m.naissance || "";
  document.getElementById("champ-registre-age").value = m.ageInscription || "";
  document.getElementById("champ-registre-sterilise").value =
    ["non", "chirurgical", "chimique"].includes(m.sterilise) ? m.sterilise : "";
  document.getElementById("champ-registre-tiers").value = m.tiers || "";
  document.getElementById("champ-registre-adresse").value = m.adresse || "";
  document.getElementById("champ-registre-notes").value = m.notes || "";
  const formulaireRegistre = document.getElementById("formulaire-registre");
  formulaireRegistre.hidden = false;
  formulaireRegistre.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function afficherRegistre() {
  const liste = document.getElementById("liste-registre");
  if (!liste) return;
  liste.innerHTML = "";
  const mouvements = (donnees.registre || []).slice()
    .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  document.getElementById("registre-vide").hidden = mouvements.length > 0;
  const libelles = {
    naissance: "Naissance", achat: "Achat", "don recu": "Don reçu",
    vente: "Vente", don: "Don", deces: "Décès", autre: "Autre"
  };
  mouvements.forEach(function (m) {
    const li = document.createElement("li");
    li.className = "ligne-registre";
    const texte = document.createElement("span");
    texte.textContent = formaterDate(m.date) + " — "
      + (m.sens === "entree" ? "⬇ Entrée" : "⬆ Sortie")
      + " — " + (libelles[m.motif] || m.motif)
      + (m.correctionDe ? " (correction)" : "")
      + " — " + m.nom
      + (m.tiers ? " — " + m.tiers : "")
      + (coordonneesTiersManquantes(m)
        ? " — ⚠️ coordonnées du tiers à compléter" : "")
      + (m.verrouillee ? " 🔒" : "");
    li.appendChild(texte);
    const boutonModifierMouvement = document.createElement("button");
    boutonModifierMouvement.textContent = "✏️";
    boutonModifierMouvement.title = m.verrouillee
      ? "Corriger (ligne verrouillée)" : "Modifier";
    boutonModifierMouvement.addEventListener("click", function () {
      remplirFormulaireRegistre(m, !!m.verrouillee);
    });
    li.appendChild(boutonModifierMouvement);
    if (coordonneesTiersManquantes(m) && !m.verrouillee) {
      const boutonCompleter = document.createElement("button");
      boutonCompleter.textContent = "Compléter";
      boutonCompleter.addEventListener("click", function () {
        remplirFormulaireRegistre(m);
      });
      li.appendChild(boutonCompleter);
    }
    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "✕";
    boutonSupprimer.className = "bouton-supprimer";
    boutonSupprimer.title = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      confirmerDansApp("Supprimer", "Supprimer cette ligne du registre ?", "Supprimer", function () {
        donnees.registre = donnees.registre.filter(function (x) { return x.id !== m.id; });
        sauvegarderDonnees(donnees);
        afficherRegistre();
      });
    });
    if (!m.verrouillee) li.appendChild(boutonSupprimer);
    liste.appendChild(li);
  });
  document.getElementById("registre-derniere-version").textContent =
    texteDerniereVersion("entreesSorties");
  remplirSelectAnimaux("registre");
}

document.getElementById("formulaire-registre").addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const idAnimal = document.getElementById("champ-registre-animal").value;
  const description = idAnimal ? descriptionAnimalRegistre(idAnimal) : null;
  const nom = description ? description.nom
    : document.getElementById("champ-registre-nom").value.trim();
  if (!nom) { informerDansApp("Choisis un animal ou saisis son nom."); return; }
  // À la création, la description de l'animal choisi remplit la ligne.
  // En modification, ce sont les champs du formulaire qui font foi :
  // la ligne du registre est un instantané, corrigeable champ par champ.
  const enModification = !!mouvementEnModification || !!mouvementEnCorrection;
  const valeursMouvement = {
    date: document.getElementById("champ-registre-date").value,
    sens: document.getElementById("champ-registre-sens").value,
    motif: document.getElementById("champ-registre-motif").value,
    animalId: idAnimal || "",
    nom: nom,
    sexe: enModification || !description
      ? document.getElementById("champ-registre-sexe").value : description.sexe,
    race: document.getElementById("champ-registre-race").value.trim()
      || (description ? description.race : raceElevage()),
    robe: enModification || !description
      ? document.getElementById("champ-registre-robe").value.trim() : description.robe,
    puce: enModification || !description
      ? document.getElementById("champ-registre-puce").value.trim() : description.puce,
    naissance: enModification || !description
      ? document.getElementById("champ-registre-naissance").value : description.naissance,
    ageInscription: enModification || !description
      ? document.getElementById("champ-registre-age").value.trim() : "",
    sterilise: enModification
      ? document.getElementById("champ-registre-sterilise").value
      : (document.getElementById("champ-registre-sterilise").value
        || (description ? description.sterilise : "")),
    tiers: document.getElementById("champ-registre-tiers").value.trim(),
    adresse: document.getElementById("champ-registre-adresse").value.trim(),
    notes: document.getElementById("champ-registre-notes").value.trim()
  };
  if (mouvementEnCorrection) {
    const motifCorrection = document.getElementById("champ-registre-motif-correction").value.trim();
    if (!motifCorrection) { informerDansApp("Le motif de la correction est obligatoire."); return; }
    const original = (donnees.registre || []).find(function (x) {
      return x.id === mouvementEnCorrection;
    });
    const correction = Object.assign({}, original, valeursMouvement, {
      date: new Date().toISOString().slice(0, 10),
      correctionDe: mouvementEnCorrection,
      motifCorrection: motifCorrection
    });
    delete correction.id;
    delete correction.verrouillee;
    mouvementEnCorrection = null;
    ajouterMouvementRegistre(correction);
    afficherTableauBord();
  } else if (mouvementEnModification) {
    const mouvement = (donnees.registre || []).find(function (x) {
      return x.id === mouvementEnModification;
    });
    if (mouvement) Object.assign(mouvement, valeursMouvement);
    mouvementEnModification = null;
    sauvegarderDonnees(donnees);
    afficherRegistre();
    afficherTableauBord();
  } else {
    ajouterMouvementRegistre(valeursMouvement);
  }
  evenement.target.reset();
  evenement.target.hidden = true;
});

function htmlRegistre(version) {
  const mouvements = (donnees.registre || []).slice()
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const libelles = {
    naissance: "Naissance", achat: "Achat", "don recu": "Don reçu",
    vente: "Vente", don: "Don", deces: "Décès", autre: "Autre"
  };
  let html = (version
    ? enteteVersionArchivee("Registre des entrées et sorties", version, mouvements)
    : "<p>Registre des entrées et sorties des animaux, édité le "
      + formaterDate(new Date().toISOString().slice(0, 10)) + ".</p>")
    + "<table><tr><th>Date</th><th>Sens</th><th>Motif</th><th>Animal</th>"
    + "<th>Race</th><th>Sexe</th><th>Robe</th><th>Identification</th><th>Naissance</th>"
    + "<th>Statut reproducteur</th><th>Provenance / destination</th><th>Précisions</th></tr>";
  mouvements.forEach(function (m) {
    html += "<tr><td>" + formaterDate(m.date) + "</td>"
      + "<td>" + (m.sens === "entree" ? "Entrée" : "Sortie") + "</td>"
      + "<td>" + echapperHtml(libelles[m.motif] || m.motif)
      + (m.correctionDe ? " (correction)" : "") + "</td>"
      + "<td>Chat — " + echapperHtml(m.nom) + "</td>"
      + "<td>" + echapperHtml(m.race || raceElevage()) + "</td>"
      + "<td>" + (m.sexe === "femelle" ? "♀" : m.sexe === "male" ? "♂" : "") + "</td>"
      + "<td>" + echapperHtml(m.robe || "") + "</td>"
      + "<td>" + echapperHtml(m.puce || "non renseignée") + "</td>"
      + "<td>" + (m.naissance ? formaterDate(m.naissance)
        : echapperHtml(m.ageInscription || "")) + "</td>"
      + "<td>" + echapperHtml(libelleSterilise(m.sterilise)) + "</td>"
      + "<td>" + echapperHtml([m.tiers, m.adresse].filter(Boolean).join(", ")) + "</td>"
      + "<td>" + echapperHtml([
          m.correctionDe ? "Correction de la ligne du "
            + formaterDate(((donnees.registre || []).find(function (x) {
                return x.id === m.correctionDe;
              }) || {}).date || "") + " — motif : " + (m.motifCorrection || "") : "",
          m.mereNom ? "Mère : " + m.mereNom
            + (m.merePuce ? " (identification " + m.merePuce + ")" : "") : "",
          m.pereNom ? "Père : " + m.pereNom : "",
          m.notes || ""
        ].filter(Boolean).join(" — ")) + "</td></tr>";
  });
  return html + "</table>";
}

document.getElementById("bouton-pdf-registre").addEventListener("click", function () {
  exporterPdf("Registre des entrées et sorties", htmlRegistre(null), true);
});

document.getElementById("bouton-archiver-registre").addEventListener("click", function () {
  const lignes = donnees.registre || [];
  archiverRegistre("entreesSorties", lignes,
    "Registre des entrées et sorties", htmlRegistre,
    lignes.filter(coordonneesTiersManquantes).length);
});

// ===== Session 26 : tableau de bord =====
function afficherTableauBord() {
  const zone = document.getElementById("tableau-bord");
  zone.innerHTML = "";
  const aujourdHui = new Date().toISOString().slice(0, 10);

  function bloc(titre, classe) {
    const section = document.createElement("div");
    section.className = "bloc-bord " + (classe || "");
    const h = document.createElement("h3");
    const texteTitre = document.createElement("span");
    texteTitre.textContent = titre;
    h.appendChild(texteTitre);
    const pastille = document.createElement("span");
    pastille.className = "pastille-compteur";
    pastille.hidden = true;
    h.appendChild(pastille);
    section.appendChild(h);
    const corps = document.createElement("div");
    corps.className = "corps-bord";
    section.appendChild(corps);
    h.addEventListener("click", function () {
      if (section.classList.contains("repliable")) {
        section.classList.toggle("ouverte");
      }
    });
    zone.appendChild(section);
    section._corps = corps;
    section._pastille = pastille;
    section._nb = 0;
    return section;
  }
  function ligne(section, texte, classe) {
    const p = document.createElement("p");
    p.textContent = texte;
    if (classe) p.className = classe;
    section._corps.appendChild(p);
    return p;
  }
  // Ligne d'alerte cliquable, comme les pesées : le lien mène
  // directement à l'écran où l'acte se valide.
  function ligneLien(section, texte, classe, titre, action) {
    const p = ligne(section, "", classe);
    const lien = document.createElement("button");
    lien.type = "button";
    lien.className = "lien-pesee";
    lien.textContent = texte + " ›";
    lien.title = titre;
    lien.addEventListener("click", action);
    p.appendChild(lien);
    return p;
  }
  function finaliserBloc(section, nombre) {
    section._pastille.textContent = nombre;
    section._pastille.hidden = nombre === 0;
    if (nombre > 5) section.classList.add("repliable");
  }

  // Alertes
  const alertes = bloc("Alertes", "bloc-alertes");
  let nbAlertes = 0;
  donnees.rendezVous
    .filter(function (r) { return !r.fait && r.date < aujourdHui; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    .forEach(function (r) {
      ligneLien(alertes, "Soin en retard : " + r.type + " — "
        + (r.chatId ? nomChat(r.chatId) : "tous les chats")
        + ", prévu le " + formaterDate(r.date), "alerte-rouge",
        "Ouvrir le calendrier pour valider le soin",
        function () {
          jourFiltre = r.date;
          moisAffiche = new Date(r.date + "T00:00:00");
          moisAffiche.setDate(1);
          afficherCalendrier();
          allerEcran("ecran-calendrier");
          document.getElementById("liste-rendez-vous")
            .scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      nbAlertes++;
    });
  donnees.tachesNettoyage.forEach(function (t) {
    const piece = donnees.pieces.find(function (p) { return p.id === t.pieceId; });
    let due = !t.derniereFois;
    if (t.derniereFois === aujourdHui) due = false;
    else if (t.derniereFois) {
      const prochaine = new Date(t.derniereFois + "T00:00:00");
      prochaine.setDate(prochaine.getDate() + t.frequenceJours);
      due = prochaine.toISOString().slice(0, 10) < aujourdHui;
    }
    if (due) {
      ligneLien(alertes, "Nettoyage en retard : " + t.libelle
        + (piece ? " (" + piece.nom + ")" : ""), "alerte-rouge",
        "Ouvrir la pièce pour valider le nettoyage",
        function () {
          if (!piece) { allerEcran("ecran-pieces"); return; }
          ouvrirFichePiece(piece.id);
          document.getElementById("liste-nettoyage")
            .scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      nbAlertes++;
    }
  });
  donnees.pieces.forEach(function (piece) {
    if (piece.temperatureCible == null) return;
    const releves = donnees.relevesTemperature
      .filter(function (r) { return r.pieceId === piece.id; })
      .sort(function (a, b) { return (a.date + a.heure) < (b.date + b.heure) ? -1 : 1; });
    const dernier = releves[releves.length - 1];
    if (dernier && Math.abs(dernier.valeur - piece.temperatureCible) >= 2) {
      ligneLien(alertes, "Température : " + piece.nom + " à " + dernier.valeur
        + " °C pour une cible de " + piece.temperatureCible + " °C", "alerte-orange",
        "Ouvrir la pièce pour saisir un relevé",
        function () {
          ouvrirFichePiece(piece.id);
          document.getElementById("formulaire-temperature")
            .scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      nbAlertes++;
    }
  });
  donnees.pieces.forEach(function (piece) {
    if (piece.hygrometrieCible == null) return;
    const releves = donnees.relevesHygrometrie
      .filter(function (r) { return r.pieceId === piece.id; })
      .sort(function (a, b) { return (a.date + a.heure) < (b.date + b.heure) ? -1 : 1; });
    const dernier = releves[releves.length - 1];
    if (dernier && Math.abs(dernier.valeur - piece.hygrometrieCible) >= 10) {
      ligneLien(alertes, "Hygrométrie : " + piece.nom + " à " + dernier.valeur
        + " % pour une cible de " + piece.hygrometrieCible + " %", "alerte-orange",
        "Ouvrir la pièce pour saisir un relevé",
        function () {
          ouvrirFichePiece(piece.id);
          document.getElementById("formulaire-temperature")
            .scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      nbAlertes++;
    }
  });


  (donnees.registre || []).forEach(function (m) {
    const jours = Math.round((new Date(aujourdHui) - new Date(m.date)) / 86400000);
    if (coordonneesTiersManquantes(m) && jours >= 0) {
      const p = ligne(alertes, "", "alerte-orange");
      const lien = document.createElement("button");
      lien.type = "button";
      lien.className = "lien-pesee";
      lien.textContent = "Registre : coordonnées du tiers à renseigner pour "
        + m.nom + " (" + formaterDate(m.date) + ") ›";
      lien.title = "Ouvrir le registre pour compléter";
      lien.addEventListener("click", function () { allerEcran("ecran-registre"); });
      p.appendChild(lien);
      nbAlertes++;
    }
  });
  if (typeof etatSynchro === "function"
      && etatSynchro().connecte && etatSynchro().reconnexionNecessaire) {
    const p = ligne(alertes, "", "alerte-orange");
    const lien = document.createElement("button");
    lien.type = "button";
    lien.className = "lien-pesee";
    lien.textContent = "Synchronisation Google Drive : reconnexion nécessaire, appuie pour reconnecter ›";
    lien.title = "Reconnecter Google Drive";
    lien.addEventListener("click", function () {
      document.getElementById("bouton-synchro-google").click();
    });
    p.appendChild(lien);
    nbAlertes++;
  }
  if (nbAlertes === 0) ligne(alertes, "Aucune alerte. Tout est en ordre.");
  finaliserBloc(alertes, nbAlertes);

  // Administration : l'archivage semestriel des registres, séparé des
  // alertes animaux. Le cadre n'apparaît que s'il a quelque chose à dire.
  const registresAArchiver = [
    ["entreesSorties", donnees.registre, "Registre des entrées et sorties", "ecran-registre"],
    ["sanitaire", donnees.sanitaire, "Registre sanitaire", "ecran-sanitaire"]
  ].filter(function (registre) { return archivageDu(registre[1]); });
  if (registresAArchiver.length) {
    const administration = bloc("🗂️ Administration", "bloc-administration");
    registresAArchiver.forEach(function (registre) {
      ligneLien(administration, registre[2]
        + " : version semestrielle à archiver", "ligne-administration",
        "Ouvrir le registre pour archiver",
        function () {
          allerEcran(registre[3]);
          const bouton = document.getElementById(
            registre[0] === "sanitaire"
              ? "bouton-archiver-sanitaire" : "bouton-archiver-registre");
          if (bouton) bouton.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
    });
    finaliserBloc(administration, registresAArchiver.length);
  }

  // Alertes de pesée (session 41), bloc dédié
  const blocPesees = bloc("⚖️ Pesées à faire", "bloc-pesees");
  let nbPesees = 0;
  const parametres = donnees.parametres || {};
  const seuilChaton = parametres.peseeChatonJours || 2;
  const seuilChat = parametres.peseeChatJours || 30;
  function dernierePesee(idAnimal) {
    const releves = donnees.relevesPoids
      .filter(function (r) { return r.chatId === idAnimal; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return releves[releves.length - 1] || null;
  }
  function alertePesee(idAnimal, nom, seuil, ouvrir) {
    const dernier = dernierePesee(idAnimal);
    let texte = null;
    if (!dernier) {
      texte = nom + " : aucune pesée enregistrée";
    } else {
      const jours = Math.round((new Date(aujourdHui) - new Date(dernier.date)) / 86400000);
      if (jours >= seuil) {
        texte = nom + " : dernière pesée il y a " + jours + " jour" + (jours > 1 ? "s" : "");
      }
    }
    if (!texte) return;
    const p = ligne(blocPesees, "", "alerte-orange");
    const lien = document.createElement("button");
    lien.type = "button";
    lien.className = "lien-pesee";
    lien.textContent = texte + " ›";
    lien.title = "Ouvrir la fiche pour peser";
    lien.addEventListener("click", ouvrir);
    p.appendChild(lien);
    nbPesees++;
  }
  chatsActifs().forEach(function (chat) {
    alertePesee(chat.id, chat.nom, seuilChat, function () { ouvrirFiche(chat.id); });
  });
  donnees.portees.forEach(function (portee) {
    portee.chatons.forEach(function (chaton) {
      if (chaton.promu || chaton.statut === "vendu") return;
      alertePesee(chaton.id,
        (chaton.nom || "Chaton") + " (portée de " + nomChat(portee.mereId) + ")",
        seuilChaton,
        function () { ouvrirFicheChaton(portee.id, chaton.id); });
    });
  });
  if (nbPesees === 0) ligne(blocPesees, "Toutes les pesées sont à jour.");
  finaliserBloc(blocPesees, nbPesees);

  // Aujourd'hui
  const jour = bloc("Aujourd'hui");
  let nbJour = 0;
  donnees.rendezVous
    .filter(function (r) { return !r.fait && r.date === aujourdHui; })
    .forEach(function (r) {
      ligneLien(jour, "Soin : " + r.type + " — "
        + (r.chatId ? nomChat(r.chatId) : "tous les chats"), "",
        "Ouvrir le calendrier pour valider le soin",
        function () {
          jourFiltre = r.date;
          moisAffiche = new Date(r.date + "T00:00:00");
          moisAffiche.setDate(1);
          afficherCalendrier();
          allerEcran("ecran-calendrier");
          document.getElementById("liste-rendez-vous")
            .scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      nbJour++;
    });
  donnees.tachesNettoyage.forEach(function (t) {
    if (!t.derniereFois || t.derniereFois === aujourdHui) return;
    const prochaine = new Date(t.derniereFois + "T00:00:00");
    prochaine.setDate(prochaine.getDate() + t.frequenceJours);
    if (prochaine.toISOString().slice(0, 10) === aujourdHui) {
      const piece = donnees.pieces.find(function (p) { return p.id === t.pieceId; });
      ligneLien(jour, "Nettoyage : " + t.libelle + (piece ? " (" + piece.nom + ")" : ""), "",
        "Ouvrir la pièce pour valider le nettoyage",
        function () {
          if (!piece) { allerEcran("ecran-pieces"); return; }
          ouvrirFichePiece(piece.id);
          document.getElementById("liste-nettoyage")
            .scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      nbJour++;
    }
  });
  if (nbJour === 0) ligne(jour, "Rien de prévu aujourd'hui.");
  finaliserBloc(jour, nbJour);

  // Chiffres clés
  const chiffres = bloc("L'élevage en chiffres");
  const reproductrices = chatsActifs().filter(function (c) { return c.statut === "reproductrice"; }).length;
  const reproducteurs = chatsActifs().filter(function (c) { return c.statut === "reproducteur"; }).length;
  ligne(chiffres, chatsActifs().length + " chats (" + reproductrices
    + " reproductrices, " + reproducteurs + " reproducteurs)");
  let libres = 0, reserves = 0, gardes = 0, vendus = 0;
  donnees.portees.forEach(function (portee) {
    portee.chatons.forEach(function (chaton) {
      if (chaton.promu) return;
      if (chaton.statut === "libre") libres++;
      else if (chaton.statut === "reserve") reserves++;
      else if (chaton.statut === "garde") gardes++;
      else if (chaton.statut === "vendu") vendus++;
    });
  });
  ligne(chiffres, donnees.portees.length + " portées, "
    + (libres + reserves + gardes + vendus) + " chatons ("
    + libres + " libres, " + reserves + " réservés, " + gardes + " gardés, "
    + vendus + " vendus)");
  const prochainRdv = donnees.rendezVous
    .filter(function (r) { return !r.fait && r.date >= aujourdHui; })
    .sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
  ligne(chiffres, prochainRdv
    ? "Prochain soin : " + prochainRdv.type + " le " + formaterDate(prochainRdv.date)
      + " — " + (prochainRdv.chatId ? nomChat(prochainRdv.chatId) : "tous les chats")
    : "Aucun soin planifié.");
}


// ===== Session 30 : notifications locales =====
function compterAlertesEtTaches() {
  const aujourdHui = new Date().toISOString().slice(0, 10);
  let alertes = donnees.rendezVous.filter(function (r) {
    return !r.fait && r.date < aujourdHui;
  }).length;
  donnees.tachesNettoyage.forEach(function (t) {
    if (!t.derniereFois) { alertes++; return; }
    const prochaine = new Date(t.derniereFois + "T00:00:00");
    prochaine.setDate(prochaine.getDate() + t.frequenceJours);
    if (prochaine.toISOString().slice(0, 10) < aujourdHui) alertes++;
  });
  let taches = donnees.rendezVous.filter(function (r) {
    return !r.fait && r.date === aujourdHui;
  }).length;
  donnees.tachesNettoyage.forEach(function (t) {
    if (!t.derniereFois) return;
    const prochaine = new Date(t.derniereFois + "T00:00:00");
    prochaine.setDate(prochaine.getDate() + t.frequenceJours);
    if (prochaine.toISOString().slice(0, 10) === aujourdHui) taches++;
  });
  return { alertes: alertes, taches: taches };
}

function notifierSiBesoin() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const aujourdHui = new Date().toISOString().slice(0, 10);
  if (localStorage.getItem("derniere-notification") === aujourdHui) return;
  const compte = compterAlertesEtTaches();
  if (compte.alertes === 0 && compte.taches === 0) return;
  const morceaux = [];
  if (compte.alertes > 0) morceaux.push(compte.alertes + " alerte" + (compte.alertes > 1 ? "s" : ""));
  if (compte.taches > 0) morceaux.push(compte.taches + " tâche" + (compte.taches > 1 ? "s" : "") + " aujourd'hui");
  const titre = "Suivi - " + ((donnees.parametres || {}).nom || "Astres Félins");
  const options = { body: morceaux.join(", ") + " à la chatterie.", tag: "rappel-quotidien" };
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready.then(function (registration) {
      registration.showNotification(titre, options);
    });
  } else {
    new Notification(titre, options);
  }
  localStorage.setItem("derniere-notification", aujourdHui);
}

function majBoutonNotifications() {
  const bouton = document.getElementById("bouton-notifications");
  if (!("Notification" in window)) {
    bouton.textContent = "Notifications non prises en charge";
    bouton.disabled = true;
  } else if (Notification.permission === "granted") {
    bouton.textContent = "Notifications activées";
    bouton.disabled = true;
  } else if (Notification.permission === "denied") {
    bouton.textContent = "Notifications refusées (réglages du navigateur)";
    bouton.disabled = true;
  }
}

document.getElementById("bouton-notifications").addEventListener("click", function () {
  if (!("Notification" in window)) return;
  Notification.requestPermission().then(function () {
    majBoutonNotifications();
    notifierSiBesoin();
  });
});

// ===== Initialisation =====
afficherChats();
afficherPieces();
afficherPortees();
remplirSelectMeres();
remplirSelectPeres();
afficherCalendrier();
remplirSelectChatsRdv();
remplirParametres();
afficherTableauBord();
document.getElementById("version-app").textContent =
  "Suivi Astres Félins — version " + VERSION_APP;

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
