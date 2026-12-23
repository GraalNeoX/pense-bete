# Pense-bête sur PC — installation pas à pas

## Comment ça marche

```
📱 Appli Pense-bête ─┐                 ┌─ 📅 Google Calendar
                     ├─► Google Sheet ─┤
💻 Page Pense-bête ──┘  + Apps Script  └─ (événements créés par la base)
```

- Le Google Sheet est la **base commune**. Le téléphone et le PC y envoient leurs changements et récupèrent ceux de l'autre.
- C'est le script de la base qui crée, modifie et supprime les événements dans Google Calendar.
- Les notifications restent sur le téléphone.

## Étape 1 — Créer la base (Google Sheet + script)

1. Sur ton PC, ouvre **sheets.google.com** et crée un tableur vide, nommé **Pense-bête**.
2. Menu **Extensions → Apps Script**.
3. Efface le contenu de `Code.gs`, puis colle le contenu de [`serveur/Code.gs`](Code.gs) (bouton « Copy raw file » sur GitHub).
4. Enregistre (icône disquette).
5. En haut, choisis la fonction **installer**, puis clique sur **Exécuter**.
   Google demande des autorisations (Sheets et Agenda) : **Examiner les autorisations → ton compte → Paramètres avancés → Accéder à Pense-bête → Autoriser**.
6. Clique sur **Déployer → Nouveau déploiement**, puis sur la roue ⚙️ → **Application Web** :
   - Description : `Pense-bête`
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**

   Clique sur **Déployer**.
7. Choisis la fonction **liensDeConnexion**, puis **Exécuter**.
   Un onglet **Connexion** apparaît dans le Google Sheet, avec ton lien de connexion.

## Étape 2 — Activer la page PC (une seule fois)

Sur GitHub, dans le dépôt **pense-bete** : **Settings → Pages → Branch : `main` / dossier `/docs` → Save**.
Quelques minutes plus tard, la page est en ligne sur https://graalneox.github.io/pense-bete/

## Étape 3 — Relier le téléphone

1. Installe la nouvelle version de l'appli (lien de la dernière version).
2. Sur le téléphone, ouvre le Google Sheet **Pense-bête**, onglet **Connexion**, puis touche le lien.
3. Touche **« Connecter l'appli du téléphone »** : Pense-bête s'ouvre, se relie et envoie tes données actuelles dans la base.

## Étape 4 — Relier le PC

1. Sur le PC, ouvre le Google Sheet, onglet **Connexion**, puis clique sur le lien.
2. Clique sur **« Ouvrir Pense-bête sur ce PC »**.
3. Pour l'avoir comme une appli : dans Chrome ou Edge, clique sur l'icône **Installer** dans la barre d'adresse.

## À savoir

- Ne partage pas le lien de connexion : il donne accès à tes pense-bêtes.
- Si tu modifies `Code.gs` plus tard : **Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version → Déployer**. L'adresse ne change pas.
