"use strict";
const COULEURS = { rouge: "Rouge", blanc: "Blanc", rose: "Rosé", orange: "Orange", bulles: "Bulles", doux: "Doux", fortifie: "Fortifié", spiritueux: "Spiritueux" };
const COULEURS_VIN = Object.entries(COULEURS).filter(([c]) => c !== "spiritueux");
const TYPES_SPIRITUEUX = ["Whisky", "Rhum", "Cognac", "Armagnac", "Calvados", "Gin", "Genièvre", "Vodka", "Tequila ou mezcal", "Eau-de-vie", "Grappa ou marc", "Anisé", "Liqueur", "Autre spiritueux"];
const estSpiritueux = v => v?.couleur === "spiritueux";
// « Rouge » pour un vin, « Whisky » pour un spiritueux.
const genre = v => estSpiritueux(v) ? v.spiritueux : COULEURS[v.couleur];
const precisions = v => estSpiritueux(v) ? [v.spiritueux, v.age, v.degre != null && `${nb(v.degre, 1)} %`].filter(Boolean).join(", ") : "";
const TYPES_PHOTO = { avant: "Étiquette avant", arriere: "Étiquette arrière", autre: "Autre photo" };
const MOTIFS = { achat: "Entrée", bue: "Bue", offerte: "Offerte", perdue: "Perdue ou cassée", correction: "Correction" };

// La plus récente en premier : elle donne le numéro affiché sur l'écran principal.
const VERSIONS = [
  { numero: "1.8.1", date: "2027-01-02", nouveautes: ["Dégustations : recherche, filtres par couleur, pays et sélection, tri"] },
  { numero: "1.8", date: "2027-01-01", nouveautes: ["Spiritueux : type, degré et âge", "Fiche de dégustation propre aux spiritueux, à l'écran et à imprimer"] },
  { numero: "1.7.1", date: "2027-01-01", nouveautes: ["Dégustation : arômes détaillés en bouche, comme au nez"] },
  { numero: "1.7", date: "2026-12-31", nouveautes: ["Fiche de dégustation à cocher : œil, nez, bouche, harmonie", "Dégustation libre pour un vin hors cave, avec photos et lecture d'étiquette", "Ajout à la cave d'un vin dégusté ailleurs", "Impression de la fiche de dégustation, remplie ou vierge"] },
  { numero: "1.6.1", date: "2026-12-31", nouveautes: ["Gestion du stock mini et maxi directement sur la fiche du vin"] },
  { numero: "1.6", date: "2026-12-31", nouveautes: ["Gestion du stock mini et maxi, activée vin par vin", "Onglet Réapprovisionner avec les quantités à commander", "Impression de la liste de réapprovisionnement", "Utilisateurs administrateurs ou en lecture seule"] },
  { numero: "1.5", date: "2026-12-31", nouveautes: ["Photos en option dans la liste à imprimer"] },
  { numero: "1.4", date: "2026-12-31", nouveautes: ["Logo sur tous les écrans : un appui ramène à l'accueil", "Confirmation avant de quitter une fiche non enregistrée"] },
  { numero: "1.3", date: "2026-12-31", nouveautes: ["Logo La cave de Damien à l'accueil, à la connexion et au démarrage", "Nouvelle icône pour lancer l'application"] },
  { numero: "1.2", date: "2026-12-31", nouveautes: ["Filtre par couleur à côté de la recherche", "Couleur orange, pour les blancs de macération"] },
  { numero: "1.1", date: "2026-12-31", nouveautes: ["Onglet Paramètres, avec mode automatique, clair ou sombre", "Suivi des sauvegardes et changement du mot de passe", "Numéro de version et nouveautés sur l'écran principal", "Mises à jour prises en compte dès l'ouverture suivante"] },
  { numero: "1.0", date: "2026-12-31", nouveautes: ["Stock par couleur, entrées, sorties et historique", "Plusieurs photos par vin", "Lecture d'étiquette", "Notes de dégustation", "Impression de la liste et des fiches", "Consultation sans réseau", "Sauvegarde chaque dimanche"] }
];

const cfg = window.CAVE_CONFIG || {};
const source = cfg.url && cfg.cle ? sourceSupabase(cfg) : sourceDemo();
const app = document.getElementById("app");
const dialogue = document.getElementById("dialogue");
const message = document.getElementById("message");

let D = { vins: [], mouvements: [], degustations: [], photos: [], membres: [], moi: null, horsLigne: false };
let filtre = { texte: "", couleur: "", vue: "stock", tri: "nom" };
let prises = [];           // photos prises dans le formulaire, pas encore envoyées
let dejaLa = [], aRetirer = []; // photos déjà enregistrées d'une dégustation en cours de modification
let connecte = false;

/* ---------- Outils ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nb = (n, d = 0) => Number(n).toLocaleString("fr-BE", { maximumFractionDigits: d });
const euros = n => Number(n).toLocaleString("fr-BE", { style: "currency", currency: "EUR" });
const bouteilles = n => `${nb(n)} bouteille${n > 1 ? "s" : ""}`;
const dateFr = d => new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
const aujourdhui = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const simple = s => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const de = (table, vinId) => D[table].filter(l => l.vin_id === vinId);
const vinDe = id => D.vins.find(v => v.id === id);
// « 4 vins et 2 spiritueux »
const references = l => { const s = l.filter(estSpiritueux).length, v = l.length - s; return [(v || !s) && `${nb(v)} vin${v > 1 ? "s" : ""}`, s && `${nb(s)} spiritueux`].filter(Boolean).join(" et "); };
const titre = v => [v.nom, v.millesime].filter(Boolean).join(" ");
const photosDe = id => { const o = Object.keys(TYPES_PHOTO); return de("photos", id).sort((a, b) => o.indexOf(a.type) - o.indexOf(b.type)); };

function etat(v) {
  const an = new Date().getFullYear();
  if (v.boire_a && v.boire_a < an) return { cle: "passe", texte: `À boire avant ${v.boire_a}, dépassé`, classe: "urgent" };
  if (v.boire_a === an) return { cle: "vite", texte: "À boire cette année", classe: "urgent" };
  if (v.boire_de && v.boire_de > an) return { cle: "jeune", texte: `À attendre jusqu'en ${v.boire_de}`, classe: "jeune" };
  if (v.boire_de || v.boire_a) return { cle: "pret", texte: v.boire_a ? `À boire jusqu'en ${v.boire_a}` : "Prêt à boire", classe: "" };
  return null;
}

// Mini / maxi : on recommande dès que le stock atteint le mini, pour remonter au maxi.
const aCommander = v => v.suivi_stock && v.quantite <= v.stock_min ? v.stock_max - v.quantite : 0;

let minuterie;
function dire(texte, action) {
  clearTimeout(minuterie);
  message.innerHTML = `<span>${esc(texte)}</span>`;
  if (action) {
    const b = document.createElement("button");
    b.textContent = action.nom;
    b.onclick = () => { message.hidden = true; action.faire(); };
    message.append(b);
  }
  message.hidden = false;
  minuterie = setTimeout(() => { message.hidden = true; }, action ? 9000 : 4500);
}
function expliquer(e) {
  console.error(e);
  if (estReseau(e)) return "Pas de réseau. Rien n'a été enregistré, réessayez une fois connecté.";
  if (e?.code === "23514" || /insuffisant/i.test(e?.message)) return "Valeur refusée : vérifiez le stock et les années.";
  return "Enregistrement impossible : " + (e?.message || "erreur inconnue");
}

const urls = new Map();
function poserPhotos(racine = document) {
  return Promise.all([...racine.querySelectorAll("img[data-photo]")].map(async img => {
    const chemin = img.dataset.photo;
    try {
      if (!urls.has(chemin)) urls.set(chemin, source.lirePhoto(chemin).then(b => URL.createObjectURL(b)));
      img.src = await urls.get(chemin);
      await img.decode();
    } catch { urls.delete(chemin); img.alt = "Photo indisponible"; }
  }));
}
const VIDE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
const image = (p, alt, classe = "") => `<img class="${classe}" src="${VIDE}" alt="${esc(alt)}" ${p ? `data-photo="${esc(p.chemin)}"` : ""}>`;
const capsule = (v, n = v.quantite) => `<span class="capsule c-${n ? v.couleur : "vide"}" aria-label="${bouteilles(n)}">${nb(n)}</span>`;

async function reduire(fichier) {
  const bmp = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, non) => c.toBlob(b => b ? ok(b) : non(new Error("Photo illisible")), "image/jpeg", .78));
}
// Android : l'appareil photo n'apparaît pas toujours dans le sélecteur, d'où deux boutons distincts.
function choisirPhoto(appareil) {
  return new Promise(ok => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = "image/*";
    if (appareil) i.capture = "environment"; else i.multiple = true;
    i.onchange = () => ok([...i.files]);
    i.oncancel = () => ok([]);
    i.click();
  });
}

/* ---------- Écrans ---------- */
function tete(contenu, dessous = "") {
  return `<header class="tete"><div><div class="entete"><a href="#cave" data-action="accueil" aria-label="Revenir à l'accueil"><img class="logo" src="icones/logo.webp" alt="" width="640" height="640"></a><div>${contenu}</div></div>${dessous}</div></header>`;
}
function barre(ici) {
  return `<nav class="barre" aria-label="Navigation"><div>
    <a href="#cave" ${ici === "cave" ? 'aria-current="page"' : ""}>Cave</a>
    <a href="#degustations" ${ici === "notes" ? 'aria-current="page"' : ""}>Dégustations</a>
    <a href="#parametres" ${ici === "parametres" ? 'aria-current="page"' : ""}>Paramètres</a>
    <a class="bouton ecriture" href="#nouveau" aria-label="Ajouter une bouteille">Ajouter</a></div></nav>`;
}
const bandeau = () => D.horsLigne ? `<p class="bandeau">Pas de réseau : vous consultez la dernière copie de la cave. Les modifications attendront la connexion.</p>`
  : source.demo ? `<p class="bandeau">Cave de démonstration. Vos essais disparaissent quand vous fermez la page.</p>` : "";

function ecranConnexion(erreur = "") {
  app.innerHTML = `<main class="connexion"><div>
    <h1><img class="logo" src="icones/logo.webp" alt="La cave de Damien" width="640" height="640"></h1>
    <form data-form="connexion">
      <label>Adresse email<input class="champ" type="email" name="email" autocomplete="username" required></label>
      <label>Mot de passe<input class="champ" type="password" name="mdp" autocomplete="current-password" required></label>
      <p class="erreur" role="alert">${esc(erreur)}</p>
      <button class="bouton">Ouvrir la cave</button>
    </form></div></main>`;
}

function ecranCave() {
  const total = D.vins.reduce((s, v) => s + v.quantite, 0);
  const refs = D.vins.filter(v => v.quantite).length;
  const nbReappro = D.vins.filter(aCommander).length;
  const parCouleur = Object.keys(COULEURS).map(c => [c, D.vins.filter(v => v.couleur === c).reduce((s, v) => s + v.quantite, 0)]).filter(([, n]) => n);
  app.innerHTML = tete(`
    <div class="ligne enseigne"><span>La cave de Damien <button class="lien version" data-action="versions" aria-label="Version ${VERSIONS[0].numero}, voir les nouveautés">v${VERSIONS[0].numero}</button></span></div>
    <h1>${bouteilles(total)}</h1>
    <div class="ligne"><p>${references(D.vins.filter(v => v.quantite))} en cave</p>${refs ? `<a class="lien" href="#imprimer">Imprimer la liste</a>` : ""}</div>`, `<div class="couleurs" role="group" aria-label="Filtrer par couleur">${parCouleur.map(([c, n]) =>
      `<button data-couleur="${c}" aria-pressed="${filtre.couleur === c}"><span class="capsule c-${c}">${nb(n)}</span>${COULEURS[c]}</button>`).join("")}</div>`) +
    `<main class="page">${bandeau()}
    <div class="outils">
      <label><span class="lecteur">Rechercher</span><input type="search" id="recherche" placeholder="Rechercher" value="${esc(filtre.texte)}"></label>
      <label><span class="lecteur">Couleur</span><select id="couleur"><option value="">Couleur</option>${Object.entries(COULEURS).map(([c, t]) => `<option value="${c}" ${filtre.couleur === c ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label><span class="lecteur">Trier par</span><select id="tri">
        ${[["nom", "Tri : nom"], ["millesime", "Tri : millésime"], ["boire", "Tri : à boire d'abord"], ["emplacement", "Tri : emplacement"], ["recent", "Tri : ajout récent"]].map(([k, t]) => `<option value="${k}" ${filtre.tri === k ? "selected" : ""}>${t}</option>`).join("")}
      </select></label></div>
    <div class="onglets" role="group" aria-label="Afficher">
      ${[["stock", "En cave"], ["boire", "À boire vite"], ["fini", "Terminés"], ["reappro", `Réapprovisionner${nbReappro ? ` (${nbReappro})` : ""}`]].map(([k, t]) => `<button data-vue="${k}" aria-pressed="${filtre.vue === k}">${t}</button>`).join("")}
    </div>
    <div id="liste"></div></main>${barre("cave")}`;
  montrerFiltre();
  liste();
}

function liste() {
  const mots = simple(filtre.texte).split(/\s+/).filter(Boolean);
  const vins = D.vins.filter(v => {
    if (filtre.couleur && v.couleur !== filtre.couleur) return false;
    if (filtre.vue === "reappro" ? !aCommander(v) : filtre.vue === "fini" ? v.quantite : !v.quantite) return false;
    if (filtre.vue === "boire" && !["vite", "passe"].includes(etat(v)?.cle)) return false;
    const t = simple([v.nom, v.producteur, v.appellation, v.region, v.pays, v.millesime, v.cepages, v.emplacement, COULEURS[v.couleur], v.spiritueux, v.age].join(" "));
    return mots.every(m => t.includes(m));
  });
  const alpha = (a, b) => String(a ?? "\uffff").localeCompare(String(b ?? "\uffff"), "fr", { numeric: true });
  const tris = {
    nom: (a, b) => alpha(a.nom, b.nom),
    millesime: (a, b) => (a.millesime ?? 9999) - (b.millesime ?? 9999),
    boire: (a, b) => (a.boire_a ?? 9999) - (b.boire_a ?? 9999),
    emplacement: (a, b) => alpha(a.emplacement || null, b.emplacement || null),
    recent: (a, b) => b.created_at.localeCompare(a.created_at)
  };
  vins.sort((a, b) => tris[filtre.tri](a, b) || alpha(a.nom, b.nom));
  const zone = document.getElementById("liste");
  if (!vins.length) {
    zone.innerHTML = !D.vins.length
      ? `<div class="vide"><h2>La cave est vide</h2><p class="ecriture">Photographiez une première étiquette pour commencer.</p><a class="bouton ecriture" href="#nouveau">Ajouter une bouteille</a></div>`
      : `<div class="vide"><h2>Rien ici</h2><p>${filtre.vue === "boire" && !mots.length ? "Aucune bouteille n'arrive en fin de garde."
        : filtre.vue === "reappro" && !mots.length && !filtre.couleur ? (D.vins.some(v => v.suivi_stock) ? "Toutes les bouteilles suivies sont au-dessus de leur stock mini." : "Pour suivre une bouteille, ouvrez sa fiche et cochez « Gérer le stock ».") : "Modifiez la recherche ou retirez un filtre."}</p></div>`;
    return;
  }
  const reappro = filtre.vue === "reappro";
  const total = vins.reduce((s, v) => s + aCommander(v), 0);
  zone.innerHTML = (reappro ? `<div class="ligne resume"><p><b>${bouteilles(total)} à commander</b></p><a class="lien" href="#reappro">Imprimer la liste de réappro</a></div>` : "") + vins.map(v => {
    const e = reappro ? null : etat(v);
    return `<a class="vin" href="#vin-${esc(v.id)}">${image(photosDe(v.id)[0], "", "vignette")}
      <div><strong>${esc(titre(v))}</strong><span class="d">${esc([v.producteur, v.appellation].filter(Boolean).join(", "))}</span>${estSpiritueux(v) ? `<div class="d doux-texte">${esc(precisions(v))}</div>` : ""}
      ${v.emplacement ? `<div class="d doux-texte">${esc(v.emplacement)}</div>` : ""}
      ${e && v.quantite ? `<div class="etat ${e.classe}">${e.texte}</div>` : ""}${reappro ? `<div class="d doux-texte">Mini ${v.stock_min}, maxi ${v.stock_max}</div><div class="etat">Commander ${bouteilles(aCommander(v))}</div>` : ""}</div>${capsule(v)}</a>`;
  }).join("");
  poserPhotos(zone);
}

function ligneNote(n, avecVin) {
  const v = vinDeNote(n), fiche = resumeHtml(n), horsCave = !n.vin_id;
  const sousTitre = [dateFr(n.date), horsCave && [v.producteur, v.appellation].filter(Boolean).join(", "), horsCave && precisions(v), n.vin?.occasion, n.accord && `avec ${n.accord}`].filter(Boolean).map(esc).join("<br>");
  return `<li><div>${avecVin ? (horsCave ? `<b>${esc(titre(v))}</b> <span class="hors-cave">Hors cave</span><br>` : `<a href="#vin-${esc(v.id)}">${esc(titre(v))}</a><br>`) : ""}<span class="doux-texte">${sousTitre}</span></div>
    ${n.note != null ? `<span class="note">${nb(n.note, 1)}/20</span>` : "<span></span>"}
    ${n.commentaire ? `<p>${esc(n.commentaire)}</p>` : ""}
    ${fiche ? `<details class="relire"><summary>Voir la fiche</summary>${fiche}</details>` : ""}
    ${photosNote(n.id).length ? `<div class="vignettes">${photosNote(n.id).map(p => `<button data-action="photo" data-id="${esc(p.id)}">${image(p, `${TYPES_PHOTO[p.type]} de ${v.nom}`, "vignette")}</button>`).join("")}</div>` : ""}
    <div class="suites"><a class="lien ecriture" href="#note-${esc(n.id)}">Modifier</a><a class="lien" href="#imprimernote-${esc(n.id)}">Imprimer</a>${horsCave ? `<button class="lien ecriture" data-action="vers-cave" data-id="${esc(n.id)}">Ajouter à ma cave</button>` : ""}</div></li>`;
}

const infosVin = v => [["Appellation", v.appellation], ["Région", [v.region, v.pays].filter(Boolean).join(", ")], ...(estSpiritueux(v) ? [["Type", v.spiritueux], ["Âge", v.age], ["Degré", v.degre != null ? `${nb(v.degre, 1)} % vol.` : ""]] : [["Couleur", COULEURS[v.couleur]]]), ["Cépages", v.cepages],
    ["Format", `${nb(v.format_cl, 1)} cl`], ["Garde", v.boire_de && v.boire_a ? `De ${v.boire_de} à ${v.boire_a}` : v.boire_de ? `À partir de ${v.boire_de}` : v.boire_a ? `Jusqu'en ${v.boire_a}` : ""],
    ["Prix d'achat", v.prix_achat != null ? euros(v.prix_achat) : ""], ["Acheté chez", v.fournisseur], ["Stock suivi", v.suivi_stock ? `Mini ${v.stock_min}, maxi ${v.stock_max}` : ""], ["Remarques", v.remarques]].filter(([, x]) => x);

const champsStock = (v, bouton = "") => `<label class="case"><input type="checkbox" name="suivi_stock" ${v.suivi_stock ? "checked" : ""}> Gérer le stock</label>
      <fieldset id="mini-maxi" ${v.suivi_stock ? "" : "hidden disabled"}><div class="deux">
        <label>Stock mini<small>Seuil de commande</small><input class="champ" type="number" inputmode="numeric" name="stock_min" min="0" max="9999" step="1" value="${esc(v.stock_min ?? "")}"></label>
        <label>Stock maxi<small>Niveau à retrouver</small><input class="champ" type="number" inputmode="numeric" name="stock_max" min="1" max="9999" step="1" value="${esc(v.stock_max ?? "")}"></label></div>${bouton}</fieldset>`;
// Rend les champs à enregistrer, ou le message d'erreur à afficher.
function lireStock(f, x) {
  if (!f.elements.suivi_stock.checked) return { suivi_stock: false };
  const stock_min = Number(x.stock_min || 0), stock_max = Number(x.stock_max || 0);
  if (!stock_max) return "Indiquez le stock maxi.";
  if (stock_max <= stock_min) return "Le stock maxi doit être supérieur au stock mini.";
  return { suivi_stock: true, stock_min, stock_max };
}

function ecranVin(id) {
  const v = vinDe(id);
  if (!v) return ecranAbsent();
  const photos = photosDe(id), e = etat(v);
  const notes = de("degustations", id).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  const mvts = de("mouvements", id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const infos = infosVin(v);
  app.innerHTML = tete(`<div class="ligne"><button class="lien" data-action="retour">Retour</button><span class="actions" style="gap:1.2rem"><a class="lien" href="#imprimer-${esc(id)}">Imprimer</a><a class="lien ecriture" href="#modifier-${esc(id)}">Modifier</a></span></div>
      <h1>${esc(titre(v))}</h1><p>${esc(v.producteur || v.appellation || "")}</p>`) +
    `<main class="page">${bandeau()}
    ${photos.length ? `<div class="galerie">${photos.map(p => `<button data-action="photo" data-id="${esc(p.id)}">${image(p, `${TYPES_PHOTO[p.type]} de ${v.nom}`)}${TYPES_PHOTO[p.type]}</button>`).join("")}</div>` : ""}
    <div class="actions ecriture" style="margin-top:.6rem"><button class="bouton second" data-action="ajout-photo">Ajouter une photo</button></div>
    <section class="bloc stock"><div><b>${v.quantite ? bouteilles(v.quantite) : "Plus en cave"}</b>
      <p class="doux-texte">${esc(v.emplacement || "Emplacement non renseigné")}</p>
      ${e && v.quantite ? `<p class="etat ${e.classe}">${e.texte}</p>` : ""}
      ${aCommander(v) ? `<p class="etat urgent">À réapprovisionner : ${bouteilles(aCommander(v))}</p>` : ""}
      <div class="range" style="margin-top:.6rem" aria-hidden="true">${`<i class="capsule c-${v.couleur}"></i>`.repeat(Math.min(v.quantite, 36))}</div></div>
      <div class="actions ecriture"><button class="bouton" data-action="sortir" ${v.quantite ? "" : "disabled"}>Sortir une bouteille</button>
      <button class="bouton second" data-action="mouvement">Entrée ou sortie</button></div></section>
    <form class="suivi ecriture" data-form="stock" data-id="${esc(id)}">${champsStock(v, `<button class="bouton">Enregistrer le mini et le maxi</button>`)}<p class="erreur" role="alert"></p></form>
    <section class="bloc"><div class="ligne"><h2>Dégustations</h2><a class="lien ecriture" href="#deguster-${esc(id)}">${estSpiritueux(v) ? "Déguster" : "Déguster ce vin"}</a></div>
      ${notes.length ? `<ul class="notes">${notes.map(n => ligneNote(n)).join("")}</ul>` : `<p class="doux-texte">Aucune note pour cette bouteille.</p>`}</section>
    <section class="bloc"><h2>Détails</h2><dl class="infos">${infos.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join("")}</dl></section>
    <details class="bloc"><summary>Historique du stock</summary><ul class="journal">${mvts.map(m => `<li><span>${dateFr(m.created_at)}, ${MOTIFS[m.motif].toLowerCase()}</span><b>${m.delta > 0 ? "+" : "−"}${Math.abs(m.delta)}</b></li>`).join("")}</ul></details>
    </main>${barre("")}`;
  poserPhotos();
}

// Recherche et filtres des dégustations. Les menus ne proposent que ce qui existe dans les notes.
const NOTES_NEUTRE = { texte: "", couleur: "", pays: "", choix: "", tri: "recent" };
let filtreNotes = { ...NOTES_NEUTRE };
const CHOIX_NOTES = { racheter: ["À racheter", n => n.details?.racheter === "Oui"], cave: ["De ma cave", n => n.vin_id], hors: ["Hors cave", n => !n.vin_id] };
const TRIS_NOTES = { recent: "Tri : récentes", ancien: "Tri : anciennes", note: "Tri : notes", nom: "Tri : nom" };
function ecranNotes() {
  const total = D.degustations.length, vins = D.degustations.map(vinDeNote);
  const couleurs = Object.entries(COULEURS).filter(([c]) => vins.some(v => v.couleur === c));
  const pays = [...new Map(vins.filter(v => v.pays?.trim()).map(v => [simple(v.pays.trim()), v.pays.trim()]))].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  if (!couleurs.some(([c]) => c === filtreNotes.couleur)) filtreNotes.couleur = "";
  if (!pays.some(([p]) => p === filtreNotes.pays)) filtreNotes.pays = "";
  const menu = (cle, nom, options, vide) => `<label><span class="lecteur">${nom}</span><select data-filtre-note="${cle}">${vide ? `<option value="">${vide}</option>` : ""}${options.map(([k, t]) => `<option value="${esc(k)}" ${filtreNotes[cle] === k ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  app.innerHTML = tete(`<h1>Dégustations</h1><p id="compte-notes" role="status"></p>`) +
    `<main class="page">${bandeau()}<div class="libre ecriture"><a class="bouton" href="#deguster">Dégustation libre</a><p class="doux-texte">Pour un vin ou un spiritueux qui n'est pas dans votre cave.</p></div><p class="vierge"><a class="lien" href="#fichevierge">Imprimer une fiche vierge</a></p>
    ${total ? `<div class="outils notes-outils"><label><span class="lecteur">Rechercher</span><input type="search" data-filtre-note="texte" placeholder="Nom, arôme, commentaire…" value="${esc(filtreNotes.texte)}"></label>
      ${menu("couleur", "Couleur", couleurs, "Couleur")}${menu("pays", "Pays", pays, "Pays")}${menu("choix", "Sélection", Object.entries(CHOIX_NOTES).map(([k, [t]]) => [k, t]), "Toutes")}${menu("tri", "Trier par", Object.entries(TRIS_NOTES))}</div><div id="liste-notes"></div>`
      : `<div class="vide"><h2>Pas encore de note</h2><p>Ouvrez une fiche, puis « Déguster ».</p></div>`}</main>${barre("notes")}`;
  listeNotes();
}
function listeNotes() {
  const f = filtreNotes, zone = document.getElementById("liste-notes"), total = D.degustations.length;
  const nombre = n => `${nb(n)} note${n > 1 ? "s" : ""}`;
  const compte = document.getElementById("compte-notes");
  if (!zone) return void (compte.textContent = "Aucune note");
  const mots = simple(f.texte).split(/\s+/).filter(Boolean);
  const recent = (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at);
  const tris = { recent, ancien: (a, b) => recent(b, a), note: (a, b) => (b.note ?? -1) - (a.note ?? -1) || recent(a, b), nom: (a, b) => titre(vinDeNote(a)).localeCompare(titre(vinDeNote(b)), "fr", { numeric: true }) || recent(a, b) };
  const notes = D.degustations.filter(n => {
    const v = vinDeNote(n);
    if (f.couleur && v.couleur !== f.couleur || f.pays && simple(v.pays?.trim()) !== f.pays || f.choix && !CHOIX_NOTES[f.choix][1](n)) return false;
    if (!mots.length) return true;
    const t = simple([v.nom, v.producteur, v.appellation, v.region, v.pays, v.millesime, v.cepages, COULEURS[v.couleur], v.spiritueux, v.age, n.vin?.occasion, n.accord, n.commentaire, ...resumeEtapes(n).map(([, x]) => x)].join(" "));
    return mots.every(m => t.includes(m));
  }).sort(tris[f.tri]);
  const filtree = mots.length || f.couleur || f.pays || f.choix;
  compte.textContent = filtree ? `${nb(notes.length)} sur ${nombre(total)}` : nombre(total);
  document.querySelectorAll("select[data-filtre-note]").forEach(s => s.classList.toggle("actif", s.dataset.filtreNote !== "tri" && !!s.value));
  zone.innerHTML = (filtree ? `<p class="effacer"><button class="lien" data-action="effacer-filtres">Effacer les filtres</button></p>` : "") +
    (notes.length ? `<ul class="notes">${notes.map(n => ligneNote(n, true)).join("")}</ul>` : `<div class="vide"><h2>Aucune dégustation ne correspond</h2><p>Modifiez la recherche ou retirez un filtre.</p></div>`);
  poserPhotos(zone);
}
const THEMES = { auto: ["Automatique", "Suit le réglage du téléphone ou de l'ordinateur"], clair: ["Clair", ""], sombre: ["Sombre", ""] };
function ecranParametres() {
  const choix = THEME.lire();
  app.innerHTML = tete("<h1>Paramètres</h1>") + `<main class="page">${bandeau()}
    <fieldset class="bloc themes"><legend>Apparence</legend>${Object.entries(THEMES).map(([k, [t, aide]]) =>
      `<label class="case"><input type="radio" name="theme" value="${k}" ${choix === k ? "checked" : ""}><span>${t}${aide ? `<small>${aide}</small>` : ""}</span></label>`).join("")}
      <p class="doux-texte">Ce choix vaut pour cet appareil. L'impression reste en noir sur blanc.</p></fieldset>
    ${peutEcrire() ? `<section class="bloc"><h2>Utilisateurs</h2><ul class="notes membres" id="membres"></ul><button class="bouton second" data-action="ajout-membre">Ajouter un utilisateur</button></section>` : ""}
    <section class="bloc"><h2>Sauvegardes</h2><div id="sauvegardes"><p class="doux-texte">Chargement…</p></div></section>
    <section class="bloc"><h2>Version</h2><p>${VERSIONS[0].numero}, du ${dateFr(VERSIONS[0].date)}</p><button class="lien" data-action="versions">Voir les nouveautés</button></section>
    ${source.demo ? "" : `<section class="bloc"><h2>Compte</h2><p>${esc(D.moi?.email)}<br><span class="doux-texte">${ROLES[D.moi?.role] || ""}</span></p><div class="actions" style="margin-top:.8rem"><button class="bouton second" data-action="mot-de-passe">Changer le mot de passe</button><button class="bouton second" data-action="quitter">Se déconnecter</button></div></section>`}
    </main>${barre("parametres")}`;
  vueMembres();
  vueSauvegardes();
}

function vueMembres() {
  const zone = document.getElementById("membres");
  if (!zone) return;
  zone.innerHTML = D.membres.map(m => {
    const fixe = m.proprietaire || m.user_id === D.moi.user_id;
    return `<li><div>${esc(m.email)}<br><span class="doux-texte">${m.proprietaire ? "Administrateur principal" : ROLES[m.role]}${m.user_id === D.moi.user_id ? ", vous" : ""}</span></div>
      ${fixe ? "<span></span>" : `<button class="lien" data-action="membre" data-id="${esc(m.user_id)}">Gérer</button>`}</li>`;
  }).join("");
}
const choixRole = role => `<fieldset class="roles"><legend>Droits</legend>
  <label class="case"><input type="radio" name="role" value="lecture" ${role === "lecture" ? "checked" : ""}><span>Lecture seule<small>Consulte et imprime, sans rien modifier</small></span></label>
  <label class="case"><input type="radio" name="role" value="admin" ${role === "admin" ? "checked" : ""}><span>Administrateur<small>Modifie la cave et gère les utilisateurs</small></span></label></fieldset>`;

async function vueSauvegardes() {
  const zone = document.getElementById("sauvegardes");
  let liste;
  try { liste = await source.sauvegardes(); }
  catch (e) { console.error(e); zone.innerHTML = `<p class="doux-texte">${estReseau(e) ? "Pas de réseau : le suivi des sauvegardes s'affichera une fois connecté." : "Le suivi des sauvegardes n'est pas disponible."}</p>`; return; }
  const bonne = liste.find(s => s.reussie);
  const jours = bonne && Math.floor((Date.now() - new Date(bonne.created_at)) / 864e5);
  const quand = jours === 0 ? "aujourd'hui" : jours === 1 ? "hier" : `il y a ${jours} jours`;
  // Une par semaine : au-delà de huit jours, il en manque une.
  const alerte = !bonne ? "Aucune sauvegarde réussie pour l'instant." : jours > 8 ? "La sauvegarde de la semaine manque. Vérifiez l'onglet Actions du dépôt GitHub."
    : !liste[0].reussie ? "La dernière tentative a échoué. La sauvegarde précédente reste disponible." : "";
  zone.innerHTML = `${bonne ? `<p>Dernière sauvegarde réussie : <b>${quand}</b></p>` : ""}${alerte ? `<p class="etat urgent">${alerte}</p>` : ""}
    <p class="doux-texte">Automatique chaque dimanche matin, dans votre dépôt GitHub privé.</p>
    ${liste.length ? `<ul class="notes sauvegardes">${liste.map(s => `<li><div>${dateFr(s.created_at)}, ${new Date(s.created_at).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" })}
      <br><span class="doux-texte">${s.reussie ? `${bouteilles(s.bouteilles)}, ${nb(s.vins)} fiche${s.vins > 1 ? "s" : ""}, ${nb(s.photos)} photo${s.photos > 1 ? "s" : ""}, ${nb(s.degustations)} note${s.degustations > 1 ? "s" : ""}` : "Copie incomplète ou absente"}</span></div>
      <div class="droite"><span class="etat ${s.reussie ? "" : "urgent"}">${s.reussie ? "Réussie" : "Échec"}</span>${/^https:\/\/github\.com\//.test(s.lien || "") ? `<br><a class="lien" href="${esc(s.lien)}" target="_blank" rel="noopener">Détail</a>` : ""}</div></li>`).join("")}</ul>` : ""}`;
}

const COLONNES = { couleur: "Couleur", emplacement: "Emplacement", region: "Région", "": "Aucun regroupement" };
let impressionReappro = { groupe: "fournisseur", prix: false, photos: false };
let impression = { groupe: "couleur", prix: false, photos: false };
const garde = v => v.boire_de && v.boire_a ? `${v.boire_de} à ${v.boire_a}` : v.boire_de ? `dès ${v.boire_de}` : v.boire_a ? `jusqu'en ${v.boire_a}` : "";

function ecranImpression(id, reappro = false) {
  const v = id && vinDe(id), choix = reappro ? impressionReappro : impression;
  const colonnes = reappro ? { fournisseur: "Fournisseur", couleur: "Couleur", "": "Aucun regroupement" } : COLONNES;
  if (id && !v) return ecranAbsent();
  const options = v ? "" : `<div class="options"><label>Regrouper par<select class="champ" id="imp-groupe">${Object.entries(colonnes).map(([k, t]) => `<option value="${k}" ${choix.groupe === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="case"><input type="checkbox" id="imp-prix" ${choix.prix ? "checked" : ""}> Afficher les prix et ${reappro ? "le montant" : "la valeur"}</label>
    <label class="case"><input type="checkbox" id="imp-photos" ${choix.photos ? "checked" : ""}> Afficher les photos</label></div>`;
  app.innerHTML = tete(`<button class="lien" data-action="retour">Retour</button><div class="ligne"><h1>${v ? "Fiche à imprimer" : reappro ? "Réappro à imprimer" : "Liste à imprimer"}</h1><button class="bouton clair" data-action="imprimer">Imprimer</button></div>`) +
    `<main class="page large">${bandeau()}${options}<div class="defile"><article class="feuille" id="feuille"></article></div></main>`;
  document.getElementById("feuille").innerHTML = v ? feuilleVin(v) : reappro ? feuilleReappro() : feuilleListe();
  poserPhotos();
}

function feuilleVin(v) {
  const notes = de("degustations", v.id).sort((a, b) => b.date.localeCompare(a.date));
  const infos = [["Stock", `${bouteilles(v.quantite)}${v.emplacement ? `, ${v.emplacement}` : ""}`], ...infosVin(v)];
  return `<header><h1>${esc(titre(v))}</h1><p>${esc([v.producteur, v.appellation].filter(Boolean).join(", "))}</p></header>
    <div class="photos">${photosDe(v.id).slice(0, 3).map(p => `<figure>${image(p, TYPES_PHOTO[p.type])}<figcaption>${TYPES_PHOTO[p.type]}</figcaption></figure>`).join("")}</div>
    <dl class="infos">${infos.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join("")}</dl>
    ${notes.length ? `<h2>Dégustations</h2><ul class="notes">${notes.map(n => `<li><div>${dateFr(n.date)}${n.accord ? `, avec ${esc(n.accord)}` : ""}</div><span class="note">${n.note != null ? `${nb(n.note, 1)}/20` : ""}</span>${n.commentaire ? `<p>${esc(n.commentaire)}</p>` : ""}${resumeEtapes(n).map(([e, t]) => `<p><b>${e}.</b> ${esc(t)}.</p>`).join("")}</li>`).join("")}</ul>` : ""}
    <footer>Imprimé le ${dateFr(aujourdhui())}</footer>`;
}

function feuilleListe() {
  const { groupe, prix, photos } = impression;
  const alpha = (a, b) => a.localeCompare(b, "fr", { numeric: true });
  const vins = D.vins.filter(v => v.quantite).sort((a, b) => alpha(a.nom, b.nom) || (a.millesime ?? 9999) - (b.millesime ?? 9999));
  const somme = l => l.reduce((s, v) => s + v.quantite, 0);
  const valeur = l => l.reduce((s, v) => s + v.quantite * (v.prix_achat ?? 0), 0);
  const cle = v => groupe === "couleur" ? COULEURS[v.couleur] : groupe ? v[groupe] || "Non renseigné" : "";
  const groupes = [...new Set(vins.map(cle))].sort(groupe === "couleur" ? (a, b) => Object.values(COULEURS).indexOf(a) - Object.values(COULEURS).indexOf(b)
    : (a, b) => (a === "Non renseigné") - (b === "Non renseigné") || alpha(a, b));
  const cols = [...(photos ? ["Photo"] : []), "Nom", "Millésime", "Appellation", ...(groupe === "couleur" ? [] : ["Couleur"]), ...(groupe === "emplacement" ? [] : ["Emplacement"]), "Garde", ...(prix ? ["Prix"] : []), "Qté"];
  const ligne = v => `<tr>${photos ? `<td class="photo">${photosDe(v.id).length ? image(photosDe(v.id)[0], `Étiquette de ${v.nom}`) : ""}</td>` : ""}<td><b>${esc(v.nom)}</b>${v.producteur ? `<br>${esc(v.producteur)}` : ""}${estSpiritueux(v) ? `<br>${esc(precisions(v))}` : ""}${Number(v.format_cl) !== 75 ? ` (${nb(v.format_cl, 1)} cl)` : ""}</td><td>${v.millesime ?? ""}</td><td>${esc(v.appellation)}</td>
    ${groupe === "couleur" ? "" : `<td>${esc(genre(v))}</td>`}${groupe === "emplacement" ? "" : `<td>${esc(v.emplacement)}</td>`}<td>${garde(v)}</td>${prix ? `<td class="n">${v.prix_achat != null ? euros(v.prix_achat) : ""}</td>` : ""}<td class="n">${v.quantite}</td></tr>`;
  const sansPrix = somme(vins.filter(v => v.prix_achat == null));
  return `<header><h1>La cave de Damien</h1><p>${bouteilles(somme(vins))}, ${references(vins)}, au ${dateFr(aujourdhui())}</p>
      ${prix ? `<p>Valeur au prix d'achat : ${euros(valeur(vins))}${sansPrix ? ` (${bouteilles(sansPrix)} sans prix)` : ""}</p>` : ""}</header>
    <table><thead><tr>${cols.map(c => `<th${/Qté|Prix/.test(c) ? ' class="n"' : ""}>${c}</th>`).join("")}</tr></thead>
    ${groupes.map(g => { const l = vins.filter(v => cle(v) === g); return `<tbody>${groupe ? `<tr class="groupe-ligne"><th colspan="${cols.length - 1}">${esc(g)}</th><th class="n">${somme(l)}</th></tr>` : ""}${l.map(ligne).join("")}</tbody>`; }).join("")}</table>`;
}

function feuilleReappro() {
  const { groupe, prix, photos } = impressionReappro;
  const alpha = (a, b) => a.localeCompare(b, "fr", { numeric: true });
  const vins = D.vins.filter(aCommander).sort((a, b) => alpha(a.nom, b.nom) || (a.millesime ?? 9999) - (b.millesime ?? 9999));
  const somme = l => l.reduce((s, v) => s + aCommander(v), 0);
  const montant = l => l.reduce((s, v) => s + aCommander(v) * (v.prix_achat ?? 0), 0);
  const cle = v => groupe === "couleur" ? COULEURS[v.couleur] : groupe ? v.fournisseur || "Fournisseur non renseigné" : "";
  const groupes = [...new Set(vins.map(cle))].sort((a, b) => (a === "Fournisseur non renseigné") - (b === "Fournisseur non renseigné") || alpha(a, b));
  const cols = [...(photos ? ["Photo"] : []), "Nom", "Millésime", "Appellation", ...(groupe === "fournisseur" ? [] : ["Fournisseur"]), "Stock", "Mini", "Maxi", "À commander", ...(prix ? ["Prix", "Montant"] : [])];
  const num = c => ["Stock", "Mini", "Maxi", "À commander", "Prix", "Montant"].includes(c);
  const fin = prix ? 3 : 1;   // colonnes à partir de « À commander »
  const sansPrix = somme(vins.filter(v => v.prix_achat == null));
  const ligne = v => `<tr>${photos ? `<td class="photo">${photosDe(v.id).length ? image(photosDe(v.id)[0], `Étiquette de ${v.nom}`) : ""}</td>` : ""}<td><b>${esc(v.nom)}</b>${v.producteur ? `<br>${esc(v.producteur)}` : ""}${estSpiritueux(v) ? `<br>${esc(precisions(v))}` : ""}${Number(v.format_cl) !== 75 ? ` (${nb(v.format_cl, 1)} cl)` : ""}</td><td>${v.millesime ?? ""}</td><td>${esc(v.appellation)}</td>
    ${groupe === "fournisseur" ? "" : `<td>${esc(v.fournisseur)}</td>`}<td class="n">${v.quantite}</td><td class="n">${v.stock_min}</td><td class="n">${v.stock_max}</td><td class="n"><b>${aCommander(v)}</b></td>${prix ? `<td class="n">${v.prix_achat != null ? euros(v.prix_achat) : ""}</td><td class="n">${v.prix_achat != null ? euros(aCommander(v) * v.prix_achat) : ""}</td>` : ""}</tr>`;
  return `<header><h1>Liste de réapprovisionnement</h1><p>La cave de Damien, au ${dateFr(aujourdhui())}</p>
      <p>${bouteilles(somme(vins))} à commander, ${references(vins)}</p>
      ${prix ? `<p>Montant estimé au dernier prix saisi : ${euros(montant(vins))}${sansPrix ? ` (${bouteilles(sansPrix)} sans prix)` : ""}</p>` : ""}</header>
    ${!vins.length ? "<p>Aucune bouteille à réapprovisionner.</p>" : `<table><thead><tr>${cols.map(c => `<th${num(c) ? ' class="n"' : ""}>${c}</th>`).join("")}</tr></thead>
    ${groupes.map(g => { const l = vins.filter(v => cle(v) === g); return `<tbody>${groupe ? `<tr class="groupe-ligne"><th colspan="${cols.length - fin}">${esc(g)}</th><th class="n">${somme(l)}</th>${prix ? `<th></th><th class="n">${euros(montant(l))}</th>` : ""}</tr>` : ""}${l.map(ligne).join("")}</tbody>`; }).join("")}</table>`}`;
}

function ecranAbsent() { app.innerHTML = tete("<h1>Fiche introuvable</h1>") + `<main class="page"><div class="vide"><p>Cette fiche a été supprimée.</p><a class="bouton" href="#cave">Revenir à la cave</a></div></main>`; }

// Vin ou spiritueux : le choix affiche les champs correspondants (classes si-vin et si-spiritueux).
const choixNature = v => `<div class="choix" role="radiogroup" aria-label="Vin ou spiritueux">${[["vin", "Vin"], ["spiritueux", "Spiritueux"]].map(([k, t]) => `<label class="coche"><input type="radio" name="nature" value="${k}" ${(k === "spiritueux") === estSpiritueux(v) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>`;
const champsSpiritueux = v => `<div class="deux si-spiritueux"><label>Type<select class="champ" name="spiritueux"><option value="">Choisir</option>${TYPES_SPIRITUEUX.map(t => `<option ${v.spiritueux === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label>Degré (% vol.)<input class="champ" type="number" inputmode="decimal" name="degre" min="0" max="96" step="0.1" value="${esc(v.degre ?? "")}"></label></div>`;
function appliquerNature(f) {
  f.dataset.nature = f.elements.nature.value;
  const format = f.elements.format_cl;
  if (format && !f.dataset.id && !format.dataset.saisi) format.value = f.dataset.nature === "spiritueux" ? "70" : "75";
  if (f.dataset.form === "note") changerCouleur(f, f.dataset.nature === "spiritueux" ? "spiritueux" : couleurCochee(f));
}

function ecranFormulaire(id) {
  const v = id ? vinDe(id) : { couleur: "rouge", format_cl: 75 };
  if (!v) return ecranAbsent();
  const val = k => esc(v[k] ?? "");
  const suggestions = k => `<datalist id="l-${k}">${[...new Set(D.vins.map(x => x[k]).filter(Boolean))].sort().map(x => `<option value="${esc(x)}">`).join("")}</datalist>`;
  const champ = (k, t, plus = "", aide = "") => `<label>${t}${aide ? `<small>${aide}</small>` : ""}<input class="champ" name="${k}" value="${val(k)}" ${plus}></label>`;
  const an = `type="number" inputmode="numeric" min="1800" max="2200" step="1"`;
  app.innerHTML = tete(`<button class="lien" data-action="retour">Annuler</button><h1>${id ? "Modifier la fiche" : "Ajouter une bouteille"}</h1>`) +
    `<main class="page">${bandeau()}<form data-form="vin" data-id="${esc(id || "")}" data-nature="${estSpiritueux(v) ? "spiritueux" : "vin"}">
    ${choixNature(v)}
    ${id ? "" : `<div class="groupe"><span>Photos</span><div class="prises" id="prises"></div></div>`}
    <div class="lecture"><button type="button" class="bouton second" data-action="lire" ${id && !photosDe(id).length ? "disabled" : ""}>Lire l'étiquette</button>
      <p id="etat-lecture" class="doux-texte" role="status">${id && !photosDe(id).length ? "Ajoutez d'abord une photo à la fiche." : "Remplit les champs vides à partir des photos."}</p></div>
    ${champ("nom", "Nom", "required autocomplete='off'")}
    ${champ("producteur", "Producteur ou domaine", "list='l-producteur' autocomplete='off'")}
    <div class="deux">${champ("millesime", "Millésime", an)}
      <label class="si-vin">Couleur<select class="champ" name="couleur">${COULEURS_VIN.map(([k, t]) => `<option value="${k}" ${v.couleur === k ? "selected" : ""}>${t}</option>`).join("")}</select></label><label class="si-spiritueux">Âge<input class="champ" name="age" placeholder="12 ans, VSOP, XO…" value="${val("age")}" autocomplete="off"></label></div>
    ${champsSpiritueux(v)}
    ${id ? "" : `<div class="deux"><label>Nombre de bouteilles<input class="champ" type="number" inputmode="numeric" name="quantite" min="0" max="9999" step="1" value="1" required></label>${champ("emplacement", "Emplacement", "list='l-emplacement' autocomplete='off'")}</div>`}
    ${id ? champ("emplacement", "Emplacement", "list='l-emplacement' autocomplete='off'") : ""}
    ${champ("appellation", "Appellation", "list='l-appellation' autocomplete='off'")}
    <div class="deux">${champ("region", "Région", "list='l-region' autocomplete='off'")}${champ("pays", "Pays", "list='l-pays' autocomplete='off'")}</div>
    <div class="si-vin">${champ("cepages", "Cépages", "autocomplete='off'")}</div>
    <div class="deux si-vin">${champ("boire_de", "À boire à partir de", an)}${champ("boire_a", "À boire jusqu'en", an)}</div>
    <div class="deux">${champ("prix_achat", "Prix par bouteille (€)", `type="number" inputmode="decimal" min="0" step="0.01"`)}
      <label>Format<select class="champ" name="format_cl">${[...new Set([37.5, 50, 70, 75, 100, 150, 300, Number(v.format_cl)])].sort((a, b) => a - b).map(f => `<option value="${f}" ${Number(v.format_cl) === f ? "selected" : ""}>${nb(f, 1)} cl</option>`).join("")}</select></label></div>
    ${champ("fournisseur", "Acheté chez", "list='l-fournisseur' autocomplete='off'")}
    <div class="suivi">${champsStock(v)}</div>
    <label>Remarques<textarea class="champ" name="remarques">${val("remarques")}</textarea></label>
    ${["producteur", "emplacement", "appellation", "region", "pays", "fournisseur"].map(suggestions).join("")}
    <p class="erreur" role="alert"></p>
    <div class="actions"><button class="bouton">Enregistrer</button>${id ? `<button type="button" class="bouton danger" data-action="supprimer-vin">Supprimer la fiche</button>` : ""}</div>
    </form></main>`;
  if (!id) dessinerPrises();
}
function dessinerPrises() {
  const zone = document.getElementById("prises");
  if (!zone) return;
  const manque = ["avant", "arriere"].filter(t => ![...dejaLa, ...prises].some(p => p.type === t));
  zone.innerHTML = dejaLa.map(p => `<div class="prise">${image(p, TYPES_PHOTO[p.type])}<span>${TYPES_PHOTO[p.type]}</span><button type="button" class="lien" data-action="oter-deja" data-id="${esc(p.id)}">Retirer</button></div>`).join("") + prises.map((p, i) => `<div class="prise"><img src="${p.url}" alt="${TYPES_PHOTO[p.type]}"><span>${TYPES_PHOTO[p.type]}</span><button type="button" class="lien" data-action="oter-prise" data-i="${i}">Retirer</button></div>`).join("") +
    [...manque, "autre"].map(t => `<div class="prise"><span>${TYPES_PHOTO[t]}</span>
      <button type="button" class="bouton second" data-action="prise" data-type="${t}" data-appareil="1">Photographier</button>
      <button type="button" class="lien" data-action="prise" data-type="${t}">Galerie</button></div>`).join("");
  poserPhotos(zone);
}

/* ---------- Dialogues ---------- */
function ouvrir(html) { dialogue.innerHTML = html; dialogue.showModal(); poserPhotos(dialogue); }
dialogue.addEventListener("click", e => { if (e.target === dialogue) dialogue.close(); });
const fermer = `<button type="button" class="bouton second" data-action="fermer">Annuler</button>`;

function dialogueMouvement(v) {
  ouvrir(`<h2>Entrée ou sortie</h2><form data-form="mouvement" data-vin="${esc(v.id)}">
    <label>Mouvement<select class="champ" name="motif">
      <option value="achat">Entrée en cave</option><option value="bue">Bue</option><option value="offerte">Offerte</option><option value="perdue">Perdue ou cassée</option><option value="correction">Corriger le stock compté</option></select></label>
    <label><span id="l-nombre">Nombre de bouteilles</span><input class="champ" type="number" inputmode="numeric" name="nombre" min="0" max="9999" step="1" value="1" required></label>
    <p class="doux-texte">Stock actuel : ${bouteilles(v.quantite)}</p>
    <p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Enregistrer</button>${fermer}</div></form>`);
  dialogue.querySelector("select").onchange = e => {
    const c = e.target.value === "correction";
    document.getElementById("l-nombre").textContent = c ? "Nombre réellement en cave" : "Nombre de bouteilles";
    dialogue.querySelector("[name=nombre]").value = c ? v.quantite : 1;
  };
}
function confirmer(titreD, texte, bouton) {
  return new Promise(ok => {
    ouvrir(`<h2>${esc(titreD)}</h2><p>${esc(texte)}</p><div class="actions" style="margin-top:1rem"><button class="bouton danger" data-oui>${esc(bouton)}</button>${fermer}</div>`);
    let oui = false;
    dialogue.querySelector("[data-oui]").onclick = () => { oui = true; dialogue.close(); };
    // La fermeture d'un dialogue précédent peut arriver après l'ouverture de celui-ci : on l'ignore.
    const fini = () => { if (dialogue.open) return; dialogue.removeEventListener("close", fini); ok(oui); };
    dialogue.addEventListener("close", fini);
  });
}

/* ---------- Opérations ---------- */
async function mouvement(v, delta, motif) {
  const m = await source.ajouter("mouvements", { vin_id: v.id, delta, motif });
  D.mouvements.push(m);
  v.quantite += delta;
}
async function envoyer(vinId, type, blob) { D.photos.push(await source.envoyerPhoto({ vin_id: vinId }, type, blob)); }
const remplacer = (table, l) => { D[table] = D[table].map(x => x.id === l.id ? l : x); };
const lireRoute = () => { const [, route = "", id] = location.hash.match(/^#([a-z]+)(?:-(.+))?$/) || []; return { route, id }; };
// La base refuse de toute façon les écritures d'un lecteur ; ici, on évite de les lui proposer.
const peutEcrire = () => D.moi?.role === "admin";
const ROLES = { admin: "Administrateur", lecture: "Lecture seule" };
const idCourant = () => lireRoute().id;

let occupe = false;
async function proteger(faire, zoneErreur) {
  if (occupe) return;
  if (!peutEcrire()) return dire("Votre accès est en lecture seule.");
  if (D.horsLigne) {
    try { D = await source.charger(); } catch { /* toujours hors réseau */ }
    if (D.horsLigne) return zoneErreur ? (zoneErreur.textContent = "Pas de réseau. Réessayez une fois connecté.") : dire("Pas de réseau. Réessayez une fois connecté.");
  }
  occupe = true;
  try { await faire(); } catch (e) { const t = expliquer(e); zoneErreur ? (zoneErreur.textContent = t) : dire(t); }
  finally { occupe = false; }
}

// Remplit seulement ce que l'utilisateur n'a pas saisi, et signale chaque champ rempli.
function remplirFiche(f, r) {
  const an = x => x >= 1800 && x <= 2200 ? x : 0;
  const v = { ...r, millesime: an(r.millesime), boire_de: an(r.boire_de), boire_a: an(r.boire_a) };
  if (v.boire_de && v.boire_a && v.boire_de > v.boire_a) v.boire_de = v.boire_a = 0;
  let n = 0;
  if (r.couleur === "spiritueux" && f.elements.nature?.value === "vin" && !f.dataset.id) { f.elements.nature.value = "spiritueux"; appliquerNature(f); f.dataset.touche = "1"; }
  for (const k of ["nom", "producteur", "appellation", "region", "pays", "cepages", "millesime", "boire_de", "boire_a", "spiritueux", "degre", "age", "couleur", "format_cl"]) {
    const champ = f.elements[k];
    let x = v[k];
    if (typeof x === "string") x = x.trim();
    if (!x || x === "inconnue" || x === "aucun" || x === "spiritueux") continue;
    if (!champ) {   // fiche de dégustation : la couleur est une case, les autres champs absents sont ignorés
      if (k === "couleur" && COULEURS[x] && !f.dataset.couleurVin) { f.querySelector(`[data-cle="couleur"][value="${COULEURS[x]}"]`).click(); n++; }
      continue;
    }
    if (champ.tagName === "SELECT") {
      if (f.dataset.id || champ.dataset.saisi || (k === "spiritueux" && (champ.value || !TYPES_SPIRITUEUX.includes(x)))) continue;
      if (k === "couleur" && !COULEURS[x]) continue;
      if (![...champ.options].some(o => o.value === String(x))) champ.add(new Option(`${nb(x, 1)} cl`, x));
    } else if (champ.value.trim()) continue;
    champ.value = x; f.dataset.touche = "1";
    champ.classList.add("rempli");
    champ.parentElement.querySelector(".origine")?.remove();
    const s = document.createElement("small");
    s.className = "origine";
    s.textContent = k.startsWith("boire") ? "Estimation, à vérifier" : r.deduits?.includes(k) ? "Déduit, à vérifier" : "Lu sur l'étiquette";
    champ.after(s);
    n++;
  }
  return n;
}
const enBase64 = blob => new Promise((ok, non) => {
  const l = new FileReader();
  l.onload = () => ok(l.result.split(",")[1]); l.onerror = () => non(l.error);
  l.readAsDataURL(blob);
});

const actions = {
  async accueil(b, e) {
    const f = document.querySelector("[data-form=vin], [data-form=note]");
    if (!f || !(f.dataset.touche || prises.length || aRetirer.length)) return;   // le lien fait son travail
    e.preventDefault();
    if (await confirmer("Quitter sans enregistrer ?", "Ce que vous avez saisi sur cette fiche sera perdu.", "Quitter")) location.hash = "#cave";
  },
  async lire(b) {
    const f = b.closest("form"), zone = document.getElementById("etat-lecture"), id = f.dataset.id;
    const ordre = Object.keys(TYPES_PHOTO);
    const photos = (f.dataset.form === "vin" && id ? photosDe(id) : [...dejaLa, ...prises].sort((x, y) => ordre.indexOf(x.type) - ordre.indexOf(y.type))).slice(0, 3);
    if (!photos.length) return (zone.textContent = "Prenez d'abord une photo de l'étiquette.");
    b.disabled = true; zone.textContent = "Lecture en cours…";
    try {
      const images = await Promise.all(photos.map(async p => enBase64(p.blob || await source.lirePhoto(p.chemin))));
      const r = await source.lireEtiquette(images);
      if (!f.isConnected) return;
      const n = r.lisible ? remplirFiche(f, r) : 0;
      zone.textContent = !r.lisible ? "Étiquette illisible. Reprenez la photo de face, sans reflet."
        : !n ? "Rien à ajouter : les champs lus sont déjà remplis."
        : `${n} champ${n > 1 ? "s remplis" : " rempli"}. Vérifiez avant d'enregistrer.` + (source.demo ? " Démonstration : c'est un exemple, votre photo n'a pas été analysée." : "");
    } catch (e) { console.error(e); zone.textContent = e.message; }
    finally { b.disabled = false; }
  },
  async imprimer(b) {
    b.disabled = true;
    await poserPhotos();
    b.disabled = false;
    if (window.self !== window.top) dire("L'impression est bloquée dans cette démonstration. Elle fonctionne dans l'application installée.");
    window.print();
  },
  retour: () => history.length > 1 ? history.back() : (location.hash = "#cave"),
  fermer: () => dialogue.close(),
  "mot-de-passe": () => ouvrir(`<h2>Changer le mot de passe</h2><form data-form="motdepasse">
    <label>Mot de passe actuel<input class="champ" type="password" name="actuel" autocomplete="current-password" required></label>
    <label>Nouveau mot de passe<small>10 caractères au minimum</small><input class="champ" type="password" name="nouveau" autocomplete="new-password" minlength="10" required></label>
    <label>Répéter le nouveau mot de passe<input class="champ" type="password" name="encore" autocomplete="new-password" required></label>
    <p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Changer le mot de passe</button>${fermer}</div></form>`),
  "ajout-membre": () => ouvrir(`<h2>Ajouter un utilisateur</h2><form data-form="membre">
    <label>Adresse email<input class="champ" type="email" name="email" autocomplete="off" required></label>
    <label>Mot de passe provisoire<small>10 caractères au minimum. Transmettez-le vous-même, aucun email n'est envoyé.</small><input class="champ" type="text" name="motDePasse" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="10" required></label>
    ${choixRole("lecture")}
    <p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Ajouter</button>${fermer}</div></form>`),
  membre(b) {
    const m = D.membres.find(x => x.user_id === b.dataset.id);
    ouvrir(`<h2>${esc(m.email)}</h2><form data-form="membre" data-id="${esc(m.user_id)}">${choixRole(m.role)}
      <label>Nouveau mot de passe<small>Laissez vide pour ne pas le changer</small><input class="champ" type="text" name="motDePasse" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="10"></label>
      <p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Enregistrer</button>${fermer}<button type="button" class="bouton danger" data-action="supprimer-membre" data-id="${esc(m.user_id)}">Retirer l'accès</button></div></form>`);
  },
  async "supprimer-membre"(b) {
    const m = D.membres.find(x => x.user_id === b.dataset.id);
    dialogue.close();
    if (!await confirmer(`Retirer l'accès de ${m.email} ?`, "Son compte sera supprimé. Les vins et les notes de la cave ne changent pas.", "Retirer l'accès")) return;
    try { await source.utilisateur("supprimer", { id: m.user_id }); D.membres = D.membres.filter(x => x !== m); vueMembres(); dire("Accès retiré"); }
    catch (e) { console.error(e); dire(e.message); }
  },
  versions: () => ouvrir(`<h2>Notes de version</h2>${VERSIONS.map(v => `<section class="notes-version"><h3>Version ${v.numero}</h3><p class="doux-texte">${dateFr(v.date)}</p><ul>${v.nouveautes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></section>`).join("")}<div class="actions"><button class="bouton" data-action="fermer">Fermer</button></div>`),
  async quitter() {
    if (!await confirmer("Se déconnecter ?", "La copie locale de la cave sera effacée de cet appareil. Vos données restent en ligne.", "Se déconnecter")) return;
    await source.deconnecter(); connecte = false; ecranConnexion();
  },
  sortir: () => proteger(async () => {
    const v = vinDe(idCourant());
    await mouvement(v, -1, "bue");
    afficher();
    dire(aCommander(v) ? "Bouteille sortie, vin à réapprovisionner" : "Bouteille sortie", { nom: "Annuler", faire: () => proteger(async () => { await mouvement(v, 1, "correction"); afficher(); dire("Bouteille remise en cave"); }) });
    ouvrir(`<h2>Déguster ${esc(titre(v))} ?</h2><p>La fiche se remplit en cochant des cases. Vous pouvez aussi la remplir plus tard depuis la fiche de la bouteille.</p><div class="actions" style="margin-top:1rem"><a class="bouton" href="#deguster-${esc(v.id)}">Remplir la fiche</a><button class="bouton second" data-action="fermer">Plus tard</button></div>`);
  }),
  mouvement: () => dialogueMouvement(vinDe(idCourant())),
  "effacer-filtres"() { filtreNotes = { ...NOTES_NEUTRE, tri: filtreNotes.tri }; ecranNotes(); },
  "vers-cave": b => dialogueCave(D.degustations.find(n => n.id === b.dataset.id)),
  async "annuler-note"() {
    if ((document.querySelector("[data-form=note]").dataset.touche || prises.length || aRetirer.length) && !await confirmer("Quitter sans enregistrer ?", "Ce que vous avez saisi sur cette fiche sera perdu.", "Quitter")) return;
    actions.retour();
  },
  photo(b) {
    const p = D.photos.find(x => x.id === b.dataset.id);
    ouvrir(`<h2>${TYPES_PHOTO[p.type]}</h2>${image(p, TYPES_PHOTO[p.type])}<div class="actions"><button class="bouton" data-action="fermer">Fermer</button><button class="bouton danger ecriture" data-action="supprimer-photo" data-id="${esc(p.id)}">Supprimer la photo</button></div>`);
  },
  "ajout-photo": () => ouvrir(`<h2>Ajouter une photo</h2><div class="groupe" style="gap:.8rem">${Object.entries(TYPES_PHOTO).map(([t, n]) =>
    `<div class="ligne"><span>${n}</span><span class="actions"><button class="bouton second" data-action="photo-directe" data-type="${t}" data-appareil="1">Photographier</button><button class="lien" data-action="photo-directe" data-type="${t}">Galerie</button></span></div>`).join("")}</div><div class="actions" style="margin-top:1rem">${fermer}</div>`),
  async "photo-directe"(b) {
    const id = idCourant(), { type, appareil } = b.dataset;
    const fichiers = await choisirPhoto(appareil);
    if (!fichiers.length) return;
    dialogue.close(); dire("Envoi de la photo…");
    await proteger(async () => {
      for (const f of fichiers) await envoyer(id, type, await reduire(f));
      dire(fichiers.length > 1 ? "Photos ajoutées" : "Photo ajoutée");
    });
    afficher();
  },
  async prise(b) {
    const { type, appareil } = b.dataset;
    try {
      const f = await choisirPhoto(appareil);
      for (const [i, x] of f.entries()) { const blob = await reduire(x); prises.push({ type: i ? "autre" : type, blob, url: URL.createObjectURL(blob) }); }
    } catch (e) { console.error(e); dire("Cette image n'a pas pu être lue."); }
    dessinerPrises();
  },
  "oter-deja"(b) { aRetirer.push(...dejaLa.splice(dejaLa.findIndex(p => p.id === b.dataset.id), 1)); dessinerPrises(); },
  "oter-prise"(b) { URL.revokeObjectURL(prises.splice(+b.dataset.i, 1)[0].url); dessinerPrises(); },
  async "supprimer-photo"(b) {
    const p = D.photos.find(x => x.id === b.dataset.id);
    dialogue.close();
    if (!await confirmer("Supprimer cette photo ?", "Elle disparaîtra de la fiche.", "Supprimer")) return;
    await proteger(async () => {
      await source.supprimer("photos", p.id);
      D.photos = D.photos.filter(x => x !== p); afficher(); dire("Photo supprimée");
      await source.supprimerFichiers([p.chemin]);
    });
  },
  async "supprimer-note"(b) {
    const id = b.dataset.id;
    dialogue.close();
    if (!await confirmer("Supprimer cette note ?", "La dégustation sera effacée.", "Supprimer")) return;
    await proteger(async () => { const chemins = photosNote(id).map(p => p.chemin);
      await source.supprimer("degustations", id);
      D.degustations = D.degustations.filter(n => n.id !== id); D.photos = D.photos.filter(p => p.degustation_id !== id);
      actions.retour(); dire("Dégustation supprimée");
      await source.supprimerFichiers(chemins);
    });
  },
  async "supprimer-vin"() {
    const v = vinDe(idCourant());
    if (!await confirmer(`Supprimer ${titre(v)} ?`, "La fiche, ses photos, ses notes et son historique seront effacés. Pour une bouteille bue, utilisez plutôt « Sortir une bouteille ».", "Supprimer")) return;
    await proteger(async () => {
      const chemins = de("photos", v.id).map(p => p.chemin);
      await source.supprimer("vins", v.id);
      D.vins = D.vins.filter(x => x !== v);
      for (const t of ["photos", "degustations", "mouvements"]) D[t] = D[t].filter(l => l.vin_id !== v.id);
      location.replace("#cave"); dire("Fiche supprimée");
      await source.supprimerFichiers(chemins);
    });
  }
};

const formulaires = {
  async membre(f, x) {
    const id = f.dataset.id, zone = f.querySelector(".erreur");
    try {
      if (!id) {
        D.membres.push(await source.utilisateur("ajouter", { email: x.email.trim(), motDePasse: x.motDePasse, role: x.role }));
      } else {
        const m = D.membres.find(y => y.user_id === id);
        if (x.role !== m.role) Object.assign(m, await source.utilisateur("role", { id, role: x.role }));
        if (x.motDePasse) await source.utilisateur("motdepasse", { id, motDePasse: x.motDePasse });
      }
    } catch (e) { console.error(e); vueMembres(); return (zone.textContent = e.message); }
    dialogue.close(); vueMembres(); dire(id ? "Utilisateur mis à jour" : "Utilisateur ajouté");
  },
  async motdepasse(f, x) {
    const zone = f.querySelector(".erreur");
    if (x.nouveau !== x.encore) return (zone.textContent = "Les deux saisies du nouveau mot de passe sont différentes.");
    try { await source.changerMotDePasse(x.actuel, x.nouveau); }
    catch (e) { console.error(e); return (zone.textContent = estReseau(e) ? "Pas de réseau. Le mot de passe n'a pas changé." : e.message); }
    dialogue.close(); dire("Mot de passe changé");
  },
  async connexion(f, x) {
    try { await source.connecter(x.email.trim(), x.mdp); await demarrer(); }
    catch (e) { console.error(e); f.querySelector(".erreur").textContent = estReseau(e) ? "Pas de réseau, ou adresse du projet incorrecte." : "Email ou mot de passe incorrect."; }
  },
  async vin(f, x) {
    const { quantite, ...c } = x;
    for (const k in c) c[k] = c[k].trim() || null;
    for (const k of ["millesime", "boire_de", "boire_a", "prix_achat", "format_cl", "degre"]) c[k] = c[k] === null ? null : Number(c[k]);
    const spiritueux = c.nature === "spiritueux"; delete c.nature;
    if (spiritueux) Object.assign(c, { couleur: "spiritueux", cepages: null, boire_de: null, boire_a: null });
    else Object.assign(c, { spiritueux: null, degre: null, age: null });
    if (spiritueux && !c.spiritueux) return (f.querySelector(".erreur").textContent = "Choisissez le type de spiritueux.");
    const stock = lireStock(f, x);
    if (typeof stock === "string") return (f.querySelector(".erreur").textContent = stock);
    delete c.stock_min; delete c.stock_max;
    Object.assign(c, stock);
    if (!c.nom) return (f.querySelector(".erreur").textContent = "Indiquez le nom.");
    if (c.boire_de && c.boire_a && c.boire_de > c.boire_a) return (f.querySelector(".erreur").textContent = "La période de garde se termine avant de commencer.");
    if (f.dataset.id) {
      remplacer("vins", await source.modifier("vins", f.dataset.id, c));
      dire("Fiche enregistrée"); history.back();
      return;
    }
    const v = await source.ajouter("vins", c);
    D.vins.push(v);
    // La fiche existe : un incident sur la suite ne doit pas faire recréer le vin.
    let incident = "";
    try { if (Number(quantite)) await mouvement(v, Number(quantite), "achat"); } catch (e) { console.error(e); incident = "le stock n'a pas été enregistré"; }
    const aEnvoyer = prises; prises = [];
    for (const p of aEnvoyer) try { await envoyer(v.id, p.type, p.blob); } catch (e) { console.error(e); incident ||= "une photo n'a pas été envoyée"; }
    location.replace("#vin-" + v.id);
    dire(incident ? `Bouteille ajoutée, mais ${incident}. Complétez la fiche.` : "Bouteille ajoutée");
  },
  async stock(f, x) {
    const c = lireStock(f, x);
    if (typeof c === "string") return (f.querySelector(".erreur").textContent = c);
    remplacer("vins", await source.modifier("vins", f.dataset.id, c));
    afficher();
    const n = aCommander(vinDe(f.dataset.id));
    dire(!c.suivi_stock ? "Stock non suivi" : n ? `${bouteilles(n)} à réapprovisionner` : "Mini et maxi enregistrés");
  },
  note: enregistrerNote,
  cave: mettreEnCave,
  async mouvement(f, x) {
    const v = vinDe(f.dataset.vin), n = Number(x.nombre);
    const delta = x.motif === "achat" ? n : x.motif === "correction" ? n - v.quantite : -n;
    if (!delta) return dialogue.close();
    if (v.quantite + delta < 0) return (f.querySelector(".erreur").textContent = `Il ne reste que ${bouteilles(v.quantite)}.`);
    await mouvement(v, delta, x.motif);
    dialogue.close(); afficher(); dire("Stock mis à jour");
  }
};

/* ---------- Événements ---------- */
// Les pastilles et le menu commandent le même filtre.
function montrerFiltre() {
  document.querySelectorAll("[data-couleur]").forEach(x => x.setAttribute("aria-pressed", x.dataset.couleur === filtre.couleur));
  const menu = document.getElementById("couleur");
  menu.value = filtre.couleur;
  menu.classList.toggle("actif", !!filtre.couleur);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-action],[data-couleur],[data-vue]");
  if (!b) return;
  if (b.dataset.action) return actions[b.dataset.action](b, e);
  if (b.dataset.couleur) filtre.couleur = filtre.couleur === b.dataset.couleur ? "" : b.dataset.couleur;
  if (b.dataset.vue) filtre.vue = b.dataset.vue;
  montrerFiltre();
  document.querySelectorAll("[data-vue]").forEach(x => x.setAttribute("aria-pressed", x.dataset.vue === filtre.vue));
  liste();
});
document.addEventListener("input", e => {
  if (e.target.closest("[data-form=vin], [data-form=stock], [data-form=note]")) e.target.closest("form").dataset.touche = "1";
  if (e.target.dataset.filtreNote) { filtreNotes[e.target.dataset.filtreNote] = e.target.value; listeNotes(); return; }
  if (e.target.id === "recherche") { filtre.texte = e.target.value; liste(); }
  if (e.target.id === "couleur") { filtre.couleur = e.target.value; montrerFiltre(); liste(); }
  if (e.target.id === "tri") { filtre.tri = e.target.value; liste(); }
});
document.addEventListener("change", e => {
  if (e.target.dataset.cle) return caseCochee(e.target);
  if (e.target.name === "nature") { e.target.form.dataset.touche = "1"; appliquerNature(e.target.form); return; }
  if (e.target.id === "couleur-vierge") { couleurVierge = e.target.value; document.getElementById("feuille").innerHTML = feuilleVierge(couleurVierge); }
  if (e.target.name === "suivi_stock") {
    const zone = document.getElementById("mini-maxi");
    zone.hidden = zone.disabled = !e.target.checked;
    const f = e.target.form;
    if (e.target.checked) { f.dataset.touche = "1"; zone.querySelector("input").focus(); }
    else if (f.dataset.form === "stock") { delete f.dataset.touche; if (vinDe(f.dataset.id).suivi_stock) f.requestSubmit(); }
  }
  if (e.target.matches("[data-form=vin] select")) e.target.dataset.saisi = "1";
  if (e.target.name === "theme") THEME.choisir(e.target.value);
  const choix = lireRoute().route === "reappro" ? impressionReappro : impression;
  if (e.target.id === "imp-groupe") choix.groupe = e.target.value;
  if (e.target.id === "imp-prix") choix.prix = e.target.checked;
  if (e.target.id === "imp-photos") choix.photos = e.target.checked;
  if (e.target.id.startsWith("imp-")) { document.getElementById("feuille").innerHTML = choix === impression ? feuilleListe() : feuilleReappro(); poserPhotos(); }
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, bouton = f.querySelector("button:not([type=button])"), x = Object.fromEntries(new FormData(f));
  f.querySelector(".erreur").textContent = "";
  bouton.disabled = true;
  const faire = () => formulaires[f.dataset.form](f, x);
  try { await (["connexion", "motdepasse"].includes(f.dataset.form) ? faire() : proteger(faire, f.querySelector(".erreur"))); }
  finally { bouton.disabled = false; }
});

let defilementCave = 0, routeActuelle = "";
function afficher() {
  if (!connecte) return;
  if (!D.horsLigne) source.memoriser(D);
  const { route, id } = lireRoute();
  const memeEcran = routeActuelle === location.hash, y = scrollY;
  if (routeActuelle.match(/^(#cave)?$/) && !memeEcran) defilementCave = y;
  if (!memeEcran) { prises.forEach(p => URL.revokeObjectURL(p.url)); prises = []; dejaLa = []; aRetirer = []; }
  document.body.dataset.role = D.moi?.role || "lecture";
  if (!peutEcrire() && ["nouveau", "modifier", "deguster", "note"].includes(route)) return void location.replace("#cave");
  ({ cave: ecranCave, vin: () => ecranVin(id), nouveau: () => ecranFormulaire(), imprimer: () => ecranImpression(id), reappro: () => ecranImpression(null, true), modifier: () => ecranFormulaire(id), degustations: ecranNotes, imprimernote: () => ecranImpressionNote(id), fichevierge: () => ecranImpressionNote(),
    deguster: () => id && !vinDe(id) ? ecranAbsent() : ecranDegustation({ vin: id && vinDe(id) }),
    note: () => { const note = D.degustations.find(n => n.id === id); note ? ecranDegustation({ note, vin: vinDe(note.vin_id) }) : location.replace("#degustations"); }, parametres: ecranParametres }[route] || ecranCave)();
  routeActuelle = location.hash;
  scrollTo(0, memeEcran ? y : route === "" || route === "cave" ? defilementCave : 0);
}
addEventListener("hashchange", () => { if (dialogue.open) dialogue.close(); afficher(); });

async function rafraichir() {
  if (!connecte || occupe || dialogue.open || source.demo || document.querySelector("[data-form=stock][data-touche]") || /nouveau|modifier|deguster|note-|fichevierge|imprimer|reappro/.test(location.hash)) return;
  try { D = await source.charger(); afficher(); } catch (e) { console.error(e); if (e.sansAcces) sortirSansAcces(e); }
}
async function sortirSansAcces(e) { await source.deconnecter(); connecte = false; ecranConnexion(e.message); }
addEventListener("online", rafraichir);
document.addEventListener("visibilitychange", () => { if (!document.hidden) rafraichir(); });

async function demarrer() {
  if (await source.session() === "absent") return ecranConnexion();
  try { D = await source.charger(); } catch (e) { if (!e.sansAcces) throw e; return sortirSansAcces(e); }
  connecte = true; routeActuelle = "";
  afficher();
}
demarrer().catch(e => {
  console.error(e);
  ecranConnexion(estReseau(e) ? "Pas de réseau. Rouvrez l'application une fois connecté." : "La cave n'a pas pu être chargée : " + e.message);
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
