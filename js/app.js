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
    li.textContent = chat.nom + " — " + chat.statut;
    liste.appendChild(li);
  });
}

afficherChats();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}