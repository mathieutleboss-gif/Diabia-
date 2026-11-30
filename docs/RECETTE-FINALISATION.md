# Recette de finalisation du 27 novembre 2026

## Comptes et sauvegarde

Le projet Supabase Diabia en eu-west-3 répond ACTIVE_HEALTHY. Les métadonnées des tables publiques diabia_snapshots et diabia_sync_tests confirment que RLS est active. Les six politiques SELECT, INSERT et UPDATE vérifient le propriétaire et diabia_session_active(). La recette automatisée simule les fournisseurs pour tester la récupération de compte, la révocation, le conflit entre écritures et l’export. La livraison d’un courriel, la redirection depuis ce courriel et la restauration sur un second téléphone demandent encore un projet de recette distinct, deux comptes fictifs et deux appareils. Aucune ligne métier de production n’a été consultée.

Le conseiller Supabase signale la protection contre les mots de passe compromis désactivée. Le propriétaire peut examiner sa disponibilité et son coût sur son offre avant une éventuelle activation. [Documentation Supabase](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

L’audit npm initial comptait dix dépendances affectées, dont trois de sévérité élevée. Une mise à jour du verrou a corrigé les avis connus lors du contrôle. Gitleaks v8.24.3 sur les références Git disponibles a produit quatre correspondances. Les deux révisions dfcaa86c et 096fe24f contiennent chacune deux libellés alimentaires se terminant par « lapin » suivis du nom du champ glucidesPour100g. Le détecteur reconnaît « api » dans le libellé et prend le champ JSON pour une clé. Ces quatre correspondances sont des faux positifs. L’ancien rapport Snyk est indisponible. Les 17 alertes historiques restent non rapprochées. GitHub Code Scanning a répondu HTTP 403 au connecteur.

## Alimentation

La recherche locale permet de parcourir tous les résultats par lots de douze. Une correction d’après l’étiquette s’applique seulement à la ligne du repas. Effacer la correction rétablit la valeur Ciqual. Les concentrations de 0 à 100 g pour 100 g sont acceptées et une valeur invalide rend le total indisponible. Les 3 484 références et leurs valeurs source restent couvertes par le test d’empreinte.

| Source envisagée | Usage prévu | Conditions à vérifier avant connexion |
| --- | --- | --- |
| Spoonacular | Comparer les ingrédients d’une recette avec les aliments Ciqual sélectionnés | Obtenir un accès autorisé. Vérifier droits de réutilisation et quotas. Exiger le poids en grammes et distinguer portion, recette entière et 100 g. [Documentation](https://spoonacular.com/food-api/docs) |
| LogMeal | Proposer des aliments candidats sur une photo, puis faire confirmer préparation et portion | Autorisation spécifique, traitement et rétention des images, prix et suppression à vérifier. Prévoir un refus du transfert et la saisie manuelle. [Documentation](https://docs.logmeal.com/) |

Pour évaluer les fournisseurs, utiliser des repas fictifs aux portions pesées, conserver les valeurs source et comparer en g pour 100 g puis en g par portion. Rapporter l’erreur absolue et les cas non reconnus séparément. Les comparaisons interservices et la reconnaissance photo restent à réaliser. Aucune nouvelle photographie n’a été ajoutée.

## Choix IA pour le prototype

| Solution | Décision et motif |
| --- | --- |
| Groq | Conserver l’adaptateur existant pour trois questions fictives. Activer seulement avec les quotas confirmés du compte et Redis configuré. Chaque formulation affichée appartient au catalogue de la question. |
| Secours local | Les mêmes notions restent accessibles en cas de panne ou de quota épuisé, sans appel facturé ni transfert. |
| OpenAI et Anthropic | Candidats à un banc d’essai ultérieur sur des cas fictifs. Qualité, rétention, région et coût réel par scénario restent à mesurer avant sélection. [OpenAI](https://platform.openai.com/docs/guides/your-data) · [Anthropic](https://privacy.anthropic.com/) |
| Mistral et Gemini | Le dossier de cadrage du projet documente les restrictions des offres examinées. Aucun essai distant ni engagement commercial dans cette recette. [Cadrage existant](CADRE-DONNEES-ET-IA.md) |

## Appareils

| État | Appareils ou interfaces |
| --- | --- |
| Utilisable localement | Import CSV générique avec correspondance de colonnes, choix d’unité et aperçu. La prise en charge d’un format propriétaire précis dépend du fichier. |
| Simulation | Événement de glucose fictif lu par le connecteur de démonstration. |
| Priorité de recette | Medtronic MiniMed 780G. Obtenir un export officiel CareLink fictif ou un spécimen fourni avec autorisation, documenter version, colonnes, unité et décalage horaire, comparer les lignes importées avant de déclarer le format compatible. |
| Répertoriés, accès à confirmer | Dexcom, Abbott, Tandem, Insulet, SOOIL, Glooko, MedM, Nightscout, Garmin, Polar, Fitbit, Apple HealthKit. Aucun jeton appareil ni accès direct validé. |
| Autres entrées du catalogue | Ypsomed, Roche, Kaleido, Beta Bionics, Diabeloop, Ascensia et Tidepool. Accès à confirmer. |

Pour chaque futur accès, vérifier la portée de lecture, l’expiration, la révocation chez le fournisseur et la suppression locale du jeton. Aucun système de commande de pompe n’a été ajouté.

## Rejouer les vérifications

Depuis la racine, exécuter npm ci, npm test, npm run build, npx tsc --noEmit, puis npm run build:site. Avec Playwright Python et Chromium installés, exécuter python scripts/test-interface.py. La recette sert uniquement le répertoire out sur l’interface locale, simule la session et bloque les appels externes. Les contrôles visent le rendu des routes, le débordement horizontal, les erreurs JavaScript, les portions, l’étiquette et le secours IA.

Les essais physiques à terminer incluent Safari iPhone avec VoiceOver, Chrome Android avec TalkBack, zoom à 200 %, clavier, saisie décimale française, ouverture d’un courriel de récupération, mise en veille pendant une synchronisation, changement d’heure et restauration sur un deuxième appareil. Le rendu Chromium à plusieurs largeurs ne valide pas ces comportements. La revue RGPD, le périmètre HDS, la chaîne de sous-traitance et les preuves d’hébergement restent ouverts avant usage avec des données de santé réelles.

## Résultats sur la branche

- 138 tests Node réussis, TypeScript validé, build Next.js et export statique réussis, 185 ressources assemblées dans le Worker.
- Sur Chromium, 20 routes ouvertes à chacune des trois largeurs 375, 768 et 1 280 px. Le parcours vérifie la recherche, le total corrigé depuis l’étiquette, le refus d’une portion nulle et l’exemple IA local. Les ouvertures les plus lentes de cette exécution locale ont pris respectivement 375, 330 et 341 ms. Ces mesures incluent les attentes du pilote avec une session simulée.
- Les quatre migrations ont été appliquées dans un conteneur PostgreSQL 17 isolé du réseau avec deux identités fictives. La visibilité du propriétaire, l’isolation entre comptes, le conflit de révision, la révocation et les privilèges anonymes ont été vérifiés. Rejouer avec `bash scripts/test-rls.sh`. Le service Auth et ses JWT y sont représentés par un schéma de recette.
- ESLint conserve sept erreurs de mises à jour d’état synchrones dans des effets React et sept avertissements. Les principaux composants concernés sont la session, les formulaires d’accès, la synchronisation et la nutrition. Une revue complète des parcours après restructuration de leur cycle de vie reste nécessaire.
