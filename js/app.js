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

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}