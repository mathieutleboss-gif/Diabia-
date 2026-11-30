# Assistant conversationnel privé de DiabIA

Cette recette mono-opérateur fonctionne sur un poste local. Elle utilise le calendrier fictif et les calculs de DiabIA. Aucune route de l’application publique ne lance cette recette. Le terminal et le navigateur local partagent le même moteur et le même coffre.

## Installation testée sur Linux x86-64 avec AVX2

Utiliser Python 3.12 et Node 22.18+ ou 24. Depuis la racine du dépôt :

```sh
python3 -m venv ~/.venvs/diabia-ia
. ~/.venvs/diabia-ia/bin/activate
python -m pip install -r recette/ia/requirements.txt
model_dir="$HOME/.cache/diabia-modeles"
mkdir -p "$model_dir"
base=https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2/resolve/e8f8c211226b894fcb81acc59f3b34ba3efd5f42
curl -fL "$base/tokenizer.json" -o "$model_dir/tokenizer.json"
curl -fL "$base/onnx/model_quint8_avx2.onnx" -o "$model_dir/model_quint8_avx2.onnx"
```

MiniLM encode les paraphrases en vecteurs sur le CPU. Les empreintes des deux fichiers sont vérifiées au démarrage. Aucun modèle n’est téléchargé pendant une conversation. Pour utiliser le générateur local testé, installer llama.cpp b6900 et le modèle Qwen2.5-1.5B-Instruct quantifié :

```sh
base=https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9
curl -fL "$base/qwen2.5-1.5b-instruct-q4_k_m.gguf" -o "$model_dir/qwen.gguf"
(cd "$model_dir" && echo '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e  qwen.gguf' | sha256sum -c)
llama-server -m "$model_dir/qwen.gguf" --host 127.0.0.1 --port 18765 -t 2 -c 2048 --log-disable
```

Dans un autre terminal avec le même environnement Python :

```sh
python recette/ia/assistant.py --modele "$HOME/.cache/diabia-modeles" --llm-local --web --fil essai
```

Choisir une phrase secrète de 12 caractères ou plus dans le terminal. Ouvrir le lien privé affiché sur le même poste. Relancer avec le même fil et la même phrase pour retrouver les tours. Omettre `--web` pour discuter en terminal. Éviter le partage du lien privé et l’exposition des ports, y compris par un tunnel. Pour un essai de l’encodeur seul, omettre `--llm-local`.

Le LLM reçoit la question française complète sur la boucle locale. Il compose un plan avec les sujets, la période, le niveau de détail et les indicateurs dans l’ordre demandé. Le calculateur exécute ce plan. Seul un plan dans le schéma fermé est exécutable. Les nombres et les consignes médicales ne sont jamais générés librement. Une panne du générateur déclenche le secours par l’encodeur ; une absence des fichiers de l’encodeur donne accès au moteur déterministe historique.

## Activer Groq dans la recette

1. Créer un compte GroqCloud, vérifier l’adresse email si demandé et sélectionner une organisation dédiée sur le **Free Plan**. Garder le compte sans moyen de paiement. Si la console exige une mise à niveau, interrompre l’activation.
2. Dans **API Keys**, créer une clé dédiée à DiabIA et la conserver dans le gestionnaire de secrets du poste de recette. Ne jamais la coller dans le chat, un commit, une variable NEXT_PUBLIC ou dans le navigateur. [Clés](https://console.groq.com/keys)
3. Dans **Settings → Limits**, relever RPM, RPD, TPM et TPD du modèle openai/gpt-oss-20b. Un plafond d’entrée ou de sortie distinct doit aussi être respecté : utiliser la plus petite valeur applicable comme plafond tokens. [Limites du compte](https://console.groq.com/settings/organization/limits)
4. Fournir au processus la variable secrète GROQ_API_KEY, les quatre entiers GROQ_QUOTA_RPM, GROQ_QUOTA_RPD, GROQ_QUOTA_TPM et GROQ_QUOTA_TPD, et ASSISTANT_FREE_PLAN_CONFIRMED=true après vérification. Autoriser les requêtes HTTPS vers api.groq.com. Pour cette recette locale, aucune clé Redis ou GitHub Actions n’est nécessaire.
5. Ajouter `--groq` à la commande de discussion. Le libellé de chaque réponse indique le moteur utilisé. Révoquer la clé dédiée à la fin des essais.

Les questions synthétiques relues peuvent parvenir sous leur forme originale à Groq uniquement par index dans le corpus livré. Pour toute autre saisie libre, Groq reçoit exclusivement une projection composée de valeurs autorisées et de la mémoire structurée. Le texte original reste sur le poste. Les sorties Groq sont validées avec le même schéma. Un échec conserve la réservation et la discussion revient au moteur local.

Le compteur SQLite sérialise les réservations des processus utilisant le même coffre. Réserver au projet une organisation gratuite dédiée et utiliser un seul poste pour ces essais. Un deuxième poste ou une autre application avec la même clé aurait son propre compteur. Le code ne consulte pas la facturation du compte. Les deux garanties de coût sont le compte gratuit sans paiement et la vérification des plafonds avant appel. Limites de recette : 2 demandes/minute au maximum, 10 sur 24 heures, 4 096 tokens réservés par appel, marge de 20 % sur les plafonds publiés. Un 429 ouvre une suspension persistante. Aucun nouvel essai automatique.

[Gratuité et facturation](https://console.groq.com/docs/billing-faqs) · [Quotas publics](https://console.groq.com/docs/rate-limits) · [Tarif du modèle](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [Sorties structurées](https://console.groq.com/docs/structured-outputs) · [Conditions](https://console.groq.com/docs/legal/services-agreement) · [Confidentialité](https://console.groq.com/docs/your-data)

## Mémoire, confidentialité et validation

Le coffre de recette se trouve dans ~/.diabia-recette-ia, avec un répertoire privé. Les tours sont chiffrés en AES-256-GCM avec nonce aléatoire, clé dérivée par scrypt et authentification de l’identifiant du fil et du tour. Les identifiants techniques, le nombre de tours et les instants de réservation restent lisibles pour SQLite. Le modèle reçoit un historique limité de plans. La phrase et les questions ne sont jamais des arguments de processus. La perte de la phrase empêche la relecture. Les terminaux, extensions de navigateur, captures et logiciels du poste restent dans le périmètre de confiance.

```sh
python -m unittest discover -s recette/ia
python recette/ia/assistant.py --modele "$model_dir" --evaluer
python recette/ia/assistant.py --modele "$model_dir" --evaluer --llm-local
python recette/ia/assistant.py --modele "$model_dir" --evaluer --groq
```

La campagne compare le sujet ou l’orientation et, pour les analyses, la période finale attendue. Elle exécute aussi le moteur de la branche de départ sur les mêmes dialogues. Les mesures de latence incluent l’inférence, la validation et le rendu par Node, hors chargement des modèles. Le rapport JSON liste chaque erreur. Une campagne Groq se poursuit dans le même coffre après expiration du quota : la relancer manuellement. Elle s’interrompt sur une erreur distante et ne confond pas un secours avec une réussite Groq. Une campagne interrompue avant l’écriture d’un tour pourra le rejouer lors de la reprise, dans le quota déjà réservé.

La compréhension, la sécurité clinique et la détection d’urgences ne sont pas validées pour un usage médical. Le corpus porte sur des cas fictifs. Les contrôles de rendu garantissent que les actions disponibles restent descriptives même lorsqu’une intention est mal classée.

[Modèle MiniLM](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) · [Modèle Qwen](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) · [llama.cpp b6900](https://github.com/ggml-org/llama.cpp/releases/tag/b6900)

Pour le service partagé Next.js et Worker, configurer le même Redis, le même identifiant de compte canonique et le même secret serveur `ASSISTANT_AUTH_SECRET` (32 caractères minimum). Les deux entrées calculent alors la même clé de compteur HMAC. Lors d’une migration depuis le compteur Worker antérieur ou d’une rotation du secret, suspendre les appels pendant la fenêtre quotidienne avant réouverture pour conserver le plafond par compte. Le plafond global garde sa clé. Le coffre SQLite de la recette mono-opérateur reste indépendant et nécessite une organisation Groq dédiée.
