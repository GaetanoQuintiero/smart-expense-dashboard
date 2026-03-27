import React, { useState, useEffect, useCallback } from 'react';
import { Expense } from './types';
import Dashboard from './components/Dashboard';
import Chatbot from './components/Chatbot';
import { Upload, Trash2, PieChart, MessageSquare, LayoutDashboard, Wallet } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import { cn } from './lib/utils';

export default function App() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [aiInsight, setAiInsight] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'chat'>('dashboard');

  const fetchExpenses = useCallback(async () => {
    try {
      const res = await fetch('/api/expenses');
      const data = await res.json();
      setExpenses(data);
      if (data.length > 0) {
        generateInsight(data);
      }
    } catch (err) {
      console.error("Failed to fetch expenses", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const generateInsight = async (data: Expense[]) => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const model = "gemini-3-flash-preview";

      // --- NUOVA LOGICA: Passiamo i totali a Gemini ---
      // Calcoliamo i totali crudi per mandargli i numeri precisi
      const spendingData = data.filter(e => e.category !== "Entrate");
      const incomeData = data.filter(e => e.category === "Entrate");
      
      const totalSpending = spendingData.reduce((sum, e) => sum + e.amount, 0);
      const totalIncome = incomeData.reduce((sum, e) => sum + e.amount, 0);

      // Creiamo un prompt super strategico
      const prompt = `Sei un consulente finanziario intelligente. Analizza i dati finanziari del mio anno.
      
       DATI PRE-CALCOLATI:
      - Entrate totali dell'anno: €${totalIncome.toFixed(2)}
      - Spese totali dell'anno: €${totalSpending.toFixed(2)}
      - Bilancio (Entrate - Spese): €${(totalIncome - totalSpending).toFixed(2)}
      
      DATI GREZZI (Prime 50 transazioni, per capire le categorie principali):
      ${JSON.stringify(data.slice(0, 50))}
      
      COMPITO:
      Fornisci un breve insight strategico (max 2 frasi) basato sul bilancio attuale. 
      - Se le spese superano le entrate, sii diretto e suggerisci dove tagliare basandoti sui dati grezzi. 
      - Se il bilancio è positivo, suggerisci un obiettivo di risparmio o investimento.
      - Non dire che stai analizzando, dammi direttamente il consiglio. Sii conciso e professionale.`;

      const response = await ai.models.generateContent({ model, contents: prompt });
      setAiInsight(response.text || "");
    } catch (err) {
      console.error("Failed to generate insight (API limit o erroreIA), uso il fallback locale", err);
      
      // Fallback intelligente di emergenza se Gemini è bloccato
      if (data.length > 0) {
        setAiInsight("Analisi bilancio completata. I tuoi dati sono pronti: consulta la dashboard per monitorare le categorie di spesa maggiori rispetto alle tue entrate.");
      } else {
        setAiInsight("Carica un file CSV con i tuoi dati per ricevere analisi e consigli personalizzati sul tuo bilancio.");
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const csvData = event.target?.result;
      try {
        const res = await fetch('/api/upload-csv', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ csvData }),
        });
        if (res.ok) {
          fetchExpenses();
        }
      } catch (err) {
        console.error("Upload failed", err);
      }
    };
    reader.readAsText(file);
  };

  const clearData = async () => {
    if (!confirm("Sei sicuro di voler cancellare tutti i dati?")) return;
    try {
      await fetch('/api/clear-data', { method: 'POST' });
      setExpenses([]);
      setAiInsight("");
    } catch (err) {
      console.error("Clear failed", err);
    }
  };

  const currentYear = expenses.length > 0 
    ? expenses[0].date.split('/')[2] 
    : new Date().getFullYear();

  return (
    <div className="min-h-screen bg-black text-zinc-100 font-sans selection:bg-emerald-500/30">
      {/* Sidebar / Nav */}
      <div className="fixed left-0 top-0 bottom-0 w-20 border-r border-zinc-800 bg-zinc-950 flex flex-col items-center py-8 gap-8 z-50">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-900/20">
          <Wallet className="text-white" size={24} />
        </div>
        
        <nav className="flex flex-col gap-4">
          <NavButton 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
            icon={<LayoutDashboard size={20} />} 
          />
          <NavButton 
            active={activeTab === 'chat'} 
            onClick={() => setActiveTab('chat')} 
            icon={<MessageSquare size={20} />} 
          />
        </nav>

        <div className="mt-auto flex flex-col gap-4">
          <label className="cursor-pointer p-3 rounded-xl hover:bg-zinc-900 text-zinc-400 transition-colors">
            <Upload size={20} />
            <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
          </label>
          <button 
            onClick={clearData}
            className="p-3 rounded-xl hover:bg-zinc-900 text-zinc-400 hover:text-rose-400 transition-colors"
          >
            <Trash2 size={20} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="pl-20 min-h-screen">
        <div className="max-w-7xl mx-auto px-8 py-12">
          <header className="mb-12 flex justify-between items-end">
            <div>
              <h1 className="text-5xl font-bold tracking-tighter mb-2">
                Dashboard Spese <span className="text-emerald-500">{currentYear}</span>
              </h1>
              <p className="text-zinc-500 font-medium italic">
                Tutte le spese del tuo anno finanziario intelligente
              </p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-full text-xs font-mono text-zinc-400">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              DATABASE LOCALE ATTIVO
            </div>
          </header>

          {isLoading ? (
            <div className="flex items-center justify-center h-[60vh]">
              <Loader2 className="animate-spin text-emerald-500" size={48} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8">
              {activeTab === 'dashboard' ? (
                <Dashboard expenses={expenses} aiInsight={aiInsight} />
              ) : (
                <div className="h-[70vh]">
                  <Chatbot expenses={expenses} />
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function NavButton({ active, onClick, icon }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "p-3 rounded-xl transition-all duration-300",
        active 
          ? "bg-emerald-500/10 text-emerald-500 shadow-inner" 
          : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900"
      )}
    >
      {icon}
    </button>
  );
}

function Loader2({ className, size }: any) {
  return <div className={cn("animate-spin", className)} style={{ width: size, height: size }}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  </div>;
}
