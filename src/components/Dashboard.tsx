import React, { useState, useMemo } from 'react';
import { Expense, ExpenseCategory, CATEGORIES, User, SavingsGoal, IncomeLog } from '../types';
import { 
  TrendingUp, 
  AlertTriangle, 
  ChevronRight, 
  Activity, 
  Wallet, 
  Milestone, 
  DollarSign, 
  Plus, 
  Settings, 
  Target, 
  PiggyBank, 
  Trash2, 
  ArrowRight,
  Sparkles,
  Percent,
  TrendingDown
} from 'lucide-react';

interface DashboardProps {
  income: number;
  savingsGoal: number;
  user: User;
  expenses: Expense[];
  aiScore: number;
  aiPrediction: number;
  isOverBudget: boolean;
  onNavigateToAI: () => void;
  isDark: boolean;
  onAddIncomeTopUp: (amount: number, note: string, date: string) => Promise<void>;
  onUpdateBaseIncomeAndGoal: (income: number, savingsGoal: number) => Promise<void>;
  onCreateSavingsGoal: (name: string, targetAmount: number, currentAmount: number, category: string) => Promise<void>;
  onUpdateSavingsGoal: (id: string, updates: Partial<SavingsGoal>) => Promise<void>;
  onDeleteSavingsGoal: (id: string) => Promise<void>;
  onAddCustomCategory: (category: string) => Promise<void>;
  onDeleteCustomCategory: (category: string) => Promise<void>;
}

export default function Dashboard({
  income,
  savingsGoal,
  user,
  expenses,
  aiScore,
  aiPrediction,
  isOverBudget,
  onNavigateToAI,
  isDark,
  onAddIncomeTopUp,
  onUpdateBaseIncomeAndGoal,
  onCreateSavingsGoal,
  onUpdateSavingsGoal,
  onDeleteSavingsGoal,
  onAddCustomCategory,
  onDeleteCustomCategory,
}: DashboardProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Panel toggles
  const [showTopUp, setShowTopUp] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [showSavingsForm, setShowSavingsForm] = useState(false);

  // Form states: Income Top Up
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpNote, setTopUpNote] = useState('');
  const [topUpDate, setTopUpDate] = useState(new Date().toISOString().substring(0, 10));

  // Form states: Edit base parameters
  const [baseIncome, setBaseIncome] = useState(String(user?.monthlyIncome || income));
  const [baseSavingsGoal, setBaseSavingsGoal] = useState(String(user?.savingsGoal || savingsGoal));

  // Form states: Create savings goal
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalCategory, setGoalCategory] = useState('Emergency Reserve');

  // Input state: Custom category builder
  const [newCatInput, setNewCatInput] = useState('');

  // Local state for savings goal input injection
  const [sliderContributeId, setSliderContributeId] = useState<string | null>(null);
  const [quickContribAmount, setQuickContribAmount] = useState('');

  // Merge default categories with custom categories
  const allCategories = useMemo(() => {
    const custom = user?.customCategories || [];
    return [...CATEGORIES, ...custom];
  }, [user?.customCategories]);

  // Filter current calendar month expenses
  const currentMonthExpenses = useMemo(() => {
    const now = new Date();
    return expenses.filter((e) => {
      const expDate = new Date(e.date);
      return expDate.getMonth() === now.getMonth() && expDate.getFullYear() === now.getFullYear();
    });
  }, [expenses]);

  // Financial Stats calculation
  const totalSpentThisMonth = useMemo(() => {
    return currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
  }, [currentMonthExpenses]);

  const totalRemaining = useMemo(() => {
    return Math.max(0, income - totalSpentThisMonth);
  }, [income, totalSpentThisMonth]);

  const savingsRate = useMemo(() => {
    if (income === 0) return 0;
    return Math.max(0, Math.round((totalRemaining / income) * 100));
  }, [income, totalRemaining]);

  // Categories distribution for Pie chart
  const categoryStats = useMemo(() => {
    const stats: Record<string, number> = {};
    allCategories.forEach((c) => {
      stats[c] = 0;
    });

    currentMonthExpenses.forEach((e) => {
      stats[e.category] = (stats[e.category] || 0) + e.amount;
    });

    const list = Object.entries(stats)
      .map(([category, amount]) => ({
        category,
        amount: amount as number,
        percentage: totalSpentThisMonth > 0 ? Math.round(((amount as number) / totalSpentThisMonth) * 100) : 0,
      }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    return list;
  }, [currentMonthExpenses, totalSpentThisMonth, allCategories]);

  // Weekly Trend analytics (last 7 days cumulative)
  const weeklyTrends = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const now = new Date();
    const trendList = Array.from({ length: 7 })
      .map((_, i) => {
        const d = new Date();
        d.setDate(now.getDate() - i);
        return d;
      })
      .reverse();

    return trendList.map((date) => {
      const dayLabel = days[date.getDay()];
      const dayStr = date.toISOString().substring(0, 10);
      const total = expenses
        .filter((e) => e.date === dayStr)
        .reduce((sum, e) => sum + e.amount, 0);

      return {
        label: dayLabel,
        dateStr: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        amount: total,
      };
    });
  }, [expenses]);

  // Monthly breakdown for bar comparisons (6 months history fallback)
  const monthlyBreakdown = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const list = Array.from({ length: 5 })
      .map((_, i) => {
        const d = new Date();
        d.setMonth(now.getMonth() - i);
        return d;
      })
      .reverse();

    return list.map((date) => {
      const monthLabel = months[date.getMonth()];
      const year = date.getFullYear();
      const monthNum = date.getMonth();

      const total = expenses
        .filter((e) => {
          const expDate = new Date(e.date);
          return expDate.getMonth() === monthNum && expDate.getFullYear() === year;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      return {
        label: `${monthLabel} '${String(year).substring(2)}`,
        expense: total,
        income,
      };
    });
  }, [expenses, income]);

  // Budget warning checks
  const budgetLimit = income - savingsGoal;
  const isBudgetWarning = totalSpentThisMonth > budgetLimit * 0.85;

  // Render SVG donut elements
  let cumulativePercent = 0;
  const donutPieces = categoryStats.map((item) => {
    const startPercent = cumulativePercent;
    cumulativePercent += item.percentage;
    return {
      ...item,
      startPercent,
      endPercent: cumulativePercent,
    };
  });

  // Action execution wrappers
  const handleTopUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const moneyVal = Number(topUpAmount);
    if (isNaN(moneyVal) || moneyVal <= 0) {
      alert('Please enter a valid top-up amount.');
      return;
    }
    const finalNote = topUpNote.trim() || 'Direct Pocket Top-Up';
    await onAddIncomeTopUp(moneyVal, finalNote, topUpDate);
    setTopUpAmount('');
    setTopUpNote('');
    setShowTopUp(false);
  };

  const handleConfigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const incVal = Number(baseIncome);
    const sgVal = Number(baseSavingsGoal);
    if (isNaN(incVal) || incVal < 0 || isNaN(sgVal) || sgVal < 0) {
      alert('Values must be non-negative numbers.');
      return;
    }
    await onUpdateBaseIncomeAndGoal(incVal, sgVal);
    setShowConfig(false);
  };

  const handleSavingsGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim()) {
      alert('Goal must have a valid identifier.');
      return;
    }
    const trgVal = Number(goalTarget);
    const curVal = Number(goalCurrent) || 0;
    if (isNaN(trgVal) || trgVal <= 0 || isNaN(curVal) || curVal < 0) {
      alert('Amounts must be positive value metrics.');
      return;
    }
    await onCreateSavingsGoal(goalName.trim(), trgVal, curVal, goalCategory);
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setShowSavingsForm(false);
  };

  const handleAddCustomCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCat = newCatInput.trim();
    if (!cleanCat) return;
    if (CATEGORIES.includes(cleanCat as any) || (user?.customCategories || []).includes(cleanCat)) {
      alert('Category already registered.');
      return;
    }
    await onAddCustomCategory(cleanCat);
    setNewCatInput('');
  };

  const quickContributeToSavings = async (id: string) => {
    const amountVal = Number(quickContribAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      alert('Specify a correct saving increment.');
      return;
    }
    const currentGoal = user.savingsGoals?.find(g => g.id === id);
    if (currentGoal) {
      const nextSavedAmount = currentGoal.currentAmount + amountVal;
      await onUpdateSavingsGoal(id, { currentAmount: nextSavedAmount });
      setSliderContributeId(null);
      setQuickContribAmount('');
    }
  };

  return (
    <div className={`space-y-8 p-1 sm:p-6 font-sans ${isDark ? 'text-white' : 'text-neutral-900'}`}>
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-6 md:mt-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Financial Hub</h1>
          <p className={`text-xs font-mono mt-1 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Real-time ledger analytics & predictive layer
          </p>
        </div>
        <div className="flex items-center space-x-3 text-xs bg-neutral-900 text-neutral-300 border border-neutral-800 px-3 py-2 rounded-xl">
          <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span className="font-mono text-[10px] tracking-widest uppercase">Vault Synced</span>
        </div>
      </div>

      {/* Safety Alert Flags */}
      {isOverBudget && (
        <div className="flex items-center space-x-3 p-4 bg-neutral-900 border border-red-950 text-red-400 text-xs rounded-xl font-mono">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>
            [ALERT] Critical savings deficit detected. Current logs exceed the authorized savings threshold (₹{savingsGoal.toLocaleString()}). Adjust parameters.
          </span>
        </div>
      )}

      {isBudgetWarning && !isOverBudget && (
        <div className="flex items-center space-x-3 p-4 bg-neutral-900 border border-amber-950 text-amber-400 text-xs rounded-xl font-mono">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            [WARNING] Cumulative expenditure approaching the critical 85% limit (₹{Math.floor(budgetLimit).toLocaleString()}). Restrict entertainment budgets immediately.
          </span>
        </div>
      )}

      {/* Dashboard Bento grids - Financial score, Balance details */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        
        {/* Metric Card: Ledger Balance */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-mono tracking-wider uppercase ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Remaining Ledger</span>
            <Wallet className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="mt-4 mb-2">
            <span className="text-3xl font-bold tracking-tight">₹{totalRemaining.toLocaleString()}</span>
            <div className="flex items-center space-x-1.5 mt-1">
              <span className="text-[10px] align-middle px-1.5 py-0.5 rounded font-mono bg-neutral-900 text-neutral-400">Monthly</span>
            </div>
            {/* Control triggers */}
            <div className="flex flex-wrap gap-2 mt-3.5 pt-2 border-t border-dashed border-neutral-900">
              <button
                onClick={() => { setShowTopUp(!showTopUp); setShowConfig(false); }}
                className="flex items-center space-x-1 text-[10px] font-mono font-bold bg-neutral-900 text-neutral-300 border border-neutral-850 hover:border-neutral-700 px-2.5 py-1.5 rounded-lg cursor-pointer uppercase transition-all"
              >
                <Plus className="w-3 h-3 text-emerald-400" />
                <span>Add Cash</span>
              </button>
              <button
                onClick={() => { setShowConfig(!showConfig); setShowTopUp(false); }}
                className="flex items-center space-x-1 text-[10px] font-mono font-bold bg-neutral-900 border border-neutral-850 text-neutral-400 hover:border-neutral-700 px-2.5 py-1.5 rounded-lg cursor-pointer uppercase transition-all"
              >
                <Settings className="w-3 h-3 text-neutral-400" />
                <span>Limits</span>
              </button>
            </div>
          </div>
          <div className={`text-xs border-t pt-3 mt-4 ${isDark ? 'border-neutral-900 text-neutral-500' : 'border-neutral-100 text-neutral-400'}`}>
            Base Income: ₹{user?.monthlyIncome?.toLocaleString() || income.toLocaleString()}
          </div>
        </div>

        {/* Metric Card: Total Month Spending */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-mono tracking-wider uppercase ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Total Expenditures</span>
            <TrendingUp className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="mt-4 mb-2">
            <span className="text-3xl font-bold tracking-tight text-white mix-blend-difference">₹{totalSpentThisMonth.toLocaleString()}</span>
            <div className="flex items-center space-x-1 mt-1">
              <span className={`text-[10px] ${totalSpentThisMonth > budgetLimit ? 'text-red-400' : 'text-neutral-500'}`}>
                Limit: ₹{budgetLimit.toLocaleString()}
              </span>
            </div>
          </div>
          <div className={`text-xs border-t pt-3 mt-4 ${isDark ? 'border-neutral-900 text-neutral-500' : 'border-neutral-100 text-neutral-400'}`}>
            Savings Target: ₹{savingsGoal.toLocaleString()}
          </div>
        </div>

        {/* Metric Card: Savings Rate Card */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-mono tracking-wider uppercase ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Savings Index</span>
            <Milestone className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="mt-4 mb-2">
            <span className="text-3xl font-bold tracking-tight">{savingsRate}%</span>
            <div className={`w-full h-1 rounded-full mt-2 overflow-hidden ${isDark ? 'bg-neutral-900' : 'bg-neutral-100'}`}>
              <div
                className="h-full bg-white text-black transition-all duration-500"
                style={{ width: `${Math.min(100, savingsRate)}%` }}
              />
            </div>
          </div>
          <div className={`text-xs border-t pt-3 mt-4 ${isDark ? 'border-neutral-900 text-neutral-500' : 'border-neutral-100 text-neutral-400'}`}>
            Target Rate: {Math.max(0, Math.round((savingsGoal / income) * 100))}% of income
          </div>
        </div>

        {/* Autonomous Core health Index Card */}
        <div
          onClick={onNavigateToAI}
          className="p-6 bg-[#0c0c0c] border border-neutral-800 rounded-2xl flex flex-col justify-between cursor-pointer group hover:border-neutral-600 transition-all duration-300 relative overflow-hidden"
        >
          {/* Subtle glow effect */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/2 rounded-full blur-2xl group-hover:bg-white/5 transition-all" />

          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono tracking-wider text-neutral-500 uppercase">AI Advisor Score</span>
            <span className="text-[9px] font-mono tracking-widest px-1 py-0.5 border border-neutral-800 bg-neutral-950 text-neutral-400 rounded group-hover:border-neutral-700 transition-colors">PROMPT</span>
          </div>
          <div className="mt-4 mb-2 flex items-baseline space-x-2">
            <span className="text-4xl font-extrabold text-white tracking-tighter">{aiScore}</span>
            <span className="text-xs text-neutral-500">/100</span>
          </div>
          <div className="text-xs text-neutral-400 flex items-center justify-between group-hover:text-white transition-colors">
            <span>View analysis & tips</span>
            <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      </div>

      {/* Collapsible Action Panels */}
      {showTopUp && (
        <div className="p-6 bg-neutral-950 border border-neutral-850 rounded-2xl space-y-4 animate-scaleUp">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <PiggyBank className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-semibold uppercase font-mono tracking-widest text-[#fafafa]">Inflow Stream Top-Up</h3>
            </div>
            <button 
              onClick={() => setShowTopUp(false)}
              className="text-[10px] font-mono bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-white px-2 py-0.5 rounded cursor-pointer transition-colors"
            >
              DISMISS
            </button>
          </div>
          <p className="text-xs text-neutral-400 font-sans">
            Add cash inflows (e.g. bonus salary, freelancing, gifts, cash back) to your disposable income ledger anytime.
          </p>
          <form onSubmit={handleTopUpSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-[10px] tracking-wider uppercase font-mono text-neutral-500">Inflow Amount (₹)</label>
              <input
                type="number"
                required
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                placeholder="5000"
                className="w-full px-3.5 py-2.5 bg-[#0a0a0a] border border-neutral-800 text-sm text-white rounded-xl outline-none focus:border-white transition-colors"
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[10px] tracking-wider uppercase font-mono text-neutral-500">Reference / Source Note</label>
              <input
                type="text"
                required
                value={topUpNote}
                onChange={(e) => setTopUpNote(e.target.value)}
                placeholder="Consulting bonus, side gig, stock dividends..."
                className="w-full px-3.5 py-2.5 bg-[#0a0a0a] border border-neutral-800 text-sm text-white rounded-xl outline-none focus:border-white transition-colors placeholder-neutral-600"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-white hover:bg-neutral-200 text-black text-xs font-bold rounded-xl transition-all font-mono uppercase cursor-pointer"
            >
              Add money to App
            </button>
          </form>
        </div>
      )}

      {showConfig && (
        <div className="p-6 bg-neutral-950 border border-neutral-850 rounded-2xl space-y-4 animate-scaleUp">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Settings className="w-4 h-4 text-neutral-400" />
              <h3 className="text-xs font-semibold uppercase font-mono tracking-widest text-[#fafafa]">Adjust Budget Limits & Income</h3>
            </div>
            <button 
              onClick={() => setShowConfig(false)}
              className="text-[10px] font-mono bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-white px-2 py-0.5 rounded cursor-pointer transition-colors"
            >
              DISMISS
            </button>
          </div>
          <p className="text-xs text-neutral-400 font-sans">
            Reset or adjust your base monthly salary income and static savings targets directly.
          </p>
          <form onSubmit={handleConfigSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-[10px] tracking-wider uppercase font-mono text-neutral-500">Base Monthly Income (₹)</label>
              <input
                type="number"
                required
                value={baseIncome}
                onChange={(e) => setBaseIncome(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0a0a0a] border border-neutral-800 text-sm text-white rounded-xl outline-none focus:border-white transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] tracking-wider uppercase font-mono text-neutral-500">Base Monthly Savings Goal (₹)</label>
              <input
                type="number"
                required
                value={baseSavingsGoal}
                onChange={(e) => setBaseSavingsGoal(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0a0a0a] border border-neutral-800 text-sm text-white rounded-xl outline-none focus:border-white transition-colors"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-white hover:bg-neutral-200 text-black text-xs font-bold rounded-xl transition-all font-mono uppercase cursor-pointer"
            >
              Save Configuration
            </button>
          </form>
        </div>
      )}

      {/* Main visual charting grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Category breakdown Pie Chart card */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between lg:col-span-1 ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Category Distribution</h3>
            <p className={`text-xs ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Proportional spending weights</p>
          </div>

          <div className="relative py-8 flex items-center justify-center">
            {categoryStats.length === 0 ? (
              <div className="h-44 w-full flex flex-col items-center justify-center border border-dashed border-neutral-800 rounded-xl text-neutral-500 text-xs font-mono p-4 text-center">
                <span>No records logged this month.</span>
                <span className="text-[10px] text-neutral-600 mt-1">Deploy expenses to compile charts.</span>
              </div>
            ) : (
              <>
                {/* Custom Minimalist SVG Donut chart */}
                <svg width="180" height="180" viewBox="0 0 36 36" className="transform -rotate-90">
                  <circle cx="18" cy="18" r="15.915" fill="none" stroke={isDark ? '#171717' : '#f5f5f5'} strokeWidth="3" />
                  {donutPieces.map((piece, idx) => {
                    const strokeDasharray = `${piece.percentage} ${100 - piece.percentage}`;
                    const strokeDashoffset = 100 - piece.startPercent;
                    // Alternating grays for minimalist styling
                    const strokeColor = idx === 0 
                      ? '#ffffff' 
                      : idx === 1 
                      ? '#a3a3a3' 
                      : idx === 2 
                      ? '#e5e5e5' 
                      : idx === 3 
                      ? '#525252' 
                      : idx === 4 
                      ? '#737373' 
                      : idx === 5 
                      ? '#b5b5b5' 
                      : idx === 6 
                      ? '#262626' 
                      : '#3f3f3f';

                    return (
                      <circle
                        key={piece.category}
                        cx="18"
                        cy="18"
                        r="15.8"
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="3.2"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300 hover:stroke-[4]"
                        onMouseEnter={() => setSelectedCategory(piece.category)}
                        onMouseLeave={() => setSelectedCategory(null)}
                      />
                    );
                  })}
                </svg>
                {/* Label inside donut */}
                <div className="absolute flex flex-col items-center text-center">
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest">
                    {selectedCategory ? 'Hovering' : 'Spent'}
                  </span>
                  <span className="text-base font-bold text-white tracking-tight">
                    {selectedCategory 
                      ? categoryStats.find(c => c.category === selectedCategory)?.percentage + '%'
                      : '₹' + totalSpentThisMonth.toLocaleString()}
                  </span>
                  {selectedCategory && (
                    <span className="text-[10px] text-neutral-400 font-mono truncate max-w-[100px]">
                      {selectedCategory}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {categoryStats.slice(0, 4).map((item, idx) => {
              const bgClass = idx === 0 
                ? 'bg-white' 
                : idx === 1 
                ? 'bg-neutral-400' 
                : idx === 2 
                ? 'bg-neutral-200' 
                : 'bg-neutral-600';
              return (
                <div key={item.category} className="flex items-center justify-between text-xs py-1">
                  <div className="flex items-center space-x-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${bgClass}`} />
                    <span className="font-medium">{item.category}</span>
                  </div>
                  <div className="flex items-center space-x-3 text-neutral-400">
                    <span className="font-mono">{item.percentage}%</span>
                    <span className="font-mono text-white">₹{item.amount.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Income vs Cumulative Spending Comparison Bar graph & Trends */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between lg:col-span-2 ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold tracking-tight">Financial Flow Chart</h3>
              <p className={`text-xs ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Monthly income comparison ledger</p>
            </div>
            <div className="flex items-center space-x-4 text-[10px] font-mono text-neutral-400">
              <div className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 bg-neutral-800 border border-neutral-700 rounded-sm inline-block" />
                <span>Limit</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 bg-white rounded-sm inline-block" />
                <span>Cost</span>
              </div>
            </div>
          </div>

          {/* Custom SVG Bar Graph */}
          <div className="py-6">
            {currentMonthExpenses.length === 0 && expenses.length === 0 ? (
              <div className="h-44 w-full flex flex-col items-center justify-center border border-dashed border-neutral-800 rounded-xl text-neutral-500 text-xs font-mono p-4 text-center">
                <span>Income and expense vector offline.</span>
                <span className="text-[10px] text-neutral-600 mt-1">Awaiting financial logs to draft flows.</span>
              </div>
            ) : (
              <div className="w-full h-44 flex items-end justify-between pt-4 px-2 select-none relative border-b border-neutral-800">
                {monthlyBreakdown.map((bar) => {
                  const maxVal = Math.max(...monthlyBreakdown.map(b => Math.max(b.income, b.expense)), 80000);
                  const incomeHeightPercent = (bar.income / maxVal) * 100;
                  const expenseHeightPercent = (bar.expense / maxVal) * 100;

                  return (
                    <div key={bar.label} className="flex-1 flex flex-col items-center mx-2 group relative">
                      {/* Tooltip on hover */}
                      <div className="absolute -top-12 z-20 bg-black border border-neutral-800 rounded px-2 py-1 flex-col text-[10px] font-mono text-white text-center hidden group-hover:flex shadow-xl">
                        <span>Spent: ₹{bar.expense.toLocaleString()}</span>
                        <span className="text-neutral-500 text-[8px]">Index: ₹{bar.income.toLocaleString()}</span>
                      </div>

                      <div className="w-full flex items-end gap-x-1 h-32 relative">
                        {/* Income Bar (Backdrop grey limit) */}
                        <div
                          className="w-1/2 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 transition-all rounded-sm flex items-end justify-center"
                          style={{ height: `${incomeHeightPercent}%` }}
                        >
                          <span className="text-[7px] font-mono text-neutral-600 font-extrabold transform -rotate-90 origin-center translate-y-3 hidden sm:inline">LIM</span>
                        </div>
                        {/* Expense Bar (Contrast white) */}
                        <div
                          className="w-1/2 bg-white transition-all rounded-sm hover:opacity-90 flex items-end justify-center"
                          style={{ height: `${expenseHeightPercent}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono mt-2 text-neutral-500 truncate max-w-[60px] pb-1">{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between text-xs gap-3 border-t border-neutral-900 pt-4">
            <span className="text-neutral-400 font-mono text-[10px]">
              AI ESTIMATION NEXT CYCLE:
            </span>
            <span className="text-white font-mono bg-neutral-900 border border-neutral-800 px-3 py-1 rounded-lg">
              ₹{aiPrediction === 0 ? Math.round(totalSpentThisMonth * 1.05).toLocaleString() : aiPrediction.toLocaleString()} (est.)
            </span>
          </div>
        </div>
      </div>

      {/* Week Day spending trend lines line chart */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Weekly line chart vector */}
        <div className={`p-6 border rounded-2xl ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <h3 className="text-sm font-semibold tracking-tight">Active Weekly Burn Trend</h3>
          <p className={`text-xs mb-6 ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Cumulative daily spending trajectory</p>

          <div className="w-full h-40 flex items-end justify-between px-2 relative border-b border-neutral-800">
            {weeklyTrends.map((trend, id) => {
              const maxVal = Math.max(...weeklyTrends.map(t => t.amount), 500);
              const heightPercent = maxVal > 0 ? (trend.amount / maxVal) * 80 : 0; // Max 80% to keep some spacing

              return (
                <div key={id} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                  {/* Text value inside */}
                  <div className="absolute -top-8 z-10 bg-neutral-900 text-white border border-neutral-800 rounded px-1.5 py-0.5 text-[8px] font-mono hidden group-hover:block whitespace-nowrap">
                    ₹{trend.amount.toLocaleString()}
                  </div>

                  {/* Dot & Bar Column */}
                  <div className="w-full flex flex-col items-center justify-end" style={{ height: `${heightPercent}%` }}>
                    <div className="w-2.5 h-2.5 rounded-full bg-white mb-2 shadow-glow animate-pulse" />
                    <div className="w-[1px] h-32 bg-gradient-to-t from-neutral-800 via-neutral-600 to-transparent opacity-40 group-hover:opacity-100 transition-opacity" />
                  </div>

                  <span className="text-[10px] font-mono text-neutral-400 uppercase mt-4 mb-1">{trend.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick details panel: Subscription tracker & Recurring expense detection */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Active Subscription Detection</h3>
            <p className={`text-xs ${isDark ? 'text-neutral-500' : 'text-neutral-400'}`}>Identified continuous scheduled recurring billing codes</p>
          </div>

          <div className="mt-4 space-y-3 flex-1 overflow-y-auto max-h-52">
            {expenses.filter(e => e.category === 'Bills' || e.note.toLowerCase().includes('sub') || e.note.toLowerCase().includes('netflix') || e.note.toLowerCase().includes('spotify') || e.note.toLowerCase().includes('aws') || e.note.toLowerCase().includes('host')).length === 0 ? (
              <div className="h-32 flex flex-col items-center justify-center text-center text-xs font-mono text-neutral-500">
                <span>No passive sub layers active.</span>
                <span className="text-[10px] text-neutral-600 mt-1">Auto-detects bills, SaaS, or direct service payments.</span>
              </div>
            ) : (
              expenses
                .filter(e => e.category === 'Bills' || e.note.toLowerCase().includes('sub') || e.note.toLowerCase().includes('netflix') || e.note.toLowerCase().includes('spotify') || e.note.toLowerCase().includes('aws'))
                .slice(0, 3)
                .map((sub, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-neutral-900 border border-neutral-800 rounded-xl">
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-white">{sub.note || 'Continuous Billing'}</span>
                      <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-wide mt-0.5">Recurring Monthly Pool</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-xs font-mono font-bold text-white">₹{sub.amount.toLocaleString()}</span>
                      <span className="text-[8px] text-neutral-400 bg-neutral-800 px-1 py-0.5 rounded uppercase mt-1">Confirmed</span>
                    </div>
                  </div>
                ))
            )}
          </div>

          <div onClick={onNavigateToAI} className="border-t border-neutral-900 pt-4 text-xs font-mono text-neutral-400 hover:text-white flex items-center justify-between cursor-pointer group mt-4">
            <span>Query smart recommendations engine</span>
            <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

      </div>

      {/* Target savings goals and custom category tags */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        
        {/* Savings Goal Progress Tracker */}
        <div className={`p-6 border rounded-2xl lg:col-span-2 ${isDark ? 'bg-[#090909] border-neutral-850' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold tracking-tight">Custom Savings Goals</h3>
              <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>Define specific target indices & allocate reserve funds</p>
            </div>
            <button
              onClick={() => setShowSavingsForm(!showSavingsForm)}
              className="flex items-center space-x-1.5 text-[10px] font-mono font-bold bg-[#0f0f0f] border border-neutral-800 hover:border-neutral-700 px-3 py-1.5 rounded-lg text-emerald-400 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>NEW GOAL</span>
            </button>
          </div>

          {/* Create goals mini form */}
          {showSavingsForm && (
            <form onSubmit={handleSavingsGoalSubmit} className="mb-6 p-4 bg-[#050505] border border-neutral-850 rounded-xl space-y-4 animate-scaleUp">
              <h4 className="text-[10px] uppercase tracking-wider font-mono text-neutral-400">Initialize Savings Objective</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-mono text-neutral-500">Goal Description</label>
                  <input
                    type="text"
                    required
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    placeholder="New Macbook, Travel Reserve..."
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 text-xs text-white rounded-lg outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-mono text-neutral-500">Target (₹)</label>
                    <input
                      type="number"
                      required
                      value={goalTarget}
                      onChange={(e) => setGoalTarget(e.target.value)}
                      placeholder="50000"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 text-xs text-white rounded-lg outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-mono text-neutral-500">Saved (₹)</label>
                    <input
                      type="number"
                      value={goalCurrent}
                      onChange={(e) => setGoalCurrent(e.target.value)}
                      placeholder="5000"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 text-xs text-white rounded-lg outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-mono text-neutral-500">Savings Category Badge</label>
                  <select
                    value={goalCategory}
                    onChange={(e) => setGoalCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 text-xs text-white rounded-lg outline-none"
                  >
                    <option value="Emergency Reserve">Emergency Reserve</option>
                    <option value="House/Rent Fund">House/Rent Fund</option>
                    <option value="Travel Savings">Travel Savings</option>
                    <option value="Gadgets / Gear">Gadgets / Gear</option>
                    <option value="Retirement Loop">Retirement Loop</option>
                    <option value="Investment Pocket">Investment Pocket</option>
                    {user?.customCategories?.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-white text-black text-xs font-bold font-mono rounded-lg hover:bg-neutral-200 cursor-pointer"
                >
                  DEPLOY OBJECTIVE
                </button>
              </div>
            </form>
          )}

          {/* Goal Listings container */}
          <div className="space-y-4">
            {!user?.savingsGoals || user.savingsGoals.length === 0 ? (
              <div className="py-12 border border-dashed border-neutral-850 rounded-xl flex flex-col items-center justify-center text-center text-neutral-500 text-xs font-mono">
                <Target className="w-5 h-5 text-neutral-600 mb-2 animate-pulse" />
                <span>No targeted savings goals logged.</span>
                <span className="text-[10.5px] text-neutral-600 mt-0.5">Click "NEW GOAL" to deploy reserve streams.</span>
              </div>
            ) : (
              user.savingsGoals.map((g) => {
                const percent = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                return (
                  <div key={g.id} className="p-4 bg-neutral-950/40 border border-neutral-850 hover:border-neutral-750 transition-all rounded-xl space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center space-x-2">
                          <h4 className="text-xs font-semibold text-white">{g.name}</h4>
                          <span className="text-[8px] tracking-wider uppercase font-mono bg-neutral-900 border border-neutral-850 text-neutral-400 px-1.5 py-0.5 rounded">
                            {g.category}
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-500 font-mono">
                          Saved: <span className="text-white">₹{g.currentAmount.toLocaleString()}</span> / Target: ₹{g.targetAmount.toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center space-x-2">
                        {sliderContributeId === g.id ? (
                          <div className="flex items-center space-x-1.5 bg-neutral-900 border border-neutral-800 p-1 rounded-lg">
                            <input
                              type="number"
                              required
                              value={quickContribAmount}
                              onChange={(e) => setQuickContribAmount(e.target.value)}
                              placeholder="+ Contribution (₹)"
                              className="w-24 bg-transparent outline-none text-[10px] px-1 font-mono text-white"
                            />
                            <button
                              onClick={() => quickContributeToSavings(g.id)}
                              className="bg-white text-black px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer hover:bg-neutral-200"
                            >
                              Add
                            </button>
                            <button
                              onClick={() => setSliderContributeId(null)}
                              className="text-neutral-500 hover:text-white text-[9px] px-1 font-mono"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setSliderContributeId(g.id); setQuickContribAmount(''); }}
                            className="text-[9px] font-bold font-mono bg-neutral-900 hover:bg-neutral-850 hover:text-white px-2.5 py-1.5 rounded-md border border-neutral-800 text-neutral-400 cursor-pointer"
                          >
                            FUND +
                          </button>
                        )}

                        <button
                          onClick={() => { if(confirm('Delete goal?')) onDeleteSavingsGoal(g.id); }}
                          className="p-1.5 border border-transparent hover:border-neutral-800 hover:bg-neutral-900 text-neutral-500 hover:text-red-400 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progress slider bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[9px] font-mono text-neutral-500">
                        <span>Completion Trajectory</span>
                        <span className="text-white font-bold">{percent}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-white transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Custom Category Tag manager */}
        <div className={`p-6 border rounded-2xl flex flex-col justify-between ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Category Tag Organizer</h3>
            <p className={`text-xs mb-4 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>Add custom tags for specialized tracking</p>

            <form onSubmit={handleAddCustomCategorySubmit} className="flex gap-2 mb-4">
              <input
                type="text"
                required
                value={newCatInput}
                onChange={(e) => setNewCatInput(e.target.value)}
                placeholder="E.g. Crypto, Office Equipment..."
                className="flex-1 bg-[#0a0a0a] border border-neutral-800 text-xs px-3 py-2 rounded-xl text-white outline-none focus:border-white transition-all placeholder-neutral-600"
              />
              <button
                type="submit"
                className="px-3 bg-white hover:bg-neutral-200 text-black rounded-xl flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              <span className="text-[9px] font-mono uppercase tracking-wider text-neutral-500 block mb-2">My Custom Categories</span>
              {!user?.customCategories || user.customCategories.length === 0 ? (
                <div className="text-[10px] font-mono text-neutral-600 py-4">No custom categories deployed yet. Enter one above to register.</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {user.customCategories.map((catSpec) => (
                    <div key={catSpec} className="flex items-center space-x-1 px-2 py-1 bg-[#0f0f0f] border border-neutral-800 rounded-lg text-[10px] text-neutral-200">
                      <span>{catSpec}</span>
                      <button
                        type="button"
                        onClick={() => { if(confirm('Erase category?')) onDeleteCustomCategory(catSpec); }}
                        className="text-neutral-600 hover:text-red-400 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-neutral-900">
            <h4 className="text-[9px] uppercase tracking-wider font-mono text-neutral-500 mb-2">Vault Inflow Timeline</h4>
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {!user?.incomeLogs || user.incomeLogs.length === 0 ? (
                <div className="text-[9px] font-mono text-neutral-600">No extra inflow records registered.</div>
              ) : (
                user.incomeLogs.slice(0, 4).map((log, logIdx) => (
                  <div key={logIdx} className="flex items-center justify-between text-[10px] p-2 bg-[#0c0c0c] rounded-lg border border-neutral-850">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-white truncate max-w-[120px]">{log.note}</p>
                      <span className="text-[8px] text-neutral-500 font-mono">{log.date}</span>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold">₹{log.amount.toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
