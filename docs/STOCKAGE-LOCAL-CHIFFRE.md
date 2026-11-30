# Préparation du stockage local chiffré

Le profil peut exporter une sauvegarde AES-256-GCM avec sel et nonce aléatoires et PBKDF2-SHA256. L’export chiffré conserve les champs bruts des mesures, injections, journal et profil. Il déchiffre la copie et la compare à la source avant téléchargement. Les préférences alimentaires et métadonnées de synchronisation restent propres à l’appareil. La vérification en mémoire ne prouve pas que le navigateur a écrit le fichier sur un support durable.

Les clés actives de localStorage restent lisibles depuis les scripts de la même origine et depuis un profil de navigateur déverrouillé. Les comptes isolent des espaces logiques sur cet appareil. Le chiffrement d’une copie ne protège pas l’original. Une mise à jour doit refuser d’altérer une version de stockage plus récente.

## Transition proposée avant toute activation

1. Inventorier pour chaque espace les données de santé, les préférences, les métadonnées et l’historique antérieur aux comptes. Préserver les champs inconnus et exiger un export portable dont l’utilisateur a effectivement vérifié la réouverture.
2. Préparer une base IndexedDB versionnée, isolée par compte. Chiffrer les enregistrements par AES-GCM avec un nonce unique par écriture. Lier au texte authentifié le compte, le type d’enregistrement et la version du schéma. Utiliser une clé de données aléatoire enveloppée par une clé dérivée de la phrase. Conserver uniquement le sel, les paramètres de dérivation, la clé enveloppée et les données chiffrées sur disque. Garder la clé déverrouillée en mémoire et la libérer à la déconnexion.
3. Copier dans un espace de préparation sans modifier la source. Relire et déchiffrer toute la copie après fermeture et réouverture de la base. Comparer identifiants, valeurs, compteurs, versions et champs inconnus. Suspendre la synchronisation et coordonner tous les onglets pendant le basculement. En cas de changement de source, annuler le basculement.
4. Activer le nouveau lecteur par un marqueur atomique dans la même transaction IndexedDB que la version validée. Tester une interruption à chaque étape, le quota plein, une mauvaise phrase, un navigateur hors ligne, deux onglets et le retour à un ancien client. Prévoir la récupération depuis l’export sur un autre appareil.
5. L’effacement de l’ancienne copie en clair nécessite une décision explicite après validation. Le programme livré n’effectue aucune migration automatique vers IndexedDB. La perte de la phrase sans copie de récupération et la compromission d’un navigateur déverrouillé restent des risques.

## Coffre de recette livré

Le build peut activer le coffre dans Profil avec NEXT_PUBLIC_DIABIA_COFFRE_RECETTE=1. Le coffre est réservé au compte actif et n’est proposé que si la synchronisation santé est désactivée. Le fichier de reprise doit être réouvert et correspondre aux valeurs brutes de l’espace actif avant de préparer une copie dans IndexedDB. L’ancien historique sans compte reste accessible par le mécanisme d’import historique existant.

La préparation écrit une enveloppe chiffrée temporaire, ferme puis rouvre la base et vérifie intégralement le déchiffrement. Une transaction compare la révision attendue et valide la copie canonique. La source est relue avant cette transaction et conservée. Une fermeture brutale peut laisser une préparation chiffrée orpheline qui ne sera jamais chargée comme copie canonique. La copie canonique est distincte par compte, avec une clé AES-GCM aléatoire enveloppée via PBKDF2-SHA256. La clé déverrouillée reste en mémoire et est libérée au verrouillage, à la sortie de page ou à l’invalidation de session.

Cette recette laisse le suivi quotidien sur son lecteur historique. Le lecteur et les écritures du suivi, la synchronisation des anciens onglets et la restauration portable directe vers un nouveau coffre nécessitent encore une intégration avant basculement. Désactiver le drapeau retire l’interface et laisse l’historique disponible. Aucune copie en clair n’est effacée par le coffre.
