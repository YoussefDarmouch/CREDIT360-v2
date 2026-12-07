# Modules métier — structure cible

Un module ne dépend pas du repository d’un autre module. Les échanges passent par des interfaces applicatives ou des contrats explicites. Chaque tranche créera seulement les packages nécessaires parmi :

`auth`, `client`, `simulation`, `dossier`, `piece`, `analyse`, `complement`, `decision`, `document`, `signature`, `credit`, `remboursement`, `impaye`, `recharge`, `mainlevee`, `assurance`, `notification`, `dashboard`, `rapport`, `admin`.

Convention interne : `api`, `application`, `domain`, `infrastructure`. Aucun controller métier n’est livré en PHASE 01.
