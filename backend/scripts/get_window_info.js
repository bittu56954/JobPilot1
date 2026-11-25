const { execFileSync } = require('child_process');

function getWindowInfo(pid) {
  try {
    const psCode = `
      Add-Type -AssemblyName System.Windows.Forms
      $screen = [System.Windows.Forms.Screen]::PrimaryScreen
      $proc = Get-Process -Id ${pid} -ErrorAction SilentlyContinue
      $currentSession = (Get-Process -Id $PID).SessionId
      $children = Get-CimInstance Win32_Process -Filter "ParentProcessId = ${pid}" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty ProcessId
      $allPids = @(${pid}) + @($children)
      $pList = Get-Process -Id $allPids -ErrorAction SilentlyContinue
      $windowHandle = 0
      $windowTitle = ""
      $procSession = if ($proc) { $proc.SessionId } else { "N/A" }
      foreach ($p in $pList) {
        if ($p.MainWindowHandle -ne 0) {
          $windowHandle = $p.MainWindowHandle
          $windowTitle = $p.MainWindowTitle
          break
        }
      }
      [PSCustomObject]@{
        TargetPID = ${pid}
        TargetProcessSession = $procSession
        ConsoleSession = $currentSession
        SameDesktopSession = ($procSession -eq $currentSession)
        MainWindowHandle = $windowHandle
        MainWindowTitle = $windowTitle
        DisplayBounds = ($screen.Bounds.Width.ToString() + 'x' + $screen.Bounds.Height.ToString())
        DisplayWorkingArea = ($screen.WorkingArea.Width.ToString() + 'x' + $screen.WorkingArea.Height.ToString())
      } | ConvertTo-Json -Compress
    `;

    const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', psCode], {
      encoding: 'utf8',
      timeout: 10000,
    }).trim();

    return JSON.parse(out);
  } catch (e) {
    return { error: e.message };
  }
}

module.exports = { getWindowInfo };

if (require.main === module) {
  const pid = process.argv[2] || process.pid;
  console.log(getWindowInfo(pid));
}
