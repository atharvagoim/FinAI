import { LayoutDashboard, ReceiptText, BrainCircuit, Scan, LogOut, Moon, Sun } from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setTab: (tab: string) => void;
  user: { name: string; email: string };
  onLogout: () => void;
  isDark: boolean;
  toggleTheme: () => void;
}

export default function Sidebar({ currentTab, setTab, user, onLogout, isDark, toggleTheme }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'expenses', label: 'Ledger Logs', icon: ReceiptText },
    { id: 'ai', label: 'AI Advisor', icon: BrainCircuit },
    { id: 'smart-tools', label: 'Smart Scanners', icon: Scan },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-neutral-900 border-r border-neutral-800 text-neutral-300 h-screen sticky top-0 font-sans">
        {/* Brand */}
        <div className="p-6 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-2xl font-bold tracking-tighter text-white">Fin<span className="text-neutral-400">AI</span></span>
          </div>
          <span className="px-2 py-0.5 text-[9px] font-mono tracking-wider border border-neutral-700 rounded text-neutral-400 uppercase">v1.1</span>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 p-4 space-y-2 mt-4">
          <p className="px-3 text-[10px] font-mono text-neutral-500 uppercase tracking-widest mb-3">Core Modules</p>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center space-x-3 px-3 py-3 rounded-xl transition-all duration-150 cursor-pointer text-sm ${
                  isActive
                    ? 'bg-white text-black font-semibold'
                    : 'hover:bg-neutral-800 hover:text-white text-neutral-400'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-black' : 'text-neutral-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User profile & bottom operations */}
        <div className="p-4 border-t border-neutral-800 space-y-4">
          <div className="flex items-center justify-between px-3">
            <div className="flex flex-col">
              <span className="text-xs font-mono text-neutral-500 uppercase">Appearance</span>
              <span className="text-xs text-neutral-300">{isDark ? 'Dark Interface' : 'Light Interface'}</span>
            </div>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors cursor-pointer"
              title="Toggle Theme Mode"
            >
              {isDark ? <Sun className="w-4 h-4 text-white" /> : <Moon className="w-4 h-4 text-neutral-400" />}
            </button>
          </div>

          <div className="flex items-center justify-between p-3 bg-neutral-950 rounded-xl border border-neutral-800">
            <div className="overflow-hidden mr-2">
              <p className="text-sm font-semibold text-white truncate">{user.name}</p>
              <p className="text-xs text-neutral-500 truncate">{user.email}</p>
            </div>
            <button
              onClick={onLogout}
              className="p-1 rounded text-neutral-500 hover:text-white transition-colors cursor-pointer"
              title="Log out of session"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <div className="md:hidden flex items-center justify-between bg-neutral-900 px-6 py-4 border-b border-neutral-800 fixed top-0 w-full z-50">
        <span className="text-xl font-bold tracking-tighter text-white">Fin<span className="text-neutral-400">AI</span></span>
        <div className="flex items-center space-x-3">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-neutral-800 text-neutral-300 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-white" /> : <Moon className="w-3.5 h-3.5 text-neutral-400" />}
          </button>
          <button
            onClick={onLogout}
            className="p-2 rounded-lg bg-neutral-800 text-neutral-400 transition-colors cursor-pointer"
            title="Log out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <nav className="md:hidden flex items-center justify-around bg-neutral-900 border-t border-neutral-800 fixed bottom-0 w-full py-2 z-50 px-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center space-y-1 py-1.5 px-3 rounded-lg transition-colors cursor-pointer ${
                isActive ? 'text-white' : 'text-neutral-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
