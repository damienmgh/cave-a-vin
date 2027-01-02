// Fiche de dégustation : œil, nez, bouche, harmonie. Tout est à cocher, rien n'est obligatoire hormis la date et le vin.
const TEINTES = {
  rouge: { Violet: "#5B1A4B", Pourpre: "#7B1337", Rubis: "#9B1230", Cerise: "#B01F33", Pivoine: "#B93555", Grenat: "#6E1423", Acajou: "#6B2A1B", Brique: "#A04A2C" },
  rose: { "Églantine": "#F6CFC8", "Vieux rose": "#D3949B", "Œil-de-perdrix": "#EBB9A2", Saumon: "#F0A285", Rose: "#EE9BA8", Framboise: "#DE5C78", Grenadine: "#D8433F" },
  blanc: { "Presque incolore": "#F2F3DC", "Jaune clair": "#F3EFA6", "Jaune citron": "#EDE36A", Paille: "#E6D067", "Doré": "#DDAE3C", "Ambré": "#C98325" },
  orange: { Miel: "#E3B437", "Pêche": "#EDA061", "Fleur d'oranger": "#E8892F", "Ambré": "#C98325", "Thé": "#B9691F" }
};
TEINTES.spiritueux = { Incolore: "#F7F9F6", Paille: "#EBD98A", Or: "#DDAE3C", Ambre: "#C98325", Cuivre: "#B4602A", Acajou: "#7A3319", Brun: "#472114" };
TEINTES.bulles = { ...TEINTES.blanc, "Églantine": "#F6CFC8", Saumon: "#F0A285", Framboise: "#DE5C78" };
TEINTES.doux = { ...TEINTES.blanc, "Thé": "#B9691F" };
TEINTES.fortifie = { Rubis: "#9B1230", Grenat: "#6E1423", Acajou: "#6B2A1B", Brique: "#A04A2C", "Doré": "#DDAE3C", "Ambré": "#C98325", "Thé": "#B9691F" };

const ROUGES = ["rouge", "fortifie"], CLAIRS = ["blanc", "bulles", "orange", "doux"];
// Famille > groupe > [arômes, couleurs concernées (toutes si absent)]
const AROMES = {
  "Fruité": [
    ["Fruits rouges et noirs", ["Cerise", "Framboise", "Fraise", "Groseille", "Cassis", "Mûre", "Myrtille"], ["rouge", "fortifie", "rose", "bulles"]],
    ["Fruits mûrs ou cuits", ["Kirsch", "Confiture de fruits rouges", "Pruneau", "Figue"], ROUGES],
    ["Agrumes", ["Citron", "Pamplemousse", "Orange", "Mandarine", "Zeste", "Agrumes confits"], ["rose", ...CLAIRS]],
    ["Fruits blancs et jaunes", ["Pomme", "Poire", "Pêche", "Abricot", "Mirabelle", "Coing", "Melon"], ["rose", ...CLAIRS]],
    ["Fruits à noyau et exotiques", ["Prune", "Banane"], ROUGES],
    ["Fruits exotiques", ["Ananas", "Litchi", "Mangue", "Fruit de la passion", "Banane"], ["rose", ...CLAIRS]],
    ["Fruits secs", ["Amande", "Noisette", "Noix", "Datte", "Raisins secs"], ["rouge", "fortifie", ...CLAIRS]],
    ["Fruits surmûris", ["Compote", "Confiture"], ["doux", "orange"]]
  ],
  "Floral": [
    ["Fleurs fraîches", ["Rose", "Pivoine", "Violette", "Iris"], ROUGES],
    ["Fleurs fraîches", ["Rose", "Pivoine", "Tilleul", "Violette", "Œillet", "Bruyère", "Lilas"], ["rose"]],
    ["Fleurs fraîches", ["Acacia", "Chèvrefeuille", "Tilleul", "Genêt", "Jasmin", "Rose", "Lys"], CLAIRS],
    ["Fleurs séchées", ["Rose séchée"], ROUGES], ["Fleurs séchées", ["Camomille", "Rose séchée"], CLAIRS]
  ],
  "Végétal": [
    ["Garrigue et herbes", ["Thym", "Romarin", "Eucalyptus", "Herbes séchées", "Poivron vert"], ROUGES],
    ["Sous-bois", ["Sous-bois", "Champignons", "Truffe"], ROUGES],
    ["Plantes aromatiques", ["Anis", "Sauge", "Coriandre", "Thym", "Romarin", "Menthe", "Verveine", "Mélisse"], CLAIRS],
    ["Végétal vert", ["Herbe coupée", "Buis", "Lierre", "Bourgeon de cassis", "Poivron vert"], CLAIRS],
    ["Herbes séchées et sous-bois", ["Thé", "Foin", "Tabac", "Fougère", "Champignons"], CLAIRS]
  ],
  "Épicé": [
    ["", ["Poivre", "Réglisse", "Vanille", "Cannelle", "Noix muscade", "Paprika", "Clou de girofle"], ROUGES],
    ["", ["Vanille", "Cannelle", "Poivre", "Noix muscade"], CLAIRS], ["", ["Poivre"], ["rose"]]
  ],
  "Boisé": [["", ["Chêne", "Résine", "Pin", "Santal"], ROUGES], ["", ["Résine", "Cire d'abeille"], CLAIRS]],
  "Grillé": [["", ["Café", "Cacao", "Tabac", "Fumée", "Pain grillé", "Caramel"], ROUGES], ["", ["Pain grillé", "Tabac", "Fumée"], CLAIRS]],
  "Animal": [["", ["Cuir", "Gibier", "Jus de viande", "Fourrure", "Musc"], ROUGES]],
  "Pâtisserie": [["", ["Brioche", "Pain frais", "Miel", "Praline", "Pâte d'amande", "Cake"], CLAIRS], ["", ["Bonbon anglais", "Grenadine"], ["rose"]]],
  "Lacté": [["", ["Beurre frais", "Crème"], CLAIRS]]
};
// Spiritueux : une seule liste pour tous les types, du gin au whisky tourbé.
const AROMES_SPIRITUEUX = {
  "Fruité": [["Fruits frais", ["Pomme", "Poire", "Citron", "Orange", "Cerise", "Pêche", "Banane", "Ananas", "Fruits rouges"]], ["Fruits secs et confits", ["Raisins secs", "Pruneau", "Figue", "Datte", "Abricot sec", "Orange confite", "Noix", "Noisette", "Amande"]]],
  "Floral": [["", ["Violette", "Rose", "Bruyère", "Jasmin", "Fleur d'oranger", "Camomille", "Lavande"]]],
  "Végétal": [["", ["Herbe coupée", "Foin", "Canne à sucre", "Menthe", "Eucalyptus", "Agave", "Thé", "Olive"]]],
  "Aromates": [["", ["Genièvre", "Coriandre", "Anis", "Réglisse", "Fenouil", "Cardamome", "Angélique", "Zeste d'agrumes"]]],
  "Épicé": [["", ["Poivre", "Cannelle", "Clou de girofle", "Noix muscade", "Gingembre", "Piment"]]],
  "Boisé": [["", ["Chêne", "Vanille", "Cèdre", "Santal", "Noix de coco", "Tabac", "Cuir", "Cire"]]],
  "Céréales": [["", ["Malt", "Orge", "Seigle", "Maïs", "Pain frais", "Biscuit"]]],
  "Gourmand": [["", ["Caramel", "Miel", "Mélasse", "Chocolat", "Café", "Beurre", "Praline", "Pâtisserie"]]],
  "Fumé": [["", ["Fumée", "Tourbe", "Cendre", "Feu de bois", "Goudron", "Médicinal"]]],
  "Marin": [["", ["Iode", "Sel", "Algues", "Embruns"]]]
};
const aromesDe = couleur => couleur === "spiritueux" ? AROMES_SPIRITUEUX : AROMES;
const groupesDe = (famille, couleur) => aromesDe(couleur)[famille].filter(([, , c]) => !c || c.includes(couleur));
const famillesDe = couleur => Object.keys(aromesDe(couleur)).filter(f => groupesDe(f, couleur).length);

const ETAPES = [
  { nom: "L'œil", aide: "Inclinez le verre devant un fond blanc, à la lumière du jour.", criteres: [
    { cle: "teinte", nom: "Teinte", choix: c => Object.keys(TEINTES[c]) },
    { cle: "intensite", nom: "Intensité", choix: ["Pâle", "Claire", "Soutenue", "Intense", "Profonde"] },
    { cle: "brillance", nom: "Brillance", choix: ["Terne", "Net", "Lumineux", "Brillant", "Étincelant"] },
    { cle: "limpidite", nom: "Limpidité", choix: ["Cristallin", "Limpide", "Voilé", "Trouble", "Opaque"] },
    { cle: "larmes", nom: "Larmes sur le verre", choix: ["Fluides", "Coulantes", "Épaisses", "Grasses"] },
    { cle: "effervescence", nom: "Effervescence", plusieurs: true, choix: ["Bulles fines", "Grosses bulles", "Cordon persistant", "Mousse légère", "Mousse crémeuse"], pour: ["bulles"] }] },
  { nom: "Le nez", aide: "Sentez d'abord sans remuer, puis après avoir fait tourner le vin.", criteres: [
    { cle: "nez", nom: "Intensité des arômes", choix: ["Discret", "Ouvert", "Aromatique", "Intense"] },
    { cle: "aromes", nom: "Arômes", familles: true }] },
  { nom: "La bouche", aide: "Prenez une petite gorgée, aspirez un peu d'air et faites circuler le vin.", criteres: [
    { cle: "attaque", nom: "Attaque", choix: ["Souple", "Franche", "Vive", "Moelleuse"] },
    { cle: "acidite", nom: "Acidité", choix: ["Faible", "Moyenne", "Puissante"] },
    { cle: "sucre", nom: "Sucre", choix: ["Sec", "Légèrement sucré", "Moyennement doux", "Doux"] },
    { cle: "tanins", nom: "Tanins", choix: ["Légers", "Moyens", "Prononcés"], pour: ["rouge", "fortifie", "orange"] },
    { cle: "corps", nom: "Corps", choix: ["Léger", "Svelte", "Structuré", "Charpenté", "Gras"] },
    { cle: "bouche", nom: "Arômes en bouche", familles: true },
    { cle: "equilibre", nom: "Équilibre", choix: c => ["Équilibré", "Trop acide", "Trop d'alcool", "Trop sucré", ...(["rouge", "fortifie", "orange"].includes(c) ? ["Trop tannique"] : [])] },
    { cle: "longueur", nom: "Longueur", aide: "Comptez les secondes pendant lesquelles les arômes persistent.", choix: ["Courte, moins de 5 s", "Moyenne, 5 à 10 s", "Longue, plus de 10 s"] }] },
  { nom: "L'harmonie", aide: "", criteres: [
    { cle: "mets", nom: "Servi avec", plusieurs: true, choix: ["Sans plat", "Apéritif", "Viande rouge", "Viande blanche", "Volaille", "Gibier", "Charcuterie", "Poisson", "Fruits de mer", "Fromage", "Plat épicé", "Plat végétarien", "Dessert"] },
    { cle: "racheter", nom: "En racheter", choix: ["Oui", "Peut-être", "Non"] }] }
];
const ETAPES_SPIRITUEUX = [
  { nom: "Le service", aide: "", criteres: [
    { cle: "service", nom: "Servi", choix: ["Pur", "Avec un peu d'eau", "Sur glace", "En cocktail"] }] },
  { nom: "L'œil", aide: "Inclinez le verre devant un fond blanc, puis laissez l'alcool redescendre sur la paroi.", criteres: [
    { cle: "teinte", nom: "Teinte", choix: c => Object.keys(TEINTES[c]) },
    { cle: "limpidite", nom: "Limpidité", choix: ["Cristallin", "Limpide", "Voilé", "Trouble"] },
    { cle: "larmes", nom: "Larmes sur le verre", choix: ["Fines et rapides", "Moyennes", "Épaisses et lentes"] }] },
  { nom: "Le nez", aide: "Approchez le verre peu à peu, bouche entrouverte : respiré trop fort, l'alcool masque les arômes.", criteres: [
    { cle: "nez", nom: "Intensité des arômes", choix: ["Discret", "Ouvert", "Aromatique", "Intense"] },
    { cle: "alcool_nez", nom: "Alcool au nez", choix: ["Fondu", "Perceptible", "Piquant"] },
    { cle: "aromes", nom: "Arômes", familles: true },
    { cle: "eau", nom: "Avec de l'eau", choix: ["S'ouvre", "Change peu", "S'affaiblit"] }] },
  { nom: "La bouche", aide: "Prenez une très petite gorgée et gardez-la quelques secondes avant d'avaler.", criteres: [
    { cle: "attaque", nom: "Attaque", choix: ["Douce", "Ronde", "Vive", "Chaleureuse", "Piquante"] },
    { cle: "texture", nom: "Texture", choix: ["Légère", "Soyeuse", "Huileuse", "Crémeuse", "Asséchante"] },
    { cle: "alcool", nom: "Alcool", choix: ["Bien intégré", "Présent", "Brûlant"] },
    { cle: "sucre", nom: "Sucre", choix: ["Sec", "Légèrement doux", "Doux", "Très doux"] },
    { cle: "amertume", nom: "Amertume", choix: ["Absente", "Légère", "Marquée"] },
    { cle: "bouche", nom: "Arômes en bouche", familles: true },
    { cle: "equilibre", nom: "Équilibre", choix: ["Équilibré", "Trop d'alcool", "Trop boisé", "Trop sucré", "Trop amer"] }] },
  { nom: "La finale", aide: "", criteres: [
    { cle: "longueur", nom: "Longueur", aide: "Comptez les secondes pendant lesquelles les arômes persistent.", choix: ["Courte, moins de 10 s", "Moyenne, 10 à 30 s", "Longue, plus de 30 s"] },
    { cle: "finale", nom: "Sensation", plusieurs: true, choix: ["Sèche", "Chaude", "Épicée", "Boisée", "Fumée", "Sucrée", "Fraîche", "Amère"] }] },
  { nom: "L'harmonie", aide: "", criteres: [
    { cle: "mets", nom: "Moment et accord", plusieurs: true, choix: ["Apéritif", "Digestif", "Seul", "Chocolat noir", "Fromage", "Dessert", "Fruits secs", "Café", "Cigare"] },
    { cle: "racheter", nom: "En racheter", choix: ["Oui", "Peut-être", "Non"] }] }
];
const etapesDe = couleur => couleur === "spiritueux" ? ETAPES_SPIRITUEUX : ETAPES;
const OCCASIONS = ["Restaurant", "Chez des amis", "Chez le producteur", "Salon ou foire", "Soirée dégustation", "À la maison"];

const photosNote = id => { const o = Object.keys(TYPES_PHOTO); return D.photos.filter(p => p.degustation_id === id).sort((a, b) => o.indexOf(a.type) - o.indexOf(b.type)); };
// Jusqu'à la 1.7, les arômes en bouche étaient une simple liste de familles.
const parFamille = x => Array.isArray(x) ? Object.fromEntries(x.map(f => [f, []])) : x || {};
const texteAromes = (x, mot = t => t) => Object.entries(parFamille(x)).map(([f, l]) => mot(f) + (l.length ? ` (${l.map(minuscule).join(", ")})` : "")).join(", ");
const vinDeNote = n => vinDe(n.vin_id) || n.vin || { nom: "Fiche supprimée" };
const listeChoix = (c, couleur) => typeof c.choix === "function" ? c.choix(couleur) : c.choix;
const criteresDe = (etape, couleur) => etape.criteres.filter(c => !c.pour || c.pour.includes(couleur));

// Un critère à choix unique reste une case à cocher : on peut la décocher.
function cases(cle, choix, coches, plusieurs, pastilles) {
  return `<div class="choix" ${plusieurs ? "" : `data-unique="1"`}>${choix.map(t => `<label class="coche"><input type="checkbox" data-cle="${esc(cle)}" value="${esc(t)}" ${coches.includes(t) ? "checked" : ""}>${pastilles ? `<i style="background:${pastilles[t]}"></i>` : ""}<span>${esc(t)}</span></label>`).join("")}</div>`;
}
const critere = (nom, precision, corps, aide = "") => `<div class="critere" role="group" aria-label="${esc(nom)}"><h3>${esc(nom)}${precision ? `<small>${precision}</small>` : ""}</h3>${aide ? `<p class="doux-texte">${aide}</p>` : ""}${corps}</div>`;

function dessinerEtapes(couleur, d) {
  const zone = document.getElementById("etapes");
  if (!couleur) return void (zone.innerHTML = `<p class="bandeau">Choisissez la couleur du vin : la fiche affichera les teintes et les arômes qui lui correspondent.</p>`);
  zone.innerHTML = etapesDe(couleur).map(e => `<section class="etape"><h2>${e.nom}</h2>${e.aide ? `<p class="doux-texte">${e.aide}</p>` : ""}${criteresDe(e, couleur).map(c => {
    if (c.familles) {
      const dits = parFamille(d[c.cle]), ouvertes = Object.keys(dits);
      return `<div class="zone-aromes" data-zone="${c.cle}">` + critere(c.cle === "aromes" ? "Familles d'arômes" : c.nom, "plusieurs choix", cases("famille", famillesDe(couleur), ouvertes, true), "Cochez une famille pour préciser les arômes.") +
        famillesDe(couleur).map(f => `<div class="famille" data-famille="${esc(f)}" ${ouvertes.includes(f) ? "" : "hidden"}><h3>${f}</h3>${groupesDe(f, couleur).map(([g, l]) => `${g ? `<p class="doux-texte">${g}</p>` : ""}${cases("arome", l, dits[f] || [], true)}`).join("")}</div>`).join("") + "</div>";
    }
    return critere(c.nom, c.plusieurs ? "plusieurs choix" : "", cases(c.cle, listeChoix(c, couleur), [].concat(d[c.cle] ?? []), c.plusieurs, c.cle === "teinte" && TEINTES[couleur]), c.aide);
  }).join("")}</section>`).join("");
}

function lireDetails(f) {
  const d = {}, coches = (cle, racine = f) => [...racine.querySelectorAll(`[data-cle="${cle}"]:checked`)].map(i => i.value);
  for (const c of etapesDe(f.dataset.couleurVin).flatMap(e => e.criteres)) {
    if (c.familles) {
      const zone = f.querySelector(`[data-zone="${c.cle}"]`), familles = zone ? coches("famille", zone) : [];
      if (familles.length) d[c.cle] = Object.fromEntries(familles.map(x => [x, [...new Set(coches("arome", zone.querySelector(`[data-famille="${x}"]`)))]]));
    } else {
      const l = coches(c.cle);
      if (l.length) d[c.cle] = c.plusieurs ? l : l[0];
    }
  }
  return d;
}

function ecranDegustation({ note, vin }) {
  const n = note || { date: aujourdhui() }, libre = !vin, v = vin || n.vin || {}, val = k => esc(v[k] ?? "");
  app.innerHTML = tete(`<button class="lien" data-action="annuler-note">Annuler</button><h1>${note ? "Modifier la dégustation" : libre ? "Dégustation libre" : esc(titre(v))}</h1>${note || libre ? (libre ? "<p>Une bouteille qui n'est pas dans votre cave</p>" : `<p>${esc(titre(v))}</p>`) : "<p>Nouvelle dégustation</p>"}`) +
    `<main class="page">${bandeau()}<form data-form="note" data-vin="${esc(vin?.id || "")}" data-id="${esc(n.id || "")}" data-couleur-vin="${esc(v.couleur || "")}" data-nature="${estSpiritueux(v) ? "spiritueux" : "vin"}">
    ${libre ? `<section class="etape"><h2>La bouteille</h2>
      ${choixNature(v)}
      <div class="groupe"><span>Photos</span><div class="prises" id="prises"></div></div>
      <div class="lecture"><button type="button" class="bouton second" data-action="lire">Lire l'étiquette</button><p id="etat-lecture" class="doux-texte" role="status">Remplit les champs vides à partir des photos.</p></div>
      <label>Nom<input class="champ" name="nom" value="${val("nom")}" required autocomplete="off"></label>
      <div class="deux"><label>Producteur<input class="champ" name="producteur" value="${val("producteur")}" autocomplete="off"></label>
        <label>Appellation<input class="champ" name="appellation" value="${val("appellation")}" autocomplete="off"></label></div>
      <div class="deux"><label>Région<input class="champ" name="region" value="${val("region")}" autocomplete="off"></label>
        <label>Pays<input class="champ" name="pays" value="${val("pays")}" autocomplete="off"></label></div>
      ${champsSpiritueux(v)}
      <div class="deux"><label class="si-spiritueux">Âge<input class="champ" name="age" placeholder="12 ans, VSOP, XO…" value="${val("age")}" autocomplete="off"></label><label class="si-vin">Cépages<input class="champ" name="cepages" value="${val("cepages")}" autocomplete="off"></label>
        <label>Millésime<input class="champ" type="number" inputmode="numeric" name="millesime" min="1800" max="2200" step="1" value="${val("millesime")}"></label></div>
      <div class="si-vin">${critere("Couleur", "", cases("couleur", COULEURS_VIN.map(([, t]) => t), [COULEURS[v.couleur]], false))}</div>
      ${critere("Occasion", "", cases("occasion", [...new Set([...OCCASIONS, v.occasion].filter(Boolean))], [v.occasion], false))}</section>` : ""}
    <label class="court">Date<input class="champ" type="date" name="date" required value="${esc(n.date)}"></label>
    <div id="etapes"></div>
    <section class="etape"><label class="court">Note sur 20<input class="champ" type="number" inputmode="decimal" name="note" min="0" max="20" step="0.5" value="${esc(n.note ?? "")}"></label>
      <label>Plat précis<small>Facultatif, en plus des cases</small><input class="champ" name="accord" value="${esc(n.accord)}" autocomplete="off"></label>
      <label>Commentaire<textarea class="champ" name="commentaire">${esc(n.commentaire)}</textarea></label></section>
    <p class="erreur" role="alert"></p>
    <div class="actions"><button class="bouton">Enregistrer</button>${n.id ? `<button type="button" class="bouton danger" data-action="supprimer-note" data-id="${esc(n.id)}">Supprimer</button>` : ""}</div></form></main>`;
  dessinerEtapes(v.couleur, n.details || {});
  if (libre) { dejaLa = n.id ? photosNote(n.id) : []; aRetirer = []; dessinerPrises(); }
}

// Appelé à chaque case cochée de la fiche.
function caseCochee(i) {
  const f = i.form;
  f.dataset.touche = "1";
  if (i.checked && i.closest("[data-unique]")) i.closest("[data-unique]").querySelectorAll("input").forEach(x => { if (x !== i) x.checked = false; });
  if (i.dataset.cle === "famille") i.closest("[data-zone]").querySelector(`[data-famille="${i.value}"]`).hidden = !i.checked;
  if (i.dataset.cle === "couleur") changerCouleur(f, couleurCochee(f));
}
const couleurCochee = f => COULEURS_VIN.find(([, t]) => t === f.querySelector('[data-cle="couleur"]:checked')?.value)?.[0] || "";
// Garde ce qui est déjà coché et reste valable, puis redessine les étapes.
function changerCouleur(f, c) {
  const d = lireDetails(f);
  f.dataset.couleurVin = c;
  dessinerEtapes(c, d);
}

async function enregistrerNote(f, x) {
  const c = { date: x.date, note: x.note === "" ? null : Number(x.note), commentaire: x.commentaire.trim() || null, accord: x.accord.trim() || null, details: lireDetails(f) };
  if (f.dataset.vin) c.vin_id = f.dataset.vin;
  else {
    const erreur = f.querySelector(".erreur");
    if (!x.nom.trim()) return (erreur.textContent = "Indiquez le nom.");
    if (!f.dataset.couleurVin) return (erreur.textContent = "Choisissez la couleur du vin.");
    const s = f.dataset.nature === "spiritueux";
    if (s && !x.spiritueux) return (erreur.textContent = "Choisissez le type de spiritueux.");
    c.vin_id = null;
    c.vin = { nom: x.nom.trim(), producteur: x.producteur.trim() || null, appellation: x.appellation.trim() || null, region: x.region.trim() || null, pays: x.pays.trim() || null, cepages: s ? null : x.cepages.trim() || null, ...(s ? { spiritueux: x.spiritueux, degre: x.degre ? Number(x.degre) : null, age: x.age.trim() || null } : {}), millesime: x.millesime ? Number(x.millesime) : null, couleur: f.dataset.couleurVin, occasion: f.querySelector('[data-cle="occasion"]:checked')?.value || null };
  }
  let n;
  if (f.dataset.id) remplacer("degustations", n = await source.modifier("degustations", f.dataset.id, c));
  else D.degustations.push(n = await source.ajouter("degustations", c));
  // La note existe : un incident sur une photo ne doit pas la faire ressaisir.
  let incident = "";
  const aEnvoyer = prises, aOter = aRetirer; prises = []; aRetirer = [];
  for (const p of aEnvoyer) try { D.photos.push(await source.envoyerPhoto({ degustation_id: n.id }, p.type, p.blob)); } catch (e) { console.error(e); incident = "une photo n'a pas été envoyée"; }
  for (const p of aOter) try { await source.supprimer("photos", p.id); D.photos = D.photos.filter(x => x.id !== p.id); await source.supprimerFichiers([p.chemin]); } catch (e) { console.error(e); incident ||= "une photo n'a pas été retirée"; }
  actions.retour();
  dire(incident ? `Dégustation enregistrée, mais ${incident}.` : "Dégustation enregistrée");
}

/* ---------- Mise en cave d'un vin dégusté ailleurs ---------- */
function dialogueCave(n) {
  const v = n.vin, double = D.vins.find(x => simple(x.nom) === simple(v.nom) && x.millesime === v.millesime);
  ouvrir(`<h2>Ajouter ${esc(titre(v))} à ma cave</h2>${double ? `<p class="bandeau">Votre cave contient déjà une bouteille de ce nom et de ce millésime. Vous allez créer une seconde fiche.</p>` : ""}
    <form data-form="cave" data-id="${esc(n.id)}">
    <div class="deux"><label>Nombre de bouteilles<input class="champ" type="number" inputmode="numeric" name="quantite" min="0" max="9999" step="1" value="1" required></label>
      <label>Emplacement<input class="champ" name="emplacement" autocomplete="off"></label></div>
    <p class="doux-texte">La dégustation et ses photos passent sur la nouvelle fiche.</p>
    <p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Ajouter à ma cave</button>${fermer}</div></form>`);
}
async function mettreEnCave(f, x) {
  const id = await source.mettreEnCave(f.dataset.id, Number(x.quantite), x.emplacement.trim() || null);
  D = await source.charger();
  dialogue.close();
  location.hash = "#vin-" + id;
  dire("Bouteille ajoutée à la cave");
}

/* ---------- Impression ---------- */
let couleurVierge = "rouge";
function ecranImpressionNote(id) {
  const n = id && D.degustations.find(x => x.id === id);
  if (id && !n) return void location.replace("#degustations");
  app.innerHTML = tete(`<button class="lien" data-action="retour">Retour</button><div class="ligne"><h1>${n ? "Dégustation à imprimer" : "Fiche vierge à imprimer"}</h1><button class="bouton clair" data-action="imprimer">Imprimer</button></div>`) +
    `<main class="page large">${bandeau()}${n ? "" : `<div class="options"><label>Modèle<select class="champ" id="couleur-vierge">${Object.entries(COULEURS).map(([k, t]) => `<option value="${k}" ${k === couleurVierge ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>`}<div class="defile"><article class="feuille degustation ${n ? "" : "a-la-main"}" id="feuille">${n ? feuilleNote(n) : feuilleVierge(couleurVierge)}</article></div></main>`;
  poserPhotos();
}
function feuilleNote(n) {
  const v = vinDeNote(n), d = n.details || {};
  const photos = (n.vin_id ? photosDe(n.vin_id) : photosNote(n.id)).slice(0, 2);
  const infos = [["Producteur", v.producteur], ["Appellation", v.appellation], ["Région", [v.region, v.pays].filter(Boolean).join(", ")], ["Cépages", v.cepages], ...(estSpiritueux(v) ? [["Type", v.spiritueux], ["Âge", v.age], ["Degré", v.degre != null ? `${nb(v.degre, 1)} % vol.` : ""]] : [["Couleur", COULEURS[v.couleur]]]),
    ["Date", dateFr(n.date)], ["Occasion", n.vin?.occasion], ["Note", n.note != null ? `${nb(n.note, 1)}/20` : ""]].filter(([, x]) => x);
  const valeur = (c, x) => c.familles ? texteAromes(x) : [].concat(x).join(", ");
  return `<header><h1>${esc(titre(v))}</h1><p>Fiche de dégustation</p></header>
    <div class="haut"><dl class="infos">${infos.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join("")}</dl><div class="photos">${photos.map(p => `<figure>${image(p, TYPES_PHOTO[p.type])}</figure>`).join("")}</div></div>
    ${etapesDe(v.couleur).map(e => { const l = e.criteres.filter(c => d[c.cle] && Object.keys(d[c.cle]).length); return l.length ? `<section><h2>${e.nom}</h2><dl class="infos">${l.map(c => `<dt>${c.nom}</dt><dd>${esc(valeur(c, d[c.cle]))}</dd>`).join("")}</dl></section>` : ""; }).join("")}
    ${n.accord || n.commentaire ? `<section><h2>Commentaire</h2>${n.accord ? `<p>Servi avec ${esc(n.accord)}.</p>` : ""}<p class="texte">${esc(n.commentaire)}</p></section>` : ""}
    <footer>La cave de Damien, imprimé le ${dateFr(aujourdhui())}</footer>`;
}
function feuilleVierge(couleur) {
  const cocher = l => l.map(t => `<span class="a-cocher"><i></i>${esc(t)}</span>`).join("");
  const trait = t => `<div class="a-remplir">${t}</div>`;
  return `<div class="${couleur === "spiritueux" ? "dense" : ""}"><header><h1>Fiche de dégustation</h1><p>${couleur === "spiritueux" ? "Spiritueux" : "Vin "}${{ rouge: "rouge", blanc: "blanc", rose: "rosé", orange: "orange", bulles: "effervescent", doux: "doux", fortifie: "fortifié", spiritueux: "" }[couleur]}</p></header>
    <div class="lignes">${(couleur === "spiritueux" ? ["Nom", "Date", "Producteur", "Type", "Âge", "Degré"] : ["Nom", "Date", "Producteur", "Millésime", "Appellation", "Occasion"]).map(trait).join("")}</div>
    ${etapesDe(couleur).map(e => `<section><h2>${e.nom}</h2><dl class="infos">${criteresDe(e, couleur).map(c => c.cle === "aromes"
      ? famillesDe(couleur).map(f => `<dt>${f}</dt><dd>${cocher([...new Set(groupesDe(f, couleur).flatMap(([, l]) => l))])}</dd>`).join("")
      : c.familles ? `<dt>${c.nom}</dt><dd>${cocher(famillesDe(couleur))}<div class="a-remplir">Précisez</div></dd>` : `<dt>${c.nom}</dt><dd>${cocher(listeChoix(c, couleur))}</dd>`).join("")}</dl></section>`).join("")}
    <div class="lignes">${trait("Note sur 20")}${trait("Plat")}</div><div class="a-remplir libre-texte">Commentaire</div></div>`;
}

/* ---------- Relecture ---------- */
const minuscule = t => t.charAt(0).toLowerCase() + t.slice(1);
function resumeEtapes(n) {
  const d = n.details || {};
  return etapesDe(vinDeNote(n).couleur).map(e => [e.nom, e.criteres.map(c => {
    const x = d[c.cle];
    if (!x || !Object.keys(x).length) return "";
    if (c.familles) return `${c.nom} : ${texteAromes(x, minuscule)}`;
    return `${c.nom} : ${[].concat(x).map(minuscule).join(", ")}`;
  }).filter(Boolean).join(". ")]).filter(([, t]) => t);
}
const resumeHtml = n => resumeEtapes(n).map(([e, t]) => `<p><b>${e}</b><br>${esc(t)}.</p>`).join("");
