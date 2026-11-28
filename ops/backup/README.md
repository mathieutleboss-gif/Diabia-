# Sauvegarde automatique proposée

Le minuteur fourni est inactif dans le dépôt. Sur un hôte Linux dédié, il prévoit un export logique quotidien à 02 h UTC. Le compte système diabia-backup utilise pg_dump compatible avec le serveur, age, flock et un service libpq configuré avec sslmode=verify-full et le certificat de confiance du fournisseur. Le fichier pgpass est lisible uniquement par ce compte (0600). Le répertoire cible appartient à ce compte (0700). La machine de collecte reçoit uniquement la clé publique age. La clé privée reste sur le poste de restauration.

L’exploitant doit confirmer les droits de lecture nécessaires à un export complet, y compris les schémas protégés, puis valider une restauration isolée. Une permission insuffisante doit faire échouer la tâche. Les rôles globaux, fichiers Storage, secrets, réglages du fournisseur et tâches externes demandent un inventaire séparé. Un dump logique ne fournit pas de restauration à un instant arbitraire.

Le service journalise son code de sortie et le nom de l’archive. Superviser les échecs du service, l’espace libre et l’absence d’une nouvelle archive après l’échéance. Tester la notification auprès du responsable. Prévoir une copie hors site à accès séparé, une politique de rétention approuvée et la conservation de la clé privée. Aucun effacement automatique n’est livré. Le délai de reprise, la perte maximale admissible et le coût doivent être validés avant activation.

La recette scripts/test-rls.sh exige Docker et age. Elle produit une archive chiffrée avec une clé fictive, la restaure dans un second cluster isolé et vérifie les données et autorisations. Elle contrôle aussi le verrou d’exécution et un échec de lecture de la source.
