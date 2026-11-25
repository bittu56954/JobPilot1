const { execFileSync } = require('child_process');

const targetPid = process.argv[2] || 29168;

const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Collections.Generic;

public class WinAPI {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll", SetLastError=true, CharSet=CharSet.Auto)]
    public static extern int GetWindowText(IntPtr hWnd, System.Text.StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll", SetLastError=true, CharSet=CharSet.Auto)]
    public static extern int GetClassName(IntPtr hWnd, System.Text.StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    public struct RECT { public int Left, Top, Right, Bottom; }

    public static List<string> FindWindows(string procName) {
        List<string> results = new List<string>();
        EnumWindows((hWnd, lParam) => {
            uint pid = 0;
            GetWindowThreadProcessId(hWnd, out pid);
            try {
                System.Diagnostics.Process p = System.Diagnostics.Process.GetProcessById((int)pid);
                if (p.ProcessName.ToLower().Contains(procName.ToLower())) {
                    System.Text.StringBuilder sbTitle = new System.Text.StringBuilder(256);
                    GetWindowText(hWnd, sbTitle, 256);
                    System.Text.StringBuilder sbClass = new System.Text.StringBuilder(256);
                    GetClassName(hWnd, sbClass, 256);
                    bool visible = IsWindowVisible(hWnd);
                    RECT r;
                    GetWindowRect(hWnd, out r);
                    results.Add(string.Format("PID:{0}, HWND:{1}, Class:{2}, Visible:{3}, Rect:{4},{5}->{6},{7} ({8}x{9}), Title:'{10}'",
                        pid, hWnd.ToInt64(), sbClass.ToString(), visible, r.Left, r.Top, r.Right, r.Bottom, r.Right-r.Left, r.Bottom-r.Top, sbTitle.ToString()));
                }
            } catch {}
            return true;
        }, IntPtr.Zero);
        return results;
    }
}
"@

[WinAPI]::FindWindows('chrome')
`;

try {
  const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8' });
  console.log(out.trim());
} catch (e) {
  console.error(e);
}
