; Every install keeps a copy of itself (about 100 MiB) in a per-user updater cache
; folder, and electron-updater stages a downloaded update there. The stock uninstaller
; leaves that folder behind. The folder name is the first part of the store file name.
!ifdef APP_INSTALLER_STORE_FILE
  !searchparse "${APP_INSTALLER_STORE_FILE}" "" UPDATER_CACHE_DIR "\"
!endif

; Electron's app.setLoginItemSettings writes a per-user Run value named
; "electron.app.<product name>". An update reruns the old uninstaller, so keep the
; value and the updater cache then, or the pup would stop starting with Windows after
; every update and the update being installed would lose its files.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.${PRODUCT_NAME}"
    !ifdef UPDATER_CACHE_DIR
      RMDir /r "$LOCALAPPDATA\${UPDATER_CACHE_DIR}"
    !endif
  ${endIf}
!macroend
