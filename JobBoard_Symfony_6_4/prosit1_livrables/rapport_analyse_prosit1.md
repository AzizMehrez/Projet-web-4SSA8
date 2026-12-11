# Rapport d'Analyse Architecturale — Prosit n°1
## JobBoard : un monolithe face au multi-terminal

| Champ | Détail |
|---|---|
| **Établissement** | ESPRIT — Honoris United Universities |
| **Module** | AWD — Applications Web Distribuées (2026–2027) |
| **Entreprise / Contexte** | TalentConnect — Plateforme **JobBoard** (Symfony 6.4) |
| **Nature du travail** | Audit statique d'architecture (sans exécution ni implémentation) |

---

## 1. Cadre de l'étude (Séance Aller)

### 1.1 Définition des mots-clés

| Mot-clé | Définition concise dans le contexte du prosit |
|---|---|
| **Application monolithique** | Système logiciel conçu, compilé et déployé comme une seule unité exécutable regroupant présentation, logique métier et accès aux données dans un même processus. |
| **Patron MVC** | Modèle architectural (*Model-View-Controller*) séparant les données métier (Modèle), l'interface utilisateur (Vue) et le routage des requêtes (Contrôleur). |
| **Symfony, Doctrine, Twig** | Respectivement : framework PHP structurant la couche Web/DI, ORM mappant les entités PHP vers le schéma relationnel SQL, et moteur de gabarits générant du HTML côté serveur (SSR). |
| **Couplage fort** | Degré élevé d'interdépendance entre composants : la modification d'un module oblige à modifier ou redéployer d'autres modules qui connaissent ses détails internes. |
| **Code « spaghetti »** | Code à structure peu modulaire, aux responsabilités entremêlées et aux dépendances transversales (*Big Ball of Mud* de Foote & Yoder), difficile à lire, tester et faire évoluer sans régression. |
| **Séparation des responsabilités** | Principe (*Separation of Concerns*) consistant à isoler chaque préoccupation (UI, contrat d'API, règles métier, persistance, sécurité) dans des couches ou modules distincts. |
| **Acteur, processus métier** | Un *acteur* est un rôle interagissant avec le système (Candidat, Entreprise, Admin) ; un *processus métier* est un enchaînement d'activités créant de la valeur (ex. publier une offre, postuler). |
| **Multi-terminal** | Capacité d'une plateforme à servir simultanément des clients hétérogènes : navigateur Web, application mobile (Android/iOS) et client desktop. |
| **API, service Web** | Interface de programmation exposant des opérations et données structurées (ex. REST/JSON sur HTTP) indépendamment de toute interface graphique. |
| **Authentification par session** | Mécanisme *stateful* reposant sur un identifiant de session stocké côté serveur et transmis via cookie navigateur, couplé à des jetons CSRF pour les formulaires HTML. |
| **Scalabilité** | Aptitude d'un système à absorber une montée en charge (trafic, volume de données) en augmentant ses ressources, idéalement de manière ciblée par composant. |
| **Déploiement** | Processus de mise en production d'une version logicielle ; dans un monolithe, il impose le redémarrage/arrêt global de toute l'application. |
| **Maintenabilité** | Facilité avec laquelle on peut corriger un défaut, comprendre le code et le modifier sans introduire de régressions ailleurs. |
| **Dette technique** | Coût implicite des raccourcis de conception initiaux (couplage, absence de tests, validation minimale) qui ralentit chaque évolution future. |
| **Architecture distribuée** | Architecture composée de services autonomes déployés indépendamment (souvent avec leur propre base), communiquant par réseau (API synchrones et/ou messagerie asynchrone). |

### 1.2 Problématique

> **Comment faire évoluer l'application monolithique Symfony 6.4 *JobBoard* — actuellement centrée sur un rendu HTML serveur (Twig), une base relationnelle partagée et une authentification par session — vers une architecture distribuée capable de supporter de nouveaux terminaux (mobile et desktop) dans un délai contraint (6 mois), tout en garantissant l'indépendance des déploiements, la scalabilité ciblée et la maintenabilité, sans recourir à une réécriture complète à l'aveugle ?**

### 1.3 Contraintes et attentes des acteurs du scénario

| Acteur | Rôle | Constats / Douleurs exprimées | Attentes & Contraintes |
|---|---|---|---|
| **Leïla** | Directrice produit | Candidats majoritairement sur smartphone ; cabinets clients submergés sur navigateur. | Appli mobile candidats sous **6 mois** ; appli desktop recruteurs ; **pas de réécriture complète à l'aveugle** ; cartographier l'existant avant décision. |
| **Karim** | Développeur historique | Écran et logique collés ; toute retouche dans un module risque de casser un autre domaine. | Découpler présentation et logique métier ; isoler les modules pour éviter les régressions transversales. |
| **Inès** | Développeuse mobile | Aucun endpoint API exploitable ; connexion liée aux sessions navigateur. | Disposer d'une **API** (JSON) et d'une authentification **stateless** utilisables depuis Android/iOS et desktop. |
| **Sami** | Resp. infrastructure | Chaque livraison arrête toute la plateforme ; la recherche d'offres sature le serveur et ralentit l'espace recruteur. | Déploiements indépendants et sans coupure ; isolation et scalabilité du module de recherche. |

### 1.4 Hypothèses initiales et statut après analyse statique

| ID | Hypothèse formulée en séance aller | Statut après audit du code | Justification factuelle (éléments du code) |
|---|---|---|---|
| **H1** | La logique métier et l'affichage HTML sont fortement couplés dans les contrôleurs et les templates Twig. | **Validée** | `CandidateController::apply`, `CompanyController::new` gèrent CSRF, lecture `Request`, persistance Doctrine, `addFlash` et `render()`/redirections. Les templates accèdent directement aux relations ORM. |
| **H2** | Toutes les données résident dans une base unique avec des entités Doctrine fortement reliées entre domaines. | **Validée** | Un seul `DATABASE_URL` (`.env`) et 6 entités interconnectées dans `src/Entity/` (`User`, `Candidate`, `Company`, `Job`, `Application`, `Skill`) avec cascades et jointures inter-domaines. |
| **H3** | Aucune API n'est exposée et la sécurité repose exclusivement sur des sessions navigateur incompatibles avec le mobile/desktop. | **Validée** | `config/routes.yaml` ne charge que des contrôleurs Twig ; `config/packages/security.yaml` définit un seul firewall `form_login` + `enable_csrf: true` ; aucun bundle API/JWT dans `composer.json`. |
| **H4** | L'architecture impose un déploiement unique et la recherche d'offres crée un goulet d'étranglement partagé. | **Validée** | Un seul `App\Kernel` (`public/index.php`) ; `JobRepository::findPublished()` exécute un `LIKE '%...%'` non paginé sur `description` (`TEXT`) dans la base partagée. |
| **H5** | Des dépendances synchrones directes (comme l'envoi d'e-mails lors d'une candidature) peuvent bloquer d'autres modules comme la publication d'offres. | **Nuancée / Partiellement validée** | **Fait exact** : aucun envoi d'e-mail (`symfony/mailer`) n'est encore implémenté dans le dépôt statique fourni. **Validation structurelle** : `ApplicationManager::apply()` est purement synchrone et le monolithe partage un seul processus/déploiement avec 1 seul test automatisé (`HomeControllerTest`), confirmant qu'un défaut dans un module paralyse toute la plateforme. |

### 1.5 Plan d'action et répartition du travail (Binôme)

1. **Étape 1 — Inventaire technique & sécurité** *(Membre A)* : analyse de `composer.json`, `.env`, `config/bundles.php`, `config/packages/*`, `config/routes.yaml`.
2. **Étape 2 — Cartographie fonctionnelle & modèle de données** *(Membre B)* : recensement des acteurs, entités (`src/Entity/*`) et fixtures (`AppFixtures`).
3. **Étape 3 — Audit du couplage dans le code** *(Membre A & B)* : lecture statique des contrôleurs (`src/Controller/*`), services (`src/Service/*`), dépôts (`src/Repository/*`) et vues (`templates/*`).
4. **Étape 4 — Diagnostic des limites** *(Membre A)* : évaluation sur les 4 axes (maintenabilité, évolutivité, déploiement, multi-terminal).
5. **Étape 5 — Conception de l'architecture cible & livrables** *(Membre B, revue croisée)* : schémas, justification des choix, rédaction du rapport et du support oral.

---

## 2. Cartographie fonctionnelle de JobBoard

### 2.1 Acteurs et périmètre fonctionnel vérifié dans le code

L'analyse de `config/packages/security.yaml`, `src/DataFixtures/AppFixtures.php` et `src/Controller/*` identifie **4 acteurs** :

| Acteur | Rôle / Entité associée | Fonctionnalités effectivement implémentées | Lacunes / Fonctions inachevées repérées |
|---|---|---|---|
| **Visiteur public** | Anonyme | Consulter les offres publiées et rechercher par mot-clé (`HomeController::index`, `/`) ; voir le détail d'une offre (`HomeController::show`, `/jobs/{id}`) ; se connecter (`SecurityController::login`, `/login`). | Aucune inscription publique (`/register`) ni réinitialisation de mot de passe ; `show()` n'interdit pas l'accès par URL à une offre en brouillon (`published=false`). |
| **Candidat** | `ROLE_CANDIDATE` (`User` ↔ `Candidate`) | Postuler à une offre publiée avec lettre de motivation (`CandidateController::apply`, `/candidate/jobs/{id}/apply`) ; consulter ses candidatures et leur statut (`CandidateController::applications`, `/candidate/applications`). | Profil (`headline`, `summary`), compétences (`Skill`) et `cvPath` existent en base (`Candidate.php`) mais aucun contrôleur d'édition ni d'upload de CV n'est implémenté (`public/uploads/.gitkeep` est vide). |
| **Entreprise / Recruteur** | `ROLE_COMPANY` (`User` ↔ `Company`) | Lister ses offres avec compteur de candidatures (`CompanyController::jobs`, `/company/jobs`) ; créer une offre en brouillon ou publiée (`CompanyController::new`, `/company/jobs/new`). | Aucune route pour consulter le détail des candidatures reçues ni faire évoluer leur statut (`Application::STATUSES` : `SUBMITTED`, `UNDER_REVIEW`, `INTERVIEW`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`). |
| **Administrateur** | `ROLE_ADMIN` (hérite de `ROLE_COMPANY` et `ROLE_CANDIDATE`) | Accéder au tableau de bord global des statistiques (`AdminController::index`, `/admin`) : totaux candidats, entreprises, offres et candidatures. | Aucune modération d'offres, gestion d'utilisateurs ou journal d'audit. |

### 2.2 Principaux processus métiers

1. **Processus Recherche & Consultation d'offres (Public)** :
   `GET /?q=...` → `HomeController::index()` → `JobRepository::findPublished($q)` → filtre `published = true` et `LIKE` sur titre/description → rendu HTML `home/index.html.twig`.
2. **Processus Publication d'offre (Entreprise)** :
   Authentification `ROLE_COMPANY` → `GET/POST /company/jobs/new` → `CompanyController::new()` résout `Company` via `User` → vérifie le jeton CSRF `'new-job'` → hydrate `Job` (`title`, `description`, `contractType`, `location`, `remote`, `published`) → `EntityManager::persist()` + `flush()` → redirection vers `company_jobs`.
3. **Processus Soumission de candidature (Candidat)** :
   Authentification `ROLE_CANDIDATE` → `GET/POST /candidate/jobs/{id}/apply` → `CandidateController::apply()` vérifie CSRF `'apply'.$job->getId()` → résout `Candidate` via `User` → appelle `ApplicationManager::apply($candidate, $job, $letter)` qui vérifie `isPublished()` et l'absence de doublon `(candidate, job)` → `persist()` + `flush()` → message flash + redirection vers `candidate_applications`.

---

## 3. Représentation de l'architecture actuelle

### 3.1 Architecture technique et logique (Monolithe MVC)

`JobBoard` repose sur PHP ≥ 8.2 et Symfony 6.4 (`composer.json`). Tout le trafic passe par un point d'entrée unique (`public/index.php` → `src/Kernel.php`), un conteneur de services unique (`config/services.yaml` avec autowiring global sur `App\`), un moteur de rendu serveur Twig (`templates/`), et une base unique configurée dans `.env` (`sqlite:///%kernel.project_dir%/var/jobboard.db`, ou MySQL).

```mermaid
flowchart TB
    Client["Navigateur Web uniquement"] -->|HTTP + Cookie Session + Form/CSRF| Front["public/index.php -> App\\Kernel (Processus PHP unique)"]

    subgraph Monolith["Monolithe Symfony 6.4 (Unité de déploiement unique)"]
        Sec["Security Firewall 'main'<br/>(form_login, session, role_hierarchy)"]
        Ctrl["Contrôleurs Web MVC<br/>Home | Security | Candidate | Company | Admin"]
        Twig["Vues Twig (SSR)<br/>templates/* + public/css/app.css"]
        Svc["Service Métier<br/>ApplicationManager"]
        ORM["Doctrine ORM & Repositories<br/>EntityManagerInterface"]

        Front --> Sec --> Ctrl
        Ctrl --> Twig
        Ctrl --> Svc
        Ctrl -->|Accès direct fréquent| ORM
        Svc --> ORM
        Twig -->|Lazy loading N+1| ORM
    end

    ORM -->|SQLite / MySQL| DB[("Base de données relationnelle unique<br/>app_user, candidate, company, job, skill, application")]
    Monolith -.->|Stockage local prévu| FS["public/uploads/ (Local FS)"]
```

### 3.2 Modèle de données partagé (Schéma relationnel centralisé)

Toutes les entités cohabitent dans le même schéma et s'appuient sur des clés étrangères et cascades inter-domaines :

```mermaid
erDiagram
    APP_USER ||--o| CANDIDATE : "user (OneToOne, CASCADE)"
    APP_USER ||--o| COMPANY : "owner (OneToOne, CASCADE)"
    COMPANY ||--o{ JOB : "jobs (OneToMany, orphanRemoval)"
    CANDIDATE ||--o{ APPLICATION : "applications (OneToMany)"
    JOB ||--o{ APPLICATION : "applications (OneToMany)"
    CANDIDATE }o--o{ SKILL : "skills (ManyToMany)"
    JOB }o--o{ SKILL : "skills (ManyToMany)"

    APP_USER {
        int id PK
        string email UK
        json roles
        string password
    }
    CANDIDATE {
        int id PK
        string headline
        string cvPath
    }
    COMPANY {
        int id PK
        string name
        string city
    }
    JOB {
        int id PK
        string title
        text description
        string contractType
        bool published
    }
    APPLICATION {
        int id PK
        text coverLetter
        string status
        datetime submittedAt
    }
```

---

## 4. Constats de couplage relevés dans le code

### Constat 1 — Couplage fort entre UI Web (HTTP/CSRF/Flash/Twig) et logique applicative

Dans `src/Controller/CandidateController.php` (méthode `apply`, ligne 3) et `src/Controller/CompanyController.php` (méthode `new`, ligne 3), le contrôleur concentre le protocole Web (jeton CSRF, lecture brute de `$r->request`, redirections, flash messages) et l'orchestration métier/persistance :

```php
// src/Controller/CompanyController.php (ligne 3, méthode new)
if ($r->isMethod('POST')) {
    if (!$this->isCsrfTokenValid('new-job', (string)$r->request->get('_token')))
        throw $this->createAccessDeniedException();
    $job->setTitle((string)$r->request->get('title'))
        ->setDescription((string)$r->request->get('description'))
        ->setContractType((string)$r->request->get('contractType', 'CDI'))
        ->setLocation($r->request->get('location'))
        ->setRemote($r->request->getBoolean('remote'))
        ->setPublished($r->request->getBoolean('published'));
    $em->persist($job);
    $em->flush();
    return $this->redirectToRoute('company_jobs');
}
return $this->render('company/new.html.twig', ['job' => $job]);
```
**Analyse** : Aucune couche DTO/FormType ni validation serveur (`ValidatorInterface`) n'isole la création d'offre. La réponse est nécessairement une redirection `302` ou une page HTML Twig. Un client mobile ou desktop ne peut pas réutiliser cette logique sans tout dupliquer.

### Constat 2 — Couplage des vues Twig au modèle Doctrine (requêtes N+1 déclenchées par l'affichage)

Les templates traversent directement les relations ORM chargées en *lazy loading* :
```twig
{# templates/home/index.html.twig (ligne 1) #}
{% for job in jobs %}
  <article>
    <h2><a href="{{ path('app_job_show', {id: job.id}) }}">{{ job.title }}</a></h2>
    <p>{{ job.company.name }} · {{ job.location ?: 'Location flexible' }}</p>
...
{# templates/company/jobs.html.twig (ligne 1) #}
{% for job in jobs %}
  <article>
    <h2>{{ job.title }}</h2>
    <b>{{ job.applications|length }} application(s)</b>
...
```
**Analyse** : `JobRepository::findPublished()` ne réalise aucune jointure sur `company`. Chaque itération dans `home/index.html.twig` déclenche une requête SQL supplémentaire pour charger `Company` (problème **N+1**). De même, `company/jobs.html.twig` charge la collection `applications` de chaque offre uniquement pour compter sa taille, ce qui dégrade les performances sous forte volumétrie.

### Constat 3 — Couplage transversal aux données et court-circuit des services via `EntityManagerInterface`

Les contrôleurs accèdent directement à l'`EntityManagerInterface` global pour interroger tous les domaines :
```php
// src/Controller/AdminController.php (ligne 3, méthode index)
return $this->render('admin/index.html.twig', [
    'counts' => [
        'candidates'   => $em->getRepository(Candidate::class)->count([]),
        'companies'    => $em->getRepository(Company::class)->count([]),
        'jobs'         => $em->getRepository(Job::class)->count([]),
        'applications' => $em->getRepository(Application::class)->count([]),
    ]
]);
```
**Analyse** : Le module Admin dépend directement des classes entités et des tables des quatre autres domaines (`Candidate`, `Company`, `Job`, `Application`). De plus, `CandidateController::candidate()` et `CompanyController::company()` utilisent `EntityManagerInterface` pour résoudre les profils depuis `App\Entity\User`, liant chaque domaine métier au modèle d'identité central.

### Constat 4 — Couplage métier synchrone en mémoire (`ApplicationManager`)

```php
// src/Service/ApplicationManager.php (ligne 3, méthode apply)
public function apply(Candidate $candidate, Job $job, ?string $letter): Application
{
    if (!$job->isPublished()) throw new \DomainException('The job is not open.');
    $existing = $this->em->getRepository(Application::class)
        ->findOneBy(['candidate' => $candidate, 'job' => $job]);
    if ($existing) throw new \DomainException('The candidate has already applied.');
    $a = (new Application())->setCandidate($candidate)->setJob($job)->setCoverLetter($letter);
    $this->em->persist($a);
    $this->em->flush();
    return $a;
}
```
**Analyse** : Ce service manipule directement les objets complets `Candidate` et `Job` issus de la même session Doctrine et exécute une transaction ACID locale synchrone. S'il faut notifier le recruteur par e-mail ou mettre à jour des statistiques lors d'une candidature, l'ajout synchrone dans `apply()` couple directement la disponibilité de la candidature à celle du serveur SMTP ou des autres modules — illustrant exactement le risque décrit par Karim.

### Constat 5 — Couplage à l'authentification par session navigateur

```yaml
# config/packages/security.yaml (lignes 7-19)
  firewalls:
    dev: { pattern: ^/(_(profiler|wdt)|css|images|js)/, security: false }
    main:
      lazy: true
      provider: app_user_provider
      form_login: { login_path: app_login, check_path: app_login, enable_csrf: true }
      logout: { path: app_logout, target: app_home }
  role_hierarchy:
    ROLE_ADMIN: [ROLE_COMPANY, ROLE_CANDIDATE]
```
Couplé à `framework: { csrf_protection: true, session: true }` (`config/packages/framework.yaml`), ce paramétrage impose un flux navigateur (cookie de session `PHPSESSID` + jeton CSRF généré dans `security/login.html.twig`). Aucun firewall `stateless: true` ni jeton JWT/OAuth2 n'existe pour les clients mobiles ou desktop.

### Constat 6 — Goulet d'étranglement de recherche et dette technique de sécurité/tests

```php
// src/Repository/JobRepository.php (ligne 4, méthode findPublished)
$qb = $this->createQueryBuilder('j')
    ->andWhere('j.published = :yes')->setParameter('yes', true)
    ->orderBy('j.createdAt', 'DESC');
if ($query !== '')
    $qb->andWhere('LOWER(j.title) LIKE :q OR LOWER(j.description) LIKE :q')
       ->setParameter('q', '%' . strtolower($query) . '%');
return $qb->getQuery()->getResult();
```
**Analyse** : Requête `LIKE '%...%'` insensible à la casse (empêchant l'usage d'un index B-Tree standard) sur un champ `TEXT` (`description`), **sans pagination** (`setMaxResults`) et **sans cache**. En période de campagne, cette requête sature la base unique et les workers PHP, ralentissant `CompanyController` et `AdminController`.
Par ailleurs, la dette technique inclut : l'absence de vérification de `$job->isPublished()` dans `HomeController::show()` (accès possible aux brouillons par ID), l'absence de validation de `Job::CONTRACTS` dans `CompanyController::new()`, et une couverture de tests réduite à un unique test basique (`tests/Controller/HomeControllerTest.php`).

---

## 5. Analyse des limites de l'architecture actuelle

| Axe d'analyse | Limites constatées dans l'existant | Impact face aux besoins de TalentConnect |
|---|---|---|
| **Maintenabilité** | Logique HTTP/CSRF/SQL/métier mêlée ; accès directs à `EntityManagerInterface` ; 1 seul test automatisé ; N+1 cachés dans Twig. | Peur du changement : chaque correction augmente le risque de régression transverse (plainte de Karim). Onboarding difficile pour les nouveaux développeurs. |
| **Évolutivité & Scalabilité** | Scalabilité uniquement globale (duplication de tout le monolithe) ; stockage local prévu dans `public/uploads/` ; recherche `LIKE` non paginée sur la base unique. | Lors des campagnes de recrutement, le pic de recherche candidat sature CPU et base de données, paralysant l'espace recruteur (plainte de Sami). |
| **Déploiement** | Unité de déploiement unique (`Kernel`), schéma relationnel partagé sans isolation de domaine, aucune configuration Docker/CI-CD. | Toute modification mineure oblige à tester, livrer et redémarrer toute la plateforme, générant des coupures de service (plainte de Sami). |
| **Ouverture multi-terminal** | Absence totale de routes JSON/REST (`config/routes.yaml`), pas de sérialisation/OpenAPI, authentification liée aux cookies de session et jetons CSRF. | Impossible pour Inès de connecter une application mobile Android/iOS ou une application desktop dans le délai de 6 mois sans refondre l'exposition des accès. |

---

## 6. Proposition d'architecture cible argumentée

### 6.1 Stratégie de transition : éviter le « Big Bang » (*Strangler Fig*)

Pour répondre à la consigne de Leïla (*« pas de réécriture complète à l'aveugle »*) et à l'échéance de **6 mois** pour le mobile :
1. **Phase 1 (Court terme, 0–3 mois) — Découplage interne & Façade API** :
   - Extraire la logique métier hors des contrôleurs vers des services/cas d'usage dédiés (avec DTO + `ValidatorInterface`).
   - Exposer une **API REST JSON** versionnée (`/api/v1/...`, contrat OpenAPI) avec authentification **stateless JWT / OAuth2** pour débloquer immédiatement les équipes mobile et desktop.
   - Déporter la recherche d'offres vers un index dédié (Meilisearch/Elasticsearch) et externaliser `public/uploads/` vers un stockage objet S3/MinIO.
2. **Phase 2 (Moyen terme, 3–6+ mois) — Extraction progressive vers une architecture distribuée** :
   - Extraire en priorité le service le plus sollicité (**Jobs & Search**) et les traitements bloquants (**Notifications asynchrones**), puis autonomiser **Applications**, **Profiles/Companies** et **Reporting Admin** avec leurs propres bases de données (*Database-per-service*).

### 6.2 Schéma de l'architecture cible distribuée

```mermaid
flowchart TB
    subgraph Clients["Couche Clients (Multi-terminal)"]
        Web["Application Web (SPA Angular/React)"]
        Mob["Application Mobile Candidats (Android / iOS)"]
        Desk["Application Desktop Recruteurs (Electron / Tauri)"]
    end

    Web & Mob & Desk -->|HTTPS / REST JSON + Bearer JWT| GW["API Gateway / Reverse Proxy<br/>(Routage, TLS, CORS, Rate Limiting)"]

    subgraph Services["Architecture Distribuée (Services Métiers Autonomes)"]
        Auth["Service Auth / IAM<br/>(OAuth2 / OIDC / JWT)"]
        Jobs["Service Offres & Recherche<br/>(Publication, Catalogue)"]
        Apps["Service Candidatures<br/>(Dépôt, Anti-doublon, Workflow)"]
        Prof["Service Profils & Entreprises<br/>(Candidats, Compétences, Entreprises)"]
        Notif["Service Notifications<br/>(E-mails, Push mobile)"]
        Admin["Service Admin / Analytics<br/>(Agrégats en lecture CQRS)"]
    end

    GW --> Auth
    GW --> Jobs
    GW --> Apps
    GW --> Prof
    GW --> Admin

    Jobs --> SearchIdx[("Moteur de recherche<br/>Elasticsearch / Meilisearch")]
    Jobs --> DbJobs[("DB Offres")]
    Apps --> DbApps[("DB Candidatures")]
    Prof --> DbProf[("DB Profils")]
    Prof --> S3[("Object Storage S3/MinIO<br/>(CVs & pièces jointes)")]
    Admin --> DbRead[("DB Reporting")]

    Jobs & Apps -->|Événements : JobPublished, ApplicationSubmitted| MQ[["Message Broker<br/>(RabbitMQ / Kafka / Symfony Messenger)"]]
    MQ --> Notif
    MQ --> Admin
    MQ --> SearchIdx
```

### 6.3 Justification des choix architecturaux au regard des besoins

| Composant cible | Besoin du scénario couvert | Justification architecturale |
|---|---|---|
| **API Gateway + Contrats REST/JSON (OpenAPI)** | **Leïla & Inès** : appli mobile sous 6 mois + appli desktop. | Découple totalement l'interface de la logique métier ; fournit un point d'entrée unique unifié pour Web, mobile et desktop, permettant le développement parallèle des clients. |
| **Service Auth Stateless (OAuth2 / JWT)** | **Inès** : connexion indépendante de la session navigateur. | Supprime l'état de session PHP et les jetons CSRF sur les API ; un même mécanisme sécurisé par jetons Bearer (avec *Refresh Token* et scopes/rôles) sert mobile, desktop et SPA. |
| **Service Offres + Moteur de recherche dédié** | **Sami** : pics de recherche qui ralentissent l'espace recruteur. | Isole la charge de lecture/recherche du reste du système ; remplace le `LIKE '%...%'` SQL par une recherche indexée ultra-rapide et scalable horizontalement indépendamment des recruteurs. |
| **Communication asynchrone via Message Broker** | **Karim** : une correction sur les e-mails ne doit plus bloquer les offres. | Remplace les appels synchrones par des événements métier (`ApplicationSubmitted`, `JobPublished`). Si le service e-mail/notification tombe ou est redéployé, la publication d'offres et les candidatures continuent sans erreur. |
| **Database-per-service & Object Storage (S3)** | **Karim & Sami** : isolation des domaines et scalabilité horizontale. | Élimine le couplage par schéma SQL partagé (fin des jointures transversales et des déploiements coordonnés) ; S3 remplace `public/uploads/` pour permettre la réplication *stateless* des instances. |
| **Conteneurisation (Docker) & CI/CD par service** | **Sami** : livraisons fréquentes sans arrêt global de la plateforme. | Chaque service possède son propre cycle de vie, sa batterie de tests et se déploie en *Rolling Update* (zéro downtime). |
