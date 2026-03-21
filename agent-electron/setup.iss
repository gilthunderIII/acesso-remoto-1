[Setup]
AppName=RemotelyAgent
AppVersion=1.0.0
DefaultDirName={autopf}\RemotelyAgent
PrivilegesRequired=admin
OutputBaseFilename=Setup_Remotely
OutputDir=installer
SetupIconFile=compiler:SetupClassicIcon.ico

[Files]
Source: "dist\agent-electron-win32-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autodesktop}\RemotelyAgent"; Filename: "{app}\agent-electron.exe"

[Run]
Filename: "{app}\agent-electron.exe"; Description: "Launch RemotelyAgent"; Flags: nowait postinstall runascurrentuser
