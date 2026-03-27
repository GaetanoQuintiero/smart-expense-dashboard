import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from 'recharts';
import { Expense } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { TrendingUp, TrendingDown, DollarSign, Calendar, ArrowUpRight, Edit2 } from 'lucide-react';
import { format, parse } from 'date-fns';
import { it } from 'date-fns/locale';

interface DashboardProps {
  expenses: Expense[];
  aiInsight: string;
}

// Colori premium per le uscite
const COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#06b6d4', '#eab308', '#f97316', '#64748b'];

// Tutte le nostre categorie per il menù a tendina
const CATEGORIES = [
  "Alimentari", "Shopping", "Intrattenimento", "Casa e Utenze", 
  "Trasporti", "Salute e Benessere", "Ristorazione", 
  "Finanza e Commissioni", "Viaggi", "Entrate", "Altro"
];

export default function Dashboard({ expenses, aiInsight }: DashboardProps) {
  if (expenses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-zinc-500">
        <DollarSign size={48} className="mb-4 opacity-20" />
        <p className="text-xl font-medium">Nessun dato disponibile</p>
        <p className="text-sm">Carica un file CSV per iniziare</p>
      </div>
    );
  }

  // Funzione per cambiare categoria (Integrazione Frontend-Backend!)
  const handleCategoryChange = async (id: string, newCategory: string) => {
    try {
      await fetch(`/api/expenses/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: newCategory })
      });
      window.location.reload(); 
    } catch (err) {
      console.error("Errore nell'aggiornamento:", err);
    }
  };

  // --- LA NUOVA LOGICA: Separazione Entrate/Uscite ---
  let totalSpent = 0;
  let totalIncome = 0;
  const monthlyData: Record<string, number> = {};
  const categoryData: Record<string, number> = {}; // Solo per le uscite

  expenses.forEach(e => {
    // Gestione Mese
    try {
      const date = parse(e.date, 'dd/MM/yyyy', new Date());
      const monthKey = format(date, 'MMM yy', { locale: it });
      
      // Calcoliamo i dati mensili (solo uscite per il grafico a barre)
      if (e.category !== "Entrate") {
        monthlyData[monthKey] = (monthlyData[monthKey] || 0) + e.amount;
      }
    } catch (err) {
      const monthKey = e.date.split('/')[1] + '/' + e.date.split('/')[2];
      if (e.category !== "Entrate") {
        monthlyData[monthKey] = (monthlyData[monthKey] || 0) + e.amount;
      }
    }

    // --- SEPARAZIONE ---
    if (e.category === "Entrate") {
      totalIncome += e.amount;
    } else {
      totalSpent += e.amount;
      // Popoliamo categoryData SOLO se è un'uscita
      categoryData[e.category] = (categoryData[e.category] || 0) + e.amount;
    }
  });

  const barChartData = Object.entries(monthlyData).map(([name, total]) => ({ name, total }));
  
  // Prepariamo i dati per il grafico a torta (SOLO USCITE)
  const pieChartData = Object.entries(categoryData)
    .map(([name, value]) => ({ 
      name, 
      value,
      percentage: ((value / totalSpent) * 100).toFixed(1)
    }))
    .sort((a, b) => b.value - a.value);

  // Calcoli per i KPI (usiamo solo le uscite per la media e i mesi)
  const spendingMonths = Object.keys(monthlyData).length || 1;
  const avgMonthly = totalSpent / spendingMonths;
  
  const sortedSpendingMonths = Object.entries(monthlyData).sort((a, b) => a[1] - b[1]);
  const cheapestMonth = sortedSpendingMonths[0] || ["N/A", 0];
  const expensiveMonth = sortedSpendingMonths[sortedSpendingMonths.length - 1] || ["N/A", 0];
  
  // Lista Top Spese Singole (Solo Uscite!)
  const topExpenses = expenses
    .filter(e => e.category !== "Entrate")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Mostriamo le Entrate qui Separamente come KPI! */}
        <KpiCard title="ENTRATE TOTALI" value={formatCurrency(totalIncome)} icon={<TrendingUp className="text-emerald-400" />} color="border-emerald-500/30" />
        <KpiCard title="TOTALE SPESO" value={formatCurrency(totalSpent)} icon={<TrendingDown className="text-rose-400" />} color="border-rose-500/20" />
        <KpiCard title="MEDIA MENSILE USCITE" value={formatCurrency(avgMonthly)} icon={<Calendar className="text-blue-400" />} color="border-blue-500/20" />
        <KpiCard title="MESE PIÙ COSTOSO" value={expensiveMonth[0]} subValue={formatCurrency(expensiveMonth[1])} icon={<TrendingUp className="text-rose-400" />} color="border-rose-500/20" />
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Grafico a Barre (Invariato, mostra uscite mensili) */}
        <div className="lg:col-span-2 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 flex flex-col">
          <h3 className="text-lg font-semibold mb-6">Uscite Mensili</h3>
          <div className="flex-1 w-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="name" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `€${v}`} />
                <Tooltip contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px' }} itemStyle={{ color: '#ef4444' }} cursor={{fill: '#27272a', opacity: 0.4}} />
                <Bar dataKey="total" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Grafico a Torta PULITO (Stile Revolut) - SOLO USCITE */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 flex flex-col">
          <div>
            <h3 className="text-lg font-semibold text-rose-400">Ripartizione Spese</h3>
            <p className="text-xs text-zinc-500 mb-4">Solo uscite annuali</p>
          </div>
          <div className="h-[220px] w-full mb-6">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieChartData} cx="50%" cy="50%" innerRadius={65} outerRadius={90} paddingAngle={3} dataKey="value" stroke="none">
                  {pieChartData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px', color: '#fff' }} itemStyle={{ color: '#fff' }} formatter={(value: number) => formatCurrency(value)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3 overflow-y-auto pr-2 custom-scrollbar flex-1 max-h-[250px]">
            {pieChartData.map((category, index) => (
              <div key={category.name} className="flex items-center justify-between py-2 border-b border-zinc-800/50 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-sm font-medium text-zinc-200">{category.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-white">{formatCurrency(category.value)}</span>
                  <span className="text-xs text-zinc-500 w-10 text-right">{category.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <ArrowUpRight className="text-rose-400" size={20} />
            <h3 className="text-lg font-semibold">Top Uscite Singole</h3>
          </div>
          <div className="space-y-4">
            {topExpenses.map((e, i) => (
              <div key={e.id} className="flex items-center justify-between group">
                <div className="flex items-center gap-3">
                  <span className="text-zinc-600 font-mono text-sm">{i + 1}</span>
                  <div>
                    <p className="text-sm font-medium text-zinc-200 truncate max-w-[140px]">{e.description}</p>
                    <p className="text-xs text-zinc-500">{e.date}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-rose-400 font-medium">-{formatCurrency(e.amount)}</span>
                  <div className="flex items-center gap-1 opacity-50 hover:opacity-100 transition-opacity">
                    <Edit2 size={10} className="text-zinc-400" />
                    <select 
                      className="bg-transparent text-[10px] text-zinc-400 outline-none cursor-pointer uppercase font-bold tracking-wider text-right"
                      value={e.category}
                      onChange={(event) => handleCategoryChange(e.id, event.target.value)}
                    >
                      {CATEGORIES.map(cat => (
                        <option key={cat} value={cat} className="bg-zinc-900 text-zinc-200">{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Summary (Invariato) */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <Calendar className="text-blue-400" size={20} />
            <h3 className="text-lg font-semibold">Uscite Mensili</h3>
          </div>
          <div className="space-y-4 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
            {Object.entries(monthlyData).reverse().map(([month, total]) => (
              <div key={month} className="flex items-center justify-between">
                <span className="text-sm text-zinc-400">{month}</span>
                <div className="flex items-center gap-4 flex-1 mx-4">
                  <div className="h-1.5 bg-zinc-800 rounded-full flex-1 overflow-hidden">
                    <div className="h-full bg-blue-500/50" style={{ width: `${(total / (expensiveMonth[1] || 1)) * 100}%` }} />
                  </div>
                </div>
                <span className="text-sm font-medium">{formatCurrency(total)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* AI Insights - Invariato */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 relative overflow-hidden flex flex-col">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <TrendingUp size={80} />
          </div>
          <div className="flex items-center gap-2 mb-6">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <h3 className="text-lg font-semibold">Consigli Finanziari</h3>
          </div>
          <div className="text-zinc-300 text-sm leading-relaxed italic flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {aiInsight || "Analizzando i tuoi dati per fornirti consigli personalizzati sul bilancio..."}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, subValue, icon, color }: any) {
  return (
    <div className={cn("bg-zinc-900/50 border rounded-2xl p-5 transition-all hover:bg-zinc-900/80", color)}>
      <div className="flex justify-between items-start mb-4">
        <span className="text-[10px] font-bold text-zinc-500 tracking-widest uppercase">{title}</span>
        {icon}
      </div>
      <div className="flex flex-col">
        <span className="text-2xl font-bold tracking-tight">{value}</span>
        {subValue && <span className="text-xs text-zinc-500 mt-1">{subValue}</span>}
      </div>
    </div>
  );
}