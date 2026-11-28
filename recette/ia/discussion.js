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
