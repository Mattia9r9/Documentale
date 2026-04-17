# CoWork Desk - PRD

## Problema Originale
Sistema di prenotazione scrivanie per coworking (12 scrivanie in 2 file da 6). L'admin definisce le scrivanie disponibili e crea utenti. Gli utenti prenotano scrivanie per una o più date.

## Funzionalità Evolute
- Prenotazione sala riunioni a ore (9:00 - 18:00)
- Prenotazione parcheggi (mezza giornata o giornata intera) per 8 posti specifici (1, 2, 84, 41, 42, 43, 10A, 10B)
- Interfaccia completamente white-label
- Design mobile responsive
- Supporto multilingua (Italiano, Francese, Tedesco, Inglese)

## Architettura
- **Frontend**: React + Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI + MongoDB
- **Auth**: JWT con httpOnly cookies

## Struttura File
```
/app/
├── backend/
│   ├── server.py              # FastAPI (Desks, Meetings, Parking, Auth)
│   └── .env
├── frontend/src/
│   ├── components/
│   │   ├── ui/                # Shadcn UI
│   │   ├── DeskGrid.js        # Mappa scrivanie
│   │   └── Header.js          # Navigazione + selettore lingua
│   ├── contexts/
│   │   ├── AuthContext.js      # JWT auth
│   │   └── LanguageContext.js  # Multi-lingua (IT/EN/FR/DE)
│   └── pages/
│       ├── LoginPage.js
│       ├── UserDashboard.js
│       ├── AdminDashboard.js
│       ├── MeetingRoomPage.js
│       └── ParkingPage.js
```

## Funzionalità Completate

### 1. Autenticazione (JWT)
- Login con email/password
- Ruoli admin/utente
- Protezione route

### 2. Prenotazione Scrivanie
- 12 scrivanie in layout 2x6
- Selezione range date
- Mappa interattiva con stati (disponibile, occupata, tua, selezionata, non attiva)
- Icona monitor visibile sulla mappa per le scrivanie con monitor
- Admin: blocco scrivanie, toggle disponibilità, toggle monitor

### 3. Sala Riunioni
- Calendario mensile con codice colore (libera/parziale/piena)
- Prenotazione oraria (9-18)
- Timeline giornaliera con dettagli

### 4. Parcheggi
- 8 posti con layout fisico (Zone A, B, C)
- Periodi: mattino, pomeriggio, giornata intera
- Admin: toggle disponibilità per posto

### 5. Admin Dashboard
- Tab: Panoramica, Utenti, Scrivanie, Prenotazioni
- Creazione/eliminazione utenti
- Gestione disponibilità risorse
- Assegnazione ruolo admin/utente alla creazione
- Toggle ruolo admin/utente per utenti esistenti (PUT /api/admin/users/{id}/role)

### 6. Multi-lingua (17 Apr 2026)
- 4 lingue: Italiano, Inglese, Francese, Tedesco
- Selettore lingua nell'header (desktop + mobile)
- Persistenza via localStorage
- Traduzione completa di tutte le pagine
- Locale date-fns dinamico per calendari

### 7. Mobile Fix (17 Apr 2026)
- Testo "Non attiva" nascosto su mobile per scrivanie non disponibili
- Numero scrivania centrato su mobile

### 8. White-label
- Nessun riferimento a piattaforme esterne
- Immagini da Unsplash

## Schema DB
- `users`: {email, hashed_password, role, name}
- `desks`: {desk_id, is_available, has_monitor}
- `bookings`: {user_id, desk_id, start_date, end_date}
- `meeting_bookings`: {user_id, date, start_hour, end_hour, title}
- `parking_spots`: {spot_id, is_active}
- `parking_bookings`: {user_id, spot_id, date, period}

## API Endpoints
- POST `/api/auth/login`
- GET `/api/auth/me`
- GET/POST `/api/desks`, `/api/desks/{id}/toggle`
- POST `/api/bookings`, GET `/api/bookings/by-dates`
- GET/POST `/api/meetings`
- GET/POST `/api/parking/spots`, `/api/parking/bookings`
- Admin: `/api/admin/users`, `/api/admin/users/{id}/role`, `/api/admin/desks`, `/api/admin/parking`

## Backlog
Nessun task pendente dall'utente.
