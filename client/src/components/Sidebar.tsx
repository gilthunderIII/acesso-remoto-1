import React from 'react';
import { 
  Home, 
  Clock, 
  Monitor, 
  MessageSquare, 
  Settings, 
  ShieldCheck, 
  HelpCircle
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const navItems = [
    { id: 'home', icon: Home, label: 'Início' },
    { id: 'recents', icon: Clock, label: 'Sessões Recentes' },
    { id: 'devices', icon: Monitor, label: 'Meus Dispositivos' },
    { id: 'chat', icon: MessageSquare, label: 'Chat e Suporte' },
    { id: 'management', icon: ShieldCheck, label: 'Gerenciamento' },
  ];

  return (
    <div className="w-64 h-screen bg-[#0E1525] text-slate-300 flex flex-col border-r border-slate-800">
      <div className="p-6 flex items-center gap-3 mb-4">
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
          <Monitor className="text-white w-5 h-5" />
        </div>
        <span className="font-bold text-white text-xl tracking-tight">Remotely</span>
      </div>

      <nav className="flex-1 px-4">
        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4 ml-2">
          ACESSO REMOTO
        </div>
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all mb-1 group ${
              activeTab === item.id 
              ? 'bg-blue-600/10 text-blue-400 font-medium' 
              : 'hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon className={`w-5 h-5 ${activeTab === item.id ? 'text-blue-500' : 'text-slate-500 group-hover:text-slate-300'}`} />
            <span className="text-sm">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-800 transition-colors mb-2">
          <Settings className="w-5 h-5 text-slate-500" />
          <span className="text-sm">Configurações</span>
        </button>
        <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-800 transition-colors mb-3">
          <HelpCircle className="w-5 h-5 text-slate-500" />
          <span className="text-sm">Feedback</span>
        </button>
        <a
          href={`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/download/installer`}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 transition-colors text-white text-xs font-bold"
          title="Baixar instalador EXE do agente Windows"
        >
          ⬇ Instalar Agente (Windows)
        </a>
      </div>

      <div className="p-6 bg-slate-900/50 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-500 font-bold border border-blue-500/30">
          TT
        </div>
        <div className="overflow-hidden">
          <div className="text-sm font-bold text-white truncate">Técnico de Teste</div>
          <div className="text-xs text-slate-500 truncate">Plano Enterprise</div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
