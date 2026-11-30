# Projet d’AIPD DiabIA

Document de travail à valider par le responsable de traitement. La recette concerne des données fictives. Une décision distincte doit couvrir tout passage à des données réelles.

## Traitements, personnes et données

| Parcours | Données et destinataires | Finalité de recette |
| --- | --- | --- |
| Compte privé | Courriel et identifiant, cookies de session, IP et journaux techniques chez les prestataires d’accès et d’authentification | Authentifier, récupérer l’accès, gérer les sessions |
| Journal et tableau de bord | Mesures, injections consignées, profil, notes et dates stockés dans le navigateur | Saisir, importer, afficher et exporter |
| Synchronisation de test | Identifiant de compte, révision et date chez Supabase | Montrer une synchronisation entre appareils avec des valeurs fictives |
| Export | Fichier créé sur l’appareil. Option de chiffrement par phrase secrète pour la sauvegarde personnelle | Portabilité, sauvegarde et restauration |
| Assistant | Groq peut recevoir une question statistique fixe fictive selon configuration. Redis reçoit des compteurs et des identifiants dérivés | Démonstration sous quotas |
| Appareils | Import de fichiers locaux. Connexions partenaires en attente | Vérifier la structure des exports et l’unité d’origine |

Population, pays, inclusion de mineurs, rôle de l’éditeur, des personnes habilitées et des prestataires à déterminer. Les bases légales des articles 6 et 9 du RGPD, la nécessité et la proportionnalité de chaque traitement doivent être établies séparément. La connexion, le chiffrement d’un export ou une case dans l’interface ne déterminent pas la base légale. Documenter l’information des personnes, les droits, les réponses et leur journalisation minimale, la durée de conservation par catégorie, les sauvegardes, les sous-traitants et les transferts.

## Risques et décisions

| Risque | Gravité avant mesures | Mesures présentes ou proposées | Preuve ou décision restante |
| --- | --- | --- | --- |
| Accès à un historique depuis un poste partagé | Élevée | Espaces par compte, export chiffré, suppression locale | Chiffrement du stockage actif, session sur appareil partagé, modèle de menace du terminal |
| Accès croisé ou vol de session | Élevée | Cookies Secure/HttpOnly, vérification du fournisseur et RLS, révocation, limitation configurable | Recette du proxy réel, authentification renforcée, alertes de sécurité et contacts |
| Perte du navigateur, d’une sauvegarde ou de sa phrase | Élevée | Export et restauration testés, preuve PostgreSQL sur des données fictives | Objectifs de reprise validés, sauvegarde automatique et exercice sur restauration isolée |
| Transmission ou rétention chez un prestataire | Élevée | Flux IA limité aux questions fictives, synchronisation médicale soumise à configuration | Contrats, résidence, certifi­cats et périmètre HDS lorsqu’applicable, politique des logs et délais |
| Décision thérapeutique fondée sur une estimation ou un score | Élevée | Valeurs estimées, assistant limité aux formulations prévues, aucune commande d’appareil | Analyse de la finalité et de l’interface par des personnes qualifiées, évaluation des usages raisonnablement prévisibles |

Consigner l’avis des personnes consultées, la décision sur les risques résiduels et les responsables de chaque mesure. Le responsable de traitement statue avec ses référents sur la nécessité d’une consultation préalable de la CNIL en cas de risque résiduel élevé. [Guide AIPD de la CNIL](https://www.cnil.fr/fr/RGPD-analyse-impact-protection-des-donnees-aipd)

## Qualification du logiciel et hébergement

Faire évaluer le score expérimental, les explications de tendances, les estimations de repas et les futurs connecteurs au regard de la finalité revendiquée et de l’impact d’une erreur sur une décision médicale. Constituer un dossier par fonction avec description, données d’entrée, sortie, erreurs, limites, preuves et usages affichés. Suivre l’analyse des obligations applicables avec un référent réglementaire. [Logiciels et applications en santé · ANSM](https://ansm.sante.fr/dossiers-thematiques/logiciels-et-applications-mobiles-en-sante)

Établir le périmètre de l’hébergement avec l’éditeur, du proxy et des bases aux sauvegardes, aux journaux et au support. Lorsque HDS est applicable, vérifier le certificat, les activités couvertes, les sous-traitants et les contrats avant activation. [Hébergement des données de santé · ANS](https://esante.gouv.fr/produits-services/hds)
