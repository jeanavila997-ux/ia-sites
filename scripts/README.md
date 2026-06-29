# Scripts de Instalação

## `install.ps1` — Instalador (Windows PowerShell)

```powershell
# Instalação básica (cria atalho no Menu Iniciar)
.\scripts\install.ps1

# Com atalho na área de trabalho
.\scripts\install.ps1 -Desktop

# Registra como serviço (inicia com Windows via PM2)
.\scripts\install.ps1 -PM2

# Porta customizada
.\scripts\install.ps1 -Port 8080

# Tudo junto
.\scripts\install.ps1 -Desktop -PM2 -Port 8080
```

**O que faz:**
1. Verifica Node.js 18+, npm, Ollama
2. Roda `npm install`
3. Roda `npm run build` (produção)
4. Cria atalho no Menu Iniciar (e Área de trabalho se `-Desktop`)
5. Opcionalmente registra serviço PM2

**Não remove** Ollama, Node ou modelos.

---

## `uninstall.ps1` — Desinstalador

```powershell
# Padrão: para processos, remove atalhos, pergunta sobre artefatos
.\scripts\uninstall.ps1

# Remove tudo sem perguntar (node_modules, .next, .data)
.\scripts\uninstall.ps1 -All

# Porta customizada
.\scripts\uninstall.ps1 -Port 8080
```

**O que faz:**
1. Para serviço PM2 (se existir) + processos Node na porta
2. Remove atalhos do Menu Iniciar e Área de trabalho
3. Pergunta (ou remove direto com `-All`) `node_modules/`, `.next/`, `.data/`
4. NÃO remove os arquivos-fonte do projeto nem dependências globais
