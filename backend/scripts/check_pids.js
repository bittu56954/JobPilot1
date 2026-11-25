const { execFileSync } = require('child_process');

function checkProcesses() {
  const psScript = `
    $proc = Get-Process -Id 29168 -ErrorAction SilentlyContinue
    if (-not $proc) {
      Write-Output "PID 29168 is not running"
      exit
    }
    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId = 29168" | Select-Object -ExpandProperty ProcessId
    $allPids = @(29168) + @($children)
    Write-Output ("All PIDs: " + ($allPids -join ", "))
    foreach ($targetId in $allPids) {
      $p = Get-Process -Id $targetId -ErrorAction SilentlyContinue
      if ($p) {
        Write-Output ("PID: " + $p.Id + " | Name: " + $p.ProcessName + " | Handle: " + $p.MainWindowHandle + " | Title: '" + $p.MainWindowTitle + "' | Responding: " + $p.Responding)
      }
    }
  `;

  const output = execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], { encoding: 'utf8' });
  console.log(output.trim());
}

checkProcesses();
