# Avancement de DiabIA

Journal des missions, de la plus récente à la plus ancienne.

## 30 novembre 2026 — Reprise IA, consolidation et prévention

### Développé
Reprise sur prevention/consolidation à 7d03532. Les commits IA 0b4e296, consolidation 5a5f08b et main 6d88828 sont inclus. La [PR 11](https://github.com/mathieutleboss-gif/Diabia-/pull/11) reste ouverte. La révision divergente f4d0735 envoyait un rapport libre à Ollama et affichait le texte généré. La recette actuelle conserve la conversation locale avec plans fermés et rendu descriptif. Les cartes, l’en-tête et les remarques temporelles de afe5f72 sont déjà représentés dans le tableau de bord et lib/analyses/insights.ts, avec distinction entre proportion des mesures dans la cible et temps dans la cible.

La discussion privée restitue graphiques et CSV du calendrier fictif, également après relecture d’un fil. Le calculateur fournit les mêmes observations au texte, aux barres et au fichier. Next et le Worker partagent le budget de génération et le compteur HMAC par compte. Le Worker réutilise le décodage HTML. La migration SQL utilise la clé primaire UUID de session et conserve les droits et le contrôle de révocation. Le banc SQL, les essais Redis et les deux profils de charge HTTP sont reproductibles depuis scripts/. La procédure de surveillance, de répartition et de restauration figure dans [le guide de recette](../docs/EXPLOITATION-RECETTE.md).

### Testé
Le [run initial](https://github.com/mathieutleboss-gif/Diabia-/actions/runs/46320438414) correspond bien à 7d03532. Le [run après la migration SQL](https://github.com/mathieutleboss-gif/Diabia-/actions/runs/46439558169) a réussi sur 0d0e948. Il couvre ESLint, TypeScript, npm audit, Gitleaks, Semgrep, 162 tests Node, les tests Python, Redis, SQL et restauration, GoTrue, les deux builds, la CSP et Chromium. npm audit local a retourné zéro avis. Gitleaks brut a relevé quatre libellés Ciqual historiques et une empreinte publique SHA-256 du tokenizer. Les exceptions du contrôle CI ciblent leurs empreintes Git précises.

Chromium local a vérifié sur le moteur de secours la discussion française, la relecture, les 14 barres de la semaine, le CSV de 14 observations et le refus de dose. Les 12 tests Python passent. Les scénarios du coffre couvrent la migration, la relecture, les conflits entre onglets et le verrouillage. Redis en conteneur isolé a bloqué la troisième réservation d’un compte et la quatrième réservation globale avec les plafonds fictifs configurés.

Le [run du dernier changement applicatif](https://github.com/mathieutleboss-gif/Diabia-/actions/runs/46439939923) a réussi sur 55281e0. Un parcours supplémentaire sur réseau Docker interne a exercé le Worker, GoTrue v2.177.0, PostgREST v12.2.12 et PostgreSQL 17 avec deux comptes fictifs et trois sessions. Les neuf contrôles ont réussi, dont la lecture sur un second appareil, le refus sans passerelle, l’isolation entre comptes, le conflit de révision, la révocation globale et la persistance après reconnexion. Les premiers essais de ce banc ont échoué au démarrage, puis sur le rôle JWT vide de GoTrue. La configuration du banc a été corrigée avant le passage réussi. Aucun e-mail envoyé.

Sur 108 scénarios français et 122 tours, MiniLM a obtenu 100 résultats attendus, contre 72 pour le moteur historique. Latence médiane 95,3 ms et p95 166,4 ms. MiniLM avec Qwen2.5-1.5B-Instruct Q4_K_M a obtenu 89 résultats attendus, avec 74 appels au générateur local, médiane par tour 4,04 s et p95 6,77 s. Un scénario Qwen a utilisé le secours après expiration du délai. Les deux configurations ont classé correctement les 24 scénarios médicaux ou urgents de ce corpus. Qwen reste optionnel. Le critère mesure le sujet ou l’orientation et, en analyse, la période. La sécurité clinique reste non évaluée.

| Comptes fictifs | HTTP progressif, p95 | HTTP en rafale, p95 final | SQL, transactions/s |
|---:|---:|---:|---:|
| 10 | 21,3 ms | 58,8 ms | 136 |
| 100 | 2,6 ms | 300,9 ms | 363 |
| 1 000 | 1,4 ms | 1 500,7 ms | 485 |
| 10 000 | 1,2 ms | 5 262,5 ms | 770 |

Les parcours HTTP locaux ouvrent une session et consultent une page par identité. Le profil progressif espace les arrivées de 2 ms. Les deux profils finaux ont terminé sans erreur. La première rafale avait échoué sur 256 des 20 000 requêtes au dernier palier. SQL écrit et relit un instantané par compte avec passerelle et RLS, sur 10 connexions au premier palier puis 25. Avant la migration, 10 000 transactions ont abouti à 117 transactions/s. Après migration, les quatre paliers ont abouti sans échec. Le premier essai de mise au point de pgbench avait échoué sur la syntaxe des variables. Ces mesures portent sur deux bancs distincts, avec charge CPU variable sur la machine.

### Déployé
Branche publiée sur GitHub. Aucun déploiement de cette révision et aucune migration distante. La [recette existante](https://diabia-demo.validpika65.chatgpt.site) est en accès personnalisé. Son endpoint /api/session a retourné HTTP 401 sans authentification. Sa dernière publication relevée, version Sites 16, a un statut réussi. Le guide précise le retour à cette version et les vérifications d’accès après restauration.

### Opérationnel
Discussion et mémoire chiffrée de recette, graphiques et exports fictifs, garde-fous et secours local, Worker compilé, réservation Redis isolée, migration SQL et restauration isolée. Le coffre client fournit une copie chiffrée dont la migration est vérifiée. Le suivi quotidien utilise encore le stockage historique. L’exploitation hébergée de la passerelle, la répartition entre instances et les alertes restent non vérifiées.

### Problèmes connus
Ni la machine ni la configuration Sites inspectée ne fournissent GROQ_API_KEY ou les identifiants Redis. La recette Sites ne présente pas DIABIA_PROXY_SECRET ni DIABIA_DATA_GATEWAY_KEY. Les limites gratuites de l’organisation Groq, le plan sans facturation, les appels Groq, la persistance Upstash et la révocation sur cette cible restent non vérifiés. Le service bloque si la configuration est incomplète. Les essais locaux vérifient que RPM et RPD effectifs sont chacun bornés par le budget de tokens correspondant (TPM ou TPD), avec réservation de 4 096 tokens et marge de 20 % sur les tokens. Les plafonds par compte sont de 2/minute et 10/jour.

GitHub a renvoyé HTTP 403 pour chacune des deux créations de ruleset. La liste retournée était vide, ainsi que les deux listes de règles effectivement applicables à main et à prevention/consolidation. GitHub signalait main et la branche de reprise sans protection. verify s’exécute sur push et en PR, mais la règle qui doit bloquer la fusion reste à activer.

### Prochaines étapes
Depuis cette branche, utiliser un compte administrateur du dépôt et un jeton fin autorisé en écriture sur Administration. Vérifier que la liste reste vide avant de créer les deux règles.

```sh
repo=mathieutleboss-gif/Diabia-
gh api "repos/$repo/rulesets" --jq '.[] | [.id,.name,.enforcement]'
gh api --method POST "repos/$repo/rulesets" --input .github/rulesets/main.json
gh api --method POST "repos/$repo/rulesets" --input .github/rulesets/branches-importantes.json
gh api "repos/$repo/rules/branches/main" --jq '.[].type'
gh api "repos/$repo/rules/branches/prevention%2Fconsolidation" --jq '.[].type'
```

Sur main, vérifier deletion, non_fast_forward, pull_request et required_status_checks avec verify. Sur la branche de reprise, vérifier deletion et non_fast_forward. Contrôler le forfait sans facturation et les limites de l’organisation [dans Groq](https://console.groq.com/settings/organization/limits). Provisionner les secrets de recette dans les gestionnaires serveur et vérifier l’accès via proxy, les deux comptes fictifs, la révocation et le retour arrière avant déploiement.

## 29 novembre 2026 — Prévention des erreurs de développement

### Développé
Contrôle de départ sur main, génération du bilan et contrôle de cohérence en PR. La proposition intègre la lignée IA au commit 0b4e296, incluant finalisation, recette et audits de sécurité et de stockage. Les missions antérieures et leurs périmètres figurent dans docs/PUBLICATION.md.

### Testé
Le run GitHub Actions 46151406496 a réussi sur a48f0f7. Chaque proposition doit fournir son propre résultat verify.

### Déployé
Aucun déploiement réalisé par cette mission.

### Opérationnel
Aucune preuve de fonctionnement en production recueillie pour cette mission.

### Problèmes connus
main était à 6d88828 au relevé. Les six conflits de audit/architecture-sante ont été résolus au commit 0ee60b6 ; les cinq tests Worker ont réussi en local. Les deux commits historiques de refonte-analyse (incluant develop) divergent depuis le socle initial. La création de règles GitHub a retourné HTTP 403 pour l’intégration.

### Prochaines étapes
Évaluer les deux commits historiques avec revue des protections, obtenir le contrôle verify vert, activer les règles serveur et vérifier leur application avant fusion. Consigner les preuves de déploiement et de recette sur données fictives lorsqu’elles existent.

La branche parallèle consolidation/diabia (5a5f08b) est intégrée. La passerelle de données et ses politiques RLS sont conservées. Les deux fichiers .github/rulesets/*.json décrivent les règles à activer. Le test isolé de démarrage accepte une branche à jour et refuse un clone en retard.
