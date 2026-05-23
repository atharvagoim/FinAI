import React, { useState, useRef, useEffect } from 'react';
import { Message, AIInsightData } from '../types';
import { Brain, Sparkles, Send, Bot, User, RefreshCw, AlertCircle, TrendingDown, HelpCircle } from 'lucide-react';

interface AIRecommendationsProps {
  insights: AIInsightData | null;
  onRefreshInsights: () => Promise<void>;
  loadingInsights: boolean;
  isDark: boolean;
}

export default function AIRecommendations({
  insights,
  onRefreshInsights,
  loadingInsights,
  isDark,
}: AIRecommendationsProps) {
  // Chat state
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init',
      sender: 'ai',
      text: "FinAI advisor initialized. I am analyzing your expense ledgers continuously. Ask me about budget allocations, subscription checks, or future forecasting trends.",
      timestamp: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sendingMsg]);

  // Submit chat question
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || sendingMsg) return;

    const userText = inputText.trim();
    setInputText('');

    const userMsg: Message = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setSendingMsg(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('finai_token')}`,
        },
        body: JSON.stringify({
          message: userText,
          chatHistory: messages.slice(-10), // Send last 10 messages for conversation tracking
        }),
      });

      const data = await response.json();
      
      const aiResponseMsg: Message = {
        id: crypto.randomUUID(),
        sender: 'ai',
        text: data.answer || "I encountered a minor network parsing glitch. Let's trace back. Ask again?",
        timestamp: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiResponseMsg]);
    } catch (err) {
      console.error('Chat AI failed', err);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: 'ai',
          text: 'The Gemini API gateway appears temporarily offline. Please ensure your Secrets are fully declared.',
          timestamp: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSendingMsg(false);
    }
  };

  return (
    <div className={`space-y-8 p-1 sm:p-6 font-sans ${isDark ? 'text-white' : 'text-neutral-900'}`}>
      
      {/* Upper header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-6 md:mt-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Advisor</h1>
          <p className={`text-xs mt-1 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Superintelligent budgeting recommendations & instant support engine
          </p>
        </div>
        <button
          onClick={onRefreshInsights}
          disabled={loadingInsights}
          className="flex items-center space-x-2 px-4 py-2.5 bg-neutral-900 hover:border-neutral-750 text-neutral-300 text-xs font-mono border border-neutral-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-neutral-400 ${loadingInsights ? 'animate-spin' : ''}`} />
          <span>RECOMPILE INSIGHTS</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        
        {/* Left column: AI generated recommendation list cards */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between border-b border-neutral-900 pb-3">
            <h3 className="text-sm font-semibold tracking-tight uppercase tracking-wider text-neutral-400 font-mono">
              Intelligence Feed
            </h3>
            <span className="text-[10px] font-mono text-emerald-400 flex items-center space-x-1 capitalize">
              <Sparkles className="w-3 h-3 text-emerald-400 animate-pulse mr-1" />
              Direct Feed
            </span>
          </div>

          {loadingInsights && (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="p-4 bg-neutral-950 border border-neutral-900 rounded-2xl animate-pulse space-y-3">
                  <div className="w-1/3 h-2 bg-neutral-800 rounded" />
                  <div className="w-full h-3 bg-neutral-800 rounded" />
                  <div className="w-2/3 h-2.5 bg-neutral-800 rounded" />
                </div>
              ))}
            </div>
          )}

          {!loadingInsights && (!insights || !insights.recommendations || insights.recommendations.length === 0) && (
            <div className="py-20 border border-dashed border-neutral-800 rounded-2xl flex flex-col items-center justify-center text-center text-xs font-mono text-neutral-500">
              <HelpCircle className="w-8 h-8 text-neutral-600 mb-2" />
              <span>Compilation queue empty.</span>
              <button
                onClick={onRefreshInsights}
                className="text-white hover:underline mt-1 focus:outline-none"
              >
                Compile ledger metrics now
              </button>
            </div>
          )}

          {!loadingInsights && insights && insights.recommendations && insights.recommendations.length > 0 && (
            <div className="space-y-4">
              
              {/* Score breakdown card */}
              <div className="p-5 bg-neutral-950 border border-neutral-850 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider">Health Vector</span>
                  <p className="text-xl font-bold mt-1">Authorized Profile</p>
                </div>
                <div className="w-12 h-12 rounded-full border border-neutral-850 bg-neutral-900/50 flex flex-col items-center justify-center font-mono">
                  <span className="text-sm font-bold text-white">{insights.financialHealthScore}</span>
                  <span className="text-[7px] text-neutral-500">PTS</span>
                </div>
              </div>

              {/* Individual insight list cards */}
              {insights.recommendations.map((rec, id) => (
                <div
                  key={id}
                  className="p-5 bg-[#0a0a0a] border border-neutral-850 rounded-2xl hover:border-neutral-700 transition-all group flex gap-4"
                >
                  <div className="w-8 h-8 rounded-full border border-neutral-800 bg-neutral-900 shrink-0 flex items-center justify-center text-white font-mono text-[10px] font-bold group-hover:bg-white group-hover:text-black transition-colors">
                    {id + 1}
                  </div>
                  <div>
                    <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block mb-1">Recommendation</span>
                    <p className="text-xs text-neutral-300 leading-relaxed font-sans">{rec}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column: Conversational Chat Assistant wrapper */}
        <div className="lg:col-span-3 flex flex-col h-[550px] border border-neutral-850 rounded-2xl bg-neutral-950 overflow-hidden">
          
          {/* Header */}
          <div className="p-4 border-b border-neutral-900 bg-neutral-950 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full border border-neutral-800 bg-neutral-900 flex items-center justify-center">
                <Brain className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-white">FinAI Assistant</h3>
                <span className="text-[8px] font-mono text-emerald-400 uppercase tracking-wider block">Operational Live Core</span>
              </div>
            </div>
            <span className="text-[9px] font-mono text-neutral-500">GEMINI MODEL v3.5</span>
          </div>

          {/* Chat Messages Log Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs">
            {messages.map((msg) => {
              const isAi = msg.sender === 'ai';
              return (
                <div key={msg.id} className={`flex gap-3 max-w-[85%] ${isAi ? '' : 'ml-auto flex-row-reverse'}`}>
                  {/* Chat Avatar */}
                  <div className="w-7 h-7 rounded-full border border-neutral-800 bg-neutral-900 flex items-center justify-center shrink-0">
                    {isAi ? <Bot className="w-3.5 h-3.5 text-neutral-300" /> : <User className="w-3.5 h-3.5 text-neutral-300" />}
                  </div>

                  <div className="space-y-1">
                    {/* Message Bubble */}
                    <div className={`p-4.5 rounded-2xl line-clamp-none whitespace-pre-line leading-relaxed ${
                      isAi
                        ? 'bg-neutral-900 text-neutral-300 border border-neutral-800 rounded-tl-sm'
                        : 'bg-white text-black font-medium rounded-tr-sm'
                    }`}>
                      {msg.text}
                    </div>

                    {/* Timestamp */}
                    <p className={`text-[8px] font-mono text-neutral-500 ${isAi ? '' : 'text-right'}`}>
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              );
            })}

            {sendingMsg && (
              <div className="flex gap-3 max-w-[80%]">
                <div className="w-7 h-7 rounded-full border border-neutral-800 bg-neutral-900 flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5 text-neutral-300 animate-bounce" />
                </div>
                <div className="p-4 bg-neutral-900 text-neutral-500 border border-neutral-800 rounded-2xl rounded-tl-sm font-mono tracking-widest text-[10px] animate-pulse">
                  CONSULTING INTELLIGENCE FEED...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Chat text input footer */}
          <form onSubmit={handleSendChat} className="p-4 border-t border-neutral-900 bg-neutral-950 flex gap-2">
            <input
              type="text"
              required
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Query budget leakage, savings metrics..."
              className="flex-1 px-4 py-3 bg-neutral-900 text-xs border border-neutral-800 hover:border-neutral-700 outline-none rounded-xl text-white focus:border-neutral-500 transition-colors placeholder-neutral-600"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sendingMsg}
              className="px-4 bg-white hover:bg-neutral-200 text-black rounded-xl transition-all cursor-pointer flex items-center justify-center active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

        </div>

      </div>

    </div>
  );
}
