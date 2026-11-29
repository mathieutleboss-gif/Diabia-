# DiabIA · audit d’architecture du 29 novembre 2026

Base examinée `6d88828`, branche `audit/architecture-sante`. Inventaire du dépôt (211 fichiers suivis au départ), lecture des chemins de données et validation locale. Les comptes fournisseurs, le trafic réel, les règles du proxy en exploitation et les contrats d’hébergement sont hors du périmètre vérifié.

## Architecture actuelle et obtenue

Le navigateur effectue les imports CSV, les calculs, le journal, les graphiques et la gestion nutritionnelle. React et Next produisent les pages. Deux empaquetages coexistent. Le serveur Next expose son assistant derrière une passerelle HMAC. L’export Sites embarque les fichiers statiques en base64 dans un Worker sans session en mémoire. Celui-ci sert aussi les comptes, la synchronisation et une autre entrée vers l’assistant. Le paquet généré contient 185 ressources. La duplication de la logique IA nécessite des tests sur les deux entrées.

```mermaid
flowchart TD
    B[Navigateur React] <--> L[localStorage par compte ou invité]
    B --> P[Proxy Sites · identité injectée]
    P --> W[Worker Sites · pages et API]
    W --> A[Supabase Auth]
    W --> R[PostgREST · RPC et accès par JWT]
    R --> D[PostgreSQL · RLS et contrôle de révision]
    W --> F[Edge Function de suppression]
    F --> A
    B -. mode Next .-> G[Passerelle avec signature]
    G --> N[Next · API assistant]
    W --> Q[Redis · quotas atomiques et expiration]
    N --> Q
    W --> I[Groq · questions fictives prédéfinies]
    N --> I
    D -. exercice local .-> S[Archive chiffrée]
    S --> T[Base de restauration isolée]
    P -. cible .-> E[WAF et cache des ressources publiques]
    E -. cible .-> H[Plusieurs instances du même Worker]
    H -. cible .-> M[Métriques agrégées et alertes]
```

Les flèches vers les fournisseurs décrivent les intégrations du code. Leur activation dépend de la configuration. Les connecteurs de dispositifs sont des fiches préparatoires en lecture seule. Aucun pilote, accès matériel ou envoi de commande n’a été exercé.

| Domaine | État observé et décision |
|---|---|
| CDN | Les bundles versionnés présents acceptent un an de cache public. Le correctif empêche qu’une réponse 404 à leur emplacement soit conservée comme immuable. HEAD évite le décodage intégral. Le cache distribué de l’hébergeur reste à vérifier. |
| Répartition et réplication | Les cookies, la base et les quotas partagés permettent plusieurs workers. À la mise en service, préférer la répartition de la plateforme avec une origine accessible uniquement par son proxy. Vérifier le retrait des en-têtes d’identité entrants. Aucun répartiteur supplémentaire provisionné. |
| PostgreSQL | Un instantané JSONB par utilisateur, limité à 2 Mo, avec clé primaire sur user_id, contrôle de révision et marqueur de suppression. Ce chemin dispose déjà de son index. Les lectures et écritures recopient le document entier. Mesurer taille et fréquence avant de séparer historique et profil. |
| Connexions | Les backends parlent HTTPS à Auth et PostgREST. Aucun client SQL par visiteur dans le code. Inspecter la taille du pool PostgREST et les limites du plan sur la future instance. Réserver un pool transactionnel aux futurs consommateurs SQL et garder des connexions pour l’administration. |
| IA et files | Questions fictives en liste blanche, appel de 30 s maximum, débit individuel et global réservé atomiquement dans Redis, échec fermé. Redis conserve des identifiants pseudonymisés et des compteurs expirants. Pour un futur traitement asynchrone, prévoir identifiant opaque, propriétaire, déduplication, expiration, vérification des droits au retrait du résultat et réservation unique du quota. Pas de file activée. |
| WAF et limitation | Vérifier les règles managées en observation avant blocage. Séparer les limites des endpoints de connexion, récupération, synchronisation et IA. Tenir compte des réseaux partagés. Les seuils IA existants sont 2/min et 10/j par compte, complétés par les plafonds fournisseur. |
| Monitoring et autoscaling | Cible proposée : latence p95 par route normalisée, 429/5xx, saturation du pool, conflits de révision, volume des instantanés par tranche, consommation des quotas. Journaliser méthode, classe de statut et durée. Exclure corps, cookies, jetons, URL de récupération, e-mails et identifiants. Vérifier aussi la collecte par les prestataires. Régler plafond d’instances et budget de connexions avant autoscaling. Aucun agent de télémétrie ni alerte activé. |

## Sécurité médicale et travaux réalisés

- Les données du navigateur sont sérialisées dans localStorage. Le cloisonnement par préfixe de compte protège le parcours normal. Un script de même origine ou un tiers ayant accès au profil du navigateur peut lire le stockage. Priorité avant données réelles : modèle de menace du terminal, politique pour appareils partagés, migration vers un stockage chiffré, gestion indépendante des clés et récupération testée. Les exports JSON doivent entrer dans la même analyse.
- Le Worker vérifie l’identité via Auth, l’activité de session via RPC et l’identifiant du compte attendu avant opérations sensibles. Les cookies sont Secure, HttpOnly et SameSite. Les politiques SQL imposent propriétaire et session active. Les rôles applicatifs disposent de droits directs INSERT/UPDATE sur leur ligne. La discipline de révision du RPC et le drapeau de synchronisation du Worker ne sont donc pas des contrôles globaux de la Data API. Restreindre les écritures à une interface SQL dédiée et tester les anciens clients avant ouverture médicale.
- La branche refuse dans le Worker les clés Supabase modernes secrètes et les JWT historiques portant service_role. La clé administrative appartient à la fonction de suppression. Les appels sortants contenant des secrets refusent désormais les redirections HTTP. Vérifier rotation, inventaire des secrets, séparation test/production et sauvegarde des clés chez l’hébergeur.
- Les dix entrées signalées initialement par npm audit (3 élevées, 7 modérées, dépendances directes ou transitives affectées) ont été ramenées à zéro par mise à jour du verrou. Les alertes concernaient entre autres brace-expansion, minimatch, js-yaml et zod. L’audit npm ne couvre pas les paramètres cloud, les images, le navigateur ou l’ensemble des vulnérabilités applicatives.
- Le script de restauration applique les quatre migrations à PostgreSQL 17 isolé du réseau, avec rôles, sessions et fonctions Auth simulés. Il crée deux propriétaires fictifs, écrit un instantané, chiffre le dump temporaire, le restaure dans une deuxième base et vérifie contenu, révision, conflit et invisibilité pour le second propriétaire. Réussi. En production, choisir des sauvegardes authentifiées avec clés hors de la sauvegarde, rétention et purge documentées, copies isolées et exercices chronométrés selon RPO/RTO. Les rôles globaux et la plateforme Auth réelle méritent un exercice séparé.
- Avant ouverture aux données de santé : cartographier finalités, fondement juridique et condition de traitement des données sensibles, durées et droits, sous-traitants et transferts. Examiner la nécessité d’une AIPD avec le DPO et l’applicabilité HDS avec le responsable juridique. Vérifier le périmètre exact des certificats et contrats pour chaque composant, la région et le chiffrement au repos du service, journaux et sauvegardes inclus. La configuration du dépôt seule ne permet aucune attestation.

## Validation et capacité

**Exécution locale.** Node 24.22.3, plafond du conteneur de 2 CPU et 8 Gio, limite de 16 384 descripteurs par processus. Installation par npm ci, 137 tests réussis (86 + 51), vérification TypeScript réussie, build Next et export Sites réussis. Aucune comparaison visuelle de captures et aucun test de dispositif réel. Le lint global signale des problèmes préexistants dans les composants React (voir bilan ci-dessous).

**Charge HTTP.** Une seule instance Node sert le Worker exporté, sur 127.0.0.1. Le générateur utilise un processus distinct sur la même machine. Chaque utilisateur virtuel lance deux GET séquentiels, session Sites synthétique puis accueil ou compte. Même identité injectée pour tous. Aucun cache CDN, navigateur, TLS, accès Supabase ni appel IA. Les percentiles incluent l’attente côté client. Le CPU est la moyenne du processus serveur en pourcentage d’un cœur ; la mémoire est son maximum RSS cumulé depuis son lancement. Les quatre vagues constituent un test de pointe court.

| Utilisateurs virtuels | Requêtes | Erreurs | Durée | p50 | p95 | p99 | CPU serveur | Pic RSS |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 20 | 0 | 0,04 s | 15,9 ms | 17,2 ms | 18,5 ms | 113 % | 70 Mio |
| 100 | 200 | 0 | 0,15 s | 40,6 ms | 79,4 ms | 81,1 ms | 96 % | 70 Mio |
| 1 000 | 2 000 | 0 | 1,06 s | 348,5 ms | 559 ms | 615,6 ms | 102 % | 122 Mio |
| 10 000 | 20 000 | 0 | 9,91 s | 2 098,7 ms | 6 483,4 ms | 9 559,4 ms | 93 % | 306 Mio |

**Charge SQL indépendante.** PostgreSQL 17.12, protocole local, une ligne fictive en cache et claims Auth simulés ; session ouverte par client pgbench et transaction de lecture soumise à RLS. Les connexions pgbench ont été comptées dans pg_stat_activity après trois secondes. Chaque palier dure dix secondes. Des validations du dépôt tournaient sur la même machine. Les connexions SQL du parcours HTTP ci-dessus sont nulles par construction.

| Clients SQL | Connexions observées | Transactions terminées | Échecs | Débit | Latence moyenne |
|---:|---:|---:|---:|---:|---:|
| 10 | 10 | 42 417 | 0 | 4 242/s | 2,357 ms |
| 100 | 100 | 26 114 | 0 | 2 781/s | 35,962 ms |

Sur cette lecture courte, multiplier par dix les connexions réduit le débit. Mesurer sur un jeu représentatif et dimensionner le pool avant d’ajouter des instances. Pour un objectif illustratif de p95 inférieur à 1 s, le plus grand palier HTTP réussi est de 1 000 utilisateurs virtuels ; à 10 000, le p95 dépasse 6 s. La capacité de production reste à mesurer par mélange réaliste de comptes distincts, renouvellements de session, imports, tailles d’instantané, écritures concurrentes, exports et quotas IA. Inclure une montée progressive, un palier soutenu et la panne d’une instance. CPU et mémoire de PostgreSQL par palier, WAF, efficacité CDN, quotas réels et plafond de la plateforme restent non mesurés.

### Reproduire sur une machine de test

```sh
npm ci
npm test
npx --no-install tsc --noEmit
npm run build
npm run build:site
node scripts/load-worker.mjs
scripts/check-restore.sh --bench
npm audit
npm run lint
```

Le test HTTP lance et arrête son propre serveur. L’exercice SQL télécharge l’image PostgreSQL si nécessaire et détruit uniquement son conteneur temporaire. Le changement d’échelle SQL se teste ensuite avec Auth/PostgREST et un pool local, avant de solliciter une préproduction autorisée.

## Estimation mensuelle

Simulation en USD hors taxes pour **une démonstration fictive**, prix catalogue consultés le 29 novembre 2026. Cloudflare Workers sert de référence chiffrable pour le Worker. Le tarif de l’hébergement Sites du dépôt reste inconnu. Hypothèses par utilisateur actif mensuel : 100 requêtes Worker à 5 ms CPU, trafic réparti uniformément, un instantané de 50 Kio et 20 lectures distantes par mois. Un projet Supabase Micro si le palier gratuit est dépassé. IA désactivée, sans Redis facturé ni option payante de WAF. Les moyennes de CPU et les volumes par utilisateur sont des hypothèses de budget.

| Actifs/mois | Requêtes Worker/mois | Instantanés hors index | Sortie SQL utile/mois | Worker | Supabase | Total indicatif/mois |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 10 000 | 5,1 Mo | 0,10 Go | 0 $ | 0 $ | 0 $ |
| 1 000 | 100 000 | 51,2 Mo | 1,02 Go | 0 $ | 0 $ | 0 $ |
| 10 000 | 1 million | 512 Mo | 10,24 Go | 0 $ | 25 $ | 25 $ |
| 100 000 | 10 millions | 5,12 Go | 102,4 Go | 5,40 $ | 25 $ | 30,40 $ |

Au dernier palier, le Worker consomme dans ce modèle 50 millions de ms CPU, dont 20 millions hors forfait à 0,02 $ par million. Supabase Pro inclut 100 000 MAU, 8 Go disque et 250 Go de sortie ; les index, versions de lignes, historiques Auth et la marge opérationnelle peuvent imposer un palier plus tôt. La limite quotidienne du Worker gratuit, la capacité CPU du Micro et les limites e-mail doivent être vérifiées séparément. Cette estimation exclut exploitation humaine, redondance, sauvegarde hors site, restauration à un instant précis, e-mails transactionnels, observabilité payante et exigences contractuelles HDS. Le coût d’une production médicale requiert un devis et un profil d’usage validés.

Sources : [tarifs Workers](https://developers.cloudflare.com/workers/platform/pricing/) et [tarifs Supabase](https://supabase.com/pricing).

## Décision avant mise en production

1. Garder les données réelles hors des parcours distants jusqu’à validation du stockage local, des droits de la Data API, des contrats et de la conservation.
2. Fermer l’accès direct au Worker derrière le proxy d’identité, vérifier les permissions avec deux comptes sur la pile Auth/PostgREST de préproduction et exercer révocation, export et suppression de bout en bout.
3. Résoudre le lint initial et final (8 erreurs, 8 avertissements) puis vérifier manuellement connexion, récupération, synchronisation et nutrition sur mobile. Les erreurs remontent notamment des mises à jour d’état dans des effets React. L’exclusion du bundle généré permet d’analyser les sources après l’export.
4. Choisir des objectifs mesurables de latence, disponibilité et reprise avec le responsable du service. Refaire le test avec le mélange de trafic prévu, une restauration complète et un exercice de panne. Définir les plafonds de coûts avant d’autoriser la montée en charge.
