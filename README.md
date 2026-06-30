# Agenda Électronique

Application web d'agenda (calendrier) réalisée en **HTML, CSS et JavaScript purs**,
sans aucune dépendance ni outil de build. Les données sont enregistrées localement
dans le navigateur (`localStorage`).

## ✨ Fonctionnalités

- ➕ Ajouter, ✏️ modifier et 🗑️ supprimer des événements (titre, date, heure, catégorie, note)
- 📅 Calendrier avec **vue Mois** et **vue Année**
- 🔔 **Rappels** avec notifications à l'écran (toasts) et notifications système
- ✅ Marquer les événements comme terminés, filtres (Tous / À venir / Terminés)
- 💾 Sauvegarde automatique dans le navigateur
- 🎨 Thème **coucher de soleil** (illustration SVG, effet verre dépoli)
- 📱 Interface responsive

## 📁 Structure

```
.
├── index.html        # Structure de la page
├── styles.css        # Apparence (thème, mises en page, animations)
├── script.js         # Logique (événements, calendrier, rappels)
└── assets/
    ├── sunset.svg     # Illustration d'arrière-plan (créée sur mesure, libre de droits)
    └── favicon.svg    # Icône de l'onglet
```

## 💻 Lancer en local

Double-cliquer sur `index.html`, ou utiliser un petit serveur local (ex. l'extension
*Live Server* de VS Code) puis ouvrir l'adresse indiquée.

## 🌐 En ligne

Hébergé gratuitement via **GitHub Pages**. Chaque modification poussée sur la
branche `main` est publiée automatiquement.

## 📝 Crédits

Illustration d'arrière-plan (`assets/sunset.svg`) créée sur mesure pour ce projet —
libre d'utilisation. Projet réalisé pour apprendre le HTML, le CSS et le JavaScript.
