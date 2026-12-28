# Positionnement et benchmark
Comparaison documentaire, fin décembre 2026. Les fonctions suivantes existent déjà dans divers outils; cette étude ne démontre pas leur absence exhaustive ailleurs.
| Solution | Fonctions documentées | Positionnement de StockDiff |
|---|---|---|
| [ERPNext](https://docs.frappe.io/erpnext/stock-reconciliation) (GPL-3.0) | Rapprochement stock/entrepôt, CSV, valorisation | Analyse indépendante de l'ERP, imports avec association explicite |
| [Odoo](https://www.odoo.com/documentation/20.0/applications/inventory_and_mrp/inventory/management/inventory_adjustments.html) (Community / Enterprise) | Inventaires, affectation, historique d'ajustements, comptage à l'aveugle dans Barcode | Fiches CSV portables, aucune installation ERP |
| [InvenTree](https://docs.inventree.org/en/stable/part/stocktake/) (MIT) | Historique et comptages par emplacement | Analyse croisée de deux exports, sans gestion du stock en ligne |
| [Zoho Inventory](https://www.zoho.com/inventory/help/items/stock-counts.html) | Comptage, approbation, rejets et recomptages | Propositions et fiches exportables sans compte, abonnement ou écriture |
| [inFlow](https://www.inflowinventory.com/blog/web-stock-counts/) | Répartition des listes de comptage | Fiches locales, portables et ciblées |
| [Sortly](https://help.sortly.com/stock-counts) | Comptages, révision et avertissements | Contrôle de cohérence indépendant, sans formule payante |

**Différenciation de la v0.2 :** combinaison portable et locale des imports hétérogènes, couverture explicite, écarts bruts connus, rapprochement de transferts à confirmer, fiches aveugles et ciblées, rapport d'empreintes. Aucun besoin de remplacer le WMS, le logiciel de caisse ou l'ERP existant. Il ne s'agit pas d'une revendication d'unicité mondiale.

**Priorités futures :** XLSX natif, codes-barres, journal de recomptages, preuves horodatées et rapprochement documenté des mouvements entre les relevés; multi-devises sur contrat explicite; essais utilisateurs et données anonymisées; internationalisation complète. Aucun de ces éléments n'est annoncé comme livré dans la v0.2.
