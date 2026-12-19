Unicode true
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID zlib
CRCCheck force
SetDatablockOptimize on
!include "build\payload.nsh"
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "WordFunc.nsh"
!include "LogicLib.nsh"
!include "nsDialogs.nsh"

!define APPID "{B220937A-C018-4A30-B13D-14FA0FF04169}"
!ifdef QA_ROOT
  !define ROOT "${QA_ROOT}\Programs\Orbit Window"
  !define MENU "${QA_ROOT}\Start Menu"
  !define DESK "${QA_ROOT}\Desktop"
  !define KEY "Software\OrbitWindow-Test-${QA_ID}"
!else
  !define ROOT "$LOCALAPPDATA\Programs\Orbit Window"
  !define MENU "$SMPROGRAMS"
  !define DESK "$DESKTOP"
  !define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}"
!endif
!define STARTLINK "${MENU}\Orbit Window.lnk"
!define DESKLINK "${DESK}\Orbit Window.lnk"
!define META "OrbitWindow.install.ini"

Name "Orbit Window"
BrandingText "Orbit Window   ·   ${VER}"
OutFile "${OUTFILE}"
InstallDir "${ROOT}"
VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=1033 "ProductName" "Orbit Window"
VIAddVersionKey /LANG=1033 "FileDescription" "Orbit Window Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Orbit Window"
Var Stage
Var Backup
Var WantDesktop
Var OldDesktop
Var Existing
Var CheckDesktop
Var NewMenu
Var NewDesktop
Var MenuStamp
Var DeskStamp
Var Guard
Var Problem

!define MUI_ICON "${ICONFILE}"
!define MUI_UNICON "${ICONFILE}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ART}"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${ART}"
!define MUI_LANGDLL_ALLLANGUAGES
!define MUI_LANGDLL_WINDOWTITLE "Orbit Window"
!define MUI_LANGDLL_INFO "Language  ·  שפה"
!define MUI_TEXTCOLOR 14233B
!define MUI_WELCOMEPAGE_TITLE "$(IntroTitle)"
!define MUI_WELCOMEPAGE_TEXT "$(IntroBody)"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW AddOption
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ReadOption
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(DoneTitle)"
!define MUI_FINISHPAGE_TEXT "$(DoneBody)"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Orbit Window.exe"
!define MUI_FINISHPAGE_RUN_TEXT "$(Run)"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Hebrew"
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString IntroTitle ${LANG_ENGLISH} "Install Orbit Window"
LangString IntroTitle ${LANG_HEBREW} "התקנת Orbit Window"
LangString IntroBody ${LANG_ENGLISH} "Explore 3D scenes with your mouse or webcam. The app works offline in Chrome or Edge. Camera access is optional and video stays on this PC.$\r$\n$\r$\nSetup will add Orbit Window to the Start menu for your Windows account."
LangString IntroBody ${LANG_HEBREW} "אפשר לנוע בין סצנות תלת־ממדיות בעזרת העכבר או מצלמת הרשת. היישום פועל ללא אינטרנט בכרום או באדג׳. השימוש במצלמה לבחירתך וכל העיבוד מתבצע במחשב שלך.$\r$\n$\r$\nההתקנה תוסיף את Orbit Window לתפריט ההתחלה בחשבון שלך."
LangString DeskOption ${LANG_ENGLISH} "Add a desktop shortcut"
LangString DeskOption ${LANG_HEBREW} "יצירת קיצור דרך בשולחן העבודה"
LangString DoneTitle ${LANG_ENGLISH} "Orbit Window is ready"
LangString DoneTitle ${LANG_HEBREW} "ההתקנה הושלמה"
LangString DoneBody ${LANG_ENGLISH} "Open Orbit Window from the Start menu at any time.$\r$\n$\r$\nMove the mouse to look around. To try head tracking, sit in front of the screen and turn on the camera inside the app."
LangString DoneBody ${LANG_HEBREW} "אפשר לפתוח את Orbit Window בכל עת מתפריט ההתחלה.$\r$\n$\r$\nהזזת העכבר משנה את זווית המבט. כדי לנסות מעקב ראש, יש לשבת מול המסך ולהפעיל את המצלמה מתוך היישום."
LangString Run ${LANG_ENGLISH} "Open Orbit Window"
LangString Run ${LANG_HEBREW} "פתיחת Orbit Window"
LangString Collision ${LANG_ENGLISH} "An existing folder, shortcut or installation is not managed by this installer. No existing files were replaced. Check the Orbit Window folder and shortcuts before trying again."
LangString Collision ${LANG_HEBREW} "נמצאו תיקייה, קיצור דרך או התקנה שאינם שייכים למתקין הזה. הקבצים הקיימים נשמרו. יש לבדוק את התיקייה וקיצורי הדרך של Orbit Window לפני ניסיון נוסף."
LangString Busy ${LANG_ENGLISH} "Close Orbit Window and any other setup windows, wait 10 seconds, then try again."
LangString Busy ${LANG_HEBREW} "יש לסגור את Orbit Window ואת חלונות ההתקנה האחרים, להמתין עשר שניות ולנסות שוב."
LangString Downgrade ${LANG_ENGLISH} "A newer version of Orbit Window is already installed."
LangString Downgrade ${LANG_HEBREW} "כבר מותקנת גרסה חדשה יותר של Orbit Window."
LangString Failure ${LANG_ENGLISH} "Setup could not finish. Check available disk space and your access to the installation folder, then try again."
LangString Failure ${LANG_HEBREW} "ההתקנה לא הושלמה. יש לבדוק שיש מספיק מקום פנוי ושהתיקייה זמינה לכתיבה ולנסות שוב."
LangString un.Error ${LANG_ENGLISH} "Removal could not finish. Close Orbit Window, wait 10 seconds and retry using the original installation."
LangString un.Error ${LANG_HEBREW} "לא ניתן להשלים את ההסרה. יש לסגור את Orbit Window, להמתין עשר שניות ולנסות שוב מתוך ההתקנה המקורית."

Function AddOption
  ; Reserve space for the optional shortcut at every supported DPI.
  ShowWindow $mui.WelcomePage.Text ${SW_HIDE}
  ${NSD_CreateLabel} 120u 45u 195u 100u "$(IntroBody)"
  Pop $0
  SetCtlColors $0 "14233B" "FFFFFF"
  ${NSD_CreateCheckbox} 120u 149u 195u 18u "$(DeskOption)"
  Pop $CheckDesktop
  SetCtlColors $CheckDesktop "14233B" "FFFFFF"
  ${If} $WantDesktop == 1
    ${NSD_Check} $CheckDesktop
  ${EndIf}
FunctionEnd

Function ReadOption
  ${NSD_GetState} $CheckDesktop $WantDesktop
FunctionEnd

!macro AcquireGuard failure
  SetShellVarContext current
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\OrbitWindowSetup-${APPID}") p.r0 ?e'
  Pop $1
  StrCpy $Guard $0
  ${If} $Guard == 0
  ${OrIf} $1 == 183
    Goto ${failure}
  ${EndIf}
!macroend

Function .onInit
  !insertmacro AcquireGuard initBusy
  StrCpy $INSTDIR "${ROOT}"
  StrCpy $Stage "$INSTDIR\.orbit-next"
  StrCpy $Backup "$INSTDIR\.orbit-previous"
  !insertmacro MUI_LANGDLL_DISPLAY
  ReadINIStr $OldDesktop "$INSTDIR\${META}" "install" "desktop"
  StrCpy $WantDesktop 0
  ${If} $OldDesktop == "1"
  ${AndIf} ${FileExists} "${DESKLINK}"
    StrCpy $WantDesktop 1
  ${EndIf}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/DESKTOP" $1
  ${IfNot} ${Errors}
    StrCpy $WantDesktop 1
  ${EndIf}
  ClearErrors
  Return
initBusy:
  MessageBox MB_ICONEXCLAMATION|MB_OK "$(Busy)" /SD IDOK
  SetErrorLevel 5
  Abort
FunctionEnd

Function un.onInit
  !insertmacro AcquireGuard badUninstall
  StrCmp $INSTDIR "${ROOT}" 0 badUninstall
  ReadINIStr $0 "$INSTDIR\${META}" "install" "id"
  StrCmp $0 "${APPID}" 0 badUninstall
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  StrCmp $0 "$INSTDIR" 0 badUninstall
  ReadINIStr $LANGUAGE "$INSTDIR\${META}" "install" "language"
  Return
badUninstall:
  MessageBox MB_ICONEXCLAMATION|MB_OK "$(un.Error)" /SD IDOK
  SetErrorLevel 5
  Abort
FunctionEnd

!macro CheckDirectory Path
  System::Call 'kernel32::GetFileAttributesW(w "${Path}") i.r0'
  ${If} $0 != -1
    IntOp $1 $0 & 0x400
    IntOp $0 $0 & 0x10
    ${If} $0 == 0
    ${OrIf} $1 != 0
      Goto collision
    ${EndIf}
  ${EndIf}
!macroend

!macro CheckClosed
  ${If} ${FileExists} "$INSTDIR\Orbit Window.exe"
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\Orbit Window.exe", i 0x40000000, i 0, p 0, i 3, i 0, p 0) p.r0'
    StrCmp $0 -1 busy
    System::Call 'kernel32::CloseHandle(p r0)'
  ${EndIf}
!macroend

!macro MakeDir Path
  CreateDirectory "${Path}"
!macroend

!macro Stamp Link Target
  GetFileTime "${Link}" $0 $1
  StrCpy ${Target} "$0-$1"
!macroend

!macro Commit Path
  ${If} ${FileExists} "$INSTDIR\${Path}"
    Rename "$INSTDIR\${Path}" "$Backup\${Path}"
    IfErrors rollback
  ${EndIf}
  Rename "$Stage\${Path}" "$INSTDIR\${Path}"
  IfErrors rollback
!macroend

!macro Undo Path
  ${IfNot} ${FileExists} "$Stage\${Path}"
    Delete "$INSTDIR\${Path}"
  ${EndIf}
  ${If} ${FileExists} "$Backup\${Path}"
    Rename "$Backup\${Path}" "$INSTDIR\${Path}"
  ${EndIf}
!macroend

!macro ClearNext Path
  Delete "$Stage\${Path}"
!macroend
!macro ClearOld Path
  Delete "$Backup\${Path}"
!macroend
!macro RemoveOwned Path
  !if "${Path}" != "Uninstall.exe"
  !if "${Path}" != "${META}"
    Delete "$INSTDIR\${Path}"
  !endif
  !endif
!macroend

!macro CheckRemovable Path
  ${If} ${FileExists} "$INSTDIR\${Path}"
    ; Ask for DELETE access without deleting anything during preflight.
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\${Path}", i 0x10000, i 7, p 0, i 3, i 0x00200000, p 0) p.r0'
    StrCmp $0 -1 busy
    System::Call 'kernel32::CloseHandle(p r0)'
  ${EndIf}
!macroend

Section "Orbit Window"
  StrCpy $Existing 0
  StrCpy $NewMenu 0
  StrCpy $NewDesktop 0
  !insertmacro CheckDirectory "$INSTDIR"
  !insertmacro Dirs CheckDirectory "$INSTDIR"
  IfFileExists "$Stage\*.*" collision
  IfFileExists "$Backup\*.*" collision
  ReadRegStr $2 HKCU "${KEY}" "InstallLocation"
  ${If} ${FileExists} "$INSTDIR\*.*"
    ReadINIStr $0 "$INSTDIR\${META}" "install" "id"
    StrCmp $0 "${APPID}" 0 collision
    StrCmp $2 "$INSTDIR" 0 collision
    ReadINIStr $0 "$INSTDIR\${META}" "install" "version"
    ${VersionCompare} $0 "${VER}" $1
    StrCmp $1 "1" downgrade
    StrCpy $Existing 1
  ${Else}
    StrCmp $2 "" 0 collision
  ${EndIf}
  !insertmacro CheckClosed
  ${If} ${FileExists} "${STARTLINK}"
    !insertmacro Stamp "${STARTLINK}" $MenuStamp
    ReadINIStr $0 "$INSTDIR\${META}" "install" "menuStamp"
    StrCmp $0 $MenuStamp 0 collision
  ${EndIf}
  ${If} ${FileExists} "${DESKLINK}"
    !insertmacro Stamp "${DESKLINK}" $DeskStamp
    ReadINIStr $0 "$INSTDIR\${META}" "install" "deskStamp"
    ${If} $WantDesktop == 1
      StrCmp $0 $DeskStamp 0 collision
    ${ElseIf} $0 != $DeskStamp
      StrCpy $OldDesktop 0
    ${EndIf}
  ${EndIf}
  ClearErrors
  CreateDirectory "$Stage"
  CreateDirectory "$Backup"
  !insertmacro Dirs MakeDir "$Backup"
  !insertmacro Dirs MakeDir "$INSTDIR"
  IfErrors stageFailed
  !insertmacro ExtractFiles
  SetOutPath "$INSTDIR"
  WriteUninstaller "$Stage\Uninstall.exe"
  WriteINIStr "$Stage\${META}" "install" "id" "${APPID}"
  WriteINIStr "$Stage\${META}" "install" "version" "${VER}"
  WriteINIStr "$Stage\${META}" "install" "language" "$LANGUAGE"
  WriteINIStr "$Stage\${META}" "install" "desktop" "$WantDesktop"
  IfErrors stageFailed
  !insertmacro Files Commit
  CreateDirectory "${MENU}"
  ${IfNot} ${FileExists} "${STARTLINK}"
    CreateShortcut "${STARTLINK}" "$INSTDIR\Orbit Window.exe"
    IfErrors rollback
    StrCpy $NewMenu 1
  ${EndIf}
  !insertmacro Stamp "${STARTLINK}" $MenuStamp
  WriteINIStr "$INSTDIR\${META}" "install" "menuStamp" "$MenuStamp"
  ${If} $WantDesktop == 1
    CreateDirectory "${DESK}"
    ${IfNot} ${FileExists} "${DESKLINK}"
      CreateShortcut "${DESKLINK}" "$INSTDIR\Orbit Window.exe"
      IfErrors rollback
      StrCpy $NewDesktop 1
    ${EndIf}
    !insertmacro Stamp "${DESKLINK}" $DeskStamp
    WriteINIStr "$INSTDIR\${META}" "install" "deskStamp" "$DeskStamp"
  ${EndIf}
  IfErrors rollback
  WriteRegStr HKCU "${KEY}" "DisplayName" "Orbit Window"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" '"$INSTDIR\Orbit Window.exe",0'
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${SIZE_KB}
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VER}"
  IfErrors rollback
  ${If} $OldDesktop == 1
  ${AndIf} $WantDesktop != 1
    Delete "${DESKLINK}"
  ${EndIf}
  !insertmacro Files ClearOld
  !insertmacro CleanDirs "$Backup"
  !insertmacro CleanDirs "$Stage"
  SetErrorLevel 0
  Goto completed
rollback:
  ${If} $NewDesktop == 1
    Delete "${DESKLINK}"
  ${EndIf}
  ${If} $NewMenu == 1
    Delete "${STARTLINK}"
  ${EndIf}
  !insertmacro Files Undo
  ${If} $Existing == 0
    DeleteRegKey HKCU "${KEY}"
  ${EndIf}
stageFailed:
  SetOutPath "$TEMP"
  !insertmacro Files ClearNext
  !insertmacro CleanDirs "$Stage"
  !insertmacro CleanDirs "$Backup"
  ${If} $Existing == 0
    !insertmacro CleanDirs "$INSTDIR"
  ${EndIf}
  StrCpy $Problem "$(Failure)"
  Goto fail
busy:
  StrCpy $Problem "$(Busy)"
  Goto fail
collision:
  StrCpy $Problem "$(Collision)"
  Goto fail
downgrade:
  StrCpy $Problem "$(Downgrade)"
fail:
  MessageBox MB_OK|MB_ICONEXCLAMATION "$Problem" /SD IDOK
  SetErrorLevel 5
  Abort
completed:
SectionEnd

Section "Uninstall"
  !insertmacro CheckDirectory "$INSTDIR"
  !insertmacro Dirs CheckDirectory "$INSTDIR"
  !insertmacro CheckClosed
  !insertmacro Files CheckRemovable
  SetOutPath "$TEMP"
  ClearErrors
  !insertmacro Files RemoveOwned
  IfErrors busy
  ${If} ${FileExists} "${STARTLINK}"
    !insertmacro Stamp "${STARTLINK}" $MenuStamp
    ReadINIStr $0 "$INSTDIR\${META}" "install" "menuStamp"
    ${If} $MenuStamp == $0
      Delete "${STARTLINK}"
    ${EndIf}
  ${EndIf}
  ${If} ${FileExists} "${DESKLINK}"
    !insertmacro Stamp "${DESKLINK}" $DeskStamp
    ReadINIStr $0 "$INSTDIR\${META}" "install" "deskStamp"
    ${If} $DeskStamp == $0
      Delete "${DESKLINK}"
    ${EndIf}
  ${EndIf}
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\${META}"
  DeleteRegKey HKCU "${KEY}"
  !insertmacro CleanDirs "$INSTDIR"
  SetErrorLevel 0
  Goto done
collision:
busy:
  MessageBox MB_OK|MB_ICONEXCLAMATION "$(un.Error)" /SD IDOK
  SetErrorLevel 5
  Abort
done:
SectionEnd
