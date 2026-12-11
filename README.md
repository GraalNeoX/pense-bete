# Pense-bête

Appli Android pour vider sa tête : on note vite, on planifie plus tard, tout finit dans Google Calendar.

## Fonctionnement

1. **Capture** : bouton « + », choix du type (Tâche, Rappel, Rendez-vous, Idée, Achat), une phrase, puis :
   **Planifier tout de suite**, **Pile à planifier plus tard** ou **Boîte à idées** (gardé sans date).
2. **À l'ouverture** :
   - les tâches d'hier ou d'avant non faites → **Fait / Reporter / Abandonner** ;
   - s'il y a des éléments dans la pile → « On planifie maintenant ? » ;
   - sinon → l'agenda des 14 prochains jours.
3. **Tri guidé** : un élément à la fois, avec les boutons Aujourd'hui / Demain / Ce week-end / Sem. prochaine / Date…,
   ou Boîte à idées, Déjà fait, Passer, Supprimer. Si la phrase contient « demain », « jeudi », « le 14 », « 10h30 »…,
   un bouton ✨ propose directement la bonne date.

## Où vont les éléments dans Google Calendar

| Type | Agenda | Forme |
|---|---|---|
| ✅ Tâche, 💡 Idée, 🛒 Achat | Tâches | journée entière (ou à une heure), notification de l'appli à 9 h |
| ⏰ Rappel | Rappels | 15 min à l'heure choisie, notification Google à l'heure |
| 📅 Rendez-vous | Rendez-vous | durée choisie, notification Google 30 min avant |

Une tâche faite prend « ✅ » devant son titre. Tu peux aussi l'ajouter toi-même dans Google Calendar :
l'appli s'en rendra compte. Un événement supprimé ou déplacé dans Google Calendar est aussi pris en compte.

## Avant la première ouverture

Sur **calendar.google.com** (ordinateur), crée 3 agendas : « Tâches », « Rappels », « Rendez-vous »
(menu « Autres agendas » → « + » → « Créer un agenda »). Sur le téléphone, dans l'appli Google Agenda,
vérifie qu'ils sont bien synchronisés. Au premier lancement, Pense-bête les présélectionne s'ils portent ces noms.

## Compilation

À chaque envoi sur la branche `main`, GitHub Actions compile l'APK
(onglet **Actions**, puis la page **Releases** → « Dernière version » → `pense-bete.apk`).

Technique : Expo SDK 58 / React Native, `expo-calendar` (écrit dans l'agenda Android synchronisé avec Google),
`expo-sqlite` (pile et boîte à idées en local), `expo-notifications`.

## Prochaines versions

- V2 : widget d'écran d'accueil, dictée vocale, catégories/projets
- V3 : « Partager vers Pense-bête » depuis n'importe quelle appli
