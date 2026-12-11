# Support de Présentation (10 min) — Prosit n°1
## JobBoard : un monolithe face au multi-terminal

> **Format** : 11 slides · Durée totale : **10 minutes** (réparties en binôme : Intervenant A = 5 min, Intervenant B = 5 min).

---

### Slide 1 — Titre & Contexte *(0:00 – 0:45 | Intervenant A)*
- **Module AWD — Prosit n°1 (ESPRIT 2026–2027)**
- **TalentConnect / JobBoard** : plateforme de recrutement en ligne sous **Symfony 6.4** (MVC, Doctrine, Twig, 1 base unique, 1 déploiement).
- **Défi** : passer d'un accès uniquement navigateur Web à un écosystème **multi-terminal** (mobile candidats sous 6 mois + desktop cabinets de recrutement).
- **Mission** : audit statique du code source (sans exécution) et proposition d'architecture cible argumentée.

---

### Slide 2 — Problématique & Attentes des acteurs *(0:45 – 1:45 | Intervenant A)*
- **Problématique** : *Comment faire évoluer le monolithe Symfony 6.4 JobBoard vers une architecture distribuée multi-terminal, scalable et maintenable, sans réécriture complète à l'aveugle ?*
- **Attentes clés** :
  - **Leïla (Produit)** : Mobile sous 6 mois, desktop recruteurs, démarche maîtrisée.
  - **Karim (Dev)** : Découpler écran et logique, stopper les régressions transversales.
  - **Inès (Mobile)** : Exposer des API JSON et remplacer la session navigateur.
  - **Sami (Infra)** : Livrer sans couper le site et isoler la charge de recherche.

---

### Slide 3 — Démarche d'audit & Hypothèses *(1:45 – 2:30 | Intervenant A)*
- **Démarche statique en 5 étapes** : Config/Sécurité → Entités → Contrôleurs/Services → Vues Twig → Architecture cible.
- **Bilan des hypothèses** :
  - **H1** (UI et logique collées) → **Validée**
  - **H2** (Base partagée et entités inter-dépendantes) → **Validée**
  - **H3** (Zéro API, auth par session/CSRF) → **Validée**
  - **H4** (Déploiement unique & recherche bloquante) → **Validée**
  - **H5** (Bug e-mail bloquant la publication) → **Nuancée** *(pas d'envoi d'e-mail dans le code statique actuel, mais couplage synchrone confirmé)*.

---

### Slide 4 — Cartographie fonctionnelle de JobBoard *(2:30 – 3:30 | Intervenant A)*
- **4 Acteurs vérifiés dans `security.yaml` & `AppFixtures`** :
  1. **Visiteur public** : recherche & consultation d'offres (`HomeController`), login (`SecurityController`).
  2. **Candidat (`ROLE_CANDIDATE`)** : candidature avec lettre (`CandidateController::apply`), suivi de statuts (`CandidateController::applications`).
  3. **Entreprise (`ROLE_COMPANY`)** : liste d'offres (`CompanyController::jobs`), création brouillon/publiée (`CompanyController::new`).
  4. **Admin (`ROLE_ADMIN`)** : compteurs globaux (`AdminController::index`).
- **Lacunes fonctionnelles identifiées** : pas d'inscription, pas d'upload réel de CV (`public/uploads/` vide), pas de gestion recruteur des statuts (`Application::STATUSES` défini mais non exposé).

---

### Slide 5 — Architecture actuelle : Monolithe MVC *(3:30 – 4:30 | Intervenant A)*
- **Point d'entrée unique** : `public/index.php` → `App\Kernel` → Firewall `main` (`form_login` + session + CSRF) → Contrôleurs → `ApplicationManager` / `EntityManagerInterface` → SQLite/MySQL unique.
- **Schéma relationnel centralisé** (`src/Entity/*`) : `User` ↔ `Candidate` / `Company` → `Job` ↔ `Skill` / `Application`.
- **Aucune dépendance API/Async** dans `composer.json` (pas d'API Platform, pas de JWT, pas de Messenger).

---

### Slide 6 — Constats de couplage (1/2) : UI ↔ Logique ↔ Données *(4:30 – 5:45 | Intervenant B)*
- **Contrôleurs tout-en-un** : `CompanyController::new()` et `CandidateController::apply()` mélangent CSRF, lecture `$r->request`, hydration manuelle, `EntityManager::flush()`, `addFlash()` et `render()`/`redirectToRoute()`.
- **Requêtes N+1 depuis Twig** :
  - `templates/home/index.html.twig` appelle `{{ job.company.name }}` sans jointure dans `JobRepository::findPublished()`.
  - `templates/company/jobs.html.twig` appelle `{{ job.applications|length }}`.
- **Couplage transversal Admin** : `AdminController::index()` compte directement les 4 tables (`Candidate`, `Company`, `Job`, `Application`) via `EntityManagerInterface`.

---

### Slide 7 — Constats de couplage (2/2) : Session, Synchrone & Recherche *(5:45 – 7:00 | Intervenant B)*
- **Verrou Session/CSRF** : `config/packages/security.yaml` impose `form_login` + `enable_csrf: true` + `framework.session: true` → inutilisable par Android/Desktop.
- **Couplage synchrone** : `ApplicationManager::apply()` opère en mémoire sur les entités `Candidate` et `Job` dans une transaction locale unique.
- **Goulet de recherche** : `JobRepository::findPublished()` exécute `LOWER(j.title) LIKE :q OR LOWER(j.description) LIKE :q` (`%...%`), sans pagination ni cache → sature CPU et DB partagée.
- **Dette technique** : `HomeController::show()` ne vérifie pas `isPublished()` ; `HomeControllerTest.php` est l'unique test du projet.

---

### Slide 8 — Synthèse des limites face aux besoins *(7:00 – 7:45 | Intervenant B)*
- **Maintenabilité** : code entremêlé, 1 seul test, peur de casser un module voisin.
- **Évolutivité** : impossible de scaler la recherche sans répliquer tout le monolithe ; `public/uploads/` local.
- **Déploiement** : arrêt global à chaque mise en production, aucun Docker/CI.
- **Multi-terminal** : zéro endpoint JSON/OpenAPI, zéro auth stateless.

---

### Slide 9 — Stratégie d'évolution (Éviter le Big Bang) *(7:45 – 8:30 | Intervenant B)*
- **Approche *Strangler Fig* en 2 phases** (réponse à Leïla et à la contrainte des 6 mois) :
  - **Phase 1 (0–3 mois)** : découplage interne (DTO + Services), façade **API REST JSON** + **JWT**, moteur de recherche dédié (Meilisearch/Elasticsearch), stockage S3 pour les CV.
  - **Phase 2 (3–6+ mois)** : extraction progressive des services autonomes (*Jobs & Search*, *Applications*, *Profiles*, *Notifications async*, *Admin CQRS*) avec **Database-per-service**.

---

### Slide 10 — Architecture cible distribuée *(8:30 – 9:30 | Intervenant B)*
- **Clients découplés** : Web SPA + Mobile Candidats + Desktop Recruteurs.
- **API Gateway** : routage unifié, TLS, CORS, Rate Limiting.
- **Auth Stateless (OAuth2 / JWT)** : remplace la session PHP pour tous les terminaux.
- **Services autonomes & bases dédiées** : *Jobs & Search* (+ index), *Applications*, *Profiles* (+ S3), *Admin* (vue lecture).
- **Message Broker (RabbitMQ / Kafka)** : notifications e-mail/push et mises à jour d'index asynchrones.

---

### Slide 11 — Conclusion & Alignement besoins *(9:30 – 10:00 | Intervenant A & B)*
- **Leïla** : Mobile livrable en 6 mois via contrats OpenAPI dès la Phase 1, sans réécriture aveugle.
- **Karim** : Domaines isolés, événements asynchrones → zéro blocage inter-modules.
- **Inès** : API REST/JSON + Bearer JWT stateless prête pour mobile et desktop.
- **Sami** : Recherche indexée isolée, déploiements indépendants sans coupure.
