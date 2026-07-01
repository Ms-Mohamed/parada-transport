# Parada Transport — App locale de mise à jour des infos employés

Petite app pour que les employés remplissent eux-mêmes leur adresse, point de
ramassage et téléphone, directement depuis leur navigateur, sur ton réseau
local. Aucune installation côté employé — juste un lien.

## Lancer le serveur (sur ton PC)

Prérequis : Node.js installé (v16+).

```bash
cd parada-transport
npm install
npm start
```

Tu verras dans le terminal :

```
On this computer:  http://localhost:3000
For colleagues:    http://192.168.X.X:3000
```

Envoie le **deuxième lien** (`http://192.168.X.X:3000`) aux employés — par
Teams, WhatsApp, ou affiché sur un écran. Ils doivent être connectés au même
réseau WiFi/LAN que ton PC (le réseau de l'entreprise fera l'affaire).

Garde le terminal ouvert et ton PC allumé tant que les gens remplissent le
formulaire — si tu fermes le terminal, le serveur s'arrête.

## Comment ça marche pour l'employé

1. Il ouvre le lien → il voit des boutons (un par section : TEXTILE,
   COSTUMAZING, MAGASIN, etc.) avec le nombre de personnes qui n'ont pas
   encore rempli leurs infos.
2. Il clique sa section → il cherche son nom dans la liste (barre de
   recherche).
3. Il clique son nom → un formulaire avec : Adresse, Point de ramassage,
   Téléphone (obligatoires), Transport et Remarques (optionnels).
4. Il valide → sauvegardé immédiatement.

## Récupérer les données mises à jour

Pendant que le serveur tourne, va dans ton navigateur (sur ton PC) à :

```
http://localhost:3000/api/export
```

Ça télécharge un `.xlsx` avec toutes les données à jour, dans le même format
que le fichier original.

Tu peux faire ça à tout moment, même pendant que des employés remplissent le
formulaire — les données sont sauvegardées en temps réel dans `data/data.json`.

## Décisions prises pour toi (à vérifier)

- **Identifiant unique** : le matricule ne peut PAS servir d'identifiant —
  environ 40 personnes ont "ETT" comme matricule (intérimaires), et un
  matricule (144783) est utilisé par deux personnes différentes. L'app utilise
  un ID interne, et les employés se retrouvent par nom dans leur section.
- **Sections fusionnées** : `TEXTILE`/`Textile`, `SELF-CLOSING`/`Self-closing`,
  et `MAGASAN`/`MAGASIN` ont été fusionnées en une seule section chacune
  (probablement des fautes de frappe / incohérences de saisie). Si `MAGASAN`
  et `MAGASIN` sont en fait deux équipes différentes, dis-le-moi et je sépare.
- **Aucune authentification** : n'importe qui avec le lien peut modifier
  n'importe quelle fiche. Ok pour un usage interne de confiance, mais si tu
  veux éviter que quelqu'un modifie la fiche d'un collègue par erreur, il
  faudrait ajouter une vérification (ex: demander le matricule avant de
  modifier). Dis-moi si tu veux ça.
- **Champs obligatoires** : Adresse, Point de ramassage, Téléphone. Transport
  et Remarques sont optionnels (dans le fichier original, "Transport" était
  vide pour tout le monde).

## Structure du projet

```
parada-transport/
├── server.js          # backend Express (API + fichiers statiques)
├── convert.py          # script one-shot pour régénérer data.json depuis le xlsx original
├── data/data.json      # les données (lues/écrites par le serveur)
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
└── package.json
```
