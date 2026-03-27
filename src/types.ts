export interface Expense {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
}

export interface MonthlySummary {
  month: string;
  total: number;
}

export interface CategorySummary {
  category: string;
  amount: number;
}
