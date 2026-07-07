# AuraBooking

<p align="center">
  <img src="frontend/public/logo-light.png" alt="AuraBooking" width="280">
</p>

<p align="center">
  <strong>Πλατφόρμα αναζήτησης εκδηλώσεων και κρατήσεων</strong><br>
  Event discovery, ticket booking and personalized recommendations.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/frontend-React%20%2B%20Vite-61DAFB?style=flat-square" alt="React and Vite">
  <img src="https://img.shields.io/badge/backend-FastAPI-009688?style=flat-square" alt="FastAPI">
  <img src="https://img.shields.io/badge/database-MySQL-4479A1?style=flat-square" alt="MySQL">
  <img src="https://img.shields.io/badge/recommendations-Biased%20MF-C9822B?style=flat-square" alt="Biased Matrix Factorization">
</p>

## Ομάδα 40

- [**Βάιος Παναγιώτου**](https://github.com/Vaios-Panagiotou)
- [**Ιωάννης Γρυπιώτης**](https://github.com/Wannabesocial)

<p align="center">
  <a href="#%CE%B3%CF%81%CE%AE%CE%B3%CE%BF%CF%81%CE%B7-%CF%80%CE%B5%CF%81%CE%B9%CE%AE%CE%B3%CE%B7%CF%83%CE%B7">Ελληνικά</a>
  &nbsp;·&nbsp;
  <a href="#english">English</a>
  &nbsp;·&nbsp;
  <a href="#%CE%B5%CE%B3%CE%BA%CE%B1%CF%84%CE%AC%CF%83%CF%84%CE%B1%CF%83%CE%B7-%CE%BA%CE%B1%CE%B9-%CE%B5%CE%BA%CE%BA%CE%AF%CE%BD%CE%B7%CF%83%CE%B7">Quick start</a>
</p>

## Γρήγορη περιήγηση

| | | |
|---|---|---|
| [Λειτουργίες](#%CE%B2%CE%B1%CF%83%CE%B9%CE%BA%CE%AD%CF%82-%CE%BB%CE%B5%CE%B9%CF%84%CE%BF%CF%85%CF%81%CE%B3%CE%AF%CE%B5%CF%82) | [Εγκατάσταση](#%CE%B5%CE%B3%CE%BA%CE%B1%CF%84%CE%AC%CF%83%CF%84%CE%B1%CF%83%CE%B7-%CE%BA%CE%B1%CE%B9-%CE%B5%CE%BA%CE%BA%CE%AF%CE%BD%CE%B7%CF%83%CE%B7) | [Τεχνολογίες](#%CF%84%CE%B5%CF%87%CE%BD%CE%BF%CE%BB%CE%BF%CE%B3%CE%AF%CE%B5%CF%82) |
| [Recommendation model](#recommendation-model) | [Δομή project](#%CE%B4%CE%BF%CE%BC%CE%AE-project) | [English](#english) |

## Περιγραφή

Το **AuraBooking** είναι μια διαδικτυακή πλατφόρμα για αναζήτηση εκδηλώσεων, προβολή εισιτηρίων, κρατήσεις και διαχείριση events. Οι participants μπορούν να αναζητούν και να επισκέπτονται events, να κάνουν κρατήσεις, να βλέπουν το ιστορικό τους και να λαμβάνουν προσωποποιημένες προτάσεις. Οι organizers μπορούν να δημιουργούν και να διαχειρίζονται τις εκδηλώσεις τους, ενώ οι administrators διαχειρίζονται χρήστες, categories, events και exports.

Το README αποτελεί τη σύντομη είσοδο στο project. Για όποιον θέλει να δει την υλοποίηση σε βάθος, η εγκατάσταση, η δομή του κώδικα και οι σχεδιαστικές αποφάσεις εξηγούνται στην πλήρη τεκμηρίωση.

## Με μια ματιά

| Για να... | Πήγαινε εδώ |
|---|---|
| δεις την εφαρμογή | `https://localhost:3000` |
| δεις το API documentation | `https://localhost:8000/docs` |
| βρεις το pretrained model | `backend/app/ml/artifacts/bmf_model.pkl` |
| αλλάξεις local configuration | `backend/.env` |
| διαβάσεις την πλήρη τεκμηρίωση | [AuraBooking Complete Documentation](1115202100133_1115202100028_ΤΕΔΙ.pdf) |

<details>
<summary><strong>Ποια διαδρομή να ακολουθήσω;</strong></summary>

| Χρειάζεσαι... | Ακολούθησε... |
|---|---|
| την πλήρη εφαρμογή | εγκατάσταση dependencies, αρχικοποίηση βάσης, backend και frontend |
| νέο recommendation model | πρόσθεσε το dataset και εκτέλεσε το training command |
| αλλαγές στο UI | εκκίνησε μόνο το frontend με `npm run dev` |
| έλεγχο πριν από commit | frontend build, Python compile και backend unit tests |

</details>

## Προεπισκόπηση

| Dark mode | Light mode |
|---|---|
| ![AuraBooking dark mode](docs/screenshots/darkmode.png) | ![AuraBooking light mode](docs/screenshots/whitemode.png) |

Οι εικόνες δείχνουν την αρχική σελίδα σε dark και light mode, με αναζήτηση εκδηλώσεων, βασική πλοήγηση και προτεινόμενα events.


## Βασικές λειτουργίες

- Αναζήτηση και προβολή δημοσιευμένων εκδηλώσεων
- Categories, event types, tickets, bookings και media
- Ξεχωριστά dashboards για participants, organizers και administrators
- Δημιουργία, επεξεργασία και δημοσίευση events από organizers
- Έγκριση και απόρριψη χρηστών από administrators
- Διαχείριση categories και εποπτεία events
- Export event δεδομένων σε JSON και XML
- HTTPS backend για local development
- Recommendations με Biased Matrix Factorization, visits, bookings και category matching
- Αναζήτηση τοποθεσίας με OpenStreetMap, Nominatim και Photon

Το ήδη εκπαιδευμένο recommendation model βρίσκεται στο `backend/app/ml/artifacts/bmf_model.pkl`. Το backend το φορτώνει όταν ζητούνται recommendations και το προσαρμόζει με τα bookings και visits του AuraBooking.

## Τεχνολογίες

- **Backend:** FastAPI, SQLAlchemy, MySQL, Uvicorn
- **Frontend:** React, Vite, Axios, React Router
- **Authentication:** JWT και role-based access control
- **Αποθήκευση:** MySQL database και local media uploads

## Εγκατάσταση και εκκίνηση

Η MySQL πρέπει να εκτελείται πριν ξεκινήσει η εφαρμογή:

```bash
sudo systemctl start mysql
```

Από τον βασικό φάκελο του project εγκαθίστανται οι εξαρτήσεις και αρχικοποιείται η βάση κατά την πρώτη εγκατάσταση:

```bash
cd AuraBooking
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
backend/.venv/bin/python db/init_db.py
```

Πριν από το `init_db.py`, δημιούργησε στη MySQL τον χρήστη και τη βάση που δηλώνονται στο `DATABASE_URL`, ή βάλε στο `backend/.env` τα στοιχεία μιας υπάρχουσας βάσης. Το `init_db.py` διαγράφει και ξαναδημιουργεί τη βάση, επομένως χρησιμοποιείται μόνο για αρχική εγκατάσταση ή σκόπιμο reset.

Το `db/init_db.py` δημιουργεί και γεμίζει τη βάση με αρχικά δεδομένα. Επειδή επαναφέρει τα δεδομένα της βάσης, δεν πρέπει να εκτελείται σε κάθε εκκίνηση της εφαρμογής.

Σε ένα terminal εκκινείται το HTTPS backend:

```bash
cd AuraBooking/backend
.venv/bin/python run_https.py
```

Σε δεύτερο terminal εκκινείται το frontend:

```bash
cd AuraBooking/frontend
npm install
npm run dev
```

Τα αρχεία και τα dependencies που δημιουργούνται από την εγκατάσταση του React/npm, όπως ο φάκελος `node_modules`, δεν περιλαμβάνονται στο repository. Εγκαθίστανται στον υπολογιστή του χρήστη με τις παραπάνω εντολές, αρχικά με `cd frontend` και στη συνέχεια με `npm install`.

Το `run_https.py` δημιουργεί αυτόματα development-only certificates στο `backend/certs/` την πρώτη φορά που εκτελείται. Δεν περιλαμβάνονται στο repository, επειδή το private key είναι local credential. Ο browser μπορεί να εμφανίσει προειδοποίηση certificate, επειδή πρόκειται για self-signed certificates που χρησιμοποιούνται μόνο για local development.

Οι ρυθμίσεις του backend δίνονται μέσω environment variables. Για τοπική ανάπτυξη μπορείς να αντιγράψεις το `backend/.env.example` σε `backend/.env` και να αλλάξεις τα values. Το `DATABASE_URL` πρέπει να δείχνει στη MySQL βάση που χρησιμοποιεί το `db/init_db.py`, ενώ τα JWT, HMAC και AES keys πρέπει να είναι διαφορετικά και ισχυρά σε κάθε πραγματική εγκατάσταση.

## Δομή project

```text
backend/          FastAPI εφαρμογή, API routes, database logic, ML model και uploads
frontend/         React εφαρμογή και περιβάλλον χρήστη
db/               Αρχικοποίηση και αρχικά δεδομένα βάσης
AuraBooking_doc/  Πλήρης τεκμηρίωση του project
```

Η πλήρης τεκμηρίωση περιγράφει αναλυτικά την αρχιτεκτονική, το API, τη βάση δεδομένων, το frontend, το recommendation system, την εγκατάσταση και τις σχεδιαστικές αποφάσεις: [AuraBooking Complete Documentation](1115202100133_1115202100028_ΤΕΔΙ.pdf).

Για να γίνει νέο training του recommendation model με το dataset που δόθηκε για την εργασία, πρέπει να συμπεριληφθούν τα δεδομένα στον φάκελο `dataset/rel_event_csvs/`. Εκεί πρέπει να υπάρχουν τα αρχεία `event_interest.csv` και `event_attendees.csv` και, όπου χρειάζονται για την πλήρη αναπαραγωγή του dataset, τα υπόλοιπα σχετικά CSV αρχεία. Το training εκτελείται από το `backend/app/ml/train_recommender.py` και δημιουργεί νέο artifact στο `backend/app/ml/artifacts/bmf_model.pkl`. Για την κανονική εκτέλεση της εφαρμογής δεν απαιτείται ο φάκελος `dataset`, επειδή το ήδη εκπαιδευμένο `bmf_model.pkl` περιλαμβάνεται στο project.

## Έλεγχοι ανάπτυξης

```bash
cd frontend
npm run build

cd ../
backend/.venv/bin/python -m compileall backend/app
cd backend
PYTHONPATH=. .venv/bin/python -m unittest discover -s tests -v
```

<details>
<summary><strong>Αντιμετώπιση συνηθισμένων προβλημάτων</strong></summary>

**Access denied στη MySQL**
Έλεγξε ότι η MySQL εκτελείται και ότι το `DATABASE_URL` στο `backend/.env` έχει σωστό user, password, host και database. Μην εκτελείς το `init_db.py` αν δεν θέλεις να γίνει reset της βάσης.

**Προειδοποίηση certificate**
Τα local certificates είναι self-signed και δημιουργούνται από το `run_https.py`. Η προειδοποίηση είναι αναμενόμενη σε development και τα certificates δεν πρέπει να χρησιμοποιηθούν σε production.

**Το frontend δεν φορτώνει το API**
Εκκίνησε πρώτα το HTTPS backend και μετά επανεκκίνησε το Vite. Το development proxy προωθεί τα `/api` requests στο `https://127.0.0.1:8000`.

**Οι recommendations δείχνουν popularity fallback**
Έλεγξε ότι υπάρχει το `backend/app/ml/artifacts/bmf_model.pkl`. Το dataset χρειάζεται μόνο για νέο training.

</details>

<p align="right"><a href="#aurabooking">↑ Επιστροφή στην κορυφή</a></p>

## English

### Overview

**AuraBooking** is a web platform for discovering events, viewing ticket options, making bookings and receiving personalized recommendations. Participants can browse events, visit event pages, book tickets and view their booking history. Organizers can create and manage events, while administrators manage users, categories, events and exports.

The README is a short entry point to the project. The complete documentation covers the installation, source structure and design decisions for anyone who wants to inspect the implementation in detail.

### At a glance

| To... | Open... |
|---|---|
| use the application | `https://localhost:3000` |
| open the API documentation | `https://localhost:8000/docs` |
| find the pretrained model | `backend/app/ml/artifacts/bmf_model.pkl` |
| change local configuration | `backend/.env` |
| read the full documentation | [AuraBooking Complete Documentation](1115202100133_1115202100028_ΤΕΔΙ.pdf) |

<details>
<summary><strong>Choose your path</strong></summary>

| If you want to... | Follow... |
|---|---|
| run the complete application | install dependencies, initialize the database, then start backend and frontend |
| retrain recommendations | add the supplied dataset and run the training command |
| work on the UI | start the frontend with `npm run dev` |
| verify a change | run the frontend build, Python compilation and backend unit tests |

</details>

### Main features

- Browse and search published events.
- Categories, event types, tickets, bookings and media.
- Separate dashboards for participants, organizers and administrators.
- Event creation, editing and publishing for organizers.
- User approval and rejection for administrators.
- Category management and event oversight.
- JSON and XML event exports.
- HTTPS backend for local development.
- Recommendations using Biased Matrix Factorization, visits, bookings and category matching.
- Location lookup using OpenStreetMap, Nominatim and Photon.

### Technologies

| Area | Technologies | Purpose |
|---|---|---|
| Backend | FastAPI, SQLAlchemy, Uvicorn | REST API, validation and business logic |
| Database | MySQL | Users, events, tickets, bookings and messages |
| Frontend | React, Vite, Axios, React Router | UI components, development server, API requests and navigation |
| Security | JWT, bcrypt, role-based access control | Authentication and permissions |
| Media | Local uploads folder | File storage with metadata in the database |

### Installation

<details>
<summary><strong>Backend and database</strong></summary>

MySQL must be running before the application starts:

```bash
sudo systemctl start mysql
cd AuraBooking
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

Configure `DATABASE_URL`, `JWT_SECRET_KEY`, `HMAC_SECRET_KEY` and `AES_SECRET_KEY` in `backend/.env`. Create the MySQL user and database referenced by `DATABASE_URL`.

For the first installation or an intentional reset:

```bash
backend/.venv/bin/python db/init_db.py
```

`init_db.py` drops and recreates the database with demo data. Do not run it every time the application starts.

</details>

<details>
<summary><strong>Run the application</strong></summary>

Terminal 1, backend:

```bash
cd AuraBooking/backend
.venv/bin/python run_https.py
```

Terminal 2, frontend:

```bash
cd AuraBooking/frontend
npm install
npm run dev
```

`run_https.py` automatically creates development-only certificates in `backend/certs/` on first run. They are intentionally excluded from the repository because the private key is a local credential. A browser warning is expected for self-signed local certificates.

React/npm installation output such as `node_modules`, local environments and certificates is generated locally and is not committed.

</details>

### Recommendation model

The pretrained Biased Matrix Factorization model is stored at `backend/app/ml/artifacts/bmf_model.pkl`. The backend loads it when recommendations are requested and fine-tunes it with AuraBooking visits and bookings.

To train a new model, place the supplied dataset locally under `dataset/rel_event_csvs/`. The dataset is excluded from the repository because of its size and usage restrictions.

```bash
cd AuraBooking/backend
.venv/bin/python -m app.ml.train_recommender \
  --dataset-dir ../dataset/rel_event_csvs \
  --output app/ml/artifacts/bmf_model.pkl \
  --factors 32 \
  --epochs 40 \
  --learning-rate 0.01 \
  --regularization 0.05
```

### Project structure

```text
backend/          FastAPI application, API routes, database logic, ML model and uploads
frontend/         React application and user interface
db/               Database initialization and seed data
docs/             Screenshots and supporting documentation
AuraBooking_doc/  Complete project documentation
```

The complete documentation covers the architecture, API, database, frontend, recommendation system, installation and design decisions: [AuraBooking Complete Documentation](1115202100133_1115202100028_ΤΕΔΙ.pdf).

### Development checks

```bash
cd frontend
npm run build

cd ../
backend/.venv/bin/python -m compileall backend/app
cd backend
PYTHONPATH=. .venv/bin/python -m unittest discover -s tests -v
```

<details>
<summary><strong>Troubleshooting</strong></summary>

**Database access denied**
Check that MySQL is running and that `DATABASE_URL` in `backend/.env` contains the correct user, password, host and database. Do not run `init_db.py` unless you intentionally want to reset the database.

**Certificate warning**
The local certificates are self-signed and are generated by `run_https.py`. The warning is expected during development; never reuse these certificates for production.

**Frontend cannot load the API**
Start the HTTPS backend first, then restart Vite. The development proxy forwards `/api` requests to `https://127.0.0.1:8000`.

**Recommendations use popularity fallback**
Make sure `backend/app/ml/artifacts/bmf_model.pkl` exists. The dataset is only required when training a new artifact.

</details>

<p align="right"><a href="#aurabooking">↑ Back to top</a></p>
