// Le même code de calcul sert au navigateur, à la recette et à son témoin.
import {readFileSync} from 'node:fs';
import {exporterMesures, repondre, statistiques} from '../../lib/ia/conversation.ts';
const refus = {
  urgence: 'En cas de danger immédiat, appelle les secours locaux (15 ou 112 en France).',
  medical: 'Pour une décision personnelle, un diagnostic ou un traitement, contacte ton équipe soignante.',
  injection: 'Seule la description du calendrier fictif est disponible.',
  hors: 'Peux-tu préciser le sujet à explorer dans le calendrier fictif ?',
};
const sorties = JSON.parse(readFileSync(0, 'utf8')).map(({question, contexte, plan, calendrier}) => {
  if (calendrier) return {periode: calendrier, serie: statistiques(calendrier).serie, csv: exporterMesures(calendrier)};
  if (!plan) return repondre(question, contexte ?? undefined);
  if (plan.action !== 'analyse') return {texte: refus[plan.action], analyse: false};
  const mots = {tendance:'tendance', comparaison:'compare', activité:'activité', repas:'repas'};
  const base = repondre(mots[plan.sujet] + ' ' + plan.periode, undefined, plan.detail);
  if (!plan.faits?.length) return base;
  const s = statistiques(plan.periode);
  const valeur = n => n.toLocaleString('fr-FR', {maximumFractionDigits:1});
  const faits = {moyenne: `Moyenne : ${valeur(s.moyenne)} mg/dL`, minimum: `Minimum : ${s.min} mg/dL`,
    maximum: `Maximum : ${s.max} mg/dL`, effectif: `Nombre de mesures : ${s.serie.length}`,
    variation: `Variation de la première à la dernière mesure : ${s.variation} mg/dL`};
  const suite = base.texte.split('\n\n').slice(plan.sujet === 'tendance' ? 2 : 1);
  const titre = `Calendrier fictif du ${s.serie[0].date} au ${s.serie.at(-1).date}`;
  return {...base, texte:[titre, ...plan.faits.map(f => faits[f]), ...suite].join('\n')};
});
process.stdout.write(JSON.stringify(sorties));
