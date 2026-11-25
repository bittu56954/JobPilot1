const { execFileSync } = require('child_process');

const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class WinEnum {
  public delegate bool CallBack(IntPtr hwnd, IntPtr lParam);
  [DllImport("user32.dll")]
  public static extern bool EnumWindows(CallBack cb, IntPtr lParam);
  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
  [DllImport("user32.dll")]
  public static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll", CharSet=CharSet.Auto)]
  public static extern int GetWindowText(IntPtr hwnd, StringBuilder sb, int max);
}
"@

$res = [System.Collections.Generic.List[PSObject]]::new()
[WinEnum]::EnumWindows({
  param($hwnd, $lParam)
  if ([WinEnum]::IsWindowVisible($hwnd)) {
    $pid = 0
    [WinEnum]::GetWindowThreadProcessId($hwnd, [ref]$pid)
    $sb = New-Object System.Text.StringBuilder 256
    [WinEnum]::GetWindowText($hwnd, $sb, 256) | Out-Null
    $t = $sb.ToString()
    if ($t.Length -gt 0) {
      $res.Add([PSCustomObject]@{ PID = $pid; HWND = $hwnd.ToInt64(); Title = $t })
    }
  }
  return $true
}, [IntPtr]::Zero) | Out-Null
$res | ConvertTo-Json -Compress
`;

try {
  const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8', timeout: 10000 }).trim();
  console.log('RAW OUT LENGTH:', out.length);
  console.log('RAW OUT PREVIEW:', out.slice(0, 500));
} catch (e) {
  console.error(e.message);
}
