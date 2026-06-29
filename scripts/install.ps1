#Requires -Version 5.1
<#
.SYNOPSIS
  Instala o IA Sites como serviço/atalho local (Windows).
.DESCRIPTION
  - Verifica pré-requisitos (Node 18+, Ollama)
  - Instala dependências npm
  - Cria atalho no Menu Iniciar e (opcional) área de trabalho
  - Opcionalmente instala PM2 para manter o app rodando
  - Adiciona à porta 3000 (ou próxima livre)
.NOTES
  Rode como Administrador se quiser o atalho na área de trabalho de todos os usuários.
#>

[CmdletBinding()]
param(
  [switch]$Desktop,         # também cria atalho na área de trabalho
  [switch]$PM2,              # instala PM2 para manter rodando
  [int]$Port = 3000,
  [string]$InstallDir = "$PSScriptRoot\.."
)

$ErrorActionPreference = "Stop"
$AppName = "IA Sites"
$AppId = "iasites"

Write-Host ""
Write-Host "╔══════════════════════════════════════╗" -ForegroundColor Magenta
Write-Host "║     IA Sites — Instalador            ║" -ForegroundColor Magenta
Write-Host "╚══════════════════════════════════════╝" -ForegroundColor Magenta
Write-Host ""

# ── 1. Pré-requisitos ────────────────────────────────────────────────────
function Test-Requirement {
  param([string]$Name, [scriptblock]$Check, [string]$InstallHint)
  Write-Host "  • $Name... " -NoNewline
  $ok = & $Check
  if ($ok) { Write-Host "OK" -ForegroundColor Green }
  else { Write-Host "FALTA" -ForegroundColor Red; Write-Host "    → $InstallHint" -ForegroundColor Yellow }
  return $ok
}

Write-Host "[1/5] Verificando pré-requisitos..." -ForegroundColor Cyan

$nodeOk = Test-Requirement "Node.js 18+" {
  $n = (node --version 2>$null) -replace 'v','' -split '\.'
  if ($n.Count -lt 3) { return $false }
  [int]$n[0] -ge 18
} "Baixe em https://nodejs.org/"

$npmOk = Test-Requirement "npm" { [bool](Get-Command npm -ErrorAction SilentlyContinue) } "Reinstale o Node.js"

$ollamaOk = Test-Requirement "Ollama" { [bool](Get-Command ollama -ErrorAction SilentlyContinue) } "Baixe em https://ollama.com/download"

if (-not ($nodeOk -and $npmOk)) {
  Write-Host ""
  Write-Host "❌ Pré-requisitos faltando. Abortando." -ForegroundColor Red
  exit 1
}

# ── 2. Instalar dependências ─────────────────────────────────────────────
Write-Host ""
Write-Host "[2/5] Instalando dependências npm..." -ForegroundColor Cyan
Push-Location $InstallDir
try {
  if (-not (Test-Path "node_modules")) {
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm install falhou" }
  } else {
    Write-Host "  node_modules já existe — pulando" -ForegroundColor Yellow
  }
} finally { Pop-Location }

# ── 3. Build de produção ────────────────────────────────────────────────
Write-Host ""
Write-Host "[3/5] Gerando build de produção..." -ForegroundColor Cyan
Push-Location $InstallDir
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "build falhou" }
} finally { Pop-Location }

# ── 4. Atalhos ───────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[4/5] Criando atalhos..." -ForegroundColor Cyan

$startMenu = [Environment]::GetFolderPath("Programs")
$lnkPath = Join-Path $startMenu "$AppName.lnk"

$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut($lnkPath)
$lnk.TargetPath = "powershell.exe"
$lnk.Arguments = "-NoExit -Command `"cd '$InstallDir'; npm run start -- -p $Port`""
$lnk.WorkingDirectory = $InstallDir
$lnk.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
$lnk.Description = "IA Sites — Gerador de sites com Ollama"
$lnk.Save()
Write-Host "  ✓ Menu Iniciar: $lnkPath" -ForegroundColor Green

if ($Desktop) {
  $desk = [Environment]::GetFolderPath("Desktop")
  $deskLnk = Join-Path $desk "$AppName.lnk"
  Copy-Item $lnkPath $deskLnk -Force
  Write-Host "  ✓ Área de trabalho: $deskLnk" -ForegroundColor Green
}

# ── 5. (Opcional) PM2 ────────────────────────────────────────────────────
if ($PM2) {
  Write-Host ""
  Write-Host "[5/5] Instalando PM2 e registrando serviço..." -ForegroundColor Cyan
  npm install -g pm2 pm2-windows-startup 2>$null
  Push-Location $InstallDir
  try {
    pm2 start npm --name $AppId -- run start -- -p $Port
    pm2 save
    pm2-startup install 2>$null
    Write-Host "  ✓ Serviço PM2 registrado (inicia com Windows)" -ForegroundColor Green
  } finally { Pop-Location }
} else {
  Write-Host ""
  Write-Host "[5/5] PM2 não solicitado — app roda via atalho manual" -ForegroundColor DarkGray
}

# ── Final ────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "╔══════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  ✓ Instalação concluída!             ║" -ForegroundColor Green
Write-Host "╚══════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""
Write-Host "  Como iniciar:"
Write-Host "    • Duplo-clique no atalho '$AppName' no Menu Iniciar" -ForegroundColor White
Write-Host "    • Ou manualmente:" -ForegroundColor White
Write-Host "        cd `"$InstallDir`"" -ForegroundColor Gray
Write-Host "        npm run dev    (desenvolvimento)" -ForegroundColor Gray
Write-Host "        npm run start  (produção)" -ForegroundColor Gray
Write-Host ""
Write-Host "  URL: http://localhost:$Port"
Write-Host ""

if (-not $ollamaOk) {
  Write-Host "⚠  Ollama não foi detectado." -ForegroundColor Yellow
  Write-Host "   Instale de https://ollama.com/download e rode: ollama pull kimi-k2.7-code:cloud" -ForegroundColor Yellow
  Write-Host ""
}

Write-Host "Desinstalar: rode scripts\uninstall.ps1" -ForegroundColor DarkGray
Write-Host ""
