export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  category: string;
}

export interface IncomeLog {
  id: string;
  amount: number;
  note: string;
  date: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  monthlyIncome: number;
  savingsGoal: number;
  customCategories?: string[];
  savingsGoals?: SavingsGoal[];
  incomeLogs?: IncomeLog[];
}

export interface Expense {
  id: string;
  userId: string;
  amount: number;
  category: ExpenseCategory;
  paymentMethod: string;
  note: string;
  date: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Food'
  | 'Shopping'
  | 'Travel'
  | 'Bills'
  | 'Entertainment'
  | 'Healthcare'
  | 'Education'
  | 'Investments';

export const CATEGORIES: ExpenseCategory[] = [
  'Food',
  'Shopping',
  'Travel',
  'Bills',
  'Entertainment',
  'Healthcare',
  'Education',
  'Investments'
];

export const PAYMENT_METHODS = ['Cash', 'Card', 'UPI'];

export interface AIInsightData {
  recommendations: string[];
  financialHealthScore: number;
  predictedNextMonthExpense: number;
  isOverBudgetRisk: boolean;
  savingsRate: number;
}

export interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}
