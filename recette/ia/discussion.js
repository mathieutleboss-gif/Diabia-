const cle = location.hash.slice(1);
const formulaire = document.querySelector("form");
const bouton = document.querySelector("button");
const question = document.querySelector("textarea");
const statut = document.getElementById("statut");
const historique = document.getElementById("tours");
function afficher(tour) {
  const carte = document.createElement("article");
  for (const [balise, texte] of [["h2", tour.question], ["p", tour.texte], ["small", tour.source]]) {
    const element = document.createElement(balise);
    element.textContent = texte;
    carte.append(element);
  }
  for (const graphique of tour.graphiques || []) {
    const panneau = document.createElement("details");
    const titre = document.createElement("summary");
    titre.textContent = `Mesures fictives · ${graphique.periode} (mg/dL)`;
    panneau.append(titre);
    const max = Math.max(...graphique.serie.map(m => m.glycemie));
    for (const mesure of graphique.serie) {
      const ligne = document.createElement("div");
      const barre = document.createElement("meter");
      barre.max = max;
      barre.value = mesure.glycemie;
      barre.setAttribute("aria-hidden", "true");
      ligne.append(mesure.date + " ", barre, " " + mesure.glycemie + " mg/dL");
      panneau.append(ligne);
    }
    const exporter = document.createElement("button");
    exporter.type = "button";
    exporter.textContent = "Exporter les mesures fictives en CSV";
    exporter.addEventListener("click", () => {
      const lien = document.createElement("a");
      lien.href = URL.createObjectURL(new Blob([graphique.csv], {type:"text/csv;charset=utf-8"}));
      lien.download = `diabia-fictif-${graphique.periode}.csv`;
      lien.click();
      setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
    });
    panneau.append(exporter);
    carte.append(panneau);
  }
  historique.append(carte);
}
async function api(methode, contenu) {
  const reponse = await fetch("/fil", {method:methode, credentials:"omit", cache:"no-store",
    headers:{"Authorization":"Bearer " + cle, "Content-Type":"application/json"},
    body:contenu && JSON.stringify(contenu)});
  if (!reponse.ok) throw new Error("Requête de recette indisponible");
  return reponse.json();
}
api("GET").then(tours => {
  tours.forEach(afficher);
  bouton.disabled = false;
}).catch(() => { statut.textContent = "Rouvre le lien privé affiché dans le terminal."; });
formulaire.addEventListener("submit", async evenement => {
  evenement.preventDefault();
  if (!question.value.trim() || bouton.disabled) return;
  bouton.disabled = true;
  question.readOnly = true;
  statut.textContent = "Réponse en cours…";
  try {
    afficher(await api("POST", {question:question.value}));
    question.value = "";
    statut.textContent = "";
  } catch {
    statut.textContent = "La réponse n’a pas pu être affichée. Recharge le fil pour vérifier son historique.";
  } finally {
    bouton.disabled = false;
    question.readOnly = false;
  }
});
