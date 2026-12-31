# AXEM — NEON RUSH

**Prenez une longueur d'avance.** Un jeu de course futuriste en 3D, jouable tout de suite dans le navigateur, sur ordinateur et sur téléphone.

**[Jouer](https://wil202.github.io/axem-neon-rush-/)** · **[Voir la démarche, étape par étape](https://wil202.github.io/axem-neon-rush-/demarche.html)**

![Écran d'accueil](captures/accueil.jpg)

Projet réalisé par Pierre Wilfried NWAHA pour l'épreuve de l'alternance Chef de projet IA chez AXEM IA, avec Claude. L'emblème et l'univers visuel sont des créations originales : ce n'est pas un support officiel d'AXEM IA.

## Le jeu

| Zone 01, AXEM CITY | Zone 02, DATA DISTRICT | Zone 03, HORIZON RUN |
| --- | --- | --- |
| ![Zone 1](captures/zone1.jpg) | ![Zone 2](captures/zone2.jpg) | ![Zone 3](captures/zone3.jpg) |

- Esquiver le trafic, récolter des fragments de données, frôler les véhicules pour monter le multiplicateur jusqu'à x8.
- 16 défis, 4 livrées de moto à débloquer, record sauvegardé dans le navigateur.

| Action | Clavier | Tactile |
| --- | --- | --- |
| Changer de voie | ← → ou A / Q et D | Glisser, ou toucher un côté |
| Boost | Espace (maintenir) | Bouton BOOST |
| Accélérer, ralentir | ↑ ↓ ou W / Z et S | |
| Pause | Échap | Bouton pause |

## Jouer hors ligne

Télécharger `index.html` et l'ouvrir d'un double-clic. Tout est dans ce seul fichier : aucune installation, aucune connexion.

## Modifier le code

```bash
npm install
npm run build   # assemble src/ dans index.html
npm test        # essai de bout en bout dans Chromium, réseau coupé
npm run bot     # un robot joue 15 parties pour contrôler l'équité
```

Les tests demandent Chromium : `npx playwright install chromium`, ou la variable `CHROME` avec le chemin d'un navigateur installé.

| Fichier | Rôle |
| --- | --- |
| `src/game.js` | Règles, trafic, collisions, score |
| `src/city.js`, `road.js`, `sky.js` | Ville, route et ambiances |
| `src/models.js` | Moto, pilote et véhicules |
| `src/fx.js`, `post.js` | Effets et rendu final |
| `src/audio.js` | Sons et musique générés en direct |
| `src/ui.js`, `style.css`, `index.html` | Menus et interface |

## Limites connues

Testé dans Chromium uniquement, avec un écran mobile simulé. Firefox, Safari et de vrais téléphones restent à vérifier.

## Composants tiers

[three.js](https://threejs.org) (licence MIT). Polices Kanit et Chakra Petch, de Cadson Demak (SIL Open Font License 1.1).
