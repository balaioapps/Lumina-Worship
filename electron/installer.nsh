; Custom NSIS hooks for Lumina Worship installer
; Creates independent Desktop and Start Menu shortcuts for Emet (using its own icon and --emet flag)
; and cleans them up on uninstall while preserving shortcuts during in-place updates.

!macro customInstall
  SetOutPath "$INSTDIR"

  Var /GLOBAL emetIconPath
  ${if} ${FileExists} "$INSTDIR\resources\emet-icon.ico"
    StrCpy $emetIconPath "$INSTDIR\resources\emet-icon.ico"
  ${else}
    StrCpy $emetIconPath "$appExe"
  ${endIf}

  !ifndef DO_NOT_CREATE_START_MENU_SHORTCUT
    !ifdef MENU_FILENAME
      CreateDirectory "$SMPROGRAMS\${MENU_FILENAME}"
      CreateShortCut "$SMPROGRAMS\${MENU_FILENAME}\Emet.lnk" "$appExe" "--emet" "$emetIconPath" 0 "" "" "Emet — Estudo Bíblico, Esboços e Púlpito"
    !else
      CreateShortCut "$SMPROGRAMS\Emet.lnk" "$appExe" "--emet" "$emetIconPath" 0 "" "" "Emet — Estudo Bíblico, Esboços e Púlpito"
    !endif
    ClearErrors
  !endif

  !ifndef DO_NOT_CREATE_DESKTOP_SHORTCUT
    ${ifNot} ${isNoDesktopShortcut}
      CreateShortCut "$DESKTOP\Emet.lnk" "$appExe" "--emet" "$emetIconPath" 0 "" "" "Emet — Estudo Bíblico, Esboços e Púlpito"
      ClearErrors
    ${endIf}
  !endif

  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  ${ifNot} ${isKeepShortcuts}
    !ifndef DO_NOT_CREATE_DESKTOP_SHORTCUT
      WinShell::UninstShortcut "$DESKTOP\Emet.lnk"
      Delete "$DESKTOP\Emet.lnk"
    !endif

    !ifndef DO_NOT_CREATE_START_MENU_SHORTCUT
      !ifdef MENU_FILENAME
        WinShell::UninstShortcut "$SMPROGRAMS\${MENU_FILENAME}\Emet.lnk"
        Delete "$SMPROGRAMS\${MENU_FILENAME}\Emet.lnk"
        RMDir "$SMPROGRAMS\${MENU_FILENAME}"
      !else
        WinShell::UninstShortcut "$SMPROGRAMS\Emet.lnk"
        Delete "$SMPROGRAMS\Emet.lnk"
      !endif
    !endif

    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ${endIf}
!macroend
