# mydaya.ca — DAYA, accompagnement postnatal à domicile

Site vitrine et parcours de préinscription de DAYA (Québec). Site statique, sans dépendance : HTML, CSS et JavaScript.

## Pages
- `index.html` — accueil (mission, services, forfaits, Offrir DAYA, Devenir accompagnante, appel final)
- `offrir.html` — Offrir seul (carte-cadeau) et Offrir ensemble (cagnotte)
- `cagnotte.html?id=…` — page publique d’une cagnotte (progression, contributions, partage)
- `accompagnante.html` — recrutement et formulaire de candidature
- `inscription.html`, `connexion.html` — comptes
- `espace.html` — espace client (forfaits, accompagnement, disponibilités, cartes, cagnottes, contributions, réservations, informations)

## Phase actuelle : validation de marché
- Aucun tarif public, aucun paiement encaissé : tous les parcours enregistrent des **intentions**.
- Les données (comptes, intérêts, cartes, cagnottes, candidatures, événements) sont conservées **dans le navigateur** (`localStorage`, clé `daya.v1`) par la couche `assets/daya.js`.
- Mesures disponibles dans la console : `DAYA.metrics()` ; export complet : `DAYA.export()`.
- Étape suivante prévue : brancher une base en ligne (ex. Supabase) derrière les mêmes fonctions de `assets/daya.js` pour centraliser les mesures et rendre les cagnottes partageables entre appareils.

## Déploiement
GitHub Pages depuis la branche `main`, domaine `mydaya.ca` (fichier `CNAME`).

## Photos
Photos Unsplash chargées par URL (licence Unsplash). À remplacer par les photos de marque DAYA.
