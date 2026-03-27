import { useState, useRef, useEffect } from "react";
import { GoogleGenAI } from "@google/genai";
import { Expense } from "../types";
import { Send, Bot, User, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

interface ChatbotProps {
  expenses: Expense[];
}

export default function Chatbot({ expenses }: ChatbotProps) {
  const [messages, setMessages] = useState<{ role: "user" | "bot"; text: string }[]>([
    { role: "bot", text: "Ciao! Sono il tuo assistente finanziario. Chiedimi pure informazioni sulle tue spese." }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input;
    setInput("");
    setMessages(prev => [...prev, { role: "user", text: userMessage }]);
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const model = "gemini-3-flash-preview";
      
      const context = `
        Sei un assistente finanziario personale esperto.
        Hai accesso ai seguenti dati di spesa dell'utente:
        ${JSON.stringify(expenses.slice(0, 100))} // Limit context for token efficiency
        
        Rispondi in modo professionale ma amichevole in italiano.
        Se l'utente chiede statistiche, calcolale basandoti sui dati forniti.
        Dati totali: ${expenses.length} transazioni.
      `;

      const response = await ai.models.generateContent({
        model,
        contents: [
          { role: "user", parts: [{ text: context }] },
          { role: "user", parts: [{ text: userMessage }] }
        ],
      });

      const botText = response.text || "Mi dispiace, non sono riuscito a elaborare la richiesta.";
      setMessages(prev => [...prev, { role: "bot", text: botText }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: "bot", text: "Si è verificato un errore nella comunicazione con l'AI." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden">
      <div className="p-4 border-bottom border-zinc-800 bg-zinc-900/80 flex items-center gap-2">
        <Bot size={20} className="text-emerald-400" />
        <h3 className="font-semibold text-sm">AI Assistant</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-3", m.role === "user" ? "justify-end" : "justify-start")}>
            {m.role === "bot" && (
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                <Bot size={16} className="text-emerald-400" />
              </div>
            )}
            <div className={cn(
              "max-w-[80%] p-3 rounded-2xl text-sm",
              m.role === "user" 
                ? "bg-emerald-600 text-white rounded-tr-none" 
                : "bg-zinc-800 text-zinc-200 rounded-tl-none"
            )}>
              {m.text}
            </div>
            {m.role === "user" && (
              <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0">
                <User size={16} className="text-zinc-400" />
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <Loader2 size={16} className="text-emerald-400 animate-spin" />
            </div>
            <div className="bg-zinc-800 p-3 rounded-2xl rounded-tl-none">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce" />
                <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-zinc-900/80 border-t border-zinc-800">
        <div className="relative">
          <input 
            type="text" 
            placeholder="Chiedi qualcosa..."
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl py-2 pl-4 pr-12 text-sm focus:outline-none focus:border-emerald-500/50 transition-colors"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          />
          <button 
            onClick={handleSend}
            disabled={isLoading}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-emerald-500 hover:text-emerald-400 disabled:opacity-50"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
