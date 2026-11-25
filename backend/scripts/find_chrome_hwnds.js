const { execFileSync } = require('child_process');

const psCode = `
$definition = @'
using System;
using System.Runtime.InteropServices;
public class WinUtil {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll", SetLastError=true, CharSet=CharSet.Auto)]
    public static extern int GetWindowText(IntPtr hWnd, System.Text.StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    public struct RECT { public int Left, Top, Right, Bottom; }
}
'@
Add-Type -TypeDefinition $definition
$windows = New-Object System.Collections.ArrayList
[WinUtil]::EnumWindows({
    param($hwnd, $lparam)
    $pidOut = 0
    [WinUtil]::GetWindowThreadProcessId($hwnd, [ref]$pidOut)
    if ([WinUtil]::IsWindowVisible($hwnd)) {
        $sb = New-Object System.Text.StringBuilder 256
        [WinUtil]::GetWindowText($hwnd, $sb, 256)
        $rect = New-Object WinUtil+RECT
        [WinUtil]::GetWindowRect($hwnd, [ref]$rect)
        $title = $sb.ToString()
        $w = $rect.Right - $rect.Left
        $h = $rect.Bottom - $rect.Top
        if ($w -gt 50 -and $h -gt 50) {
            $windows.Add([PSCustomObject]@{
                HWnd = $hwnd.ToInt64()
                PID = $pidOut
                Title = $title
                Left = $rect.Left
                Top = $rect.Top
                Width = $w
                Height = $h
            }) | Out-Null
        }
    }
    return $true
}, [IntPtr]::Zero) | Out-Null

$windows | Where-Object { $_.Title -like '*Chrome*' -or $_.Title -like '*RENDERING*' -or $_.PID -eq 29168 } | ConvertTo-Json
`;

try {
  const result = execFileSync('powershell.exe', ['-NoProfile', '-Command', psCode], { encoding: 'utf8' });
  console.log(result);
} catch (e) {
  console.error(e);
}
