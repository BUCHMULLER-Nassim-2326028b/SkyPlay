# SkyPlay — instructions de contribution

Lire `README.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md` et les documents du domaine modifié avant d’intervenir. Le master prompt original figure dans `docs/references/MASTER_PROMPT.md`.

- Android TV d’abord : navigation à la télécommande, focus visible, Retour et restauration obligatoires. Utiliser le focus natif de react-native-tvos.
- TypeScript strict ; contrats et réponses externes validés. Ne pas contourner les erreurs avec `any`.
- `metro-ui` ne dépend pas du domaine média. SDK et gestionnaire ne dépendent pas de React Native. Les plugins utilisent uniquement le SDK public ; les écrans n’importent pas les fixtures.
- Préserver les données utilisateur lors d’une désactivation. Annuler les requêtes et rejeter leurs résultats périmés. Une erreur de fournisseur ne doit pas bloquer l’application.
- Aucun `eval`, `Function`, chargement de code distant arbitraire, secret dans Git ou contournement de DRM/authentification.
- Les plugins compilés partagent le processus : ne jamais les présenter comme une sandbox.
- Metro : typographie légère, angles droits, composition asymétrique, animations interrompables et réduction des animations système.
- Ne pas présenter les données fictives ou les fonctionnalités futures comme réelles. Garder les textes UI dans le dictionnaire et les couleurs UI dans le thème.
- Exécuter `npm run typecheck`, `npm run lint`, `npm test` ; exécuter le bundle Android si le graphe d’imports ou les dépendances changent. Documenter les limites natives avec les résultats réellement observés.
- Conserver `package-lock.json`. Documenter les décisions structurantes avec un ADR. Ne pas faire de push, reset destructif ou effacer du travail préexistant sans instruction explicite.
