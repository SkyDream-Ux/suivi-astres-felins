// ===== Session 49 : synchronisation Google Drive =====
// Sauvegarde automatique dans un dossier Drive dédié, partagé entre
// les téléphones de l'élevage. L'identifiant client ci-dessous est
// public par conception : il identifie l'application auprès de Google,
// ce n'est pas un mot de passe.
const ID_CLIENT_GOOGLE = "627576382143-umivn6rifkmdbkgac8ebcpvqqc32vlgr.apps.googleusercontent.com";
const NOM_DOSSIER_DRIVE = "Suivi Astres Félins - sauvegarde";
const NOM_FICHIER_DRIVE = "sauvegarde-astres-felins.json";
const CLE_SYNCHRO = "suivi-astres-felins-synchro";

let jetonGoogle = null;
let clientJetonGoogle = null;
let minuteurSynchro = null;
let envoiEnCours = false;
let envoiEnAttente = false;

function etatSynchro() {
  try {
    return JSON.parse(localStorage.getItem(CLE_SYNCHRO)) || {};
  } catch (e) {
    return {};
  }
}

function enregistrerEtatSynchro(modifications) {
  const etat = Object.assign(etatSynchro(), modifications);
  localStorage.setItem(CLE_SYNCHRO, JSON.stringify(etat));
  afficherEtatSynchro();
  return etat;
}

function afficherEtatSynchro() {
  const zone = document.getElementById("etat-synchro");
  if (!zone) return;
  const etat = etatSynchro();
  if (!etat.connecte) {
    zone.textContent = "Non connecté. Connecte ton compte Google pour sauvegarder "
      + "automatiquement dans ton Drive et partager les données entre téléphones.";
  } else if (etat.reconnexionNecessaire) {
    zone.textContent = "Connecté, mais Google demande une reconfirmation. "
      + "Appuie sur Synchroniser maintenant pour rouvrir la fenêtre Google.";
  } else if (etat.derniereSauvegarde) {
    const date = new Date(etat.derniereSauvegarde);
    zone.textContent = "Connecté. Dernière sauvegarde sur Drive : "
      + date.toLocaleDateString("fr-FR") + " à "
      + date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ".";
  } else {
    zone.textContent = "Connecté. Première sauvegarde en cours…";
  }
  const bouton = document.getElementById("bouton-synchro-google");
  if (bouton) {
    bouton.textContent = !etat.connecte
      ? "Connecter Google Drive"
      : etat.reconnexionNecessaire
        ? "🔐 Reconnecter Google Drive"
        : "🔄 Synchroniser maintenant";
  }
}

function chargerBibliothequeGoogle() {
  return new Promise(function (resoudre, rejeter) {
    if (window.google && google.accounts && google.accounts.oauth2) {
      resoudre();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = function () { resoudre(); };
    script.onerror = function () { rejeter(new Error("bibliotheque")); };
    document.head.appendChild(script);
  });
}

function demanderJetonGoogle(interactif) {
  const etat = etatSynchro();
  if (!interactif && etat.jeton && etat.jetonExpireLe > Date.now()) {
    jetonGoogle = etat.jeton;
    return Promise.resolve(jetonGoogle);
  }
  return chargerBibliothequeGoogle().then(function () {
    return new Promise(function (resoudre, rejeter) {
      if (!clientJetonGoogle) {
        clientJetonGoogle = google.accounts.oauth2.initTokenClient({
          client_id: ID_CLIENT_GOOGLE,
          scope: "https://www.googleapis.com/auth/drive.file",
          callback: function () {},
          error_callback: function () {}
        });
      }
      clientJetonGoogle.callback = function (reponse) {
        if (reponse && reponse.access_token) {
          jetonGoogle = reponse.access_token;
          enregistrerEtatSynchro({
            reconnexionNecessaire: false,
            jeton: jetonGoogle,
            jetonExpireLe: Date.now() + ((reponse.expires_in || 3600) - 120) * 1000
          });
          resoudre(jetonGoogle);
        } else {
          rejeter(new Error("refus"));
        }
      };
      clientJetonGoogle.error_callback = function () {
        rejeter(new Error("refus"));
      };
      clientJetonGoogle.requestAccessToken({
        prompt: interactif ? "consent" : ""
      });
    });
  });
}

function appelDrive(url, options) {
  options = options || {};
  options.headers = Object.assign(
    { Authorization: "Bearer " + jetonGoogle }, options.headers || {});
  return fetch(url, options).then(function (reponse) {
    if (reponse.status === 401) {
      jetonGoogle = null;
      throw new Error("jeton-expire");
    }
    if (!reponse.ok) throw new Error("drive-" + reponse.status);
    return reponse;
  });
}

function trouverDossierDrive() {
  const etat = etatSynchro();
  if (etat.dossierId) return Promise.resolve(etat.dossierId);
  const requete = encodeURIComponent(
    "name = '" + NOM_DOSSIER_DRIVE + "' and mimeType = 'application/vnd.google-apps.folder' and trashed = false");
  return appelDrive("https://www.googleapis.com/drive/v3/files?q=" + requete
      + "&fields=files(id,name)")
    .then(function (r) { return r.json(); })
    .then(function (resultat) {
      if (resultat.files && resultat.files.length > 0) {
        enregistrerEtatSynchro({ dossierId: resultat.files[0].id });
        return resultat.files[0].id;
      }
      return appelDrive("https://www.googleapis.com/drive/v3/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: NOM_DOSSIER_DRIVE,
          mimeType: "application/vnd.google-apps.folder"
        })
      }).then(function (r) { return r.json(); })
        .then(function (dossier) {
          enregistrerEtatSynchro({ dossierId: dossier.id });
          return dossier.id;
        });
    });
}

function trouverFichierDrive(dossierId) {
  const requete = encodeURIComponent(
    "name = '" + NOM_FICHIER_DRIVE + "' and '" + dossierId + "' in parents and trashed = false");
  return appelDrive("https://www.googleapis.com/drive/v3/files?q=" + requete
      + "&fields=files(id,name,modifiedTime)")
    .then(function (r) { return r.json(); })
    .then(function (resultat) {
      return resultat.files && resultat.files.length > 0 ? resultat.files[0] : null;
    });
}

function envoyerSauvegardeDrive() {
  if (!etatSynchro().connecte) return Promise.resolve(false);
  if (envoiEnCours) {
    envoiEnAttente = true;
    return Promise.resolve(false);
  }
  envoiEnCours = true;
  const obtenirJeton = jetonGoogle
    ? Promise.resolve(jetonGoogle)
    : demanderJetonGoogle(false);
  return obtenirJeton
    .then(trouverDossierDrive)
    .then(function (dossierId) {
      return trouverFichierDrive(dossierId).then(function (fichier) {
        const contenu = JSON.stringify(donnees);
        if (fichier) {
          return appelDrive(
            "https://www.googleapis.com/upload/drive/v3/files/" + fichier.id
              + "?uploadType=media",
            { method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: contenu });
        }
        const frontiere = "----suivi-astres-felins";
        const corps = "--" + frontiere + "\r\n"
          + "Content-Type: application/json; charset=UTF-8\r\n\r\n"
          + JSON.stringify({ name: NOM_FICHIER_DRIVE, parents: [dossierId] })
          + "\r\n--" + frontiere + "\r\n"
          + "Content-Type: application/json\r\n\r\n"
          + contenu
          + "\r\n--" + frontiere + "--";
        return appelDrive(
          "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
          { method: "POST",
            headers: { "Content-Type": "multipart/related; boundary=" + frontiere },
            body: corps });
      });
    })
    .then(function () {
      enregistrerEtatSynchro({
        derniereSauvegarde: new Date().toISOString(),
        derniereModificationLocale: donnees.modifieLe || null
      });
      return true;
    })
    .catch(function () {
      return false;
    })
    .then(function (resultat) {
      envoiEnCours = false;
      if (envoiEnAttente) {
        envoiEnAttente = false;
        return envoyerSauvegardeDrive();
      }
      return resultat;
    });
}

function recupererSauvegardeDrive() {
  if (!etatSynchro().connecte) return Promise.resolve(false);
  const obtenirJeton = jetonGoogle
    ? Promise.resolve(jetonGoogle)
    : demanderJetonGoogle(false);
  return obtenirJeton
    .then(trouverDossierDrive)
    .then(trouverFichierDrive)
    .then(function (fichier) {
      if (!fichier) return false;
      return appelDrive(
        "https://www.googleapis.com/drive/v3/files/" + fichier.id + "?alt=media")
        .then(function (r) { return r.json(); })
        .then(function (distantes) {
          if (!distantes || !Array.isArray(distantes.chats)) return false;
          const dateDistante = distantes.modifieLe || "";
          const dateLocale = donnees.modifieLe || "";
          if (dateDistante > dateLocale) {
            localStorage.setItem(CLE, JSON.stringify(distantes));
            enregistrerEtatSynchro({
              derniereSauvegarde: new Date().toISOString(),
              derniereModificationLocale: dateDistante
            });
            location.reload();
            return true;
          }
          return false;
        });
    })
    .catch(function () { return false; });
}

function planifierSynchro() {
  if (!etatSynchro().connecte) return;
  if (minuteurSynchro) clearTimeout(minuteurSynchro);
  minuteurSynchro = setTimeout(function () {
    envoyerSauvegardeDrive();
  }, 3000);
}

document.getElementById("bouton-synchro-google").addEventListener("click", function () {
  if (etatSynchro().connecte) {
    recupererSauvegardeDrive().then(function (recuperee) {
      if (!recuperee) return envoyerSauvegardeDrive();
    }).then(function () {
      afficherEtatSynchro();
    });
    return;
  }
  demanderJetonGoogle(true)
    .then(function () {
      enregistrerEtatSynchro({ connecte: true });
      return recupererSauvegardeDrive();
    })
    .then(function (recuperee) {
      if (!recuperee) return envoyerSauvegardeDrive();
    })
    .then(function () {
      afficherEtatSynchro();
      informerDansApp("Google Drive connecté. Tes données seront sauvegardées automatiquement "
        + "dans le dossier « " + NOM_DOSSIER_DRIVE + " » de ton Drive.");
    })
    .catch(function () {
      informerDansApp("Connexion à Google Drive impossible ou refusée. "
        + "Vérifie que ton compte est bien dans les utilisateurs tests du projet, "
        + "puis réessaie.");
    });
});

afficherEtatSynchro();
if (etatSynchro().connecte) {
  if (etatSynchro().jeton && etatSynchro().jetonExpireLe > Date.now()) {
    recupererSauvegardeDrive();
  } else {
    // Renouvellement silencieux : Google repond sans fenetre quand la
    // session et l'autorisation sont deja en place. En cas de refus ou
    // de silence, on signale la reconnexion, sans fenetre surprise :
    // les navigateurs bloquent les fenetres sans geste de l'utilisateur.
    let repondu = false;
    const garde = setTimeout(function () {
      if (!repondu) enregistrerEtatSynchro({ reconnexionNecessaire: true });
    }, 8000);
    demanderJetonGoogle(false).then(function () {
      repondu = true;
      clearTimeout(garde);
      recupererSauvegardeDrive();
    }).catch(function () {
      repondu = true;
      clearTimeout(garde);
      enregistrerEtatSynchro({ reconnexionNecessaire: true });
    });
  }
}
