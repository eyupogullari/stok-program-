Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
appDir = fso.GetParentFolderName(scriptDir)
stopFlag = appDir & "\data\.stop-service"
If fso.FileExists(stopFlag) Then
  fso.DeleteFile stopFlag, True
End If
shell.CurrentDirectory = appDir
shell.Run "cmd.exe /c """ & scriptDir & "\_watchdog.bat""", 0, False
