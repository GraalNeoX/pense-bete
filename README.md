# Pense-bête

Appli Android pour vider sa tête : on note vite, on planifie plus tard, tout finit dans Google Calendar.

## Fonctionnement

1. **Capture** : bouton « + » ou widget, choix du type (Tâche, Rappel, Rendez-vous), une phrase, puis :
   **Planifier tout de suite**, **Pile à planifier plus tard** ou **Boîte à idées** (gardé sans date).
2. **À l'ouverture** :
   - les tâches d'hier ou d'avant non faites → **Fait / Reporter / Abandonner** ;
   - s'il y a des éléments dans la pile → « On planifie maintenant ? » ;
   - sinon → l'agenda des 14 prochains jours.
3. **Tri guidé** : un élément à la fois : heure rapide (9 h, midi, 14 h, 20 h, autre), répétition, puis Aujourd'hui / Demain / Ce week-end / Sem. prochaine / Date…,
   ou Boîte à idées, Déjà fait, Passer, Supprimer. Si la phrase contient « demain », « jeudi », « le 14 », « 10h30 »…,
   un bouton ✨ propose directement la bonne date.

## Où vont les éléments dans Google Calendar

| Type | Agenda | Notification |
|---|---|---|
| ✅ Tâche (journée) | Tâches | Pense-bête, à 9 h |
| ✅ Tâche (à une heure) | Tâches | Google, à l'heure |
| ⏰ Rappel | Rappels | Pense-bête, à l'heure, avec les boutons **+1 h / Demain / Fait** |
| 📅 Rendez-vous | Rendez-vous | Google, 30 min avant |

Répétitions possibles : chaque semaine, mois ou année. Une tâche faite prend « ✅ » devant son titre
(tu peux aussi l'ajouter toi-même dans Google Calendar, l'appli s'en rend compte).

## Boîte à idées et listes

- **💡 Boîte à idées** : gardé sans date, jamais proposé au tri. Bouton « Planifier » quand tu veux.
- **🛒 Listes** : listes indépendantes ou rattachées à une tâche / idée. Une liste rattachée est recopiée
  dans la description de l'événement Google.

## Raccourcis

- **Widget** (appui long sur l'écran d'accueil → Widgets → Pense-bête) : ✅ Tâche, ⏰ Rappel, 📅 RDV, 💡 Idée, et la pile.
- **Partager → Pense-bête** depuis n'importe quelle appli : le texte arrive dans l'écran de saisie.

## Avant la première ouverture

Sur **calendar.google.com** (ordinateur), crée 3 agendas : « Tâches », « Rappels », « Rendez-vous »
(menu « Autres agendas » → « + » → « Créer un agenda »). Sur le téléphone, dans l'appli Google Agenda,
vérifie qu'ils sont bien synchronisés. Au premier lancement, Pense-bête les présélectionne s'ils portent ces noms.

## Compilation

À chaque envoi sur la branche `main`, GitHub Actions compile l'APK
(onglet **Actions**, puis la page **Releases** → « Dernière version » → `pense-bete.apk`).

Technique : Expo SDK 58 / React Native, `expo-calendar` (écrit dans l'agenda Android synchronisé avec Google),
`expo-sqlite` (pile et boîte à idées en local), `expo-notifications`.

## Idées pour la suite

- Catégories / projets pour filtrer la boîte à idées
