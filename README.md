# Kinesidart

Appli web de fléchettes entre collègues : compteur de points, fiches joueurs avec statistiques, mini-tournois.
Fonctionne sur Android, iPhone, iPad et ordinateur, et s'installe sur l'écran d'accueil comme une vraie appli (PWA, utilisable hors connexion).

## Lancer en local

```
node serve.js
```

Puis ouvrir http://localhost:8080. Un téléphone sur le même Wi-Fi peut l'ouvrir avec l'adresse IP du PC (ex. `http://192.168.1.20:8080`), mais l'installation sur l'écran d'accueil et le mode hors ligne demandent une adresse en `https` (voir la mise en ligne).

## Mettre en ligne

**En ligne : https://malou2064.github.io/kinesidart/** (GitHub Pages, dépôt `Malou2064/kinesidart`). Pour publier une nouvelle version : changer `VERSION` dans `sw.js`, puis `git commit` et `git push` ; le site se met à jour en une minute.

C'est un site statique, sans compilation : il suffit d'héberger le dossier tel quel (GitHub Pages, Netlify, Cloudflare Pages…). Ensuite, sur le téléphone : ouvrir l'adresse puis
- iPhone/iPad (Safari) : Partager → « Sur l'écran d'accueil »
- Android (Chrome) : menu ⋮ → « Installer l'application »

À chaque nouvelle version, changer `VERSION` dans `sw.js`.

**Où sont les données ?** Sur chaque appareil (l'appli marche hors connexion). Pour partager joueurs, parties, stats et tournois entre les téléphones, active la synchronisation ci-dessous. Sinon, Historique → Exporter / Importer permet de transférer les données à la main.

## Synchronisation entre appareils

À faire **une seule fois** par la personne qui met l'appli en ligne (10 minutes, gratuit) :

1. Créer un compte sur [supabase.com](https://supabase.com), puis « New project » (région Europe, mot de passe au choix).
2. Dans le projet : **SQL Editor** → coller tout le contenu de `supabase.sql` → **Run**.
3. **Project Settings → API** : copier la *Project URL* et la clé *anon public*.
4. Les coller dans `js/config.js` (`url` et `key`), puis mettre l'appli en ligne.
   (Variante sans modifier de fichier : les saisir dans l'appli, écran Synchronisation, mais alors sur chaque appareil.)

Ensuite, dans l'appli (nuage en haut à droite de l'accueil) :
- le premier appareil touche **Créer un groupe** et obtient un code du type `FJEJ-HWAV-2MXW` ;
- les collègues touchent **Rejoindre le groupe** et saisissent ce code.

Fonctionnement :
- tout se synchronise seul : à l'ouverture, après chaque partie, toutes les 30 s, et au retour du réseau ;
- en arrivant dans un groupe, un joueur déjà présent sous le même nom est fusionné (ses parties lui sont rattachées) ;
- en cas de modification sur deux appareils, la plus récente l'emporte ; les résultats de tournoi saisis en parallèle sont tous conservés ;
- le code du groupe sert de mot de passe : seuls ceux qui le connaissent voient vos données. Ne le publiez pas.
- la partie en cours n'est pas partagée : elle reste sur l'appareil qui compte les points.

**iPhone / iPad :** installer l'appli sur l'écran d'accueil. Dans un simple onglet Safari, Apple peut effacer les données d'un site non visité depuis 7 jours.

## Modes de jeu

| Catégorie | Modes |
|---|---|
| Classiques | X01 (301/501/701/901, double/master in & out, manches et sets), Cricket (classique, cut-throat, sans points, numéros aléatoires) |
| Pour s'amuser | Tour de l'horloge, Killer, Shanghai, Meilleur score, Halve-It, Baseball, Golf, Gotcha |
| Entraînement | Bob's 27, Finish (checkouts aléatoires) |

Chaque mode a des réglages simples, et des « Paramètres avancés » repliés. Les derniers réglages utilisés sont mémorisés.

## Options de partie

- **Premier à / Meilleur de** : « Premier à 3 » = 3 manches à gagner ; « Meilleur de 5 » = 3 manches sur 5 (idem pour les sets).
- **Équipes** : 2 à 4 équipes ; les membres lancent à tour de rôle et chacun garde ses propres statistiques.
- **Robot** : adversaire virtuel de niveau 1 (Débutant, ~17 de moyenne) à 6 (Pro, ~80). Il lance tout seul, en simulant une vraie cible. Il peut aussi faire partie d'une équipe.
- **Qui lance d'abord ?** : lancer pour le bull (on touche le plus proche), tirage au sort, ou ordre tel quel.
- **Envoyer** : en saisie fléchette par fléchette, on vérifie la volée puis on valide (désactivable dans le menu de la partie).
- **2e page de stats** : touche ou glisse les cartes des joueurs pendant la partie.

## Charte graphique

- Fond bleu nuit `#0b1222`, bleu Kinésisport `#0a52d6` (et sa version claire `#3d7bff`), gris Kinésisport `#5a5a5a`.
- Couleurs vives pour les cartes et les joueurs : corail `#ff5a3c`, ambre `#ff9f1c`, violet `#9b5cf6`, vert `#1fbf75`, cyan `#14b8d4`, rose `#f0508c`.
- Typo d'affichage : **Anton** (condensée, en capitales) pour les titres et les scores ; **Barlow** pour le texte. Chargées depuis Google Fonts (police de secours système si hors ligne au premier lancement).
- Logo : cible bleue + arc blanc repris de la silhouette Kinésisport (`icons/icon.svg`).

## Données

Pour l'instant tout est stocké **sur l'appareil** (localStorage). Le plus simple est d'utiliser un appareil partagé près de la cible (tablette). L'Historique propose un export/import JSON pour sauvegarder ou transférer les données.
Tous les accès aux données passent par `js/store.js`, qui signale chaque changement à `js/sync.js`.

## Organisation du code

- `js/modes.js` : règles de chaque mode (ajouter un mode = ajouter un `defineMode`)
- `js/engine.js` : tours, manches, sets, annulation, enregistrement
- `js/checkout.js` : suggestions de finish
- `js/stats.js` : statistiques des joueurs
- `js/store.js` : stockage local ; `js/sync.js` : synchronisation en ligne ; `js/config.js` : adresse du serveur
- `supabase.sql` : création de la base en ligne
- `js/screens/*.js` : écrans
- `css/app.css` : style
