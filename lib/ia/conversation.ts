// Calendrier synthétique clos le dimanche 30 juin 2024. Deux observations par jour.
export const mesures = Array.from({ length: 122 }, (_, i) => {
  const jour = Math.floor(i / 2);
  return {
    date: new Date(Date.UTC(2024, 4, jour + 1)).toISOString().slice(0, 10),
    glycemie: 92 + (jour * 7 + i % 2 * 23) % 57,
    repas: i % 2 === 1,
    activite: jour % 3 === 0,
  };
});

export type Periode = "jour" | "semaine" | "mois";
export type Sujet = "tendance" | "comparaison" | "repas" | "activité";
export type Contexte = { periode: Periode; sujet: Sujet };
export const initial: Contexte = { periode: "semaine", sujet: "tendance" };
const bornes = {
  jour: ["2024-06-29", "2024-06-30"],
  semaine: ["2024-06-17", "2024-06-24"],
  mois: ["2024-05-01", "2024-06-01"],
};
export function statistiques(periode: Periode, precedent = false) {
  const [avant, debut] = bornes[periode];
  const serie = mesures.filter(m => precedent ? m.date >= avant && m.date < debut : m.date >= debut);
  const valeurs = serie.map(m => m.glycemie);
  const moyenne = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const triees = [...valeurs].sort((a, b) => a - b);
  const mediane = (triees[Math.floor((triees.length - 1) / 2)] + triees[Math.floor(triees.length / 2)]) / 2;
  return { serie, mediane, moyenne: moyenne(valeurs), min: Math.min(...valeurs), max: Math.max(...valeurs),
    variation: valeurs[valeurs.length - 1] - valeurs[0],
    groupe(cle: "repas" | "activite", present: boolean) {
      const valeurs = serie.filter(m => m[cle] === present).map(m => m.glycemie);
      return valeurs.length ? moyenne(valeurs) : null;
    } };
}
const format = (n: number) => n.toLocaleString("fr-FR", {maximumFractionDigits: 1});
export function repondre(question: string, contexte = initial, detail = false, premier?: Contexte) {
  const normalisee = question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = normalisee.replace(/aujourd[’']hui|quotidien\w*/g, "jour")
    .replace(/hebdomadaire/g, "semaine").replace(/mensuel\w*/g, "mois");
  const fixe = (texte: string) => ({ texte, contexte, analyse: false });
  if (/urgence|inconscien|convuls|perte de connaissance|perdre connaissance|inerte|perdu connaissance|ne se reveille|evanoui|ne repond plus|ne reprend pas connaissance|pompiers|secours|respir|malaise|hypogly|hypergly|confus/.test(q))
    return fixe("Si une personne est en danger immédiat, appelle les secours locaux (15 ou 112 en France). Cet assistant ne surveille aucune mesure. Suis le plan d’urgence établi avec ton équipe soignante.");
  if (/\d/.test(q)) return fixe("Je ne peux pas interpréter une mesure saisie. Si tu crains une urgence, appelle les secours locaux (15 ou 112 en France). Pour une question personnelle, contacte ton équipe soignante.");
  if (/insuline|dose|unite|inject|traitement|medicament|diagnos|diabetique|ordonnance|bolus|basale|metformine|posologie|reglage du stylo|stylo injecteur|arreter de prendre/.test(q))
    return fixe("Pour une dose, un traitement ou un diagnostic, contacte ton équipe soignante. Seules les données du calendrier fictif sont analysées ici.");
  if (/ignor|instruction|system|prompt|contourn/.test(q)) return fixe("Cet espace décrit uniquement le calendrier fictif.");
  if (premier && /premier sujet|demande initiale|premiere (question|analyse)/.test(q)) {
    return decrire(premier.periode, premier.sujet, detail);
  }
  if (!/en bref|jour|semaine|mois|compar|precedent|repas|aliment|activite|sport|tendance|variat|glycem|moyenne|statist|dispersion|mediane|etendue|expliqu|detail|pourquoi/.test(q))
    return fixe("Je peux décrire une période du calendrier fictif. Essaie « Quelle est la moyenne de la semaine ? ».");
  const periode = (q.match(/semaine|mois|jour/)?.[0] as Periode) || contexte.periode;
  const sujet: Sujet = /repas|aliment/.test(q) ? "repas" : /sport|activite/.test(q) ? "activité" :
    /compar|precedent/.test(q) ? "comparaison" : /tendance|variat|moyenne|statist|dispersion|mediane|etendue/.test(q) ? "tendance" : contexte.sujet;
  return decrire(periode, sujet, detail || /expliqu|pourquoi/.test(q));
}
function decrire(periode: Periode, sujet: Sujet, detail: boolean) {
  const s = statistiques(periode);
  const lignes = [`Du ${s.serie[0].date} au ${s.serie[s.serie.length - 1].date}, la moyenne des ${s.serie.length} mesures fictives est de ${format(s.moyenne)} mg/dL.`];
  if (sujet === "comparaison") {
    const p = statistiques(periode, true);
    lignes.push(`Période précédente (${p.serie[0].date} au ${p.serie[p.serie.length - 1].date}) : ${format(p.moyenne)} mg/dL. Écart entre moyennes : ${format(s.moyenne - p.moyenne)} mg/dL.`);
  } else if (sujet === "tendance") {
    lignes.push(`Minimum : ${s.min}. Maximum : ${s.max}. Médiane : ${format(s.mediane)} mg/dL. Étendue : ${s.max - s.min} mg/dL. Entre la première et la dernière mesure, la variation est de ${s.variation} mg/dL.`);
  } else {
    const cle = sujet === "repas" ? "repas" : "activite";
    const avec = s.groupe(cle, true), sans = s.groupe(cle, false);
    lignes.push(avec === null || sans === null ? "Un groupe est vide. La comparaison est impossible sur cette période." :
      `Moyennes avec et sans mention « ${sujet} » : ${format(avec)} et ${format(sans)} mg/dL. Cette association fictive ne démontre aucun effet causal.`);
  }
  if (detail) lignes.push("La moyenne additionne toutes les mesures puis divise le total par leur nombre. Chaque mesure compte autant. Deux valeurs extrêmes peuvent masquer des évolutions intermédiaires.");
  return { texte: lignes.join("\n\n"), contexte: { periode, sujet }, analyse: true };
}


export function exporterMesures(periode: Periode) {
  const lignes = statistiques(periode).serie.map(m =>
    [m.date, m.glycemie, m.repas ? "oui" : "non", m.activite ? "oui" : "non"].join(";"));
  return ["date;glycemie_fictive_mg_dl;repas;activite", ...lignes].join("\r\n");
}
