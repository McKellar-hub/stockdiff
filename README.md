# StockDiff — Inventory reconciliation, offline

**Version 0.2.0 · MIT · Français / English**

StockDiff compares the expected inventory to the physical count without an account, server or cloud upload. It is a standalone audit tool for operations teams, educators and small businesses.

## Démarrage rapide
1. Ouvrir `index.html` dans un navigateur moderne, même hors connexion.
2. Essayer la démonstration ou importer deux CSV UTF-8.
3. Si les en-têtes diffèrent, cliquer **Associer les colonnes** et choisir les champs appropriés.
4. Vérifier les dates et les mouvements entre les deux relevés, puis comparer.
5. Exporter le rapport, les fiches de recomptage et les propositions à faire valider. Aucune écriture dans le stock.

**Quick start:** Open `index.html` directly. Try the synthetic demo or import two CSV snapshots. Map arbitrary column headings explicitly, review warnings, then export the report. All processing takes place in the browser.

## Ce que StockDiff apporte
- Rapprochement par SKU + emplacement, unités exactes, calculs au millième exact.
- Colonnes personnalisables, comptage non renseigné distinct de zéro.
- Couverture, pertes/excédents bruts valorisés, ventilation par emplacement, dix écarts valorisés prioritaires.
- Fiches de comptage à l’aveugle sans quantité ni coût, et fiches de recomptage ciblées.
- Hypothèses de transfert entre emplacements, uniquement pour même SKU, unité et quantité opposée; ambiguïtés signalées.
- Alerte de coupure temporelle : dates différentes ou manquantes; même jour ne garantit pas les mêmes heures.
- Export JSON de contrôle avec empreintes SHA-256 des fichiers d'origine si le navigateur le permet, règles, paramètres et résultats. Ce manifeste n'est ni signé ni immuable.
- Propositions d'ajustement **à valider** seulement; aucun ajustement automatique.

## Contrat CSV
```csv
sku;emplacement;unite;quantite;cout_unitaire_fcfa
PR-01;A1;piece;63;100
```
Les quatre premières colonnes sont obligatoires; coût facultatif et entier FCFA dans le théorique. Séparateurs ; , ou tabulation; champs quotés, BOM, UTF-8, maximum 10 000 lignes/5 Mo. Quantités positives ou zéro, 3 décimales au plus; pas de séparateur de milliers. Un seul SKU/emplacement par fichier. Aucune conversion d'unité implicite. Une ligne historique absente n'est pas un excédent certain. Les montants connus excluent les coûts absents et les lignes non comparables. Les propositions ne constituent pas des écritures comptables. Les identifiants commençant par un caractère de formule ne sont pas exportés dans les fiches réimportables, afin d'éviter leur altération. Les autres rapports neutralisent les cellules textuelles de type formule.

## Développement (Node >=20)
```sh
npm test
npm run build
node cli.mjs theorique.csv physique.csv rapport.csv
```
Le CLI v0.2 garde le contrat canonique strict (point-virgule, quantité obligatoire); les nouvelles fonctions de préparation et de contrôle sont accessibles via le navigateur et le module `core.mjs`. Le CLI refuse d'écraser un fichier existant.
```js
import {reconcileCSV, exportCSV} from './core.mjs';
const {summary, lines} = reconcileCSV(theoreticalCsv, countedCsv);
const report = exportCSV(lines);
```
QA optionnelle: installer Playwright dans une copie dédiée puis `npx playwright install chromium`, et `node browser.mjs`.

## Validation et limites
21 suites unitaires, dont 250 comparaisons arithmétiques générées; 20 contrôles navigateur (import, mapping, fiches, hypothèses, manifeste, affichage mobile et absence de requête réseau). Cas fictifs seulement; des tests avec données réelles anonymisées et utilisateurs sont nécessaires. Ce n'est pas un ERP, ni un logiciel comptable, ni une attestation de sécurité.
Voir [BENCHMARK.md](BENCHMARK.md) pour les solutions comparées et la feuille de route.
