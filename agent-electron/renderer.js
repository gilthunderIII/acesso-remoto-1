const generateCode = () => Math.floor(100000000 + Math.random() * 900000000).toString();
const generatePass = () => Math.floor(100000 + Math.random() * 900000).toString();

const accessCode = generateCode();
const password = generatePass();

window.electronAPI.showCredentials({ code: accessCode, password });

const wsUrl = "wss://acesso-remoto-1-production.up.railway.app/agent-ws";
// Use localhost if testing locally: "ws://localhost:3001/agent-ws"
const ws = new WebSocket(wsUrl);

let rtcConfigurations = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

let peers = {};

async function getScreenStream() {
  const sources = await window.electronAPI.getDesktopSources({ types: ['screen'] });
  const primarySource = sources[0];

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: primarySource.id,
        minFrameRate: 30,
        maxFrameRate: 60
      }
    }
  });
  return stream;
}

ws.onopen = () => {
    console.log('Agent connected to signaling server');
    ws.send(JSON.stringify({
        type: 'register',
        accessCode,
        password
    }));
};

ws.onmessage = async (event) => {
    const msg = JSON.parse(event.data);
    
    if (msg.type === 'connection-request') {
        const clientId = msg.clientId;
        
        if (peers[clientId]) {
            peers[clientId].close();
        }

        const pc = new RTCPeerConnection(rtcConfigurations);
        peers[clientId] = pc;

        pc.onicecandidate = (e) => {
            if (e.candidate) {
                ws.send(JSON.stringify({ type: 'ice-candidate', targetId: clientId, data: e.candidate }));
            }
        };

        const stream = await getScreenStream();
        stream.getTracks().forEach(track => pc.addTrack(track, stream));

        const dataChannel = pc.createDataChannel('inputs');
        dataChannel.onmessage = (e) => {
            try {
                const input = JSON.parse(e.data);
                window.electronAPI.sendInput(input);
            } catch(err) {}
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        
        ws.send(JSON.stringify({ type: 'offer', targetId: clientId, data: pc.localDescription }));
        
    } else if (msg.type === 'answer') {
        const pc = peers[msg.senderId];
        if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
        }
    } else if (msg.type === 'ice-candidate') {
        const pc = peers[msg.senderId];
        if (pc && msg.data) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.data));
        }
    } else if (msg.type === 'client-disconnect') {
        if (peers[msg.clientId]) {
            peers[msg.clientId].close();
            delete peers[msg.clientId];
        }
    } else if (msg.type === 'input') {
        try {
            window.electronAPI.sendInput(msg.data);
        } catch(err) {}
    }
};
