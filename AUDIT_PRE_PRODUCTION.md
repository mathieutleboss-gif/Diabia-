# Audit de préproduction DiabIA

Recette du 27 novembre 2026 sur `recette/pre-production`, depuis `0209151`. Données d’essai fictives. Les contrôles Supabase distants ont porté sur les métadonnées et le conseiller de sécurité. La recette technique continue sur une branche GitHub dédiée.

**Statuts** · 🟢 Terminé et testé · 🟡 Partiellement terminé · 🔴 Non terminé ou bloqué · ⚪ Non applicable, avec justification.

## Les 30 points

| Nº | Point | Statut | Problème, correction et preuve |
| --- | --- | --- | --- |
| 1 | HTTPS | 🟡 | Le Worker redirige les lectures de pages dès HTTP et refuse les appels API en clair. HSTS sur le Worker et dans la configuration Next de production. Redirection testée. Terminaison TLS, adresse et accès direct à l’origine à confirmer chez l’hébergeur. |
| 2 | Secrets | 🟢 | Variables sensibles lues côté serveur. Le Worker refuse les clés Supabase secrètes et les JWT autres qu’`anon`. L’audit Git a produit quatre faux positifs déjà documentés, sans secret confirmé. Vérification des secrets injectés à refaire après raccordement du futur environnement. |
| 3 | Mentions légales | 🟡 | Page et pied de page créés. L’identité, l’adresse, les coordonnées de l’éditeur et de l’hébergeur définitif attendent des faits vérifiés. |
| 4 | Sauvegardes automatiques et restauration | 🟡 | Export chiffré et restauration dans le navigateur testés. L’exercice PostgreSQL sauvegarde puis restaure dans une base neuve et contrôle la révocation. La planification, l’alerte, la rétention et le stockage de production dépendent de l’hébergeur. |
| 5 | Confidentialité | 🟡 | Page mise à jour pour les protections du fichier, les traitements et l’absence de mesure d’audience dans DiabIA. Bases légales, coordonnées, durées des prestataires et transferts à compléter. |
| 6 | CGU | 🟡 | Conditions de recette privée, usage descriptif, limites et responsabilité de l’utilisateur documentés. Validation des conditions publiques en attente. |
| 7 | Cookies | ⚪ | Le code DiabIA utilise les cookies de session et de récupération à des fins fonctionnelles. Aucun traceur facultatif dans le code inspecté. Recenser ceux de l’hébergeur et revoir le consentement avant l’ouverture. |
| 8 | Formats d’écran | 🟡 | 22 routes rendues sans débordement horizontal aux largeurs 375, 768 et 1 280 px sous Chromium. Safari et Android physiques restent à vérifier. |
| 9 | Contraste et accessibilité | 🟡 | Contraste de quatre styles de la page Alimentation renforcé et cible de navigation clavier ajoutée à la 404. Validation WCAG complète, zoom et lecteurs d’écran requis. |
| 10 | Images et chargement | 🟡 | Les 143 vignettes locales font environ 2,3 Mo au total et se chargent à la demande. Les ressources versionnées Next sont mises en cache. Chronométrage local sur trois formats. Mesurer les vitaux Web avec le proxy final et sur réseau mobile. |
| 11 | Titres et descriptions | 🟢 | Métadonnées de recette complétées pour les six routes principales restantes ainsi que pour les pages légales. Build Next et export validés. |
| 12 | Textes alternatifs | 🟢 | Les images d’aliments ont des textes de reconnaissance. La carte de partage a son texte alternatif. Chromium confirme le rôle et le nom de la vignette testée. |
| 13 | Sitemap et robots | 🟢 | Sitemap vide, exploration bloquée et `noindex` dans le HTML et les en-têtes. Le Worker sert le XML avec le bon type. La recette est entièrement privée. |
| 14 | Search Console | 🟡 | Démarche de vérification DNS, sélection des URL publiques et contrôles décrits. Propriété et TXT à créer par le détenteur du domaine avant référencement. |
| 15 | Favicon | 🟢 | Favicon DiabIA existant vérifié et inclus dans les ressources construites. |
| 16 | Partage social | 🟡 | Carte statique 1 200 × 630 px générée avec l’identité DiabIA et intégrée aux métadonnées Next. Vérifier le rendu externe lorsque les URL publiques et leur origine seront disponibles. |
| 17 | Liens et 404 | 🟡 | La 404 renvoie à l’accueil. Le Worker assure l’ancienne redirection glycémie et renvoie 404 sur une ressource absente. Le pied de page vers les mentions a été testé. Un relevé complet des liens externes reste à faire. |
| 18 | Anti-spam et anti-bot | 🟡 | Plafonds Redis configurables pour connexion, inscription et récupération, compteurs globaux et pseudonymisés par adresse HMAC. Comportement 429 et arrêt si la configuration requise manque testés. Raccordement Redis et contrôle anti-bot de l’hébergeur ou de Supabase à vérifier. |
| 19 | Analytics | 🟡 | Schéma de mesure agrégée sans données médicales décrit dans le guide d’exploitation. Aucun collecteur installé. Juridiction, nécessité, rétention et consentement éventuel restent à décider avant activation. |
| 20 | Appels à l’action | 🟡 | Liens juridiques dans le pied de page, retour 404 à l’accueil et action de sauvegarde protégée dans Profil. Recette des parcours alimentation et secours IA. Évaluation ergonomique complète à poursuivre. |
| 21 | Chiffrement santé | 🟡 | Protections TLS dans le Worker et export AES-256-GCM à clé dérivée localement via PBKDF2-SHA256, 600 000 itérations, sel et nonce aléatoires. Test de corruption et de phrase erronée. Stockage actif et exports classiques en clair. Chiffrement au repos de la future chaîne distante à valider. |
| 22 | Auth, permissions et base | 🟡 | Six politiques RLS confirmées via le catalogue Supabase. Tests de séparation, conflit et révocation sur PostgreSQL avec identités fictives. Les routes Worker limitent les corps au JSON et refusent les redirections des prestataires. Les cookies Secure/HttpOnly/SameSite existent. Exercices de messagerie réelle et de proxy restant à faire. |
| 23 | RGPD et consentement | 🟡 | Page de confidentialité, exports, suppression, ébauche AIPD et plan de gestion du consentement si des traceurs facultatifs sont retenus. Identité, bases légales, registres, exercice réel des droits et décisions de conservation à valider. |
| 24 | HDS | 🟡 | Parcours médical distant derrière une activation explicite. Cartographier la chaîne et valider le périmètre, les certificats et les contrats lorsque HDS est applicable. |
| 25 | IA | 🟢 | Entrées de démonstration fictives limitées à des identifiants connus. Sorties affichées limitées au catalogue validé. Tests de refus d’un rapport et d’une réponse thérapeutique hors catalogue. Quotas et exemple de secours local. |
| 26 | Appareils | 🟡 | Import local générique et normalisation disponibles. Connecteur de simulation identifié. Accès directs, formats propriétaires, consentements partenaires et révocation des jetons restent à valider avant accès en lecture seule. |
| 27 | Droits des personnes | 🟡 | Export/effacement local disponibles et exports de compte et parcours de suppression couverts par tests isolés. L’activation de la suppression distante dépend de la fonction de recette et des secrets. Compléter le contact et la procédure de réponse aux droits. |
| 28 | Dispositif médical | 🟡 | L’ébauche AIPD identifie le score, les analyses glycémique et nutritionnelle ainsi que les futurs connecteurs comme fonctions à faire qualifier selon leur finalité et leur effet. Évaluation réglementaire et validations à réaliser avec les référents. |
| 29 | AIPD | 🟡 | Ébauche dédiée avec flux, risques, mesures et décisions à traiter. Responsable, avis, qualification du risque résiduel et validation manquent. |
| 30 | Tests sécurité, fonctionnement et performance | 🟡 | Suite Node, recette RLS et restauration, Chromium, TypeScript et deux builds exécutés. Lint encore en échec, recette externe et couverture complète d’accessibilité à terminer. |

## Résultats et périmètre réel

| Contrôle | Avant | Après |
| --- | --- | --- |
| Node | 138 réussis | 142 réussis |
| TypeScript, build Next et Worker | Dernière recette réussie au commit 0209151 | Réussis. Le Worker assemble 290 ressources. Robots, sitemap vide, vignette de partage, favicon et réponse 404 vérifiés sur le Worker construit. |
| Audit npm | 0 avis | 0 avis |
| ESLint | 7 erreurs, 7 avertissements | 7 erreurs, 6 avertissements. Une importation inutilisée a été retirée. |
| RLS | Isolation et révocation dans PostgreSQL 17 | Mêmes contrôles, puis sauvegarde/restauration dans une seconde base de test et vérification de la session révoquée |
| Chromium | 20 routes à trois largeurs dans la précédente recette | 22 routes aux mêmes largeurs et parcours supplémentaire de téléchargement, déchiffrement et restauration. Ouvertures locales les plus lentes à 332, 388 et 299 ms, avec session simulée. |
| Historique Git | Quatre faux positifs documentés | Gitleaks 8.24.3, 44 commits analysés avant les nouveaux commits. Mêmes quatre correspondances sur des champs de Ciqual et aucun secret confirmé. |

Inspection des routes, migrations, scripts de build, variables d’environnement, workflows et composants principaux. SQL utilise des RPC typées, des filtres structurés et RLS. Contrôles défensifs sur l’origine et le type de contenu, la sortie de l’IA, les redirections sortantes, les tailles des corps et la session de compte. Pas d’émission de logs médicaux trouvée dans les chemins applicatifs examinés. Les politiques de logs du proxy, des courriels, de l’hébergeur et de Supabase restent à examiner. La CSP de la version statique autorise encore des scripts et styles inline pour le démarrage Next.

- **Opérationnel en recette locale** · Saisie, journal, tableau de bord, import CSV générique, calculateur Ciqual, favoris, exports, sauvegarde chiffrée et restauration.
- **Fonctions serveur conditionnelles** · Auth Supabase, récupération, export et suppression du compte selon configuration, synchronisation et quotas. Les tests de cette branche utilisent des substituts ou des données fictives. Next autonome ne fournit pas les routes Auth du Worker.
- **Simulation** · Exemple d’analyse IA locale, statistiques fixes pour Groq, exemple de synchronisation et connecteur d’appareil de démonstration.
- **En attente** · HDS, correspondance CareLink et accès partenaires, mesure d’audience, restauration et reprise automatiques sur l’hébergement cible.

## Risques résiduels et checklist

- [ ] **P0 · Élevée, conditionnelle.** Établir le cloisonnement du proxy Sites et vérifier qu’il retire les en-têtes d’identité du client. Valider certificat, TLS, nom d’hôte et récupération réelle. Utiliser une recette distincte avec deux comptes fictifs.
- [ ] **P0 · Élevée pour l’usage réel.** Valider identité de l’éditeur, périmètre réglementaire, AIPD, droits et HDS si applicable. Examiner le stockage de santé actif, le chiffrement serveur, les accès, les sauvegardes et leurs clés. Conserver l’usage fictif durant la recette.
- [ ] **P0 · Élevée, perte potentielle.** Activer, surveiller et tester les sauvegardes automatiques et les objectifs de reprise sur la chaîne retenue. Tester une restauration sans réactiver de comptes révoqués ni de données effacées.
- [ ] **P1 · Moyenne.** Activer et éprouver les quotas de recette, le contrôle anti-bot et la protection contre les mots de passe compromis. Supabase signale cette dernière désactivée. Préparer l’authentification renforcée des opérateurs. [Conseil Supabase](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
- [ ] **P1 · Moyenne.** Durcir la CSP des scripts statiques selon le mode d’hébergement, vérifier le cache et les en-têtes avec le proxy. Revoir les journaux et la rétention des prestataires.
- [ ] **P1 · Qualité.** Corriger les sept effets React signalés par ESLint et rejouer les scénarios de session. Terminer Safari iPhone, Chrome Android et WCAG, puis les mesures sur réseau mobile et la revue complète des liens.
- [ ] **P2 · Ouverture.** Valider les titres et la carte sociale sur le domaine public, vérifier Search Console par DNS et publier les seules URL publiques retenues. Pour l’audience, décider de la nécessité d’un collecteur selon le guide.
- [ ] **P2 · Intégrations.** Obtenir les spécimens et autorisations officielles des appareils puis éprouver lecture et révocation. Faire qualifier les fonctions avancées avant communication au public.

Aucune dépense engagée. Chiffrer le domaine si retenu, l’offre Auth et le service de sauvegarde, la protection anti-bot, l’hébergement conforme au périmètre retenu et la revue juridique ou réglementaire. La nécessité et les tarifs dépendent de l’usage et des prestataires. Aucun devis n’a été validé.

## Fichiers et preuves

- **Transport, API, quotas** · `.env.example`, `next.config.ts`, `worker/handler.mjs`, `worker/diabia-cloud.mjs`, `app/api/assistant/route.ts`, `lib/ia/cloud.ts`, `tests/cloud.test.mjs`, `tests/worker.test.mjs`.
- **Sauvegardes** · `app/profile/page.tsx`, `lib/sauvegardeChiffree.ts`, `tests/sauvegardeChiffree.test.ts`, `scripts/test-rls.sh`.
- **Pages, accessibilité et référencement** · `app/legal/page.tsx`, `app/terms/page.tsx`, `app/privacy/page.tsx`, `app/components/Footer.tsx`, `app/globals.css`, `app/not-found.tsx`, `app/layout.tsx`, `app/account/layout.tsx`, `app/ai-analysis/layout.tsx`, `app/connections/layout.tsx`, `app/data/layout.tsx`, `app/insulin/layout.tsx`, `app/nutrition/layout.tsx`, `app/insulin/page.tsx`, `app/robots.txt`, `app/sitemap.ts`, `app/opengraph-image.png`, `app/opengraph-image.alt.txt`, `scripts/build-worker.mjs`, `scripts/test-interface.py`.
- **Dossiers** · [Projet AIPD](docs/AIPD-RECETTE.md) et [guide d’exploitation](docs/EXPLOITATION-RECETTE.md).

DiabIA est prêt pour une **recette privée sur données fictives**. Les tests du code et de restauration soutiennent cette étape. L’ouverture publique et le traitement de données de santé réelles restent soumis aux contrôles P0 et aux validations de la chaîne finale.
