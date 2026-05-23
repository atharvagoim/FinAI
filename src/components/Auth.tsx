import React, { useState } from 'react';

interface AuthProps {
  onAuthSuccess: (token: string, user: { id: string; name: string; email: string; monthlyIncome: number; savingsGoal: number }) => void;
}

export default function Auth({ onAuthSuccess }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('50000');
  const [savingsGoal, setSavingsGoal] = useState('15000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/signup';
      const body = isLogin 
        ? { email, password }
        : { name, email, password, monthlyIncome: Number(monthlyIncome), savingsGoal: Number(savingsGoal) };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      onAuthSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070707] px-4 font-sans select-none relative overflow-hidden">
      {/* Decorative Minimal background curves */}
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-neutral-900/40 blur-3xl" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-neutral-900/40 blur-3xl" />

      <div className="w-full max-w-md bg-[#0f0f0f] border border-neutral-800 rounded-2xl p-8 shadow-2xl relative z-10 transition-all duration-300">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center space-x-2 mb-2">
            <span className="text-3xl font-bold tracking-tighter text-white">Fin<span className="text-neutral-400">AI</span></span>
          </div>
          <p className="text-xs text-neutral-400 font-mono tracking-widest uppercase">Autonomous Financial Layer</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-neutral-900 border border-red-900/50 text-red-400 text-xs rounded-xl font-mono flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="hover:text-white transition-colors">&times;</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isLogin && (
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-neutral-400 uppercase tracking-wider">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                className="w-full px-4 py-3 bg-[#151515] border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors placeholder-neutral-600"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-neutral-400 uppercase tracking-wider">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-4 py-3 bg-[#151515] border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors placeholder-neutral-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-neutral-400 uppercase tracking-wider">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 bg-[#151515] border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors placeholder-neutral-600"
            />
          </div>

          {!isLogin && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-neutral-400 uppercase tracking-wider">Monthly Income (₹)</label>
                <input
                  type="number"
                  required
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                  className="w-full px-4 py-3 bg-[#151515] border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-neutral-400 uppercase tracking-wider">Savings Goal (₹)</label>
                <input
                  type="number"
                  required
                  value={savingsGoal}
                  onChange={(e) => setSavingsGoal(e.target.value)}
                  className="w-full px-4 py-3 bg-[#151515] border border-neutral-800 focus:border-white text-white text-sm rounded-xl outline-none transition-colors"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-white hover:bg-neutral-200 text-black font-medium text-sm rounded-xl transition-all shadow-md active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none mt-2"
          >
            {loading ? 'Executing Engine...' : isLogin ? 'Access FinAI Dashboard' : 'Deploy Account'}
          </button>
        </form>

        <div className="mt-8 text-center border-t border-neutral-900 pt-6">
          <p className="text-xs text-neutral-400">
            {isLogin ? "No financial identity registered?" : "Already initiated?"}{' '}
            <button
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="text-white hover:underline focus:outline-none ml-1 font-medium"
            >
              {isLogin ? 'Register New Identity' : 'Resume Existing Session'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
