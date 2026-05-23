import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'db.json');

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
  passwordHash: string;
  monthlyIncome: number;
  savingsGoal: number;
  createdAt: string;
  customCategories?: string[];
  savingsGoals?: SavingsGoal[];
  incomeLogs?: IncomeLog[];
}

export interface Expense {
  id: string;
  userId: string;
  amount: number;
  category: string;
  paymentMethod: string;
  note: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface AIInsight {
  id: string;
  userId: string;
  recommendation: string;
  generatedAt: string;
}

interface DatabaseSchema {
  users: User[];
  expenses: Expense[];
  insights: AIInsight[];
}

class Database {
  private data: DatabaseSchema = {
    users: [],
    expenses: [],
    insights: []
  };

  constructor() {
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(fileContent);
      } else {
        this.save();
      }
    } catch (err) {
      console.error('Failed to initialize database, resetting to empty schema.', err);
      this.data = { users: [], expenses: [], insights: [] };
    }
  }

  private save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save database state.', err);
    }
  }

  // --- Auth & Users ---
  public createUser(user: Omit<User, 'id' | 'createdAt'>): User {
    const newUser: User = {
      ...user,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString()
    };
    this.data.users.push(newUser);
    this.save();
    return newUser;
  }

  public findUserById(id: string): User | undefined {
    return this.data.users.find(u => u.id === id);
  }

  public findUserByEmail(email: string): User | undefined {
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  public updateUser(id: string, updates: Partial<User>): User | null {
    const index = this.data.users.findIndex(u => u.id === id);
    if (index === -1) return null;

    this.data.users[index] = {
      ...this.data.users[index],
      ...updates
    };
    this.save();
    return this.data.users[index];
  }

  // --- Expenses ---
  public getExpenses(userId: string): Expense[] {
    return this.data.expenses
      .filter(e => e.userId === userId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public createExpense(userId: string, expense: Omit<Expense, 'id' | 'userId' | 'createdAt'>): Expense {
    const newExpense: Expense = {
      ...expense,
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString()
    };
    this.data.expenses.push(newExpense);
    this.save();
    return newExpense;
  }

  public updateExpense(id: string, userId: string, updates: Partial<Omit<Expense, 'id' | 'userId' | 'createdAt'>>): Expense | null {
    const index = this.data.expenses.findIndex(e => e.id === id && e.userId === userId);
    if (index === -1) return null;

    this.data.expenses[index] = {
      ...this.data.expenses[index],
      ...updates
    };
    this.save();
    return this.data.expenses[index];
  }

  public deleteExpense(id: string, userId: string): boolean {
    const originalLength = this.data.expenses.length;
    this.data.expenses = this.data.expenses.filter(e => !(e.id === id && e.userId === userId));
    const deleted = this.data.expenses.length !== originalLength;
    if (deleted) {
      this.save();
    }
    return deleted;
  }

  // --- AI Insights ---
  public getInsights(userId: string): AIInsight[] {
    return this.data.insights
      .filter(i => i.userId === userId)
      .sort((a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime());
  }

  public createInsights(userId: string, recommendations: string[]): AIInsight[] {
    // Delete old insights first to avoid cluttering
    this.data.insights = this.data.insights.filter(i => i.userId !== userId);

    const generatedAt = new Date().toISOString();
    const newInsights: AIInsight[] = recommendations.map(rec => ({
      id: crypto.randomUUID(),
      userId,
      recommendation: rec,
      generatedAt
    }));

    this.data.insights.push(...newInsights);
    this.save();
    return newInsights;
  }
}

export const db = new Database();
