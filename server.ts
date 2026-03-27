import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import { parse } from "csv-parse/sync";
import { fileURLToPath } from "url";
import { GoogleGenAI } from '@google/genai'; // IMPORTIAMO GEMINI
import "dotenv/config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_FILE = path.join(__dirname, "expenses.json");

interface Expense {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
}

// 1. IL DIZIONARIO VELOCE (Resta qui, è il nostro primo filtro)
function smartCategorize(description: string, amount: number): string | null {
  const desc = description.toLowerCase();
  if (desc.includes("stipendio") || desc.includes("bonifico a tuo favore") || desc.includes("credito")) return "Entrate";

  const categorie: Record<string, string[]> = {
    "Alimentari": ["supermercato", "conad", "esselunga", "coop", "carrefour", "pam", "lidl", "md", "eurospin", "iper", "macellaio", "panificio", "alimentari", "spesa"],
    "Shopping": ["amazon", "zalando", "shein", "zara", "h&m", "ikea", "abbigliamento", "scarpe", "vestiti", "shopping", "ecommerce", "paypal"],
    "Intrattenimento": ["netflix", "spotify", "disney", "prime video", "dazn", "gamestop", "playstation", "xbox", "nintendo", "cinema", "teatro", "concerti", "libri", "feltrinelli"],
    "Casa e Utenze": ["bolletta", "luce", "gas", "acqua", "enel", "eni", "a2a", "affitto", "condominio", "tari", "imu", "internet", "tim", "vodafone", "fastweb"],
    "Trasporti": ["benzina", "eni station", "q8", "ip", "treno", "trenitalia", "italo", "pullman", "bus", "atm", "biglietto", "pedaggio", "telepass", "parcheggio", "taxi", "uber", "assicurazione auto", "bollo"],
    "Salute e Benessere": ["farmacia", "medico", "visita", "dentista", "palestra", "virgin", "mcfit", "estetista", "parrucchiere", "cosmetici"],
    "Ristorazione": ["ristorante", "pizzeria", "bar", "pub", "sushi", "mcdonald", "burger king", "deliveroo", "just eat", "glovo", "gelateria"],
    "Finanza e Commissioni": ["commissioni", "canone", "imposta", "bollo", "prelievo", "bancomat", "bonifico", "poste", "assicurazione"],
    "Viaggi": ["ryanair", "easyjet", "ita airways", "booking", "airbnb", "hotel", "volo", "vacanza"]
  };

  for (const [categoria, paroleChiave] of Object.entries(categorie)) {
    if (paroleChiave.some(parola => desc.includes(parola))) {
      return categoria;
    }
  }

  // Se non lo trova, restituisce NULL (così sappiamo di dover chiamare Gemini)
  return null;
}

// 2. IL CECCHINO IA (Chiamiamo Gemini per una SINGOLA spesa sconosciuta)
async function categorizeSingleWithAI(description: string): Promise<string> {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const model = "gemini-3-flash-preview"; 
    
    const prompt = `Analizza la seguente descrizione di spesa e rispondi SOLO con il nome di una singola categoria intelligente (es: Shopping, Alimentari, Intrattenimento, Casa, Trasporti, Ristorazione, Salute, Viaggi, Utenze, Altro). Non aggiungere altro testo. Descrizione: ${description}`;

    const response = await ai.models.generateContent({ model, contents: prompt });
    // Gemini ci restituisce una stringa, la puliamo per sicurezza
    return (response.text || "Altro").trim();
  } catch (error) {
    console.error("Errore Cecchino AI per:", description, error);
    // Fallback finale se anche Gemini è occupato
    return "Altro";
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // API Routes
  app.get("/api/expenses", (req, res) => {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const data = fs.readFileSync(DATA_FILE, "utf-8");
        res.json(JSON.parse(data));
      } else {
        res.json([]);
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to read data" });
    }
  });

  // NUOVA ROUTE PER LA SOLUZIONE 2 (MODIFICA MANUALE)
  // Permette di aggiornare la categoria di una spesa esistente
  app.put("/api/expenses/:id", (req, res) => {
    const { id } = req.params;
    const { category } = req.body;

    if (!category) return res.status(400).json({ error: "No category provided" });

    try {
      if (!fs.existsSync(DATA_FILE)) return res.status(404).json({ error: "Data file not found" });

      const data = fs.readFileSync(DATA_FILE, "utf-8");
      const expenses: Expense[] = JSON.parse(data);
      const index = expenses.findIndex(exp => exp.id === id);

      if (index === -1) return res.status(404).json({ error: "Expense not found" });

      expenses[index].category = category;
      fs.writeFileSync(DATA_FILE, JSON.stringify(expenses, null, 2));
      res.json(expenses[index]); // Restituiamo la spesa aggiornata
    } catch (error) {
      res.status(500).json({ error: "Failed to update expense" });
    }
  });

  app.post("/api/upload-csv", async (req, res) => {
    const { csvData } = req.body;
    if (!csvData) return res.status(400).json({ error: "No CSV data provided" });

    try {
      const records = parse(csvData, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });

      // Dobbiamo usare Promise.all perché all'interno della mappatura faremo chiamate asincrone all'IA
      const newExpenses: Expense[] = await Promise.all(records.map(async (record: any, index: number) => {
        const date = record.Data || record.date || record.DATE;
        const description = record["Causale/Descrizione"] || record.Descrizione || record.description || record.DESCRIPTION;
        const amountStr = record.Importo || record.amount || record.AMOUNT;
        
        const amountStrClean = amountStr.replace(/\./g, "").replace(",", ".");
        const amount = parseFloat(amountStrClean);
        const cleanDesc = description || "Sconosciuta";

        // --- LA NUOVA LOGICA IBRIDA DEFINITIVA (SOLUZIONE 3) ---
        // 1. Controlliamo se è nel dizionario veloce
        let finalCategory = smartCategorize(cleanDesc, amount);

        // 2. Se finalCategory è NULL, significa che il dizionario non l'ha riconosciuto
        if (!finalCategory) {
          console.log(`Parola sconosciuta: "${cleanDesc}". Chiamo il Cecchino IA...`);
          // 3. Chiamiamo Gemini (ceccchino IA) per questa singola parola
          finalCategory = await categorizeSingleWithAI(cleanDesc);
          console.log(`Cecchino IA ha deciso: "${finalCategory}"`);
        }

        return {
          id: `${Date.now()}-${index}`,
          date,
          description: cleanDesc,
          amount: Math.abs(amount),
          category: finalCategory, // Usiamo la categoria IA (o quella del dizionario)
        };
      }));

      // Salviamo nel database
      fs.writeFileSync(DATA_FILE, JSON.stringify(newExpenses, null, 2));
      res.json({ message: "Data uploaded successfully", count: newExpenses.length });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to parse CSV" });
    }
  });

  app.post("/api/clear-data", (req, res) => {
    try {
      if (fs.existsSync(DATA_FILE)) {
        fs.unlinkSync(DATA_FILE);
      }
      res.json({ message: "Data cleared" });
    } catch (error) {
      res.status(500).json({ error: "Failed to clear data" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();