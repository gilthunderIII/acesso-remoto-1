; ============================================================
;  Remotely Agent - Inno Setup Script
;  Instalador profissional estilo Windows classsico
; ============================================================

#define AppName       "Remotely Agent"
#define AppVersion    "1.0.0"
#define AppPublisher  "Remotely Inc."
#define AppURL        "https://remotely.com"
#define AppExeName    "RemotelyAgent.exe"
#define InstallDir    "C:\RemotelyAgent"

[Setup]
AppId={{A3B8F2C1-4D5E-6F7A-8B9C-0D1E2F3A4B5C}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppURL}
AppSupportURL={#AppURL}
AppUpdatesURL={#AppURL}
DefaultDirName={#InstallDir}
DisableDirPage=yes
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
OutputDir=dist
OutputBaseFilename=Setup_Remotely_v{#AppVersion}
SetupIconFile=
Compression=lzma2/ultra
SolidCompression=yes
WizardStyle=modern
WizardResizable=no
DisableWelcomePage=no
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayIcon={#InstallDir}\{#AppExeName}
UninstallDisplayName={#AppName}
CloseApplications=force
CloseApplicationsFilter=*RemotelyAgent*

[Languages]
Name: "portuguese"; MessagesFile: "compiler:Languages\Portuguese.isl"

[Files]
Source: "RemotelyAgent.exe"; DestDir: "{#InstallDir}"; Flags: ignoreversion

[Icons]
Name: "{commondesktop}\Remotely Agent"; Filename: "{#InstallDir}\{#AppExeName}"; Comment: "Remotely Agent - Acesso Remoto"
Name: "{group}\Remotely Agent"; Filename: "{#InstallDir}\{#AppExeName}"
Name: "{group}\Desinstalar Remotely Agent"; Filename: "{uninstallexe}"

[Run]
Filename: "{#InstallDir}\{#AppExeName}"; Description: "Iniciar Remotely Agent agora"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "taskkill"; Parameters: "/IM RemotelyAgent.exe /F"; Flags: skipifdoesntexist; RunOnceId: "KillAgent"

[Registry]
; Auto-start with Windows for ALL users
Root: HKLM; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "RemotelyAgent"; ValueData: "{#InstallDir}\{#AppExeName}"; Flags: uninsdeletevalue
