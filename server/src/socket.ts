import { Server as SocketIOServer } from 'socket.io';
import { WebSocket, WebSocketServer } from 'ws';
import { PrismaClient } from '@prisma/client';

export function setupSocketHandlers(io: SocketIOServer, wss: WebSocketServer, prisma: PrismaClient) {
  
  // Maps to track connected agents and clients
  const agents = new Map<string, WebSocket>(); // accessCode -> WebSocket
  const socketToCode = new Map<WebSocket, string>(); // WebSocket -> accessCode
  const clients = new Map<string, string>(); // socketId -> accessCode
  const activeSessions = new Map<string, string>(); // accessCode -> clientId (socketId)

  // --- RAW WEBSOCKET HANDLERS (AGENT) ---
  wss.on('connection', (ws: WebSocket) => {
    console.log('New Agent WS connection');

    ws.on('message', async (data, isBinary) => {
      if (isBinary) {
        const buffer = data as Buffer;
        if (buffer.length > 0 && buffer.readUInt8(0) === 0) {
          const code = socketToCode.get(ws);
          if (code) {
            const targetSocketId = clients.get(code);
            if (targetSocketId) {
              io.to(targetSocketId).emit('screen-binary', buffer.subarray(1));
            }
          }
        }
        return;
      }
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'register':
            agents.set(message.accessCode, ws);
            socketToCode.set(ws, message.accessCode);
            console.log(`Agent registered via WS: ${message.accessCode}`);
            await prisma.computer.upsert({
              where: { accessCode: message.accessCode },
              update: { isOnline: true, lastSeen: new Date() },
              create: { 
                name: 'Remote PC', 
                accessCode: message.accessCode, 
                password: message.password || '123456',
                isOnline: true 
              }
            });
            break;

          case 'offer':
          case 'answer':
          case 'ice-candidate':
            if (message.targetId) {
              const code = socketToCode.get(ws);
              io.to(message.targetId).emit(message.type, { 
                senderId: code, 
                data: message.data 
              });
            }
            break;
            
          case 'screen-frame':
            // Relay from Agent to specific Client (via Socket.io)
            if (message.targetId) {
              const code = socketToCode.get(ws);
              io.to(message.targetId).emit('screen-frame', { 
                senderId: code, 
                frame: message.frame 
              });
            }
            break;
        }
      } catch (e) {
        console.error('Error handling agent message:', e);
      }
    });

    ws.on('close', async () => {
      const code = socketToCode.get(ws);
      if (code) {
        agents.delete(code);
        socketToCode.delete(ws);
        console.log(`Agent disconnected: ${code}`);
        try {
          await prisma.computer.update({
            where: { accessCode: code },
            data: { isOnline: false }
          });
        } catch {}
      }
    });
  });

  // --- SOCKET.IO HANDLERS (TECHNICIAN DASHBOARD) ---
  io.on('connection', (socket) => {
    console.log('New Dashboard connection:', socket.id);

    socket.on('input-binary', (buffer: Buffer) => {
      const accessCode = clients.get(socket.id);
      if (accessCode) {
        const agentWs = agents.get(accessCode);
        if (agentWs && agentWs.readyState === WebSocket.OPEN) {
          agentWs.send(buffer);
        }
      }
    });

    socket.on('client-connect', async (data: { accessCode: string, password?: string, userId?: string }) => {
      const { accessCode, password, userId } = data;
      const agentWs = agents.get(accessCode);

      if (agentWs && agentWs.readyState === WebSocket.OPEN) {
        // --- EXCLUSIVITY CHECK ---
        const existingClient = activeSessions.get(accessCode);
        if (existingClient && existingClient !== socket.id) {
          console.log(`Connection rejected: Agent ${accessCode} is already busy with client ${existingClient}`);
          socket.emit('error-msg', { message: 'Esta máquina já está sendo acessada por outro técnico.' });
          return;
        }

        console.log(`Dashboard ${socket.id} connecting to Agent ${accessCode}`);
        
        // --- PERSISTENCE LOGIC ---
        // If a userId is provided and the connection is successful, 
        // associate this computer with the user in the DB.
        if (userId) {
          try {
            await prisma.computer.update({
              where: { accessCode },
              data: { userId: userId }
            });
            console.log(`Associated agent ${accessCode} with user ${userId}`);
          } catch (e) {
            console.error('Persistence error:', e);
          }
        }

        clients.set(socket.id, accessCode);
        activeSessions.set(accessCode, socket.id);
        
        // Notify agent via raw WS
        agentWs.send(JSON.stringify({ 
          type: 'connection-request', 
          clientId: socket.id 
        }));
      } else {
        socket.emit('error-msg', { message: 'Agent offline' });
      }
    });

    // Relay from Client to Agent
    const relayToAgent = (type: string, data: any) => {
      const accessCode = clients.get(socket.id);
      if (accessCode) {
        const agentWs = agents.get(accessCode);
        if (agentWs && agentWs.readyState === WebSocket.OPEN) {
          agentWs.send(JSON.stringify({ 
            type, 
            senderId: socket.id, 
            data: data // Use 'data' consistently
          }));
        }
      }
    };

    socket.on('offer', (data) => relayToAgent('offer', data));
    socket.on('answer', (data) => relayToAgent('answer', data));
    socket.on('ice-candidate', (data) => relayToAgent('ice-candidate', data));
    socket.on('input', (data) => relayToAgent('input', data));

    socket.on('disconnect', () => {
      const code = clients.get(socket.id);
      if (code) {
        if (activeSessions.get(code) === socket.id) {
          activeSessions.delete(code);
        }
      }
      clients.delete(socket.id);
    });
  });
}
