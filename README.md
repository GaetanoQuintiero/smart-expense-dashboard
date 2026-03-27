# 🚀 Smart Expense Dashboard (AI-Powered)

**Progetto a cura di:** Gaetano Quintiero
**Corso:** 
Ingegneria informatica UNICAL

## 📌 Descrizione del Progetto
Smart Expense Dashboard è una Full-Stack Web App interattiva per la gestione avanzata della finanza personale. L'applicazione processa file CSV di transazioni bancarie, divide automaticamente le entrate dalle uscite e categorizza ogni singola spesa attraverso un **Motore Ibrido** (Dizionario locale + Intelligenza Artificiale).

## ✨ Funzionalità Principali
- **Integrazione Full-Stack:** Frontend in React connesso a un Backend Node.js/Express.
- **Motore di Categorizzazione Ibrido:** Utilizza regole locali istantanee per le spese note e invoca l'API di **Google Gemini** come fallback per categorizzare voci sconosciute, ottimizzando i limiti di rate-limiting.
- **Database Locale Interattivo:** Salvataggio dei dati in formato JSON tramite file system (`fs`). L'utente può modificare manualmente la categoria di una spesa dalla UI, con aggiornamento in tempo reale del backend.
- **UI/UX Premium:** Grafici avanzati (Recharts), calcolo automatico dei KPI finanziari e liste dinamiche per l'analisi delle uscite.
- **Consulente AI Integrato:** Generazione di insight finanziari strategici basati sul bilancio netto (Entrate - Uscite) e Chatbot interattivo.

## 🛠️ Stack Tecnologico
- **Frontend:** React, TypeScript, Tailwind CSS, Lucide React, Recharts.
- **Backend:** Node.js, Express.
- **AI:** Google GenAI SDK (Modello: Gemini 3 Flash).


6. **Per testare l'app:** Troverai un file chiamato `dati_di_prova.csv` nella cartella principale. Caricalo tramite l'interfaccia dell'app per vedere immediatamente la dashboard con tutti i grafici e gli insight generati dall'Intelligenza Artificiale!