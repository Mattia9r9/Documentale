# CoWork Desk - Sistema Prenotazione Scrivanie

## Problem Statement
Sistema di prenotazione delle scrivanie in un coworking con 12 scrivanie disposte a coppie su due file da 6. L'amministratore gestisce disponibilità scrivanie e utenti, gli utenti prenotano scrivanie per date specifiche.

## Architecture
- **Backend**: FastAPI + MongoDB + JWT Authentication
- **Frontend**: React + Shadcn UI + Tailwind CSS
- **Database**: MongoDB (collections: users, desks, bookings)

## User Personas
1. **Admin**: Gestisce scrivanie, crea utenti, visualizza tutte le prenotazioni con nomi
2. **User**: Prenota scrivanie, visualizza disponibilità (senza nomi), gestisce proprie prenotazioni

## Core Requirements
- [x] 12 scrivanie in 2 file da 6, organizzate a coppie
- [x] Admin può attivare/disattivare scrivanie
- [x] Admin può creare/eliminare utenti
- [x] Admin vede chi ha prenotato
- [x] Utenti vedono solo occupato/libero
- [x] Prenotazione multi-data
- [x] JWT authentication con cookie httpOnly

## Implemented Features (March 2026)
- ✅ Login page con design "Vibrant Play"
- ✅ Admin Dashboard (Panoramica, Utenti, Scrivanie, Prenotazioni)
- ✅ User Dashboard (Prenota, Le mie prenotazioni)
- ✅ Mappa interattiva scrivanie con legenda
- ✅ Calendario multi-selezione date
- ✅ Gestione completa prenotazioni
- ✅ Toast notifications
- ✅ Responsive design

## Backlog (P0/P1/P2)
### P1 - Nice to have
- [ ] Statistiche utilizzo scrivanie
- [ ] Export prenotazioni CSV
- [ ] Modifica password utente

### P2 - Future
- [ ] Email reminder prenotazioni
- [ ] Prenotazioni ricorrenti
- [ ] App mobile

## API Endpoints
See `/app/memory/test_credentials.md` for full list
