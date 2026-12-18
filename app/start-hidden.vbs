' Runs JobDibs with no window. Used at Windows sign-in; see autostart.ps1.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
sh.Run "node server.mjs", 0, False
