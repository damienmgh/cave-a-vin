// Accès aux données. Deux versions de la même interface : Supabase, et démonstration en mémoire.
const TABLES = ["vins", "mouvements", "degustations", "photos"];

function sourceSupabase({ url, cle }) {
  const sb = supabase.createClient(url, cle);
  const COPIE = "cave-copie";
  let uid = null;

  const verifier = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  async function toutLire(table) {
    const lignes = [];
    for (let i = 0; ; i += 1000) {
      const page = verifier(await sb.from(table).select("*").order("created_at").order("id").range(i, i + 999));
      lignes.push(...page);
      if (page.length < 1000) return lignes;
    }
  }
  const cachePhotos = () => ("caches" in window ? caches.open("cave-photos") : null);
  const cleCache = chemin => new URL("photo-locale/" + chemin, location.href).href;

  return {
    demo: false,
    async session() {
      const { data, error } = await sb.auth.getSession();
      if (data.session) { uid = data.session.user.id; return "connecte"; }
      // Hors réseau, une session expirée ne peut pas être renouvelée : on montre la dernière copie.
      if (localStorage.getItem(COPIE) && (!navigator.onLine || error?.name === "AuthRetryableFetchError")) return "copie";
      return "absent";
    },
    async connecter(email, motDePasse) {
      uid = verifier(await sb.auth.signInWithPassword({ email, password: motDePasse })).user.id;
    },
    async changerMotDePasse(actuel, nouveau) {
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error("Session expirée. Reconnectez-vous.");
      const essai = await sb.auth.signInWithPassword({ email: data.session.user.email, password: actuel });
      if (essai.error) throw estReseau(essai.error) ? essai.error : new Error("Le mot de passe actuel est incorrect.");
      const { error } = await sb.auth.updateUser({ password: nouveau, current_password: actuel });
      if (error?.code === "same_password") throw new Error("Le nouveau mot de passe doit être différent de l'actuel.");
      if (error?.code === "weak_password") throw new Error("Mot de passe refusé : trop faible.");
      if (error) throw error;
    },
    async utilisateur(action, champs) {
      const { data, error } = await sb.functions.invoke("utilisateurs", { body: { action, ...champs } });
      if (!error) return data;
      if (error.name === "FunctionsFetchError") throw new Error(navigator.onLine ? "La gestion des utilisateurs ne répond pas. Réessayez." : "Pas de réseau. Réessayez une fois connecté.");
      if (error.context?.status === 404 && !(await error.context.clone().json().catch(() => null))?.erreur) throw new Error("La gestion des utilisateurs n'est pas encore installée.");
      const detail = await error.context?.json?.().catch(() => null);
      throw new Error(detail?.erreur || "L'opération n'a pas abouti. Réessayez.");
    },
    async sauvegardes() {
      return verifier(await sb.from("sauvegardes").select("*").order("created_at", { ascending: false }).limit(20));
    },
    async deconnecter() {
      await sb.auth.signOut({ scope: "local" });
      localStorage.removeItem(COPIE);
      if ("caches" in window) await caches.delete("cave-photos");
    },
    async charger() {
      try {
        const membres = verifier(await sb.from("membres").select("*").order("created_at"));
        const moi = membres.find(m => m.user_id === uid);
        if (!moi) throw Object.assign(new Error("Votre compte n'a plus accès à cette cave. Contactez l'administrateur."), { sansAcces: true });
        const r = await Promise.all(TABLES.map(toutLire));
        const d = { ...Object.fromEntries(TABLES.map((t, i) => [t, r[i]])), membres, moi };
        return { ...d, horsLigne: false };
      } catch (e) {
        const copie = localStorage.getItem(COPIE);
        if (copie && estReseau(e)) return { ...JSON.parse(copie), horsLigne: true };
        throw e;
      }
    },
    memoriser(d) {
      try { localStorage.setItem(COPIE, JSON.stringify(d)); } catch { /* espace local plein */ }
    },
    async ajouter(table, ligne) {
      return verifier(await sb.from(table).insert(ligne).select().single());
    },
    async modifier(table, id, champs) {
      return verifier(await sb.from(table).update(champs).eq("id", id).select().single());
    },
    // La base fait tout en une fois : vin, stock, note et photos, ou rien.
    async mettreEnCave(note, quantite, emplacement) {
      return verifier(await sb.rpc("mettre_en_cave", { p_note: note, p_quantite: quantite, p_emplacement: emplacement }));
    },
    async supprimer(table, id) {
      verifier(await sb.from(table).delete().eq("id", id).select().single());
    },
    // lien : { vin_id } ou { degustation_id }
    async envoyerPhoto(lien, type, blob) {
      const chemin = `${uid}/${Object.values(lien)[0]}/${crypto.randomUUID()}.jpg`;
      verifier(await sb.storage.from("photos").upload(chemin, blob, { contentType: "image/jpeg" }));
      try {
        const ligne = await this.ajouter("photos", { ...lien, type, chemin });
        await (await cachePhotos())?.put(cleCache(chemin), new Response(blob));
        return ligne;
      } catch (e) {
        await sb.storage.from("photos").remove([chemin]);
        throw e;
      }
    },
    // Les photos ne changent jamais : une fois lues, elles restent sur l'appareil.
    async lirePhoto(chemin) {
      const cache = await cachePhotos();
      const locale = await cache?.match(cleCache(chemin));
      if (locale) return locale.blob();
      const blob = verifier(await sb.storage.from("photos").download(chemin));
      await cache?.put(cleCache(chemin), new Response(blob));
      return blob;
    },
    async lireEtiquette(images) {
      const { data, error } = await sb.functions.invoke("lire-etiquette", { body: { images } });
      if (!error) return data;
      if (error.name === "FunctionsFetchError") throw new Error(navigator.onLine ? "La lecture d'étiquette n'est pas installée ou ne répond pas." : "Pas de réseau. La lecture demande une connexion.");
      if (error.context?.status === 404) throw new Error("La lecture d'étiquette n'est pas encore installée.");
      const detail = await error.context?.json?.().catch(() => null);
      throw new Error(detail?.erreur || "La lecture n'a pas abouti. Réessayez.");
    },
    async supprimerFichiers(chemins) {
      if (!chemins.length) return;
      verifier(await sb.storage.from("photos").remove(chemins));
      const cache = await cachePhotos();
      for (const c of chemins) await cache?.delete(cleCache(c));
    }
  };
}

const estReseau = e => !navigator.onLine || /fetch|network|réseau|timeout/i.test(`${e?.name} ${e?.message}`);

function sourceDemo() {
  const an = new Date().getFullYear();
  const jour = n => new Date(Date.now() - n * 864e5).toISOString();
  const id = () => "d" + Math.random().toString(36).slice(2);
  const base = { vins: [], mouvements: [], degustations: [], photos: [] };
  const fichiers = new Map();
  let membres = [{ user_id: "m1", email: "damien@exemple.be", role: "admin", proprietaire: true }, { user_id: "m2", email: "invite@exemple.be", role: "lecture", proprietaire: false }];

  const V = (nom, producteur, appellation, region, pays, millesime, couleur, quantite, emplacement, boire_de, boire_a, prix_achat, plus = {}) => {
    const v = { id: id(), nom, producteur, appellation, region, pays, millesime, couleur, quantite, emplacement,
      boire_de, boire_a, prix_achat, format_cl: 75, cepages: null, fournisseur: null, remarques: null, created_at: jour(200 + base.vins.length), ...plus };
    base.vins.push(v);
    base.mouvements.push({ id: id(), vin_id: v.id, delta: quantite || 3, motif: "achat", created_at: v.created_at });
    if (!quantite) base.mouvements.push({ id: id(), vin_id: v.id, delta: -3, motif: "bue", created_at: jour(12) });
    for (const type of ["avant", "arriere"]) {
      const chemin = v.id + type;
      base.photos.push({ id: id(), vin_id: v.id, type, chemin, created_at: v.created_at });
      fichiers.set(chemin, () => etiquette(v, type));
    }
    return v;
  };
  const G = (v, note, commentaire, accord, j, details = {}, vin = null) =>
    base.degustations.push({ id: id(), vin_id: v?.id ?? null, vin, date: jour(j).slice(0, 10), note, commentaire, accord, details, created_at: jour(j) });

  const a = V("Clos des Hirondelles", "Domaine Vautrin", "Gevrey-Chambertin", "Bourgogne", "France", an - 7, "rouge", 6, "Casier A3", an - 1, an + 6, 48, { cepages: "Pinot noir" });
  const b = V("Les Terres Hautes", "Château Lormeval", "Saint-Émilion Grand Cru", "Bordeaux", "France", an - 11, "rouge", 11, "Casier B1", an - 3, an, 36, { suivi_stock: true, stock_min: 6, stock_max: 12, fournisseur: "Cave du Parc", cepages: "Merlot, cabernet franc" });
  V("Vieilles Vignes", "Maison Astruc", "Bandol", "Provence", "France", an - 4, "rouge", 4, "Casier B4", an + 2, an + 12, 27, { cepages: "Mourvèdre" });
  const c = V("La Pierre Bleue", "Domaine Quintard", "Chablis Premier Cru", "Bourgogne", "France", an - 4, "blanc", 5, "Casier C2", an - 1, an + 4, 31, { cepages: "Chardonnay" });
  V("Côte aux Merles", "Domaine Rensonnet", "Côtes de Sambre et Meuse", "Wallonie", "Belgique", an - 3, "blanc", 3, "Casier C3", an - 1, an + 1, 19, { suivi_stock: true, stock_min: 3, stock_max: 6, fournisseur: "Cave du Parc" });
  V("Brut Réserve", "Veuve Montclar", "Champagne", "Champagne", "France", null, "bulles", 8, "Casier D1", null, null, 34);
  V("Aube Claire", "Mas Peyrolles", "Tavel", "Rhône", "France", an - 2, "rose", 2, "Frigo", an - 1, an, 13, { suivi_stock: true, stock_min: 3, stock_max: 12, fournisseur: "Vins Delcourt" });
  V("Peaux Dorées", "Domaine Lestrange", "Vin de France", "Alsace", "France", an - 2, "orange", 3, "Casier C4", an - 1, an + 2, 23, { cepages: "Gewurztraminer" });
  V("Grains d'Octobre", "Château Vermeil", "Sauternes", "Bordeaux", "France", an - 14, "doux", 2, "Casier D4", an - 6, an + 15, 42, { format_cl: 37.5 });
  const d = V("Riserva", "Podere Scarlini", "Chianti Classico", "Toscane", "Italie", an - 9, "rouge", 0, "Casier A1", an - 4, an, 24, { suivi_stock: true, stock_min: 0, stock_max: 6, fournisseur: "Vins Delcourt", cepages: "Sangiovese" });
  const w = V("Glen Arravoch", "Arravoch Distillery", "Islay Single Malt", "Islay", "Écosse", null, "spiritueux", 1, "Bar", null, null, 62, { format_cl: 70, spiritueux: "Whisky", age: "12 ans", degre: 46 });
  V("Habitation Beauséjour", "Distillerie Beauséjour", "Rhum agricole de Martinique", "Martinique", "France", null, "spiritueux", 2, "Bar", null, null, 48, { format_cl: 70, spiritueux: "Rhum", age: "VSOP", degre: 43 });
  G(w, 17, "Tourbe élégante, longue finale saline.", null, 3, { service: "Avec un peu d'eau", teinte: "Or", larmes: "Épaisses et lentes", nez: "Intense", alcool_nez: "Fondu", aromes: { "Fumé": ["Tourbe", "Cendre"], "Marin": ["Iode"], "Fruité": ["Citron"] }, eau: "S'ouvre",
    attaque: "Ronde", texture: "Huileuse", alcool: "Bien intégré", sucre: "Sec", bouche: { "Fumé": ["Fumée"], "Boisé": ["Vanille"] }, equilibre: "Équilibré", longueur: "Longue, plus de 30 s", finale: ["Fumée", "Sèche"], mets: ["Digestif", "Chocolat noir"], racheter: "Oui" });
  G(a, 16.5, "Cerise noire et sous-bois, tanins fondus. Ouvrir une heure avant.", "Magret de canard", 40, { teinte: "Grenat", intensite: "Soutenue", brillance: "Brillant", limpidite: "Limpide", nez: "Ouvert", aromes: { "Fruité": ["Cerise", "Kirsch"], "Végétal": ["Sous-bois"] },
    attaque: "Souple", acidite: "Moyenne", sucre: "Sec", tanins: "Légers", corps: "Svelte", bouche: { "Fruité": ["Cerise"], "Végétal": ["Sous-bois"] }, equilibre: "Équilibré", longueur: "Longue, plus de 10 s", mets: ["Volaille"], racheter: "Oui" });
  G(null, 15.5, "Goûté au verre, très agréable à l'apéritif.", null, 6, { teinte: "Jaune citron", intensite: "Claire", brillance: "Brillant", nez: "Aromatique", aromes: { "Fruité": ["Citron", "Poire"], "Floral": ["Acacia"] },
    acidite: "Moyenne", sucre: "Sec", equilibre: "Équilibré", longueur: "Moyenne, 5 à 10 s", mets: ["Apéritif"], racheter: "Peut-être" }, { nom: "Les Coteaux du Moulin", producteur: "Domaine Bellerive", appellation: "Pouilly-Fumé", millesime: an - 2, couleur: "blanc", occasion: "Restaurant" });
  const libre = base.degustations.at(-1);
  base.photos.push({ id: id(), vin_id: null, degustation_id: libre.id, type: "avant", chemin: "libre-avant", created_at: libre.created_at });
  fichiers.set("libre-avant", () => etiquette({ ...libre.vin, format_cl: 75 }, "avant"));
  G(b, 15, "Prune, cèdre, finale un peu sèche. À boire sans tarder.", "Entrecôte", 95);
  G(c, 17, "Tendu, salin, citron confit. Très belle longueur.", "Saint-Jacques", 21);
  G(d, 14, "Bonne acidité, fruit en retrait.", "Osso buco", 12);

  function etiquette(v, type) {
    const c = document.createElement("canvas"); c.width = 600; c.height = 800;
    const x = c.getContext("2d");
    const verre = { blanc: "#5d6b3a", bulles: "#2f4a33", rose: "#c98f86", doux: "#a9762c", spiritueux: "#7a4518" }[v.couleur] || "#1d2b22";
    x.fillStyle = verre; x.fillRect(0, 0, 600, 800);
    x.fillStyle = "rgba(255,255,255,.10)"; x.fillRect(48, 0, 26, 800);
    x.fillStyle = "#f7f7f2"; x.fillRect(90, 150, 420, 500);
    x.strokeStyle = verre; x.lineWidth = 4; x.strokeRect(108, 168, 384, 464);
    x.fillStyle = "#1c2420"; x.textAlign = "center";
    if (type === "avant") {
      x.font = "600 34px 'Bricolage Grotesque', sans-serif"; x.fillText(v.producteur, 300, 260, 350);
      x.font = "700 44px 'Bricolage Grotesque', sans-serif"; x.fillText(v.nom, 300, 370, 350);
      x.font = "400 28px 'Bricolage Grotesque', sans-serif"; x.fillText(v.appellation, 300, 430, 350);
      x.font = "700 60px 'Bricolage Grotesque', sans-serif"; x.fillText(v.millesime || v.age || "Brut", 300, 560);
    } else {
      x.font = "400 26px 'Bricolage Grotesque', sans-serif";
      ["Mis en bouteille", "au domaine", v.region, v.pays, `${String(v.format_cl).replace(".", ",")} cl`, "Contient des sulfites"]
        .forEach((t, i) => x.fillText(t, 300, 260 + i * 58, 350));
    }
    return new Promise(ok => c.toBlob(ok, "image/jpeg", .85));
  }

  return {
    demo: true,
    async session() { return "connecte"; },
    async deconnecter() {},
    async sauvegardes() {
      return [3, 10, 17, 24].map((j, i) => ({ created_at: jour(j), reussie: i !== 2, vins: 9, bouteilles: 41 + i, degustations: 4, photos: 18, lien: null }));
    },
    memoriser() {},
    async charger() { await Promise.all([400, 600, 700].map(p => document.fonts.load(`${p} 30px 'Bricolage Grotesque'`))).catch(() => {}); return { ...structuredClone(base), horsLigne: false, membres: structuredClone(membres), moi: membres[0] }; },
    async ajouter(table, ligne) {
      const l = { id: id(), created_at: new Date().toISOString(), ...(table === "vins" ? { quantite: 0, suivi_stock: false } : {}), ...ligne };
      if (table === "mouvements") {
        const v = base.vins.find(v => v.id === l.vin_id);
        if (v.quantite + l.delta < 0) throw new Error("Stock insuffisant");
        v.quantite += l.delta;
      }
      base[table].push(l);
      return { ...l };
    },
    async modifier(table, i, champs) { return { ...Object.assign(base[table].find(l => l.id === i), champs) }; },
    async supprimer(table, i) {
      base[table] = base[table].filter(l => l.id !== i);
      if (table === "degustations") base.photos = base.photos.filter(p => p.degustation_id !== i);
      if (table === "vins") for (const t of TABLES.slice(1)) base[t] = base[t].filter(l => l.vin_id !== i);
    },
    async mettreEnCave(noteId, quantite, emplacement) {
      const n = base.degustations.find(n => n.id === noteId), { occasion, ...vin } = n.vin;
      const v = await this.ajouter("vins", { format_cl: vin.couleur === "spiritueux" ? 70 : 75, ...vin, emplacement });
      if (quantite) await this.ajouter("mouvements", { vin_id: v.id, delta: quantite, motif: "achat" });
      n.vin_id = v.id;
      for (const p of base.photos) if (p.degustation_id === noteId) { p.vin_id = v.id; p.degustation_id = null; }
      return v.id;
    },
    async envoyerPhoto(lien, type, blob) {
      const chemin = id();
      fichiers.set(chemin, () => blob);
      return this.ajouter("photos", { vin_id: null, degustation_id: null, ...lien, type, chemin });
    },
    async lirePhoto(chemin) { return fichiers.get(chemin)(); },
    async utilisateur(action, { id: cible, email, role }) {
      if (action === "ajouter") { const m = { user_id: id(), email, role, proprietaire: false }; membres.push(m); return { ...m }; }
      const m = membres.find(m => m.user_id === cible);
      if (action === "role") m.role = role;
      if (action === "supprimer") membres = membres.filter(x => x !== m);
      return { ...m };
    },
    async lireEtiquette() {
      await new Promise(ok => setTimeout(ok, 900));
      return { lisible: true, nom: "Les Grandes Tuiles", producteur: "Domaine Hautcoeur", appellation: "Pommard", region: "Bourgogne", pays: "France",
        cepages: "Pinot noir", couleur: "rouge", millesime: an - 5, format_cl: 75, boire_de: an, boire_a: an + 8, deduits: ["region", "cepages", "couleur", "boire_de", "boire_a"] };
    },
    async supprimerFichiers(chemins) { chemins.forEach(c => fichiers.delete(c)); }
  };
}
