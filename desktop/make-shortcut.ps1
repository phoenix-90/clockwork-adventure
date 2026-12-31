# Puts "Clockwork Adventure" on the desktop. Run it again after moving this folder.
$project = Split-Path $PSScriptRoot -Parent
$link = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Clockwork Adventure.lnk'
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$shortcut.TargetPath = Join-Path $project 'node_modules\electron\dist\electron.exe'
$shortcut.Arguments = "`"$project`""
$shortcut.WorkingDirectory = $project
$shortcut.IconLocation = Join-Path $PSScriptRoot 'icon.ico'
$shortcut.Description = 'Always plays the newest version of the game'
$shortcut.Save()
Write-Output "Made $link"
