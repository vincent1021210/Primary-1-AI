# 讓家裡手機 APK 能連這台已下載的 Ollama（同一 Wi-Fi）
$ErrorActionPreference = "Stop"
$ollama = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
if (-not (Test-Path -LiteralPath $ollama)) {
  Write-Host "找不到 Ollama。請先安裝後再執行。"
  exit 1
}

$modelsDir = "D:\AI企劃\語音\runners\ollama-models"
if (Test-Path -LiteralPath $modelsDir) {
  [Environment]::SetEnvironmentVariable("OLLAMA_MODELS", $modelsDir, "User")
  $env:OLLAMA_MODELS = $modelsDir
}

[Environment]::SetEnvironmentVariable("OLLAMA_HOST", "0.0.0.0:11434", "User")
[Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "*", "User")
$env:OLLAMA_HOST = "0.0.0.0:11434"
$env:OLLAMA_ORIGINS = "*"

Get-Process ollama, Ollama -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1
Start-Process -FilePath $ollama
Start-Sleep -Seconds 3

try {
  netsh advfirewall firewall delete rule name="XiaoYi Ollama 11434" | Out-Null
} catch {}
$fw = netsh advfirewall firewall add rule name="XiaoYi Ollama 11434" dir=in action=allow protocol=TCP localport=11434
Write-Host $fw

Write-Host ""
Write-Host "Ollama 已對區網開放 11434。手機請與這台電腦同一 Wi-Fi。"
Write-Host "在小一 App 設定貼上下面其中一個網址（通常是 192.168. 開頭）："
Write-Host ""
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike "127.*" -and $_.PrefixOrigin -ne "WellKnown" } |
  ForEach-Object { Write-Host ("  http://{0}:11434" -f $_.IPAddress) }
Write-Host ""
Write-Host "出門或連不上時，App 會自動改回 Gemini。關閉本視窗不會卸載模型。"
Write-Host "按任意鍵結束這個說明（Ollama 會繼續在背景跑）。"
[void][System.Console]::ReadKey($true)
