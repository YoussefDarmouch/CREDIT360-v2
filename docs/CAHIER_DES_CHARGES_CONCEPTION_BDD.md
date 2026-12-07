# Cahier des Charges, Conception & Base de Données — CRÉDIT 360° (Banque Populaire)

> [!NOTE]
> Document de référence destiné à l'équipe **Front-End** et **Back-End** pour l'intégration complète de la plateforme **Crédit 360°**. Toutes les tables, énumérations, routes API et règles d'habilitation décrites ci-dessous reflètent exactement l'implémentation du backend Spring Boot (`credit360-backend`).

---

## 1. Cahier des Charges Fonctionnel & Technique

### 1.1 Objectif du Projet
**CRÉDIT 360°** est un portail digital bancaire complet (Banque Populaire) couvrant **l'intégralité du cycle de vie d'un crédit**, de l'initiation commerciale jusqu'au déblocage des fonds et à la gestion post-octroi :

1. **Parcours d'octroi en 5 étapes :**
   - **Étape 1 — Demande de crédit :** Formulaire client, choix du produit (`immobilier`, `consommation`, `auto`, `professionnel`), simulateur financier temps réel (mensualité, taux d'endettement max 45 %, coût total).
   - **Étape 2 — Constitution du dossier :** Checklist automatique des pièces requises par produit, dépôt sécurisé (PDF, JPG, PNG ≤ 5 Mo avec vérification des magic bytes), contrôle de complétude et soumission à l'analyse.
   - **Étape 3 — Analyse & Décision :** File de prise en charge analyste, calcul de solvabilité/éligibilité, demandes de compléments client/conseiller, décisions (`VALIDATION`, `REFUS`, `AJOURNEMENT`, `DEMANDE_COMPLEMENT`) soumises aux **seuils d'habilitation hiérarchiques**.
   - **Étape 4 — Signature digitale tripartite (100 % sans papier) :** Authentification par code OTP (Client, Conseiller, Responsable habilité) et génération d'empreinte cryptographique SHA-256.
   - **Étape 5 — Mise en place du crédit :** Passage au statut `MIS_EN_PLACE`, déblocage des fonds, génération des documents contractuels PDF et notification.
2. **Modules Post-Octroi & Pilotage :**
   - **Alertes & Impayés :** Gradation 30j (`PREMIER_IMPAYE`), 60j (`DEUXIEME_IMPAYE`), 90j+ (`TROISIEME_IMPAYE`), actions (`RELANCE`, `MISE_EN_DEMEURE`, `PROCEDURE`), génération PDF de la lettre de mise en demeure.
   - **Recharges / Nouveau Financement :** Simulation de rachat d'ancien crédit + frais/assurance = calcul du solde net à verser au client, et validation hiérarchique.
   - **Mainlevées & Clôture :** Suivi des crédits soldés, validation hiérarchique et délivrance du certificat officiel PDF de mainlevée d'hypothèque/gage.
   - **Assurances Emprunteur :** Proposition, souscription et activation (`DECES_INVALIDITE`, etc.).
   - **Dashboard, Reporting & Administration :** KPIs en temps réel, exports, gestion des utilisateurs, référentiels, seuils d'habilitation, paramètres système et journal d'audit.

### 1.2 Stack Technique & Ports
| Couche | Technologie | Port / URL |
| :--- | :--- | :--- |
| **Backend API** | Java 27, Spring Boot 3.4.5, Spring Security (JWT Stateless), Spring Data JPA | `http://localhost:8080/api` |
| **Base de données** | H2 en mémoire (`jdbc:h2:mem:credit360db`, compatible PostgreSQL) | Console : `http://localhost:8080/h2-console` |
| **Documentation API** | OpenAPI 3 / Swagger UI | `http://localhost:8080/swagger-ui.html` |
| **Frontend SPA** | TypeScript / HTML / CSS (ES Modules) | `http://localhost:4200` |

### 1.3 Règles Transverses pour le Développeur Front-End
- **Authentification JWT :** Envoyer le header `Authorization: Bearer <token>` sur toutes les requêtes (sauf `/api/auth/login`, `/api/auth/forgot-password`, `/api/auth/reset-password`).
- **Format du champ `role` retourné au login :** Dans `POST /api/auth/login` et `GET /api/auth/me`, `user.role` est renvoyé **en minuscules** : `"conseiller"`, `"analyste"`, `"responsable"`, `"administrateur"`.
- **Format standard des erreurs JSON (`ApiError`) :**
  - `400 Bad Request` : JSON malformé, `@Valid` échoué (`erreursValidation`), paramètre manquant ou invalide.
  - `401 Unauthorized` : Token absent/expiré/invalide ou identifiants incorrects.
  - `403 Forbidden` : Rôle non autorisé (`@PreAuthorize`) ou accès au dossier/notification d'un autre utilisateur.
  - `404 Not Found` : Référence dossier ou ID inexistant.
  - `409 Conflict` : Transition de workflow illégale (`BusinessException`, ex : soumettre un dossier incomplet, valider une décision sur dossier `A_COMPLETER`, débloquer avant les 3 signatures).

---

## 2. Conception & Architecture

### 2.1 Architecture Technique Globale

```mermaid
flowchart LR
    FE["Frontend SPA TypeScript (Port 4200)"] -->|"REST JSON + Bearer JWT"| SEC["Spring Security + JwtFilter"]
    SEC -->|"Contrôle @PreAuthorize"| CTRL["18 Contrôleurs REST (/api/*)"]
    CTRL --> SVC["Couche Services Métiers + Validation"]
    SVC --> PDF["Moteur PDF & Stockage Fichiers (./uploads)"]
    SVC --> JPA["Spring Data JPA / Hibernate"]
    JPA --> DB[("Base H2 / PostgreSQL (21 Tables)")]
```

### 2.2 Machine à États d'un Dossier (`StatutDossier`)

```mermaid
stateDiagram-v2
    [*] --> A_COMPLETER: Création dossier (Conseiller)
    A_COMPLETER --> EN_ANALYSE: Soumission dossier complet
    A_COMPLETER --> ANNULE: Annulation
    EN_ANALYSE --> EN_COURS: Prise en charge (Analyste/Resp/Admin)
    EN_COURS --> EN_ANALYSE: Libération du dossier
    EN_COURS --> COMPLEMENT_REQUIS: Demande de complément
    COMPLEMENT_REQUIS --> EN_ANALYSE: Réponse / Clôture complément
    EN_COURS --> ACCEPTE: Décision VALIDATION (selon seuil)
    EN_COURS --> REFUSE: Décision REFUS (motif obligatoire)
    ACCEPTE --> SIGNE: 3 Signatures OTP validées (Client + Conseiller + Resp)
    SIGNE --> MIS_EN_PLACE: Mise en place / Déblocage des fonds
    MIS_EN_PLACE --> SOLDE: Crédit remboursé (Clôture)
```

---

## 3. Conception de la Base de Données (21 Tables JPA)

### 3.1 Diagramme Entité-Association (MCD / MLD)

```mermaid
erDiagram
    UTILISATEURS ||--o{ DOSSIERS : "cree_par / analyste_affecte"
    TYPES_CREDITS ||--o{ DOSSIERS : "type_credit_id"
    TYPES_CREDITS ||--o{ PIECES_REQUISES : "type_credit_id"
    DOSSIERS ||--o{ PIECES_DEPOSEES : "dossier_id"
    PIECES_REQUISES ||--o{ PIECES_DEPOSEES : "piece_requise_id"
    DOSSIERS ||--o| ANALYSES_DOSSIERS : "dossier_id"
    DOSSIERS ||--o{ COMPLEMENTS_DOSSIERS : "dossier_id"
    DOSSIERS ||--o{ DECISIONS : "dossier_id"
    DOSSIERS ||--o{ DOCUMENTS_DOSSIERS : "dossier_id"
    DOSSIERS ||--o{ HISTORIQUE_STATUTS : "dossier_id"
    DOSSIERS ||--o{ SIGNATURES_DIGITALES : "dossier_id"
    DOSSIERS ||--o{ SIMULATIONS : "dossier_id"
    UTILISATEURS ||--o{ NOTIFICATIONS : "destinataire_id"
    UTILISATEURS ||--o{ DECISIONS : "decide_par_id"
    UTILISATEURS ||--o{ RECHARGES_CREDITS : "valide_par_id"
    UTILISATEURS ||--o{ MAINLEVEES : "valide_par_id"
```

### 3.2 Dictionnaire Complet des Tables

#### A. Noyau Utilisateurs, Sécurité & Référentiel

| Table SQL | Entité Java | Clé Primaire | Colonnes & Relations Clés |
| :--- | :--- | :--- | :--- |
| `utilisateurs` | `Utilisateur` | `id` (BIGINT) | `nom`, `email` (unique), `mot_de_passe` (BCrypt), `role` (`CONSEILLER`, `ANALYSTE`, `RESPONSABLE`, `ADMINISTRATEUR`), `fonction`, `actif`, `reset_token`, `reset_token_expires_at`, `date_creation`, `date_maj` |
| `roles_permissions` | `RolePermission` | `id` (BIGINT) | `role` (ENUM), `permission` (STRING ex: `DOSSIER_CREER`, `DECISION_VALIDER`) |
| `seuils_habilitations` | `SeuilHabilitation` | `id` (BIGINT) | `role` (ENUM), `montant_minimum`, `montant_maximum`, `autorise_validation` (BOOL) |
| `parametres_systeme` | `ParametreSysteme` | `id` (BIGINT) | `cle` (unique, ex: `UPLOAD_MAX_SIZE_MB`, `TAUX_ENDETTEMENT_MAX_POURCENT`), `valeur`, `description`, `type` |
| `journaux_audit` | `JournalAudit` | `id` (BIGINT) | `utilisateur_id`, `utilisateur_nom`, `action`, `entite`, `reference`, `details`, `date_action`, `adresse_ip` |
| `types_credits` | `TypeCredit` | `id` (VARCHAR 50) | Ex: `immobilier`, `consommation`, `auto`, `professionnel` — `libelle`, `famille` (`IMMOBILIER`, `CONSOMMATION`, `AUTO`, `PROFESSIONNEL`), `taux`, `montant_min`, `montant_max`, `duree_min`, `duree_max`, `actif` |
| `pieces_requises` | `PieceRequise` | `id` (BIGINT) | `libelle`, `obligatoire` (BOOL), `ordre` (INT), FK `type_credit_id -> types_credits(id)` |

#### B. Cycle d'Octroi des Dossiers

| Table SQL | Entité Java | Clé Primaire | Colonnes & Relations Clés |
| :--- | :--- | :--- | :--- |
| `dossiers` | `Dossier` | `id` (BIGINT) | `reference` (unique, ex: `CRD00013`), `nom`, `prenom`, `cin`, `telephone`, `email`, `profession`, `adresse`, `revenu_mensuel`, `charges_mensuelles`, `montant`, `duree`, `statut` (`StatutDossier`), FK `type_credit_id -> types_credits(id)`, FK `cree_par_id -> utilisateurs(id)`, FK `analyste_affecte_id -> utilisateurs(id)`, `date_creation`, `date_maj` |
| `simulations` | `Simulation` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)` (nullable), `type_credit_id`, `type_credit_libelle`, `montant`, `duree_mois`, `taux_annuel`, `revenu_mensuel`, `charges_mensuelles`, `mensualite`, `cout_total`, `cout_interets`, `taux_endettement`, `capacite_remboursement`, `eligible`, `motif`, `date_simulation` |
| `pieces_deposees` | `PieceDeposee` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)`, FK `piece_requise_id -> pieces_requises(id)`, `nom_fichier`, `taille`, `type_contenu`, `chemin_fichier`, `date_depot` |
| `analyses_dossiers` | `AnalyseDossier` | `id` (BIGINT) | FK unique `dossier_id -> dossiers(id)`, `revenu_mensuel`, `charges_mensuelles`, `mensualite_estimee`, `taux_endettement`, `capacite_remboursement`, `eligible`, `observations`, FK `analyste_id -> utilisateurs(id)`, `date_analyse`, `termine` |
| `complements_dossiers` | `ComplementDossier` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)`, `motif`, `commentaire`, `pieces_concernees`, `statut` (`EN_ATTENTE`, `REPONDU`, `CLOTURE`), `date_demande`, `date_reponse`, `date_cloture`, `reponse_commentaire`, FK `demande_par_id -> utilisateurs(id)` |
| `decisions` | `Decision` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)`, `type_decision` (`VALIDATION`, `REFUS`, `AJOURNEMENT`, `DEMANDE_COMPLEMENT`), `montant_accorde`, `duree_accordee`, `taux_accorde`, `motif`, FK `decide_par_id -> utilisateurs(id)`, `date_decision` |
| `documents_dossiers` | `DocumentDossier` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)`, `nom`, `type_document` (`OFFRE_DE_PRET`, `CONTRAT`, `ATTESTATION`, `FICHE_SYNTHESE`), `format`, `date_generation`, `chemin_fichier` |
| `historique_statuts` | `HistoriqueStatut` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)`, `ancien_statut`, `nouveau_statut`, `action`, FK `utilisateur_id -> utilisateurs(id)`, `date_action`, `commentaire` |
| `signatures_digitales` | `SignatureDigitale` | `id` (BIGINT) | FK `dossier_id -> dossiers(id)`, `type_signataire` (`CLIENT`, `CONSEILLER`, `RESPONSABLE`), `nom_signataire`, `cin`, `telephone`, `statut` (`EN_ATTENTE`, `SIGNE`), `code_otp`, `date_envoi_otp`, `date_signature`, `adresse_ip`, `empreinte_sha256`, `document_pdf_id` |
| `notifications` | `Notification` | `id` (BIGINT) | FK `destinataire_id -> utilisateurs(id)`, `titre`, `message`, `type` (`TypeNotification`), `reference_dossier`, `lue` (BOOL), `date_creation` |

#### C. Modules Post-Octroi & Bancassurance

| Table SQL | Entité Java | Clé Primaire | Colonnes & Relations Clés |
| :--- | :--- | :--- | :--- |
| `alertes_impayes` | `AlerteImpaye` | `id` (BIGINT) | `client`, `cin`, `telephone`, `email`, `credit`, `reference_dossier`, `jours_retard`, `statut` (`PREMIER_IMPAYE`, `DEUXIEME_IMPAYE`, `TROISIEME_IMPAYE`), `action` (`RELANCE`, `MISE_EN_DEMEURE`, `PROCEDURE`), `montant_impaye`, `capital_restant_du`, `date_constat`, `date_derniere_action`, `lettre_generee`, `commentaire` |
| `recharges_credits` | `RechargeCredit` | `id` (BIGINT) | `reference_operation` (unique, ex: `RCH00001`), `client`, `cin`, `telephone`, `credit_existant`, `solde_restant`, `nouveau_financement`, `remboursement_ancien_credit`, `frais_et_assurance`, `solde_a_verser_client`, `nouvelle_duree`, `nouvelle_mensualite`, `nouveau_taux`, `statut` (`StatutRecharge`), FK `valide_par_id -> utilisateurs(id)`, `date_demande`, `date_validation` |
| `mainlevees` | `Mainlevee` | `id` (BIGINT) | `reference_mainlevee` (unique, ex: `MLV00001`), `reference_credit`, `client`, `cin`, `type_garantie`, `designation_bien`, `montant_initial`, `date_octroi`, `date_soldage`, `statut` (`CREDIT_SOLDE`, etc.), `document_pdf_id`, FK `valide_par_id -> utilisateurs(id)`, `date_demande`, `date_validation`, `date_delivrance` |
| `assurances_credits` | `AssuranceCredit` | `id` (BIGINT) | `reference_contrat` (unique, ex: `ASS00001`), `reference_dossier`, `client`, `cin`, `type_assurance` (`TypeAssurance`), `capital_assure`, `taux_prime_pourcent`, `prime_mensuelle`, `statut` (`PROPOSEE`, `SOUSCRITE`, etc.), `compagnie_assurance`, `date_effet`, `date_souscription` |

---

## 4. Guide des Rôles & Habilitations pour le Développeur Front-End

Le backend définit **4 rôles** (`Role.java`). Lors du login (`POST /api/auth/login`), le front reçoit `user.role` en minuscules.

### 4.1 Comptes Démo & Seuils d'Habilitation Initialisés

| Rôle (`user.role`) | Email de test | Mot de passe | Seuil max de validation (`VALIDATION`) | Périmètre de visibilité des dossiers |
| :--- | :--- | :--- | :--- | :--- |
| **`conseiller`** | `conseiller@credit360.ma` | `demo1234` | **0 DH** (Non habilité à décider) | **Uniquement ses propres dossiers** (`cree_par = lui`). Accès à un autre dossier → `403 Forbidden`. |
| **`analyste`** | `analyste@credit360.ma` | `demo1234` | **500 000 DH** (si > 500k, escalade Responsable) | **Tous les dossiers** + file `/api/analyses/a-traiter` & `/mes-dossiers`. |
| **`responsable`** | `responsable@credit360.ma` | `demo1234` | **2 000 000 DH** (si > 2M, escalade Admin) | **Tous les dossiers** + validation financière post-octroi (Recharges, Mainlevées). |
| **`administrateur`** | `admin@credit360.ma` | `demo1234` | **Illimité** (999 999 999 DH) | **Accès total** : métier + back-office `/api/admin/*`. |

---

### 4.2 Ce que chaque Rôle doit voir et pouvoir faire dans l'Interface (UI)

#### 1. `conseiller` (Asmaa El Habachi — Front-Office Commercial)
* **Menu latéral visible :**
  * Accueil / Dashboard (ses statistiques dossiers via `/api/dossiers/stats`, attention `/api/dashboard` retourne des compteurs globaux), Simulations, **Nouveau dossier**, **Mes dossiers**, Suivi des crédits, Alertes & impayés, Recharges (simulation uniquement), Mainlevées (demande/certificat), Assurances, Reporting.
  * ❌ **Masquer :** File d'analyse (`À traiter`), Boutons de Décision (`Valider` / `Refuser`), Boutons de validation finale Recharges & Mainlevées, et toute la section **Administration**.
* **Actions autorisées :**
  * Créer (`POST /api/dossiers`), modifier (`PUT /api/dossiers/{ref}`), annuler (`PATCH .../annuler`) ses propres dossiers.
  * Gérer les pièces justificatives (upload, suppression, téléchargement) et **soumettre** le dossier (`POST .../soumettre`) quand toutes les pièces obligatoires sont déposées.
  * Répondre à une demande de complément de l'analyste (`POST .../complements/{id}/repondre`).
  * Déclencher les signatures OTP (`CLIENT`, `CONSEILLER`) et exécuter la **Mise en place / Déblocage** (`POST .../mise-en-place`) une fois le dossier `SIGNE`.
  * Simuler une recharge (`POST /api/recharges/simuler`) et créer une demande de mainlevée (`POST /api/mainlevees`).

#### 2. `analyste` (Youssef Amrani — Risques & Instruction)
* **Menu latéral visible :**
  * Accueil / Dashboard, **Dossiers à analyser** (`/api/analyses/a-traiter`), **Mes analyses en cours** (`/api/analyses/mes-dossiers`), Tous les dossiers (lecture, historique, pièces, documents, assurances), Alertes & impayés, Reporting.
  * ❌ **Masquer :** Bouton « Nouveau dossier », bouton « Modifier/Annuler dossier », bouton « Mise en place / Déblocage », validation finale Recharges & Mainlevées, Administration.
* **Actions autorisées :**
  * Prendre en charge (`POST .../prendre-en-charge`) ou libérer (`POST .../liberer`) un dossier `EN_ANALYSE` / `EN_COURS`.
  * Exécuter/mettre à jour/terminer l'analyse financière (`POST/PUT .../analyse`, `POST .../analyse/terminer`).
  * Demander et clôturer un complément d'information (`POST .../complements`, `POST .../complements/{id}/cloturer`).
  * Prendre une **décision** (`POST .../decisions`) :
    * `VALIDATION` **uniquement si montant ≤ 500 000 DH** (appeler `GET /api/dossiers/{ref}/habilitations` avant d'afficher le bouton « Valider », sinon afficher « Escalade Responsable requise »).
    * `REFUS`, `AJOURNEMENT`, `DEMANDE_COMPLEMENT`.

#### 3. `responsable` (Karim Tazi — Direction / Engagements)
* **Menu latéral visible :**
  * **Tout le métier** : Accueil / Dashboard, Tous les dossiers, Créer/Modifier un dossier si besoin, File d'analyse & Décisions comité, Signature digitale (`RESPONSABLE`) & Mise en place, Alertes & impayés, **Recharges (avec bouton Valider)**, **Mainlevées (avec boutons Valider & Délivrer)**, Assurances, Reporting.
  * ❌ **Masquer :** Administration système (`/api/admin/*` : Utilisateurs, Paramètres, Référentiel Types de crédit, Grille Habilitations, Journaux d'Audit).
* **Actions autorisées :**
  * Toutes les actions du Conseiller et de l'Analyste.
  * Valider les crédits jusqu'à **2 000 000 DH**.
  * **Valider définitivement une recharge** (`POST /api/recharges/{ref}/valider`).
  * **Valider et délivrer une mainlevée** (`POST /api/mainlevees/{ref}/valider` et `/delivrer`).

#### 4. `administrateur` (Admin Système — Super-utilisateur & Back-Office)
* **Menu latéral visible :**
  * **Tous les écrans métier** (sans restriction de seuil financier ni de dossier) **+ Module Administration complet** :
    * Gestion des Utilisateurs (`/api/admin/utilisateurs/**`) : création, modification, activation/désactivation, changement de rôle, reset mot de passe.
    * Référentiel des Crédits & Pièces (`/api/admin/types-credits/**`, `/api/admin/pieces-requises/**`).
    * Grille des Seuils d'Habilitation (`/api/admin/habilitations/**`).
    * Paramètres Système & Matrice Rôles/Permissions (`/api/admin/parametres/**`, `/api/admin/roles/**`).
    * Journaux d'Audit (`/api/admin/audit/**`).

---

### 4.3 Matrice Récapitulative des Accès API par Rôle

> [!TIP]
> Légende : **✅** = Autorisé | **👤** = Uniquement ses propres dossiers (`cree_par`) | **⚖️** = Sous réserve de seuil financier (`SeuilHabilitation`) | **❌** = Bloqué (`403 Forbidden`)

| Module & Endpoints | `conseiller` | `analyste` | `responsable` | `administrateur` |
| :--- | :---: | :---: | :---: | :---: |
| **Auth & Profil** (`/api/auth/me`, `/change-password`, `/logout`) | ✅ | ✅ | ✅ | ✅ |
| **Dashboard & Exports** (`/api/dashboard/**`, `/api/rapports/**`) | ✅ | ✅ | ✅ | ✅ |
| **Types de crédit (Lecture)** (`GET /api/types-credits/**`) | ✅ | ✅ | ✅ | ✅ |
| **Simulations** (`/api/simulations/**`, `/dossiers/{ref}/simulations`) | ✅ | ✅ | ✅ | ✅ |
| **Consulter Dossiers** (`GET /api/dossiers`, `/recents`, `/stats`, `/{ref}`) | 👤 | ✅ | ✅ | ✅ |
| **Créer / Modifier Dossier** (`POST /api/dossiers`, `PUT /api/dossiers/{ref}`) | ✅ | ❌ | ✅ | ✅ |
| **Annuler Dossier** (`PATCH /api/dossiers/{ref}/annuler`) | 👤 | ✅ | ✅ | ✅ |
| **Pièces & Soumission** (`/api/dossiers/{ref}/pieces/**`, `/soumettre`) | 👤 | ✅ | ✅ | ✅ |
| **Compléments (Lire / Répondre)** (`GET .../complements`, `POST .../repondre`) | 👤 | ✅ | ✅ | ✅ |
| **File & Analyse** (`/api/analyses/**`, `/prendre-en-charge`, `/analyse/**`, `/complements`, `/cloturer`) | ❌ | ✅ | ✅ | ✅ |
| **Décisions Comité** (`POST /api/dossiers/{ref}/decisions`) | ❌ | ⚖️ (≤ 500k) | ⚖️ (≤ 2M) | ✅ (Illimité) |
| **Vérifier Habilitation / Décisions (Lecture)** (`GET .../decisions`, `/habilitations`) | ✅ | ✅ | ✅ | ✅ |
| **Documents PDF** (`/api/dossiers/{ref}/documents/**`) | 👤 | ✅ | ✅ | ✅ |
| **Signature Digitale (OTP & Valider)** (`/api/dossiers/{ref}/signatures/**`) | ✅ | ✅ | ✅ | ✅ |
| **Mise en place / Déblocage** (`POST /api/dossiers/{ref}/mise-en-place`) | ✅ | ❌ | ✅ | ✅ |
| **Alertes & Impayés** (`/api/impayes/**`, PDF mise en demeure) | ✅ | ✅ | ✅ | ✅ |
| **Recharges (Lister / Simuler)** (`GET /api/recharges/**`, `POST .../simuler`) | ✅ | ✅ | ✅ | ✅ |
| **Recharges (Valider déblocage)** (`POST /api/recharges/{ref}/valider`) | ❌ | ❌ | ✅ | ✅ |
| **Mainlevées (Lister / Créer / PDF)** (`GET /api/mainlevees/**`, `POST /api/mainlevees`, `.../certificat`) | ✅ | ✅ | ✅ | ✅ |
| **Mainlevées (Valider / Délivrer)** (`POST /api/mainlevees/{ref}/valider`, `/delivrer`) | ❌ | ❌ | ✅ | ✅ |
| **Assurances Emprunteur** (`/api/assurances/**`) | ✅ | ✅ | ✅ | ✅ |
| **Notifications personnelles** (`/api/notifications/**`) | 👤 (ses notifs) | 👤 (ses notifs) | 👤 (ses notifs) | 👤 (ses notifs) |
| **Administration Back-Office** (`/api/admin/**` : Users, Types, Seuils, Params, Roles, Audit) | ❌ | ❌ | ❌ | ✅ |

---

### 4.4 Check-list Rapide pour le Développeur Front-End

1. **Au login :** Sauvegarder `token` et `user` (`user.role` en minuscules).
2. **Route Guards / Menu dynamique :**
   - Afficher les menus **Analyse / Comité** si `['analyste', 'responsable', 'administrateur'].includes(user.role)`.
   - Afficher le bouton **Nouveau Dossier / Modifier** si `['conseiller', 'responsable', 'administrateur'].includes(user.role)`.
   - Afficher le bouton **Valider Recharge / Valider Mainlevée / Délivrer Mainlevée** si `['responsable', 'administrateur'].includes(user.role)`.
   - Afficher le menu **Administration** uniquement si `user.role === 'administrateur'`.
3. **Avant d'afficher le bouton « Valider le dossier » (Décision) :**
   - Appeler `GET /api/dossiers/{reference}/habilitations`. La réponse contient `{ autorise: boolean, roleRequis: string, message: string }`, ce qui permet d'activer/désactiver le bouton proprement et d'afficher le motif d'escalade sans déclencher de `403`.
4. **Pour la Signature Digitale (`Step 4 & 5`) :**
   - Attention aux valeurs exactes de l'enum `TypeSignataire` : **`CLIENT`**, **`CONSEILLER`**, **`RESPONSABLE`** (et non `EMPRUNTEUR` ou `RESPONSABLE_HABILITE`).
   - Enchaîner : `GET /signatures` → `POST /signatures/otp?signataire=...` (récupérer `codeOtpTest` en mode démo) → `POST /signatures/valider` → une fois les 3 statuts à `SIGNE`, activer le bouton `POST /mise-en-place`.
