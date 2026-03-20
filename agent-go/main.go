package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/getlantern/systray"
	"golang.org/x/sys/windows/registry"
	"nhooyr.io/websocket"
	"nhooyr.io/websocket/wsjson"
)

// ─── Config ────────────────────────────────────────────────────────────────────
const appName = "RemotelyAgent"
const configFileName = "config.json"
const installDir = `C:\RemotelyAgent`

type AgentConfig struct {
	ServerURL string `json:"serverUrl"`
}

func loadOrCreateConfig() AgentConfig {
	configPath := filepath.Join(installDir, configFileName)

	// Try to read existing config
	data, err := os.ReadFile(configPath)
	if err == nil {
		var cfg AgentConfig
		if json.Unmarshal(data, &cfg) == nil && cfg.ServerURL != "" {
			log.Println("Config loaded:", cfg.ServerURL)
			return cfg
		}
	}

	// Default config — point to fixed central server (TeamViewer style)
	defaultCfg := AgentConfig{
		// MUDANÇA: Coloque aqui o Domínio do seu servidor no Railway (use wss:// em vez de ws://)
		ServerURL: "wss://seu-projeto.up.railway.app/agent-ws", 
	}

	// Write default config to disk so user can edit it
	os.MkdirAll(installDir, 0755)
	cfgBytes, _ := json.MarshalIndent(defaultCfg, "", "  ")
	os.WriteFile(configPath, cfgBytes, 0644)
	log.Println("Default config created at:", configPath)
	return defaultCfg
}

// ─── State ─────────────────────────────────────────────────────────────────────
var (
	serverURL     string
	accessCode    string
	password      string
	isStreaming   bool
	currentClient string
	streamMu      sync.Mutex
	globalWS      *websocket.Conn
)

// ─── Main ──────────────────────────────────────────────────────────────────────
func main() {
	cfg := loadOrCreateConfig()
	serverURL = cfg.ServerURL

	// Generate codes once
	accessCode = strconv.Itoa(rand.Intn(900000000) + 100000000)
	password = strconv.Itoa(rand.Intn(900000) + 100000)

	log.Printf("Remotely Agent | Server: %s | Code: %s | Pass: %s", serverURL, accessCode, password)

	// Register auto-start with Windows
	registerAutoStart()

	// Start system tray (blocks until quit)
	systray.Run(onTrayReady, onTrayExit)
}

// ─── Tray Setup ────────────────────────────────────────────────────────────────
func onTrayReady() {
	systray.SetIcon(buildIcon())
	systray.SetTitle("Remotely")
	systray.SetTooltip("Remotely - Acesso Remoto Ativo")

	mInfo   := systray.AddMenuItem("📋  Ver ID e Senha", "Mostrar credenciais de acesso")
	systray.AddSeparator()
	mQuit   := systray.AddMenuItem("✕  Sair", "Encerrar o agente")

	// Connect to server in background
	go connectToServer()

	// Handle menu clicks
	go func() {
		for {
			select {
			case <-mInfo.ClickedCh:
				showInfoDialog()
			case <-mQuit.ClickedCh:
				systray.Quit()
			}
		}
	}()
}

func onTrayExit() {
	log.Println("Remotely Agent stopped.")
}

// ─── Info Dialog ───────────────────────────────────────────────────────────────
func showInfoDialog() {
	msg := fmt.Sprintf(
		"Código de Acesso: %s\nSenha: %s\n\nFornece estas credenciais ao técnico.",
		formatCode(accessCode), password,
	)
	// Use PowerShell MessageBox (no external GUI library needed)
	cmd := exec.Command("powershell", "-WindowStyle", "Hidden", "-Command",
		fmt.Sprintf(
			`Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show("%s", "Remotely - Suas Credenciais", "OK", "Information")`,
			msg,
		),
	)
	cmd.Run()
}

func formatCode(code string) string {
	if len(code) == 9 {
		return code[0:3] + " " + code[3:6] + " " + code[6:9]
	}
	return code
}

// ─── Auto-start Registry ───────────────────────────────────────────────────────
func registerAutoStart() {
	if runtime.GOOS != "windows" {
		return
	}
	exePath, err := os.Executable()
	if err != nil {
		log.Println("Could not get executable path:", err)
		return
	}
	k, _, err := registry.CreateKey(
		registry.CURRENT_USER,
		`Software\Microsoft\Windows\CurrentVersion\Run`,
		registry.SET_VALUE,
	)
	if err != nil {
		log.Println("Registry error:", err)
		return
	}
	defer k.Close()
	k.SetStringValue(appName, exePath)
	log.Println("Auto-start registered:", exePath)
}

// ─── WebSocket Client ──────────────────────────────────────────────────────────
func connectToServer() {
	for {
		err := dialAndServe()
		if err != nil {
			log.Printf("WS error: %v — retrying in 5s", err)
		}
		time.Sleep(5 * time.Second)
	}
}

func dialAndServe() error {
	ctx := context.Background()
	conn, _, err := websocket.Dial(ctx, serverURL, nil)
	if err != nil {
		return err
	}
	defer conn.Close(websocket.StatusNormalClosure, "bye")
	globalWS = conn

	// Register this agent
	registerMsg := map[string]string{
		"type":       "register",
		"accessCode": accessCode,
		"password":   password,
	}
	if err := wsjson.Write(ctx, conn, registerMsg); err != nil {
		return err
	}
	log.Println("Registered with server:", accessCode)

	// Listen for messages
	for {
		var msg map[string]interface{}
		if err := wsjson.Read(ctx, conn, &msg); err != nil {
			return err
		}
		go handleMessage(ctx, conn, msg)
	}
}

func handleMessage(ctx context.Context, conn *websocket.Conn, msg map[string]interface{}) {
	msgType, _ := msg["type"].(string)

	switch msgType {
	case "connection-request":
		clientID, _ := msg["clientId"].(string)
		streamMu.Lock()
		if isStreaming {
			streamMu.Unlock()
			log.Println("Rejected second connection attempt")
			return
		}
		currentClient = clientID
		isStreaming = true
		streamMu.Unlock()
		log.Println("Client connected:", clientID)
		go startStreaming(ctx, conn)

	case "input":
		rawData, ok := msg["data"]
		if !ok {
			return
		}
		dataBytes, _ := json.Marshal(rawData)
		var inputData map[string]interface{}
		json.Unmarshal(dataBytes, &inputData)
		handleInput(inputData)

	case "stop":
		streamMu.Lock()
		isStreaming = false
		currentClient = ""
		streamMu.Unlock()
		log.Println("Streaming stopped")

	case "client-disconnect":
		streamMu.Lock()
		isStreaming = false
		currentClient = ""
		streamMu.Unlock()
		log.Println("Client disconnected")
	}
}

// ─── Screen Streaming ──────────────────────────────────────────────────────────
func startStreaming(ctx context.Context, conn *websocket.Conn) {
	log.Println("Streaming started")
	for {
		streamMu.Lock()
		running := isStreaming
		cid := currentClient
		streamMu.Unlock()

		if !running {
			break
		}

		frame, err := captureScreen()
		if err != nil {
			log.Println("Screenshot error:", err)
			time.Sleep(500 * time.Millisecond)
			continue
		}

		frameMsg := map[string]string{
			"type":     "screen-frame",
			"targetId": cid,
			"frame":    frame,
		}
		if err := wsjson.Write(ctx, conn, frameMsg); err != nil {
			log.Println("Send error:", err)
			break
		}
		time.Sleep(200 * time.Millisecond) // ~5 FPS
	}
	log.Println("Streaming stopped")
}

func captureScreen() (string, error) {
	// Use PowerShell to capture screen as a base64 JPEG
	psScript := `
		Add-Type -AssemblyName System.Windows.Forms
		Add-Type -AssemblyName System.Drawing
		$screen = [System.Windows.Forms.Screen]::PrimaryScreen
		$bmp = New-Object System.Drawing.Bitmap($screen.Bounds.Width, $screen.Bounds.Height)
		$g = [System.Drawing.Graphics]::FromImage($bmp)
		$g.CopyFromScreen($screen.Bounds.Location, [System.Drawing.Point]::Empty, $screen.Bounds.Size)
		$ms = New-Object System.IO.MemoryStream
		$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg)
		[Convert]::ToBase64String($ms.ToArray())
	`
	cmd := exec.Command("powershell", "-WindowStyle", "Hidden", "-NoProfile", "-Command", psScript)
	out, err := cmd.Output()
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(string(out)), nil
}

// ─── Input Handling ────────────────────────────────────────────────────────────
func handleInput(data map[string]interface{}) {
	inputType, _ := data["type"].(string)
	x, _ := data["x"].(float64)
	y, _ := data["y"].(float64)

	var psCmd string
	switch inputType {
	case "move":
		psCmd = fmt.Sprintf(
			`[Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(%d, %d)`,
			int(x), int(y),
		)
	case "click":
		psCmd = `
			$api = Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(int dwFlags, int dx, int dy, int dwData, int dwExtraInfo);' -Name User32 -Namespace Win32 -PassThru
			$api::mouse_event(0x0002, 0, 0, 0, 0)
			$api::mouse_event(0x0004, 0, 0, 0, 0)
		`
	case "keypress":
		key, _ := data["key"].(string)
		psCmd = fmt.Sprintf(
			`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("%s")`,
			key,
		)
	}

	if psCmd != "" {
		full := fmt.Sprintf(`Add-Type -AssemblyName System.Windows.Forms; Add-Type -AssemblyName System.Drawing; %s`, strings.ReplaceAll(psCmd, "\n", " "))
		exec.Command("powershell", "-WindowStyle", "Hidden", "-NoProfile", "-Command", full).Run()
	}
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
func hideConsole() {
	// This is only meaningful when building with -ldflags "-H windowsgui"
	// The flag is set in the build script
}

// buildIcon returns a minimal 16x16 blue ICO as bytes for the tray.
// For production, embed a real ico file. This is a minimal valid 1x1 blue ico.
func buildIcon() []byte {
	// Minimal blue 16x16 icon encoded as ICO bytes
	// Generated with: convert -size 16x16 xc:#2563EB icon.ico && xxd -i icon.ico
	return []byte{
		0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x10, 0x10,
		0x00, 0x00, 0x01, 0x00, 0x20, 0x00, 0x68, 0x04,
		0x00, 0x00, 0x16, 0x00, 0x00, 0x00, 0x28, 0x00,
		0x00, 0x00, 0x10, 0x00, 0x00, 0x00, 0x20, 0x00,
		0x00, 0x00, 0x01, 0x00, 0x20, 0x00, 0x00, 0x00,
		0x00, 0x00, 0x40, 0x04, 0x00, 0x00, 0x00, 0x00,
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
		// 16x16 pixels, each 4 bytes (BGRA), all set to blue #2563EB
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF, 0xEB, 0x63, 0x25, 0xFF,
		// AND mask (16x16 / 8 bpp) — all zeros = fully opaque
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
	}
}
