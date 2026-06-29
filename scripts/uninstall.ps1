#Requires -Version 5.1
<#
.SYNOPSIS
  Desinstala o IA Sites — remove atalhos, processo e (opcional) node_modules + .next.
.DESCRIPTION
  - Mata processos Node ouvindo na porta 3000 (ou $Port)
  - Para e remove serviço PM2 (se existir)
  - Remove atalhos do Menu Iniciar e Área de trabalho
  - Pergunta antes de remover node_modules / .next / .data
  - NÃO remove dependências globais (npm, ollama, node)
#>

[CmdletBinding()]
param(
  [switch]$All,        # remove node_modules, .next, .data sem perguntar
  [int]$Port = 3000,
  [string]$InstallDir = "$PSScriptRoot\.."
)

$ErrorActionPreference = "Stop"
$AppName = "IA Sites"
$AppId = "iasites"

Write-Host ""
Write-Host "╔══════════════════════════════════════╗" -ForegroundColor Red
Write-Host "║     IA Sites — Desinstalador         ║" -ForegroundColor Red
Write-Host "╚══════════════════════════════════════╝" -ForegroundColor Red
Write-Host ""

# ── 1. Parar processos ───────────────────────────────────────────────────
Write-Host "[1/4] Parando processos do app..." -ForegroundColor Cyan

# PM2
if (Get-Command pm2 -ErrorAction SilentlyContinue) {
  $exists = pm2 list 2>$null | Select-String $AppId
  if ($exists) {
    pm2 delete $AppId 2>$null
    pm2 save 2>$null
    Write-Host "  ✓ Serviço PM2 '$AppId' removido" -ForegroundColor Green
  } else {
    Write-Host "  • PM2: app não estava registrado" -ForegroundColor DarkGray
  }
}

# Node ouvindo na porta
$netstat = netstat -ano | Select-String ":$Port\s.*LISTENING" | ForEach-Object { ($_ -split '\s+')[-1] } | Select-Object -Unique
if ($netstat) {
  foreach ($pid in $netstat) {
    try {
      Stop-Process -Id $pid -Force -ErrorAction Stop
      Write-Host "  ✓ Processo PID $pid encerrado" -ForegroundColor Green
    } catch {
      Write-Host "  ⚠ Não foi possível matar PID $pid" -ForegroundColor Yellow
    }
  }
} else {
  Write-Host "  • Nenhum processo na porta $Port" -ForegroundColor DarkGray
}

# ── 2. Remover atalhos ───────────────────────────────────────────────────
Write-Host ""
Write-Host "[2/4] Removendo atalhos..." -ForegroundColor Cyan

$paths = @()
$startMenu = [Environment]::GetFolderPath("Programs")
$paths += Join-Path $startMenu "$AppName.lnk"
$desktop = [Environment]::GetFolderPath("Desktop")
$paths += Join-Path $desktop "$AppName.lnk"

foreach ($p in $paths) {
  if (Test-Path $p) {
    Remove-Item $p -Force
    Write-Host "  ✓ Removido: $p" -ForegroundColor Green
  }
}

# ── 3. Limpar artefatos ──────────────────────────────────────────────────
Write-Host ""
Write-Host "[3/4] Limpando artefatos..." -ForegroundColor Cyan

$clean = $All
if (-not $clean) {
  $remove = Read-Host "  Remover node_modules, .next e .data? (s/N)"
  $clean = ($remove -match '^[sSyY]')
}

if ($clean) {
  $dirs = @("node_modules", ".next", ".data")
  foreach ($d in $dirs) {
    $full = Join-Path $InstallDir $d
    if (Test-Path $full) {
      $size = (Get-ChildItem $full -Recurse -Force | Measure-Object Length -Sum).Sum / 1MB
      Remove-Item $full -Recurse -Force
      Write-Host "  ✓ $d removido ($([math]::Round($size,1)) MB)" -ForegroundColor Green
    }
  }
} else {
  Write-Host "  • Mantidos (rode novamente com -All para limpar)" -ForegroundColor DarkGray
}

# ── 4. Resumo ────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "[4/4] Concluído!" -ForegroundColor Cyan
Write-Host ""
Write-Host "╔══════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  ✓ Desinstalação concluída           ║" -ForegroundColor Green
Write-Host "╚══════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""

if (Test-Path (Join-Path $InstallDir "package.json")) {
  Write-Host "  Os arquivos do projeto foram preservados em:" -ForegroundColor White
  Write-Host "  $InstallDir" -ForegroundColor Gray
  Write-Host ""
  Write-Host "  Para remover completamente:" -ForegroundColor White
  Write-Host "    Remove-Item -Recurse -Force `"$InstallDir`"" -ForegroundColor Gray
  Write-Host ""
}

Write-Host "  Não foram removidos (instale separadamente se quiser):" -ForegroundColor DarkGray
Write-Host "    • Node.js / npm" -ForegroundColor DarkGray
Write-Host "    • Ollama e modelos baixados" -ForegroundColor DarkGray
Write-Host ""
