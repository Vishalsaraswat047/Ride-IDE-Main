; RIDE IDE Installer - Latest Version with Pre-configured Settings
; IDE opens directly to main panel, no OAuth/login screen

#include "MUI2.nsh"
#include "FileFunc.nsh"
#include "LogicLib.nsh"
#include "WinMessages.nsh"
#include "x64.nsh"

; === Application Information ===
Name "RIDE IDE"
Output "RIDE-Setup-Latest.exe"
InstallDir "$LOCALAPPDATA\RIDE"
RequestExecutionLevel user

; === UI Settings ===
!insertmacro MUI_PAGE_Welcome
!insertmacro MUI_PAGE_InstallDir
!insertmacro MUI_PAGE_Finish

!insertmacro MUI_WelcomeCaption "RIDE IDE Installation"
!insertmacro MUI_Welcome "RIDE - The AI-native IDE with Frodge & Ryzen" "Welcome to the RIDE IDE setup wizard. This will install the latest version of RIDE with Frodge and Ryzen AI models."
!insertmacro MUI_SetupCaption "RIDE IDE Installation"

; === Create Shortcuts Function ===
Function CreateShortcuts
  ; Desktop shortcut
  StrCpy $0 "$DESKTOP\RIDE.lnk"
  StrCpy $1 "$INSTDIR\RIDE.exe"
  StrCpy $2 "$INSTDIR\resources\icon.ico"
  Call CreateLnk $0 $1 $2 0
  
  ; Start menu shortcut
  StrCpy $0 "$SMPROGRAMS\RIDE.lnk"
  Call CreateLnk $0 $1 $2 0
FunctionEnd

; === Create Link Function ===
Function CreateLnk
  Param $0,$1,$2,$3
  StrRep $1 "\\" "/" /s /r
  StrRep $2 "\\" "/" /s /r
  StrRep $3 "\\" "/" /s /r
  nsIShellLink.Create $1
  nsIShellLink.SetWorkingDirectory "$INSTDIR"
  nsIShellLink.SetIcon $3
  nsIShellLink.Save $1
nsIShellLink.Destroy
FunctionEnd

; === OnInit - Setup Configuration ===
Section
  ; Create directories
  CreateDirectory "$INSTDIR"
  CreateDirectory "$INSTDIR\data\models\frodge"
  CreateDirectory "$INSTDIR\data\models\ryzen"
  CreateDirectory "$INSTDIR\data\cache\frodge"
  CreateDirectory "$INSTDIR\data\cache\ryzen"
  CreateDirectory "$INSTDIR\data\logs"
  CreateDirectory "$INSTDIR\data\projects"
  CreateDirectory "$INSTDIR\templates\generated\websites"
  CreateDirectory "$INSTDIR\templates\generated\landing"
  CreateDirectory "$INSTDIR\templates\generated\mobile"
  CreateDirectory "$INSTDIR\templates\generated\desktop"
  CreateDirectory "$INSTDIR\templates\generated\starter"
  
  ; Copy all files from the application directory
  File /r "*.*" "$INSTDIR"
  ; Copy templates
  File /r "templates\*" "$INSTDIR"
  
  ; Create config.yaml
  StrCpy $R0 "$INSTDIR\config.yaml"
  FileOpen $R1 $R0 w
  FileWrite $R1 "# RIDE Configuration with Pre-installed Models" + "$" + "$" + "FRODGE_ENABLED=true" + "$" + "$" + "FRODGE_MODEL_PATH=$INSTDIR\data\models\frodge\model.bin" + "$" + "$" + "FRODGE_ENDPOINT=http://localhost:11435" + "$" + "$" + "FRODGE_VERSION=0.9.2" + "$" + "$" + "FRODGE_MAX_CONTEXT=128000" + "$" + "$" + "RYZEN_ENABLED=true" + "$" + "$" + "RYZEN_MODEL_PATH=$INSTDIR\data\models\ryzen\model.bin" + "$" + "$" + "RYZEN_ENDPOINT=http://localhost:11436" + "$" + "$" + "RYZEN_VERSION=0.8.1" + "$" + "$" + "RYZEN_MAX_CONTEXT=32000" + "$" + "$" + "RIDE_VERSION=0.4.3" + "$" + "$" + "RIDE_DATA_DIR=$INSTDIR\data" + "$" + "$" + "LOG_LEVEL=info" + "$" + "$" + "RYZEN_REQUIRED_TIER=developer" + "$" + "$" + "FRODGE_LOCAL_ENDPOINT=http://localhost:11435" + "$" + "$" + "RYZEN_LOCAL_ENDPOINT=http://localhost:11436" + "$" + "$" + "MODEL_LOAD_TIMEOUT=30000" + "$" + "$" + "FRODGE_LOCAL_START=true" + "$" + "$" + "RYZEN_LOCAL_START=true" + "$" + "$" + "SKIP_ONBOARDING=true" + "$" + "$" + "DIRECT_IDE=true" + "$" + "$" + "SKIP_WELCOME_SCREEN=true" + "$" + "$"
  FileClose $R1
  
  ; Create .env file
  StrCpy $R0 "$INSTDIR\.env"
  FileOpen $R1 $R0 w
  FileWrite $R1 "# RIDE Environment Variables" + "$" + "RIDE_VERSION=0.4.3" + "$" + "RIDE_DATA_DIR=$INSTDIR\data" + "$" + "FRODGE_MODEL_PATH=$INSTDIR\data\models\frodge\model.bin" + "$" + "FRODGE_VERSION=0.9.2" + "$" + "RYZEN_MODEL_PATH=$INSTDIR\data\models\ryzen\model.bin" + "$" + "RYZEN_VERSION=0.8.1" + "$" + "FRODGE_ENDPOINT=http://localhost:11435" + "$" + "RYZEN_ENDPOINT=http://localhost:11436" + "$" + "$"
  FileClose $R1
  
  ; Create model download marker (app checks this on first run)
  StrCpy $R0 "$INSTDIR\data\models\.download_models"
  FileOpen $R1 $R0 w
  FileWrite $R1 "1" + "$" + "$"
  FileClose $R1
  
  ; Create shortcuts
  Call CreateShortcuts
  
  ; Success message
  MessageBox MB_OK "RIDE IDE has been installed successfully!" "Installation Complete"
SectionEnd

; === Post-Install Section ===
Section .onSuccess
  ; Additional post-install actions can go here
FunctionEnd