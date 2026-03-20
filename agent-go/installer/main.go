package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows/registry"
)

// ─── Embed Agent EXE ───────────────────────────────────────────────────────────
//
//go:embed RemotelyAgent.exe
var agentExeData []byte

// ─── Windows API ───────────────────────────────────────────────────────────────
var (
	user32                  = syscall.NewLazyDLL("user32.dll")
	kernel32                = syscall.NewLazyDLL("kernel32.dll")
	shell32                 = syscall.NewLazyDLL("shell32.dll")
	procMessageBoxW         = user32.NewProc("MessageBoxW")
	procShellExecuteW       = shell32.NewProc("ShellExecuteW")
)

const (
	MB_OK               = 0x00000000
	MB_OKCANCEL         = 0x00000001
	MB_YESNO            = 0x00000004
	MB_ICONINFORMATION  = 0x00000040
	MB_ICONWARNING      = 0x00000030
	MB_ICONERROR        = 0x00000010
	MB_ICONQUESTION     = 0x00000020
	IDOK                = 1
	IDCANCEL            = 2
	IDYES               = 6
	IDNO                = 7
	INSTALL_DIR         = `C:\RemotelyAgent`
	APP_NAME            = "RemotelyAgent"
	EXE_NAME            = "RemotelyAgent.exe"
)

func msgBox(title, message string, flags uint32) int32 {
	titlePtr, _ := syscall.UTF16PtrFromString(title)
	msgPtr, _ := syscall.UTF16PtrFromString(message)
	ret, _, _ := procMessageBoxW.Call(0, uintptr(unsafe.Pointer(msgPtr)), uintptr(unsafe.Pointer(titlePtr)), uintptr(flags))
	return int32(ret)
}

// ─── Main ──────────────────────────────────────────────────────────────────────
func main() {
	// ── Step 1: Welcome dialog ────────────────────────────────────────────────
	ret := msgBox(
		"Remotely Agent — Configuração",
		"Bem-vindo ao Assistente de Instalação do Remotely Agent!\n\n"+
			"Este programa irá instalar o Agente de Acesso Remoto no seu computador.\n\n"+
			"O agente:\n"+
			"  • Ficará visível na bandeja do sistema (área de notificação)\n"+
			"  • Iniciará automaticamente com o Windows\n"+
			"  • Será instalado em: "+INSTALL_DIR+"\n\n"+
			"Clique em OK para continuar ou em Cancelar para sair.",
		MB_OKCANCEL|MB_ICONINFORMATION,
	)
	if ret != IDOK {
		msgBox("Remotely Agent — Configuração", "Instalação cancelada pelo usuário.", MB_OK|MB_ICONWARNING)
		return
	}

	// ── Step 2: Fixed server IP ───────────────────────────────────────────────
	// MUDANÇA AQUI: Defina o IP fixo do seu servidor abaixo
	serverIP := "192.168.1.100" // <-- COLOQUE O SEU IP FIXO AQUI, ex: "192.168.1.100" ou "meuservidor.com"
	serverURL := "ws://" + serverIP + ":3001/agent-ws"

	// ── Step 3: Check / Request Admin ─────────────────────────────────────────
	if !isAdmin() {
		msgBox(
			"Remotely Agent — Permissão Necessária",
			"Esta instalação requer privilégios de Administrador.\n\nClique em OK e conceda permissão quando solicitado.",
			MB_OK|MB_ICONWARNING,
		)
		relaunchAsAdmin()
		return
	}

	// ── Step 4: Install ───────────────────────────────────────────────────────
	if err := install(serverURL); err != nil {
		msgBox(
			"Remotely Agent — Erro na Instalação",
			fmt.Sprintf("Ocorreu um erro durante a instalação:\n\n%v\n\nTente executar como Administrador.", err),
			MB_OK|MB_ICONERROR,
		)
		return
	}

	// ── Step 5: Success ───────────────────────────────────────────────────────
	msgBox(
		"Remotely Agent — Instalação Concluída",
		"✅  Remotely Agent instalado com sucesso!\n\n"+
			"• Localização: "+INSTALL_DIR+"\n"+
			"• Servidor: "+serverIP+"\n"+
			"• Início automático: Ativado\n"+
			"• O agente já está em execução\n\n"+
			"Procure o ícone azul (🔵) na bandeja do sistema, ao lado do relógio.\n"+
			"Clique nele para ver seu Código de Acesso e Senha.",
		MB_OK|MB_ICONINFORMATION,
	)
}

// askServerIP uses PowerShell's InputBox to prompt for the server IP
func askServerIP() string {
	ps := `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.Interaction]::InputBox("Digite o IP ou endereço do servidor Remotely:`+"`n`"+`(Exemplo: 192.168.1.100 ou meuservidor.com)", "Remotely Agent — Configuracao", "192.168.1.")`
	out, err := exec.Command("powershell", "-WindowStyle", "Hidden", "-NoProfile", "-Command", ps).Output()
	if err != nil {
		return ""
	}
	result := strings.TrimSpace(string(out))
	return result
}

// ─── Install Logic ─────────────────────────────────────────────────────────────
func install(serverURL string) error {
	// 1. Create install directory
	if err := os.MkdirAll(INSTALL_DIR, 0755); err != nil {
		return fmt.Errorf("criar diretório: %w", err)
	}

	destPath := filepath.Join(INSTALL_DIR, EXE_NAME)

	// 2. Kill existing process if running
	exec.Command("taskkill", "/IM", EXE_NAME, "/F").Run()
	time.Sleep(500 * time.Millisecond)

	// 3. Write config.json with the server URL
	type AgentCfg struct {
		ServerURL string `json:"serverUrl"`
	}
	cfgBytes, _ := json.MarshalIndent(AgentCfg{ServerURL: serverURL}, "", "  ")
	os.WriteFile(filepath.Join(INSTALL_DIR, "config.json"), cfgBytes, 0644)

	// 4. Write the embedded EXE to disk
	if err := writeFile(destPath, agentExeData); err != nil {
		return fmt.Errorf("copiar arquivos: %w", err)
	}

	// 4. Register auto-start in Windows Registry
	if err := registerStartup(destPath); err != nil {
		// Not fatal — warn but continue
		fmt.Println("Registry warning:", err)
	}

	// 5. Create Desktop shortcut
	createShortcut(destPath)

	// 6. Launch the agent right now
	cmd := exec.Command(destPath)
	cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: syscall.CREATE_NEW_PROCESS_GROUP}
	cmd.Start()

	return nil
}

func writeFile(path string, data []byte) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = io.WriteString(f, "")
	if err != nil {
		return err
	}
	f.Seek(0, io.SeekStart)
	_, err = f.Write(data)
	return err
}

func registerStartup(exePath string) error {
	k, _, err := registry.CreateKey(
		registry.CURRENT_USER,
		`Software\Microsoft\Windows\CurrentVersion\Run`,
		registry.SET_VALUE,
	)
	if err != nil {
		return err
	}
	defer k.Close()
	return k.SetStringValue(APP_NAME, exePath)
}

func createShortcut(targetPath string) {
	// Use PowerShell to create a .lnk on the Desktop
	desktopShortcut := filepath.Join(os.Getenv("USERPROFILE"), "Desktop", "Remotely Agent.lnk")
	ps := fmt.Sprintf(`
$ws = New-Object -ComObject WScript.Shell
$s = $ws.CreateShortcut('%s')
$s.TargetPath = '%s'
$s.Description = 'Remotely Agent - Acesso Remoto'
$s.Save()`, desktopShortcut, targetPath)
	exec.Command("powershell", "-WindowStyle", "Hidden", "-NoProfile", "-Command", ps).Run()
}

// ─── Admin / UAC Helpers ───────────────────────────────────────────────────────
func isAdmin() bool {
	_, err := os.Open("\\\\.\\PHYSICALDRIVE0")
	return err == nil
}

func relaunchAsAdmin() {
	selfPath, _ := os.Executable()
	selfPtr, _ := syscall.UTF16PtrFromString(selfPath)
	verbPtr, _ := syscall.UTF16PtrFromString("runas")
	procShellExecuteW.Call(
		0,
		uintptr(unsafe.Pointer(verbPtr)),
		uintptr(unsafe.Pointer(selfPtr)),
		0, 0, 1,
	)
}
