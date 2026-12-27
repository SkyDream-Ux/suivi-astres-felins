const boutons = document.querySelectorAll("#onglets button");

boutons.forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    // Masquer tous les écrans, afficher celui demandé
    document.querySelectorAll("main section").forEach(function (section) {
      section.hidden = section.id !== bouton.dataset.ecran;
    });
    // Mettre en évidence l'onglet actif
    boutons.forEach(function (b) {
      b.classList.toggle("actif", b === bouton);
    });
  });
});

let donnees = chargerDonnees();

function afficherChats() {
  const liste = document.getElementById("liste-chats");
  const messageVide = document.getElementById("chats-vide");
  liste.innerHTML = "";
  messageVide.hidden = donnees.chats.length > 0;

  donnees.chats.forEach(function (chat) {
    const li = document.createElement("li");

    const texte = document.createElement("button");
    texte.className = "nom-chat";
    texte.textContent = chat.nom + " — " + chat.statut;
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
    boutonSupprimer.textContent = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      if (confirm("Supprimer " + chat.nom + " ?")) {
        donnees.chats = donnees.chats.filter(function (c) { return c.id !== chat.id; });
        sauvegarderDonnees(donnees);
        afficherChats();
      }
    });
    li.appendChild(boutonSupprimer);

    liste.appendChild(li);
  });
}

function commencerModification(chat) {
  chatEnModification = chat.id;
  document.getElementById("champ-nom").value = chat.nom;
  document.getElementById("champ-sexe").value = chat.sexe;
  document.getElementById("champ-naissance").value = chat.dateNaissance || "";
  document.getElementById("champ-robe").value = chat.robe || "";
  document.getElementById("champ-statut").value = chat.statut;
  document.getElementById("titre-formulaire").textContent = "Modifier " + chat.nom;
  document.getElementById("bouton-valider").textContent = "Enregistrer";
  document.getElementById("bouton-annuler").hidden = false;
  formulaire.scrollIntoView();
}

document.getElementById("bouton-annuler").addEventListener("click", reinitialiserFormulaire);

afficherChats();


let chatEnModification = null; // id du chat en cours d'édition, ou null

function nouvelId(prefixe) {
  return prefixe + "-" + Date.now();
}

const formulaire = document.getElementById("formulaire-chat");

formulaire.addEventListener("submit", function (evenement) {
  evenement.preventDefault(); // empêcher le rechargement de la page

  const valeurs = {
    nom: document.getElementById("champ-nom").value.trim(),
    sexe: document.getElementById("champ-sexe").value,
    dateNaissance: document.getElementById("champ-naissance").value,
    robe: document.getElementById("champ-robe").value.trim(),
    statut: document.getElementById("champ-statut").value
  };

  if (chatEnModification) {
    const chat = donnees.chats.find(function (c) { return c.id === chatEnModification; });
    Object.assign(chat, valeurs);
  } else {
    valeurs.id = nouvelId("chat");
    valeurs.notes = "";
    donnees.chats.push(valeurs);
  }

  sauvegarderDonnees(donnees);
  afficherChats();
  reinitialiserFormulaire();
});

function reinitialiserFormulaire() {
  formulaire.reset();
  chatEnModification = null;
  document.getElementById("titre-formulaire").textContent = "Ajouter un chat";
  document.getElementById("bouton-valider").textContent = "Ajouter";
  document.getElementById("bouton-annuler").hidden = true;
}

let chatAffiche = null; // id du chat dont la fiche est ouverte

function formaterDate(iso) {
  if (!iso) return "non renseignée";
  const parties = iso.split("-");
  return parties[2] + "/" + parties[1] + "/" + parties[0];
}

function calculerAge(iso) {
  if (!iso) return "";
  const naissance = new Date(iso);
  const aujourdHui = new Date();
  let mois = (aujourdHui.getFullYear() - naissance.getFullYear()) * 12
           + (aujourdHui.getMonth() - naissance.getMonth());
  if (aujourdHui.getDate() < naissance.getDate()) mois--;
  if (mois < 24) return mois + " mois";
  const ans = Math.floor(mois / 12);
  const reste = mois % 12;
  return ans + " an" + (ans > 1 ? "s" : "") + (reste ? " et " + reste + " mois" : "");
}

function ouvrirFiche(id) {
  const chat = donnees.chats.find(function (c) { return c.id === id; });
  if (!chat) return;
  chatAffiche = id;

  document.getElementById("fiche-nom").textContent = chat.nom;
  document.getElementById("champ-date-poids").value = new Date().toISOString().slice(0, 10);
  afficherReleves();

  const details = document.getElementById("fiche-details");
  details.innerHTML = "";
  const lignes = [
    ["Sexe", chat.sexe === "femelle" ? "Femelle" : "Mâle"],
    ["Statut", chat.statut],
    ["Robe", chat.robe || "non renseignée"],
    ["Naissance", formaterDate(chat.dateNaissance)],
    ["Âge", calculerAge(chat.dateNaissance) || "inconnu"]
  ];
  lignes.forEach(function (ligne) {
    const dt = document.createElement("dt");
    dt.textContent = ligne[0];
    const dd = document.createElement("dd");
    dd.textContent = ligne[1];
    details.appendChild(dt);
    details.appendChild(dd);
  });

  document.getElementById("fiche-notes").value = chat.notes || "";

  document.querySelectorAll("main section").forEach(function (section) {
    section.hidden = section.id !== "ecran-fiche-chat";
  });
}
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

  // Historique du plus récent au plus ancien
  releves.slice().reverse().forEach(function (releve) {
    const li = document.createElement("li");
    const texte = document.createElement("span");
    texte.textContent = formaterDate(releve.date) + " — " + releve.grammes + " g";
    li.appendChild(texte);

    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      donnees.relevesPoids = donnees.relevesPoids.filter(function (r) { return r.id !== releve.id; });
      sauvegarderDonnees(donnees);
      afficherReleves();
    });
    li.appendChild(boutonSupprimer);
    liste.appendChild(li);
  });

  dessinerCourbe(releves);
}

function dessinerCourbe(releves) {
  const canvas = document.getElementById("courbe-poids");
  const ctx = canvas.getContext("2d");
  const largeur = canvas.width;
  const hauteur = canvas.height;
  const marge = 50;
  ctx.clearRect(0, 0, largeur, hauteur);
  if (releves.length < 2) return;

  const temps = releves.map(function (r) { return new Date(r.date).getTime(); });
  const poids = releves.map(function (r) { return r.grammes; });
  const tempsMin = Math.min.apply(null, temps);
  const tempsMax = Math.max.apply(null, temps);
  let poidsMin = Math.min.apply(null, poids);
  let poidsMax = Math.max.apply(null, poids);
  // Un peu d'air au-dessus et au-dessous de la courbe
  const amplitude = (poidsMax - poidsMin) || 100;
  poidsMin -= amplitude * 0.1;
  poidsMax += amplitude * 0.1;

  function x(tempsValeur) {
    if (tempsMax === tempsMin) return largeur / 2;
    return marge + (tempsValeur - tempsMin) / (tempsMax - tempsMin) * (largeur - marge * 2);
  }
  function y(poidsValeur) {
    return hauteur - marge - (poidsValeur - poidsMin) / (poidsMax - poidsMin) * (hauteur - marge * 2);
  }

  // Axes
  ctx.strokeStyle = "#ccc";
  ctx.beginPath();
  ctx.moveTo(marge, marge / 2);
  ctx.lineTo(marge, hauteur - marge);
  ctx.lineTo(largeur - marge / 2, hauteur - marge);
  ctx.stroke();

  // Étiquettes min et max
  ctx.fillStyle = "#666";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText(Math.round(poidsMax) + " g", 4, marge / 2 + 8);
  ctx.fillText(Math.round(poidsMin) + " g", 4, hauteur - marge);
  ctx.fillText(formaterDate(releves[0].date), marge, hauteur - marge + 32);
  const derniereDate = formaterDate(releves[releves.length - 1].date);
  ctx.fillText(derniereDate, largeur - marge - ctx.measureText(derniereDate).width, hauteur - marge + 32);

  // La courbe
  ctx.strokeStyle = "#e67e22";
  ctx.lineWidth = 4;
  ctx.beginPath();
  releves.forEach(function (releve, i) {
    const px = x(temps[i]);
    const py = y(releve.grammes);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();

  // Les points
  ctx.fillStyle = "#e67e22";
  releves.forEach(function (releve, i) {
    ctx.beginPath();
    ctx.arc(x(temps[i]), y(releve.grammes), 7, 0, Math.PI * 2);
    ctx.fill();
  });
}

let pieceEnModification = null;

function afficherPieces() {
  const liste = document.getElementById("liste-pieces");
  const messageVide = document.getElementById("pieces-vide");
  liste.innerHTML = "";
  messageVide.hidden = donnees.pieces.length > 0;

  donnees.pieces.forEach(function (piece) {
    const li = document.createElement("li");

    const texte = document.createElement("span");
    texte.textContent = piece.nom + " — " + piece.usage
      + (piece.temperatureCible ? " — cible " + piece.temperatureCible + " °C" : "");
    li.appendChild(texte);

    const boutonModifier = document.createElement("button");
    boutonModifier.textContent = "Modifier";
    boutonModifier.addEventListener("click", function () {
      commencerModificationPiece(piece);
    });
    li.appendChild(boutonModifier);

    const boutonSupprimer = document.createElement("button");
    boutonSupprimer.textContent = "Supprimer";
    boutonSupprimer.addEventListener("click", function () {
      if (confirm("Supprimer la pièce " + piece.nom + " ?")) {
        donnees.pieces = donnees.pieces.filter(function (p) { return p.id !== piece.id; });
        // Nettoyer aussi ses relevés et tâches, pour ne pas laisser d'orphelins
        donnees.relevesTemperature = donnees.relevesTemperature.filter(function (r) { return r.pieceId !== piece.id; });
        donnees.tachesNettoyage = donnees.tachesNettoyage.filter(function (t) { return t.pieceId !== piece.id; });
        sauvegarderDonnees(donnees);
        afficherPieces();
      }
    });
    li.appendChild(boutonSupprimer);

    liste.appendChild(li);
  });
}

const formulairePiece = document.getElementById("formulaire-piece");

formulairePiece.addEventListener("submit", function (evenement) {
  evenement.preventDefault();

  const temperature = document.getElementById("champ-piece-temperature").value;
  const valeurs = {
    nom: document.getElementById("champ-piece-nom").value.trim(),
    usage: document.getElementById("champ-piece-usage").value,
    temperatureCible: temperature === "" ? null : Number(temperature),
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
  document.getElementById("champ-piece-notes").value = piece.notes || "";
  document.getElementById("titre-formulaire-piece").textContent = "Modifier " + piece.nom;
  document.getElementById("bouton-valider-piece").textContent = "Enregistrer";
  document.getElementById("bouton-annuler-piece").hidden = false;
  formulairePiece.scrollIntoView();
}

document.getElementById("bouton-annuler-piece").addEventListener("click", reinitialiserFormulairePiece);

afficherPieces();

document.getElementById("bouton-enregistrer-notes").addEventListener("click", function () {
  const chat = donnees.chats.find(function (c) { return c.id === chatAffiche; });
  if (!chat) return;
  chat.notes = document.getElementById("fiche-notes").value;
  sauvegarderDonnees(donnees);
  alert("Notes enregistrées pour " + chat.nom + ".");
});

document.getElementById("bouton-retour-chats").addEventListener("click", function () {
  chatAffiche = null;
  document.querySelectorAll("main section").forEach(function (section) {
    section.hidden = section.id !== "ecran-chats";
  });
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
  afficherReleves();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}