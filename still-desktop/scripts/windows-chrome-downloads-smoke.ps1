param([Parameter(Mandatory=$true)][long]$Hwnd, [string]$Screenshot)

$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class SmokeInput {
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint x, uint y, uint data, UIntPtr extra);
    [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int count);
}
'@

$window = [IntPtr]::new($Hwnd)
$bounds = New-Object SmokeInput+Rect
if (![SmokeInput]::GetWindowRect($window, [ref]$bounds)) {
    throw 'Could not locate the attached Chrome window.'
}
$x = $bounds.Left + [int](($bounds.Right - $bounds.Left) / 2)
$y = $bounds.Top + [Math]::Min(140, [int](($bounds.Bottom - $bounds.Top) / 2))
[void][SmokeInput]::SetCursorPos($x, $y)
[SmokeInput]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
[SmokeInput]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 350
if ([SmokeInput]::GetForegroundWindow() -ne $window) {
    throw 'A click inside the Chrome card did not focus the attached window.'
}
function SaveScreen($label) {
    if (!$Screenshot) { return }
    Add-Type -AssemblyName System.Drawing,System.Windows.Forms
    $screen = [Windows.Forms.Screen]::PrimaryScreen.Bounds
    $bmp = [Drawing.Bitmap]::new($screen.Width, $screen.Height)
    $draw = [Drawing.Graphics]::FromImage($bmp)
    try {
        $draw.CopyFromScreen($screen.Location, [Drawing.Point]::Empty, $screen.Size)
        $bmp.Save("$Screenshot-$label.png", [Drawing.Imaging.ImageFormat]::Png)
    } finally { $draw.Dispose(); $bmp.Dispose() }
}
function SendShortcut([byte]$modifier, [byte]$key) {
    [SmokeInput]::keybd_event($modifier, 0, 0, [UIntPtr]::Zero)
    [SmokeInput]::keybd_event($key, 0, 0, [UIntPtr]::Zero)
    [SmokeInput]::keybd_event($key, 0, 2, [UIntPtr]::Zero)
    [SmokeInput]::keybd_event($modifier, 0, 2, [UIntPtr]::Zero)
}
function WaitForDownloads($route) {
    $deadline = [DateTime]::UtcNow.AddSeconds(8)
    do {
        $title = New-Object System.Text.StringBuilder 1024
        [void][SmokeInput]::GetWindowText($window, $title, $title.Capacity)
        if ($title.ToString() -match '^(Downloads|Download history) - ') {
            SaveScreen $route
            return $title.ToString()
        }
        Start-Sleep -Milliseconds 250
    } while ([DateTime]::UtcNow -lt $deadline)
    SaveScreen "$route-failed"
    throw "$route did not open Downloads in attached Chrome. Last title: $title"
}

SaveScreen 'before'
SendShortcut 17 74
[void](WaitForDownloads 'shortcut')
SendShortcut 17 84
Start-Sleep -Milliseconds 300
SendShortcut 18 70
Start-Sleep -Milliseconds 450
SaveScreen 'menu'

Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$chrome = [Windows.Automation.AutomationElement]::FromHandle($window)
$condition = New-Object Windows.Automation.PropertyCondition(
    [Windows.Automation.AutomationElement]::ControlTypeProperty,
    [Windows.Automation.ControlType]::MenuItem
)
$items = $chrome.FindAll([Windows.Automation.TreeScope]::Descendants, $condition)
$downloads = $items | Where-Object { $_.Current.Name -match '^Downloads(\s|$)' } | Select-Object -First 1
if (!$downloads) {
    throw "Could not locate the Downloads menu item. Chrome exposed: $($items | ForEach-Object { $_.Current.Name })"
}
$point = $downloads.GetClickablePoint()
[void][SmokeInput]::SetCursorPos([int]$point.X, [int]$point.Y)
[SmokeInput]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
[SmokeInput]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
$menuTitle = WaitForDownloads 'menu-downloads'
Write-Output $menuTitle
