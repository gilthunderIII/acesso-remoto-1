import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Monitor, Shield, Zap, Power, FileText, Upload, Download, Folder } from 'lucide-react';

const RemoteViewer: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [accessCode] = useState(searchParams.get('code') || '');
  const [password] = useState(searchParams.get('password') || '');  
  const [isConnected, setIsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<'stream' | 'files'>('stream');
  const [error, setError] = useState('');
  const userId = searchParams.get('userId') || "tech-123";
  const socketRef = useRef<Socket | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastMoveTime = useRef<number>(0);

  useEffect(() => {
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
    socketRef.current = io(API_URL);

    socketRef.current.on('screen-binary', (buffer: ArrayBuffer) => {
      const blob = new Blob([buffer], { type: 'image/jpeg' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        if (canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          const maxWidth = window.innerWidth * 0.9;
          const scale = maxWidth / img.width;
          canvasRef.current.width = img.width;
          canvasRef.current.height = img.height;
          ctx?.drawImage(img, 0, 0);
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    });

    socketRef.current.on('error-msg', (data) => {
      setError(data.message);
      setIsConnected(false);
    });

    if (accessCode && password) {
      setTimeout(() => connect(), 800);
    }

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const connect = () => {
    if (!accessCode) return;
    socketRef.current?.emit('client-connect', { accessCode, password, userId });
    setIsConnected(true);
    setError('');
  };

  const sendInputBinary = (action: number, px: number, py: number, keyCode: number = 0) => {
    if (!isConnected) return;
    const buffer = new ArrayBuffer(14);
    const view = new DataView(buffer);
    view.setUint8(0, 1);
    view.setUint8(1, action);
    view.setFloat32(2, px, true);
    view.setFloat32(6, py, true);
    view.setUint32(10, keyCode, true);
    socketRef.current?.emit('input-binary', buffer);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !isConnected) return;
    const rect = canvasRef.current.getBoundingClientRect();
    sendInputBinary(1, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height, 0);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!canvasRef.current || !isConnected) return;
    const rect = canvasRef.current.getBoundingClientRect();
    sendInputBinary(2, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isConnected) return;
    sendInputBinary(3, 0, 0, e.keyCode);
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isConnected) return;
    sendInputBinary(4, 0, 0, e.keyCode);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !isConnected) return;
    const now = Date.now();
    if (now - lastMoveTime.current < 15) return;
    lastMoveTime.current = now;
    const rect = canvasRef.current.getBoundingClientRect();
    sendInputBinary(0, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height, 0);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-white p-4">
      {!isConnected ? (
        <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl w-full max-w-md border border-slate-700">
          <div className="flex justify-center mb-6">
            <Monitor className="w-16 h-16 text-blue-500" />
          </div>
          <h1 className="text-2xl font-bold text-center mb-2">Acesso Remoto Web</h1>
          <p className="text-slate-400 text-center mb-6">
            {accessCode ? `Conectando ao dispositivo ${accessCode.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}...` : 'Código de acesso não fornecido.'}
          </p>
          
          {error && <p className="text-red-400 text-sm mb-4 text-center">{error}</p>}

          {!error && accessCode && (
            <div className="flex items-center justify-center gap-2 text-blue-400">
              <div className="animate-spin w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full"></div>
              Aguardando resposta do agente...
            </div>
          )}

          {!accessCode && (
            <button
              onClick={connect}
              className="w-full py-4 bg-blue-600 hover:bg-blue-500 transition-colors rounded-lg font-bold text-lg flex items-center justify-center gap-2"
            >
              <Zap className="w-5 h-5" /> Conectar Agora
            </button>
          )}
        </div>
      ) : (
        <div className="w-full h-screen flex flex-col">
          <div className="bg-slate-800 p-4 border-b border-slate-700 flex justify-between items-center">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3 border-r border-slate-700 pr-6">
                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                <span className="font-mono font-bold">{accessCode}</span>
              </div>
              <div className="flex gap-1">
                <button 
                  onClick={() => setActiveTab('stream')}
                  className={`px-4 py-2 rounded-lg flex items-center gap-2 transition ${activeTab === 'stream' ? 'bg-blue-600' : 'hover:bg-white/5'}`}
                >
                  <Monitor className="w-4 h-4" /> Tela
                </button>
                <button 
                  onClick={() => setActiveTab('files')}
                  className={`px-4 py-2 rounded-lg flex items-center gap-2 transition ${activeTab === 'files' ? 'bg-blue-600' : 'hover:bg-white/5'}`}
                >
                  <Folder className="w-4 h-4" /> Arquivos
                </button>
              </div>
            </div>
            <button 
              onClick={() => { setIsConnected(false); }}
              className="px-4 py-2 bg-red-600 rounded-lg hover:bg-red-500 text-sm font-bold shadow-lg shadow-red-900/20"
            >
              Parar Acesso
            </button>
          </div>
          
          <div className="flex-1 bg-black flex items-center justify-center overflow-auto p-4">
            {activeTab === 'stream' ? (
              <div className="relative shadow-2xl border border-slate-800">
                <canvas 
                  ref={canvasRef} 
                  tabIndex={0}
                  onClick={handleCanvasClick}
                  onContextMenu={handleContextMenu}
                  onMouseMove={handleMouseMove}
                  onKeyDown={handleKeyDown}
                  onKeyUp={handleKeyUp}
                  className="max-w-full max-h-[85vh] cursor-crosshair outline-none" 
                />
              </div>
            ) : (
              <div className="w-full max-w-4xl bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden self-start mt-8 mx-auto">
                <div className="p-6 border-b border-slate-700 flex justify-between items-center">
                  <h2 className="font-bold flex items-center gap-2"><Folder className="text-blue-400" /> C:\Users\RemoteUser\Desktop</h2>
                  <button className="bg-blue-600 px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-bold">
                    <Upload className="w-4 h-4" /> Enviar Arquivo
                  </button>
                </div>
                <div className="p-4">
                  <FileItem name="projeto_final.pdf" size="2.4 MB" date="Hoje, 11:20" />
                  <FileItem name="foto_perfil.jpg" size="842 KB" date="20/03/2026" />
                  <FileItem name="notas.txt" size="12 KB" date="19/03/2026" />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const FileItem = ({ name, size, date }: any) => (
  <div className="flex justify-between items-center p-4 hover:bg-white/5 rounded-xl transition group">
    <div className="flex items-center gap-4">
      <div className="p-3 bg-slate-700 rounded-lg group-hover:bg-blue-500/20 transition">
        <FileText className="w-5 h-5 text-blue-400" />
      </div>
      <div>
        <div className="font-bold text-slate-200">{name}</div>
        <div className="text-xs text-slate-500">{size} • {date}</div>
      </div>
    </div>
    <button className="p-2 hover:bg-white/10 rounded-full transition">
      <Download className="w-5 h-5 text-slate-400" />
    </button>
  </div>
)

export default RemoteViewer;
