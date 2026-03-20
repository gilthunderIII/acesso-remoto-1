# 🚀 Guia de Uso — Sistema de Acesso Remoto

## Arquitetura
```
[ Agente (Go) ] → WebSocket → [ Server (Node) ] → [ Client (React) ]
```

## Como rodar

### 1. Servidor (Backend)
```bash
cd server && npm run dev
```
*Roda na porta 3001.*

### 2. Agente (no PC a ser acessado)
**Estilo TeamViewer:** O instalador não pergunta mais o servidor! Ele já vem com o IP fixo que você colocar no código (`agent-go/main.go`).

**Como gerar o instalador:**
1. Altere o IP fixo na linha 48 do arquivo `agent-go/main.go`.
2. Compile o executável rodando `go build -ldflags "-s -w -H windowsgui" -o RemotelyAgent.exe main.go`.
3. Abra o arquivo `setup.iss` no programa **Inno Setup** e clique em "Compile".
4. O seu instalador final estará na pasta `agent-go/dist`.

**No PC do Cliente:**
1. Dê um duplo clique no instalador final gerado.
2. Ele instalará tudo silenciosamente (sem perguntar nada) no `C:\RemotelyAgent`.
3. O ícone azul aparecerá ao lado do relógio. **Clique nele** para ver o **Código** e a **Senha** de acesso.

### 3. Painel do Técnico (Dashboard)
```bash
cd client && npm run dev
```
*Acesse `http://localhost:5173`*

## Fluxo de uso

1. Clique em **"Nova Conexão"** no painel
2. Digite o **Código** (ex: `123 456 789`) e a **Senha** (6 dígitos)
3. Clique em **"Conectar Agora"** — a tela do PC remoto aparece

Os dispositivos ficam **salvos automaticamente** após a primeira conexão.

---
**Nota**: Apenas UM técnico pode acessar o mesmo computador por vez.
