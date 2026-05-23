import React, { useState, useMemo } from 'react';
import { Expense, ExpenseCategory, CATEGORIES, PAYMENT_METHODS, User } from '../types';
import { Search, Plus, Filter, Trash2, Edit2, Calendar, CreditCard, ChevronDown, ListFilter, IndianRupee, ArrowDownWideNarrow, DownloadCloud } from 'lucide-react';

interface ExpenseListProps {
  user: User;
  expenses: Expense[];
  onAdd: (expense: Omit<Expense, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  onEdit: (id: string, expense: Partial<Omit<Expense, 'id' | 'userId' | 'createdAt'>>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  isDark: boolean;
}

export default function ExpenseList({ user, expenses, onAdd, onEdit, onDelete, isDark }: ExpenseListProps) {
  // Expense Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Food');
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().substring(0, 10));

  // Merge default categories with custom categories
  const allCategories = useMemo(() => {
    const custom = user?.customCategories || [];
    return [...CATEGORIES, ...custom];
  }, [user?.customCategories]);
  
  // Filter/Sort States
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterMethod, setFilterMethod] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>('date-desc');
  const [loading, setLoading] = useState(false);

  // Form submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      alert('Please enter a valid amount.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        amount: Number(amount),
        category,
        paymentMethod,
        note: note.trim(),
        date
      };

      if (editingId) {
        await onEdit(editingId, payload);
        setEditingId(null);
      } else {
        await onAdd(payload);
      }

      // Reset form fields
      setAmount('');
      setNote('');
      setCategory('Food');
      setPaymentMethod('Card');
      setDate(new Date().toISOString().substring(0, 10));
    } catch (err) {
      console.error('Submit expense failed', err);
    } finally {
      setLoading(false);
    }
  };

  // Populate form for editing
  const handleStartEdit = (exp: Expense) => {
    setEditingId(exp.id);
    setAmount(String(exp.amount));
    setCategory(exp.category);
    setPaymentMethod(exp.paymentMethod);
    setNote(exp.note);
    setDate(exp.date);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setAmount('');
    setNote('');
    setCategory('Food');
    setPaymentMethod('Card');
    setDate(new Date().toISOString().substring(0, 10));
  };

  // Process filters and sorts
  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((exp) => {
        // Search text matching
        const searchLower = search.toLowerCase();
        const matchesSearch =
          exp.note.toLowerCase().includes(searchLower) ||
          exp.category.toLowerCase().includes(searchLower) ||
          exp.paymentMethod.toLowerCase().includes(searchLower) ||
          exp.date.includes(searchLower);

        // Category matching
        const matchesCategory = filterCategory === 'All' || exp.category === filterCategory;

        // Payment Method matching
        const matchesMethod = filterMethod === 'All' || exp.paymentMethod === filterMethod;

        return matchesSearch && matchesCategory && matchesMethod;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return new Date(b.date).getTime() - new Date(a.date).getTime();
        if (sortBy === 'date-asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (sortBy === 'amount-desc') return b.amount - a.amount;
        if (sortBy === 'amount-asc') return a.amount - b.amount;
        return 0;
      });
  }, [expenses, search, filterCategory, filterMethod, sortBy]);

  // Export report as PDF (Custom print representation trigger)
  const handleExportPDF = () => {
    window.print();
  };

  return (
    <div className={`space-y-8 p-1 sm:p-6 font-sans ${isDark ? 'text-white' : 'text-neutral-900'}`}>
      
      {/* Top Title & Print Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-6 md:mt-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ledger Logs</h1>
          <p className={`text-xs mt-1 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Manual logging terminal & transaction analytics indices
          </p>
        </div>
        <button
          onClick={handleExportPDF}
          className="flex items-center space-x-2 px-4 py-2.5 bg-neutral-900 border border-neutral-800 hover:border-neutral-600 rounded-xl text-neutral-300 text-xs font-mono transition-all cursor-pointer shadow-sm active:scale-[0.98]"
        >
          <DownloadCloud className="w-4 h-4 text-neutral-400" />
          <span>EXPORT PDF REPORT</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left column: Add/Edit Log Form */}
        <div className={`lg:col-span-1 p-6 border rounded-2xl h-fit sticky top-6 ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-semibold tracking-tight uppercase tracking-wider text-neutral-400 font-mono">
              {editingId ? 'Edit Register' : 'Record New Cost'}
            </h3>
            <span className="text-[10px] bg-neutral-900 border border-neutral-800 text-neutral-500 px-2 py-0.5 rounded uppercase font-mono">
              {editingId ? 'ID: Active' : 'Live State'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Amount input */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-neutral-500 uppercase tracking-wider">Amount (₹)</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-neutral-400 text-sm font-medium">₹</span>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="345.50"
                  className="w-full pl-9 pr-4 py-3 bg-neutral-900 border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors"
                />
              </div>
            </div>

            {/* Note / Description input */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-neutral-500 uppercase tracking-wider">Note Summary</label>
              <input
                type="text"
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Starbucks coffee cup, server host keys..."
                className="w-full px-4 py-3 bg-neutral-900 border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors placeholder-neutral-600"
              />
            </div>

            {/* Category selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-neutral-500 uppercase tracking-wider">Functional Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 bg-neutral-900 border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors"
              >
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Payment method selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-neutral-500 uppercase tracking-wider">Funding Pipeline</label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((method) => {
                  const isActive = paymentMethod === method;
                  return (
                    <button
                      type="button"
                      key={method}
                      onClick={() => setPaymentMethod(method)}
                      className={`py-2 text-xs rounded-lg font-mono border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white border-white text-black font-bold shadow'
                          : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date Picker selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-neutral-500 uppercase tracking-wider">Transaction Calendar</label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-4 py-3 bg-neutral-900 border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors"
                />
              </div>
            </div>

            {/* Submit Action Block */}
            <div className="space-y-2 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-white hover:bg-neutral-200 text-black text-sm font-semibold rounded-xl transition-all shadow cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Processing Ledger...' : editingId ? 'Commit Log Updates' : 'Publish Cost Log'}
              </button>
              
              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="w-full py-3 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 text-xs font-mono border border-neutral-800 rounded-xl transition-colors cursor-pointer"
                >
                  DISMISS MODIFY
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right column: Interactive Ledger Grid & Filters */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Advanced filter matrix panel */}
          <div className={`p-4 border rounded-xl space-y-4 ${isDark ? 'bg-neutral-950/40 border-neutral-800' : 'bg-white border-neutral-200'}`}>
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {/* Note keywords search bar */}
              <div className="relative w-full">
                <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Query note descriptions or dates..."
                  className="w-full pl-10 pr-4 py-2.5 bg-neutral-900 text-xs border border-neutral-800 rounded-lg outline-none text-white focus:border-neutral-600 transition-colors placeholder-neutral-600"
                />
              </div>

              {/* Sorting triggers */}
              <div className="flex items-center space-x-2 shrink-0 w-full sm:w-auto">
                <ListFilter className="w-4 h-4 text-neutral-500" />
                <select
                  value={sortBy}
                  onChange={(e: any) => setSortBy(e.target.value)}
                  className="bg-neutral-900 text-neutral-300 border border-neutral-800 text-xs px-3 py-2.5 rounded-lg outline-none cursor-pointer w-full sm:w-auto"
                >
                  <option value="date-desc">Newest Calendar</option>
                  <option value="date-asc">Oldest Calendar</option>
                  <option value="amount-desc">Highest Amount</option>
                  <option value="amount-asc">Lowest Amount</option>
                </select>
              </div>
            </div>

            {/* Quick tag filters */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-900 text-[10px] font-mono">
              <span className="text-neutral-500 uppercase tracking-widest mr-2">Category:</span>
              <button
                onClick={() => setFilterCategory('All')}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  filterCategory === 'All'
                    ? 'bg-white text-black border-white font-bold'
                    : 'bg-neutral-905 border-neutral-800 text-neutral-400 hover:border-neutral-600'
                }`}
              >
                ALL CAPS
              </button>
              {allCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-2.5 py-1 rounded border cursor-pointer ${
                    filterCategory === cat
                      ? 'bg-white text-black border-white font-bold'
                      : 'bg-neutral-905 border-neutral-800 text-neutral-400 hover:border-neutral-600'
                  }`}
                >
                  {cat.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Ledger logs list cards */}
          <div className="space-y-3">
            {filteredExpenses.length === 0 ? (
              <div className="py-20 border border-dashed border-neutral-800 rounded-2xl flex flex-col items-center justify-center text-center text-xs font-mono text-neutral-500">
                <span>No expense matches recorded tags.</span>
                <span className="text-[10px] text-neutral-600 mt-1">Refine options or log a clean transaction.</span>
              </div>
            ) : (
              filteredExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between p-4 bg-neutral-950 border border-neutral-850 hover:border-neutral-705 rounded-xl transition-all duration-150 group relative"
                >
                  <div className="flex items-center space-x-4 pr-4">
                    {/* Minimalist circular category code icon indicator */}
                    <div className="w-10 h-10 rounded-full border border-neutral-800 bg-neutral-900 flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-mono text-white font-extrabold">{exp.category.substring(0, 2).toUpperCase()}</span>
                    </div>

                    <div className="overflow-hidden">
                      <p className="text-xs font-semibold text-white truncate max-w-[200px] sm:max-w-[350px]">
                        {exp.note || 'Blank expense description'}
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[10px] font-mono text-neutral-500">
                        <span className="text-white flex items-center">
                          <Calendar className="w-3 h-3 text-neutral-600 mr-1" />
                          {exp.date}
                        </span>
                        <span>•</span>
                        <span className="bg-neutral-900 border border-neutral-800 text-neutral-400 px-1.5 py-0.5 rounded uppercase">
                          {exp.paymentMethod}
                        </span>
                        <span>•</span>
                        <span className="text-neutral-400">
                          {exp.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right side Amount and Operations */}
                  <div className="flex items-center space-x-4 shrink-0">
                    <span className="text-sm font-bold font-mono text-white tracking-tight">
                      -₹{exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>

                    {/* Operational controls */}
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => handleStartEdit(exp)}
                        className="p-1.5 text-neutral-500 hover:text-white transition-colors cursor-pointer rounded hover:bg-neutral-900"
                        title="Edit entry"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDelete(exp.id)}
                        className="p-1.5 text-neutral-500 hover:text-red-400 transition-colors cursor-pointer rounded hover:bg-neutral-900/50"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
