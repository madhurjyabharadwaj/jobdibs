# Starts JobDibs, without a window, every time you sign in to Windows.
# Run again with -Off to stop that. Either way, the change is a shortcut in your Startup folder.
param([switch]$Off)
$link = Join-Path ([Environment]::GetFolderPath('Startup')) 'JobDibs.lnk'
if ($Off) {
  Remove-Item $link -ErrorAction SilentlyContinue
  'JobDibs will no longer start with Windows.'
  return
}
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$s.Arguments = '"' + (Join-Path $PSScriptRoot 'start-hidden.vbs') + '"'
$s.WorkingDirectory = $PSScriptRoot
$s.Description = 'Starts JobDibs in the background'
$s.Save()
Start-Process $s.TargetPath $s.Arguments
"JobDibs now starts with Windows. It's running: http://localhost:4317"
