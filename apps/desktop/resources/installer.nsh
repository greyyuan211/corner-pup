; Electron's app.setLoginItemSettings writes a per-user Run value named
; "electron.app.<product name>". An update reruns the old uninstaller, so keep the
; value then, or the pup would stop starting with Windows after every update.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.${PRODUCT_NAME}"
  ${endIf}
!macroend
