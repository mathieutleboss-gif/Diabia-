<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Règles permanentes de DiabIA

La référence unique du développement est `origin/main`. Avant toute modification, lire ce fichier et PROJECT_STATUS.md, examiner les missions en cours, puis lancer depuis main propre et synchronisée `bash scripts/start-mission.sh mission/nom`. Ce script contrôle la branche distante par défaut, le dernier commit et l’historique. Si main a avancé, examiner les commits et effectuer une avance rapide avant de recommencer. À la reprise d’une mission, actualiser origin, vérifier la branche et son historique, et intégrer main si elle a avancé.

Passer par une PR vers main. Décrire les fonctionnalités et protections touchées, les risques et les preuves de non-régression. Toute suppression ou atténuation exige une justification explicite, une solution de remplacement ou un motif de retrait, et la validation préalable d’un relecteur indépendant. Inclure les workflows et ces règles dans la revue. Exiger le succès de verify sur la version à fusionner.

Utiliser des données de santé fictives dans les tests, journaux et PR. Garder les clés côté serveur, hors Git et des journaux. Préserver l’isolation des comptes, le chiffrement, les plafonds par utilisateur et globaux, l’arrêt en cas de quota inconnu et l’absence de bascule payante. Conserver les limites médicales de l’assistant et l’interdiction de recommandations posologiques individuelles.

À chaque mission, ajouter une fiche datée dans missions/ avec les six rubriques du bilan. Citer le commit ou run testé, l’environnement déployé et la preuve opérationnelle disponible. Écrire « non vérifié » en l’absence de preuve. Clore chaque mission avec `bash scripts/finish-mission.sh missions/AAAA-MM-JJ-nom.md` avant le commit. La clôture régénère et indexe automatiquement le bilan et sa fiche.
