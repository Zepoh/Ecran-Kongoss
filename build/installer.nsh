!include LogicLib.nsh

!define EK_TCP_RULE "Écran-Kongoss — agent TCP 47890 — privé"
!define EK_UDP_RULE "Écran-Kongoss — découverte UDP 47891 — privé"
!define EK_MEDIA_UDP_RULE "Écran-Kongoss — média WebRTC UDP — privé"

!macro ekRemoveFirewallRules
  ExecWait '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="${EK_TCP_RULE}"' $0
  ExecWait '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="${EK_UDP_RULE}"' $0
  ExecWait '"$SYSDIR\netsh.exe" advfirewall firewall delete rule name="${EK_MEDIA_UDP_RULE}"' $0
!macroend

!macro customInstall
  ; Recreate only the two rules required by the LAN protocol on the private profile.
  !insertmacro ekRemoveFirewallRules
  ExecWait '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="${EK_TCP_RULE}" dir=in action=allow protocol=TCP localport=47890 profile=private program="$INSTDIR\${APP_EXECUTABLE_FILENAME}" enable=yes' $0
  ${If} $0 != 0
    MessageBox MB_ICONSTOP|MB_OK "Impossible de créer la règle pare-feu privée TCP d’Écran-Kongoss. L’installation est interrompue."
    Abort
  ${EndIf}
  ExecWait '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="${EK_UDP_RULE}" dir=in action=allow protocol=UDP localport=47891 profile=private program="$INSTDIR\${APP_EXECUTABLE_FILENAME}" enable=yes' $0
  ${If} $0 != 0
    !insertmacro ekRemoveFirewallRules
    MessageBox MB_ICONSTOP|MB_OK "Impossible de créer la règle pare-feu privée UDP d’Écran-Kongoss. L’installation est interrompue."
    Abort
  ${EndIf}
  ; WebRTC allocates temporary UDP media ports. Keep this rule application-scoped and private-only.
  ExecWait '"$SYSDIR\netsh.exe" advfirewall firewall add rule name="${EK_MEDIA_UDP_RULE}" dir=in action=allow protocol=UDP localport=any profile=private program="$INSTDIR\${APP_EXECUTABLE_FILENAME}" enable=yes' $0
  ${If} $0 != 0
    !insertmacro ekRemoveFirewallRules
    MessageBox MB_ICONSTOP|MB_OK "Impossible de créer la règle pare-feu privée UDP média d’Écran-Kongoss. L’installation est interrompue."
    Abort
  ${EndIf}
!macroend

!macro customUnInstall
  !insertmacro ekRemoveFirewallRules
!macroend
