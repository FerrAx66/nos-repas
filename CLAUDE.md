# Nos repas — notes pour les prochaines sessions

- PWA statique servie par GitHub Pages depuis `main` (https://ferrax66.github.io/nos-repas/), données dans Supabase (`js/config.js`, clé publishable uniquement ; ne jamais demander ni écrire la clé secrète ou le mot de passe de la base).
- **À chaque modification publiée, mettre à jour `version.txt`** (par ex. `date -u +%Y%m%d%H%M%S > version.txt`) : l'appli installée compare ce fichier et se recharge toute seule quand il change. Si la liste des fichiers change, mettre aussi à jour `SHELL` dans `sw.js`.
- Interface et textes en français.
