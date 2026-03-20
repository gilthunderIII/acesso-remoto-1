import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { setupSocketHandlers } from './socket';

import { WebSocketServer } from 'ws'; // npm install ws

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const { pathname } = new URL(request.url || '', `http://${request.headers.host}`);
  if (pathname === '/agent-ws') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  }
});

const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.send({ status: 'ok', time: new Date() });
});

// Download endpoints for the native Windows agent
import path from 'path';
const AGENT_DIR = path.join(process.cwd(), '..', 'agent-go');

app.get('/download/agent', (req, res) => {
  const file = path.join(AGENT_DIR, 'RemotelyAgent.exe');
  res.download(file, 'RemotelyAgent.exe');
});

app.get('/download/installer', (req, res) => {
  const file = path.join(AGENT_DIR, 'dist', 'Setup_Remotely_v1.0.0.exe');
  res.download(file, 'Setup_Remotely_v1.0.0.exe');
});


// ── Validate code + password before connection ──────────────────────────────
app.post('/api/validate', async (req, res) => {
  const { accessCode, password } = req.body;
  if (!accessCode || !password) {
    return res.status(400).json({ valid: false, message: 'Código e senha são obrigatórios.' });
  }
  try {
    const computer = await prisma.computer.findUnique({ where: { accessCode } });
    if (!computer) {
      return res.status(404).json({ valid: false, message: 'Código de acesso não encontrado.' });
    }
    if (computer.password !== password) {
      return res.status(401).json({ valid: false, message: 'Senha incorreta.' });
    }
    if (!computer.isOnline) {
      return res.status(409).json({ valid: false, message: 'Este computador está offline.' });
    }
    return res.json({ valid: true, name: computer.name, accessCode: computer.accessCode });
  } catch (e) {
    return res.status(500).json({ valid: false, message: 'Erro interno do servidor.' });
  }
});

// List devices for a user
app.get('/api/devices/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const devices = await prisma.computer.findMany({
      where: { userId },
      orderBy: { isOnline: 'desc' }
    });
    res.json(devices);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch devices' });
  }
});

// Setup Socket.io handlers
setupSocketHandlers(io, wss, prisma);

async function seed() {
  try {
    await prisma.user.upsert({
      where: { id: 'tech-123' },
      update: {},
      create: {
        id: 'tech-123',
        email: 'tech@remotely.com',
        password: 'password123',
        name: 'Técnico de Teste',
        role: 'TECHNICIAN'
      }
    });
    console.log('Seed: Test user tech-123 is ready');
  } catch(e) {
    console.error('Seed error:', e);
  }
}
seed();

server.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} at 0.0.0.0`);
});
