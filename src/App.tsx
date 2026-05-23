import React, { useState, useEffect } from 'react';
import Auth from './components/Auth';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import ExpenseList from './components/ExpenseList';
import AIRecommendations from './components/AIRecommendations';
import OCRScanner from './components/OCRScanner';
import { Expense, User, AIInsightData, ExpenseCategory, SavingsGoal } from './types';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isDark, setIsDark] = useState(true);
  
  // AI related states
  const [insights, setInsights] = useState<AIInsightData | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  // App initialization
  useEffect(() => {
    const token = localStorage.getItem('finai_token');
    const storedUser = localStorage.getItem('finai_user');
    const theme = localStorage.getItem('finai_theme');

    if (theme === 'light') {
      setIsDark(false);
    }

    if (token && storedUser) {
      setUser(JSON.parse(storedUser));
      setIsAuthenticated(true);
      fetchUserData(token);
    }
  }, []);

  // Fetch initial collections
  const fetchUserData = async (token: string) => {
    try {
      // 1. Fetch profile details
      const userRes = await fetch('/api/user/profile', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!userRes.ok) throw new Error('Profile loading error');
      const userData = await userRes.json();
      setUser(userData);
      localStorage.setItem('finai_user', JSON.stringify(userData));

      // 2. Fetch expenses list
      const expRes = await fetch('/api/expenses', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (expRes.ok) {
        const expData = await expRes.json();
        setExpenses(expData);
      }

      // 3. Load initial AI insights
      fetchAIInsights(token, userData);
    } catch (err) {
      console.error('Session validation lapsed', err);
      handleLogout();
    }
  };

  const fetchAIInsights = async (token: string, currentUser?: User | null) => {
    const actUser = currentUser || user;
    if (!actUser) return;
    setLoadingInsights(true);
    try {
      const response = await fetch('/api/ai/insights', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setInsights(data);
      }
    } catch (err) {
      console.error('AI analytical compile failed', err);
    } finally {
      setLoadingInsights(false);
    }
  };

  // Auth Callbacks
  const handleAuthSuccess = (token: string, loggedUser: User) => {
    localStorage.setItem('finai_token', token);
    localStorage.setItem('finai_user', JSON.stringify(loggedUser));
    setUser(loggedUser);
    setIsAuthenticated(true);
    fetchUserData(token);
  };

  const handleLogout = () => {
    localStorage.removeItem('finai_token');
    localStorage.removeItem('finai_user');
    setUser(null);
    setExpenses([]);
    setIsAuthenticated(false);
    setActiveTab('dashboard');
  };

  const toggleTheme = () => {
    const nextTheme = !isDark;
    setIsDark(nextTheme);
    localStorage.setItem('finai_theme', nextTheme ? 'dark' : 'light');
  };

  // Expense CRUD Handlers
  const handleAddExpense = async (payload: Omit<Expense, 'id' | 'userId' | 'createdAt'>) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('Ledger log addition failed');
      const newExp = await response.json();

      setExpenses((prev) => [newExp, ...prev]);
      // Silently refresh AI insights background trigger
      fetchAIInsights(token);
    } catch (err) {
      console.error(err);
      alert('Failed to log expense. Try again.');
    }
  };

  const handleEditExpense = async (id: string, payload: Partial<Omit<Expense, 'id' | 'userId' | 'createdAt'>>) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch(`/api/expenses/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('Ledger log edit failed');
      const updated = await response.json();

      setExpenses((prev) => prev.map((e) => (e.id === id ? updated : e)));
      fetchAIInsights(token);
    } catch (err) {
      console.error(err);
      alert('Failed to update expense entry.');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    if (!confirm('Are you sure you want to delete this expense history log?')) {
      return;
    }

    try {
      const response = await fetch(`/api/expenses/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Ledger log delete failed');
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      fetchAIInsights(token);
    } catch (err) {
      console.error(err);
      alert('Failed to erase expense entry.');
    }
  };

  // Smart Scanners inline commit handler
  const handleCommitScannedExpense = async (scanned: {
    amount: number;
    category: ExpenseCategory;
    paymentMethod: string;
    note: string;
    date: string;
  }) => {
    await handleAddExpense(scanned);
  };

  // Profile and Dynamic Income/Savings Handlers
  const handleAddIncomeTopUp = async (amount: number, note: string, date: string) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch('/api/user/income', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount, note, date })
      });

      if (!response.ok) throw new Error('Adding top up failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
      fetchAIInsights(token, updatedUser);
    } catch (err) {
      console.error(err);
      alert('Failed to top up income.');
    }
  };

  const handleUpdateBaseIncomeAndGoal = async (monthlyIncome: number, savingsGoal: number) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ monthlyIncome, savingsGoal })
      });

      if (!response.ok) throw new Error('Updating profile failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
      fetchAIInsights(token, updatedUser);
    } catch (err) {
      console.error(err);
      alert('Failed to update income parameters.');
    }
  };

  const handleCreateSavingsGoal = async (name: string, targetAmount: number, currentAmount: number, category: string) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch('/api/user/savings-goals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name, targetAmount, currentAmount, category })
      });

      if (!response.ok) throw new Error('Saving target creation failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
    } catch (err) {
      console.error(err);
      alert('Failed to create savings goal.');
    }
  };

  const handleUpdateSavingsGoal = async (id: string, updates: Partial<SavingsGoal>) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch(`/api/user/savings-goals/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      });

      if (!response.ok) throw new Error('Updating savings goal failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
    } catch (err) {
      console.error(err);
      alert('Failed to update savings goal.');
    }
  };

  const handleDeleteSavingsGoal = async (id: string) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch(`/api/user/savings-goals/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error('Deleting savings goal failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
    } catch (err) {
      console.error(err);
      alert('Failed to delete savings goal.');
    }
  };

  const handleCreateCustomCategory = async (category: string) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch('/api/user/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ category })
      });

      if (!response.ok) throw new Error('Creating category failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
    } catch (err) {
      console.error(err);
      alert('Failed to create custom category.');
    }
  };

  const handleDeleteCustomCategory = async (category: string) => {
    const token = localStorage.getItem('finai_token');
    if (!token) return;

    try {
      const response = await fetch('/api/user/categories', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ category })
      });

      if (!response.ok) throw new Error('Deleting category failed');
      const updatedUser = await response.json();
      setUser(updatedUser);
      localStorage.setItem('finai_user', JSON.stringify(updatedUser));
    } catch (err) {
      console.error(err);
      alert('Failed to delete custom category.');
    }
  };

  // Calculated properties
  const isOverBudget = React.useMemo(() => {
    if (!user) return false;
    const now = new Date();
    const currentMonthExpenses = expenses.filter((e) => {
      const date = new Date(e.date);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });
    const totalSpent = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
    return totalSpent > user.monthlyIncome - user.savingsGoal;
  }, [expenses, user]);

  const aiScore = insights?.financialHealthScore ?? 85;
  const aiPrediction = insights?.predictedNextMonthExpense ?? 0;

  if (!isAuthenticated || !user) {
    return <Auth onAuthSuccess={handleAuthSuccess} />;
  }

  return (
    <div className={`min-h-screen flex flex-col md:flex-row font-sans transition-colors duration-200 select-none ${
      isDark ? 'bg-[#070707] text-white' : 'bg-[#fafafa] text-neutral-900'
    }`}>
      
      {/* Dynamic responsive navigation sidebar */}
      <Sidebar
        currentTab={activeTab}
        setTab={setActiveTab}
        user={user}
        onLogout={handleLogout}
        isDark={isDark}
        toggleTheme={toggleTheme}
      />

      {/* Primary Workspace Scroll wrapper */}
      <main className="flex-1 overflow-y-auto h-screen relative pb-20 md:pb-6 pt-16 md:pt-0">
        
        {/* Render Active View Tab */}
        {activeTab === 'dashboard' && (
          <Dashboard
            income={user.monthlyIncome}
            savingsGoal={user.savingsGoal}
            user={user}
            expenses={expenses}
            aiScore={aiScore}
            aiPrediction={aiPrediction}
            isOverBudget={isOverBudget}
            onNavigateToAI={() => setActiveTab('ai')}
            isDark={isDark}
            onAddIncomeTopUp={handleAddIncomeTopUp}
            onUpdateBaseIncomeAndGoal={handleUpdateBaseIncomeAndGoal}
            onCreateSavingsGoal={handleCreateSavingsGoal}
            onUpdateSavingsGoal={handleUpdateSavingsGoal}
            onDeleteSavingsGoal={handleDeleteSavingsGoal}
            onAddCustomCategory={handleCreateCustomCategory}
            onDeleteCustomCategory={handleDeleteCustomCategory}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpenseList
            user={user}
            expenses={expenses}
            onAdd={handleAddExpense}
            onEdit={handleEditExpense}
            onDelete={handleDeleteExpense}
            isDark={isDark}
          />
        )}

        {activeTab === 'ai' && (
          <AIRecommendations
            insights={insights}
            onRefreshInsights={() => fetchAIInsights(localStorage.getItem('finai_token')!)}
            loadingInsights={loadingInsights}
            isDark={isDark}
          />
        )}

        {activeTab === 'smart-tools' && (
          <OCRScanner
            onCommitExpense={handleCommitScannedExpense}
            isDark={isDark}
          />
        )}

      </main>

    </div>
  );
}
