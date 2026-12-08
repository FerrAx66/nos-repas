# Nos repas

Appli de repas à deux : planning de la semaine, recettes, liste de courses par rayon, suivi des calories et des protéines.
Elle s'installe sur l'écran d'accueil du téléphone (PWA) et se synchronise en direct entre vos deux téléphones.

- **Hébergement** : GitHub Pages (gratuit).
- **Données** : Supabase, offre gratuite (comptes, base partagée en direct, photos des plats).
- **Claude** : sans clé API ni frais. L'appli prépare la demande, vous la collez dans votre appli Claude,
  puis vous collez la réponse dans Nos repas, qui l'enregistre.

## Mise en route (une seule fois)

### 1. Créer la base dans Supabase
1. Dans votre projet Supabase : **SQL Editor** > **New query**.
2. Collez le contenu de [`supabase/schema.sql`](supabase/schema.sql).
3. Tout en bas du fichier, remplacez les deux adresses d'exemple par **vos deux adresses e-mail**
   (celles que vous utiliserez pour vous connecter à l'appli).
4. Cliquez sur **Run**. Le message attendu est « Success. No rows returned ».

### 2. Régler l'adresse de l'appli dans Supabase
**Authentication** > **URL Configuration** :
- **Site URL** : `https://ferrax66.github.io/nos-repas/`
- **Redirect URLs** : ajoutez aussi `https://ferrax66.github.io/nos-repas/`

C'est l'adresse vers laquelle renvoient les e-mails de confirmation et de mot de passe oublié.

### 3. Mettre l'appli en ligne avec GitHub Pages
Sur GitHub, dans le dépôt : **Settings** > **Pages** > **Build and deployment** :
- **Source** : *Deploy from a branch*
- **Branch** : `main`, dossier `/ (root)` > **Save**

Après une à deux minutes, l'appli est en ligne sur https://ferrax66.github.io/nos-repas/

### 4. Créer vos comptes et installer l'appli
1. Ouvrez l'adresse de l'appli, entrez votre e-mail et un mot de passe, puis touchez **Créer mon compte**.
2. Confirmez votre adresse avec le lien reçu par e-mail, puis revenez vous connecter.
3. Installez l'appli :
   - **iPhone** : dans Safari, bouton Partager > **Sur l'écran d'accueil**.
   - **Android** : dans Chrome, menu ⋮ > **Installer l'application** (ou **Ajouter à l'écran d'accueil**).
4. Ouvrez l'appli depuis l'icône et connectez-vous encore une fois : sur iPhone, l'appli installée garde sa propre session.

### 5. Récupérer vos données de l'ancienne page Claude
1. Dans l'ancienne page « Nos repas » sur claude.ai : logo > **Sauvegarde et restauration** > **Télécharger la sauvegarde**.
2. Dans la nouvelle appli : logo > **Sauvegarde et restauration** > **Restaurer depuis un fichier**.

Les recettes, le planning, les courses, les notes, les habituels et les réglages sont repris.
Les photos des plats ne peuvent pas être transférées : ajoutez-les de nouveau si vous le souhaitez.

## Demander à Claude
Les boutons qui faisaient appel à Claude (proposer la semaine, fiche depuis un lien TikTok, estimer les calories,
préparer le lendemain, retravailler une fiche) ouvrent une fenêtre en deux étapes :
1. **Copier la demande** > **Ouvrir Claude** > coller dans une nouvelle conversation et l'envoyer.
2. Copier la réponse de Claude (bouton Copier du bloc de code), revenir dans Nos repas > **Coller la réponse**.

Rien n'est enregistré sans votre validation.

## Ajouter une personne
Supabase > **Table Editor** > `membres` > **Insert row** > son adresse e-mail.
Elle crée ensuite son compte dans l'appli avec cette adresse.

## Bon à savoir
- **Offre gratuite de Supabase** : aucune carte bancaire n'est demandée, donc aucune facture n'est possible.
  Le projet se met en pause après 7 jours sans aucune utilisation ; vos données sont conservées,
  il suffit de cliquer sur **Restore** dans le tableau de bord Supabase.
- **Photos** : elles sont accessibles à quiconque connaît leur adresse exacte (longue et impossible à deviner).
  Les recettes, le planning et les courses ne sont lisibles que par les adresses de la table `membres`.
- **Mises à jour** : chaque modification envoyée sur `main` est en ligne en une à deux minutes,
  et vos téléphones la prennent à la prochaine ouverture de l'appli.

## Structure
- `index.html`, `css/`, `fonts/`, `js/` : l'appli.
- `js/pont.js` : relie l'appli à Supabase, au relais Claude et aux téléchargements.
- `js/config.js` : l'adresse du projet Supabase et sa clé publique (publique par nature).
- `sw.js`, `manifest.webmanifest`, `icons/` : l'installation sur le téléphone et l'ouverture sans connexion.
- `supabase/schema.sql` : la structure et les règles de sécurité de la base.
- `vendor/` : la bibliothèque Supabase (licence MIT).
