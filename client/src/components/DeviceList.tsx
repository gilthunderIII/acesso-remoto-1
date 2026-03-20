import React, { useEffect, useState } from 'react';
import { 
  Search, 
  Plus, 
  Monitor, 
  MoreVertical, 
  ExternalLink, 
  User, 
  Filter,
  ArrowUpDown,
  X,
  Lock,
  Hash,
  Loader2,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';

interface Device {
  id: string;
  name: string;
  accessCode: string;
  isOnline: boolean;
  lastSeen: string;
}

const DeviceListV2: React.FC = () => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('devices');
  const [showModal, setShowModal] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const userId = "tech-123";
  const navigate = useNavigate();

  useEffect(() => {
    fetchDevices();
    const interval = setInterval(fetchDevices, 10000);
    return () => clearInterval(interval);
  }, []);

  function fetchDevices() {
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
    fetch(`${API_URL}/api/devices/${userId}`)
      .then(res => res.json())
      .then(data => setDevices(Array.isArray(data) ? data : []))
      .catch(err => console.error("Error fetching devices:", err));
  }

  async function handleConnect() {
    const code = codeInput.replace(/\s/g, '');
    if (!code || !passInput) {
      setConnectError('Preencha o código e a senha.');
      return;
    }
    setConnecting(true);
    setConnectError('');

    // API Base URL
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

    // Validate code+password against the server before connecting
    try {
      const res = await fetch(`${API_URL}/api/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: code, password: passInput }),
      });
      const data = await res.json();

      if (!res.ok || !data.valid) {
        setConnectError(data.message || 'Código ou senha inválidos.');
        setConnecting(false);
        return;
      }

      // Navigate to viewer with code + password
      navigate(`/viewer?code=${code}&password=${passInput}&userId=${userId}`);
    } catch {
      setConnectError('Servidor offline. Verifique a conexão.');
      setConnecting(false);
    }
  }

  function openModal() {
    setCodeInput('');
    setPassInput('');
    setConnectError('');
    setShowModal(true);
  }

  const filteredDevices = devices.filter(d => 
    d.name.toLowerCase().includes(search.toLowerCase()) || 
    d.accessCode.includes(search)
  );

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Meus Dispositivos</h1>
            <p className="text-sm text-slate-500">Gerencie e acesse seus computadores remotos</p>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input 
                type="text" 
                placeholder="Buscar dispositivo ou ID..."
                className="pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 transition-all w-72"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button 
              onClick={openModal}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-lg shadow-blue-200 active:scale-95"
            >
              <Plus className="w-4 h-4" /> Nova Conexão
            </button>
          </div>
        </header>

        {/* Filters */}
        <div className="px-8 py-4 flex items-center gap-6 text-sm font-medium text-slate-600 bg-white/50 border-b border-slate-100">
          <div className="flex items-center gap-2 text-blue-600 border-b-2 border-blue-600 pb-0.5">
            Todos <span className="text-[10px] bg-blue-100 px-1.5 rounded-full">{devices.length}</span>
          </div>
          <div className="flex items-center gap-2">
            Online <span className="text-[10px] bg-green-100 text-green-700 px-1.5 rounded-full">{devices.filter(d => d.isOnline).length}</span>
          </div>
          <div className="flex items-center gap-2">
            Offline <span className="text-[10px] bg-slate-200 px-1.5 rounded-full">{devices.filter(d => !d.isOnline).length}</span>
          </div>
          <div className="flex-1"></div>
          <button className="flex items-center gap-2 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">
            <Filter className="w-4 h-4" /> Filtrar
          </button>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto px-8 py-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-[11px] font-bold uppercase tracking-widest border-b border-slate-100">
                  <th className="px-6 py-4"><div className="flex items-center gap-2">NOME <ArrowUpDown className="w-3 h-3" /></div></th>
                  <th className="px-6 py-4">ID DO REMOTELY</th>
                  <th className="px-6 py-4">PERFIL</th>
                  <th className="px-6 py-4">STATUS</th>
                  <th className="px-6 py-4 text-right">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredDevices.length > 0 ? (
                  filteredDevices.map((device) => (
                    <tr key={device.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-xl bg-slate-100 ${device.isOnline ? 'text-blue-500' : 'text-slate-400'}`}>
                            <Monitor className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-800 leading-none mb-1">{device.name}</div>
                            <div className="text-[11px] text-slate-400 font-medium uppercase tracking-tighter">ESTAÇÃO DE TRABALHO</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className="font-mono text-slate-600 bg-slate-100 px-3 py-1 rounded-lg text-sm border border-slate-200">
                          {device.accessCode.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-slate-500">
                        <div className="flex items-center gap-2 text-sm"><User className="w-4 h-4 opacity-40" /> Comum</div>
                      </td>
                      <td className="px-6 py-5">
                        {device.isOnline ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-bold border border-green-100">
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span> Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-bold border border-slate-200">
                            Offline
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {device.isOnline ? (
                            <button
                              onClick={() => {
                                setCodeInput(device.accessCode);
                                openModal();
                              }}
                              className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all shadow-md shadow-blue-100 active:scale-95"
                              title="Conectar"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="p-2.5 bg-slate-100 text-slate-400 rounded-xl" title="Offline">
                              <WifiOff className="w-4 h-4" />
                            </span>
                          )}
                          <button className="p-2.5 hover:bg-slate-200 text-slate-400 rounded-xl transition-colors">
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                          <Wifi className="w-8 h-8 text-slate-300" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-800">Nenhum dispositivo salvo</p>
                          <p className="text-sm text-slate-400">Clique em "Nova Conexão" para conectar ao primeiro computador</p>
                        </div>
                        <button onClick={openModal} className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition">
                          + Nova Conexão
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* ─── Nova Conexão Modal ─────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-900 px-8 py-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">Nova Conexão</h2>
                <p className="text-slate-400 text-sm mt-0.5">Insira o ID e a senha do computador remoto</p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-500 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-8 space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-widest">
                  Código do Dispositivo
                </label>
                <div className="relative">
                  <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="123 456 789"
                    className="w-full pl-11 pr-4 py-4 bg-slate-100 rounded-xl text-slate-900 font-mono text-lg outline-none focus:ring-2 focus:ring-blue-500 transition"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    maxLength={11}
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-widest">
                  Senha do Dispositivo
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="password"
                    placeholder="••••••"
                    className="w-full pl-11 pr-4 py-4 bg-slate-100 rounded-xl text-slate-900 font-mono text-lg outline-none focus:ring-2 focus:ring-blue-500 transition"
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
                  />
                </div>
              </div>

              {connectError && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">
                  <X className="w-4 h-4 flex-shrink-0" />
                  {connectError}
                </div>
              )}

              <button
                onClick={handleConnect}
                disabled={connecting}
                className="w-full flex items-center justify-center gap-2 py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-blue-200 active:scale-95"
              >
                {connecting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Conectando...</>
                ) : (
                  <><ExternalLink className="w-4 h-4" /> Conectar Agora</>
                )}
              </button>

              <p className="text-center text-xs text-slate-400">
                O código e a senha são gerados automaticamente pelo agente instalado no computador remoto.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeviceListV2;
