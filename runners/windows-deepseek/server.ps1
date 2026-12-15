# 本機 8788 代理 DeepSeek-R1（deepseek-reasoner），金鑰只讀 key.txt
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

$keyPath = Join-Path $PSScriptRoot "key.txt"
$example = Join-Path $PSScriptRoot "key.example.txt"
if (-not (Test-Path -LiteralPath $keyPath)) {
  Copy-Item -LiteralPath $example -Destination $keyPath -Force
  notepad.exe $keyPath
  Write-Host "請把 key.txt 裡的內容改成 DeepSeek API Key（https://platform.deepseek.com ），存檔後再執行 start.bat。"
  exit 1
}

$key = (Get-Content -LiteralPath $keyPath -Raw -Encoding UTF8)
$key = ($key -split "`r?`n" | Where-Object { $_ -and ($_ -notmatch "^\s*#") } | Select-Object -First 1)
$key = $key.Trim().Trim('"').Trim("'")
if (-not $key -or $key -match "請在這裡" -or $key.Length -lt 12) {
  notepad.exe $keyPath
  Write-Host "key.txt 還沒有有效金鑰。貼上後存檔，再雙擊 start.bat。"
  exit 1
}

$port = 8788
$prefix = "http://127.0.0.1:$port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
try {
  $listener.Start()
} catch {
  Write-Host "無法開啟 $prefix ：$_"
  Write-Host "若埠被占用，請關掉舊視窗再試。"
  exit 1
}

$indexPath = Join-Path $PSScriptRoot "index.html"
Start-Process $prefix
Write-Host "已啟動：$prefix  （關閉本視窗即停止）"
Write-Host "音箱請接到這台電腦。出門請用小一 App＋後端 DeepSeek，不必開這台。"

function Send-Bytes([System.Net.HttpListenerResponse]$res, [byte[]]$bytes, [string]$ctype, [int]$code = 200) {
  $res.StatusCode = $code
  $res.ContentType = $ctype
  $res.Headers.Add("Cache-Control", "no-store")
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
  $res.OutputStream.Close()
}

function Send-Text($res, [string]$text, [string]$ctype, [int]$code = 200) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
  Send-Bytes $res $bytes $ctype $code
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $path = $req.Url.AbsolutePath
      if ($req.HttpMethod -eq "GET" -and ($path -eq "/" -or $path -eq "/index.html")) {
        $html = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)
        Send-Text $res $html "text/html; charset=utf-8"
        continue
      }
      if ($req.HttpMethod -eq "POST" -and $path -eq "/api/chat") {
        $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
        $raw = $reader.ReadToEnd()
        $reader.Close()
        $body = $raw | ConvertFrom-Json
        $userText = [string]$body.text
        $userText = $userText.Trim()
        if (-not $userText) {
          Send-Text $res '{"ok":false,"error":"沒有文字"}' "application/json; charset=utf-8" 400
          continue
        }
        $payloadObj = @{
          model    = "deepseek-reasoner"
          messages = @(
            @{ role = "system"; content = "你是語音助理小一。用繁體中文口語簡短回答，不要 Markdown。" }
            @{ role = "user"; content = $userText }
          )
        }
        $json = $payloadObj | ConvertTo-Json -Depth 6 -Compress
        $headers = @{
          Authorization = "Bearer $key"
        }
        try {
          $api = Invoke-RestMethod -Method Post -Uri "https://api.deepseek.com/v1/chat/completions" -Headers $headers -ContentType "application/json; charset=utf-8" -Body $json -TimeoutSec 120
          $answer = [string]$api.choices[0].message.content
          $out = @{ ok = $true; text = $answer; model = "deepseek-reasoner" } | ConvertTo-Json -Compress
          Send-Text $res $out "application/json; charset=utf-8"
        } catch {
          $msg = [string]$_.Exception.Message
          $out = @{ ok = $false; error = $msg } | ConvertTo-Json -Compress
          Send-Text $res $out "application/json; charset=utf-8" 502
        }
        continue
      }
      Send-Text $res "not found" "text/plain; charset=utf-8" 404
    } catch {
      try { Send-Text $res "error" "text/plain; charset=utf-8" 500 } catch {}
    }
  }
} finally {
  if ($listener.IsListening) { $listener.Stop() }
  $listener.Close()
}
