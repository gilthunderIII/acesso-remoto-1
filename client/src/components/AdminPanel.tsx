import React from 'react';
import { Users, LayoutDashboard, CreditCard, Activity, Laptop } from 'lucide-react';

const AdminPanel: React.FC = () => {
    return (
        <div className="min-h-screen bg-slate-900 text-white p-8">
            <div className="max-w-7xl mx-auto">
                <header className="flex justify-between items-center mb-12">
                    <h1 className="text-3xl font-black gradient-text">Painel Administrativo</h1>
                    <div className="flex gap-4">
                        <button className="glass px-4 py-2 rounded-lg flex items-center gap-2">
                            <Activity className="w-4 h-4 text-green-400" /> Sistema: OK
                        </button>
                    </div>
                </header>

                <div className="grid md:grid-cols-4 gap-6 mb-12">
                    <StatCard icon={<Users />} label="Usuários Ativos" value="1,280" change="+12%" />
                    <StatCard icon={<Laptop />} label="Agentes Online" value="452" change="+5%" />
                    <StatCard icon={<CreditCard />} label="Receita Mensal" value="R$ 12.500" change="+18%" />
                    <StatCard icon={<Activity />} label="Sessões Hoje" value="89" change="-2%" />
                </div>

                <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
                    <div className="p-6 border-b border-slate-700 font-bold">Gerenciamento de Planos</div>
                    <table className="w-full text-left text-slate-400">
                        <thead className="bg-slate-900/50 text-xs uppercase font-bold">
                            <tr>
                                <th className="p-4">Plano</th>
                                <th className="p-4">Assinantes</th>
                                <th className="p-4">Preço</th>
                                <th className="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            <PlanRow name="Grátis" users="890" price="R$ 0,00" status="Ativo" />
                            <PlanRow name="Técnico Pro" users="340" price="R$ 59,90" status="Ativo" color="text-blue-400" />
                            <PlanRow name="Enterprise" users="50" price="Custom" status="Ativo" />
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const StatCard = ({ icon, label, value, change }: any) => (
    <div className="glass p-6 rounded-2xl">
        <div className="text-blue-500 mb-4">{icon}</div>
        <div className="text-slate-400 text-sm mb-1">{label}</div>
        <div className="flex items-end gap-3">
            <div className="text-2xl font-bold">{value}</div>
            <div className={`text-xs mb-1 ${change.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>{change}</div>
        </div>
    </div>
);

const PlanRow = ({ name, users, price, status, color = "text-white" }: any) => (
    <tr className="border-b border-slate-700 hover:bg-white/5 transition">
        <td className={`p-4 font-bold ${color}`}>{name}</td>
        <td className="p-4">{users}</td>
        <td className="p-4">{price}</td>
        <td className="p-4">
            <span className="px-2 py-1 bg-green-500/10 text-green-400 text-xs rounded-full">{status}</span>
        </td>
    </tr>
)

export default AdminPanel;
