# IA Sites — Gerador de Sites & Criativos com Ollama

App Next.js 15 que usa modelos Ollama locais/cloud para gerar sites completos, copy criativa e planos de projeto.

## Stack
- **Next.js 15** (App Router) + **React 19** + **TypeScript 5**
- **Tailwind CSS 3** + animações custom
- **Zustand** (estado global / histórico)
- **Ollama** (16 modelos mapeados por papel)

## Como rodar

```bash
npm install
npm run dev
# abre em http://localhost:3000
```

Variáveis de ambiente (opcional):
```bash
cp .env.example .env.local
# edite OLLAMA_BASE_URL se não for localhost
# OLLAMA_API_KEY=... se usar proxy/cloud
```

## Modelos por papel

| Papel | Modelo default | Função |
|---|---|---|
| **code** | `kimi-k2.7-code:cloud` | Geração de sites (HTML/CSS/JS) |
| **creative** | `qwen3.5:cloud` | Copy, headlines, criativos |
| **planner** | `glm-5.2:cloud` | Arquitetura, planejamento |
| **vision** | `gemma4:31b-cloud` | Análise de imagens (briefings) |
| **fast** | `qwen3-coder-next:cloud` | Sugestões inline |
| **embed** | `embeddinggemma:latest` | Embeddings / RAG |

## Modos

1. **Site** — gera landing page, portfólio, e-commerce, SaaS ou institucional. Template pronto + briefing livre. Preview iframe ao vivo + download HTML.
2. **Criativo** — copy persuasivo em Markdown: headlines, CTAs, e-mails, posts.
3. **Planejamento** — arquitetura de informação, roadmap MVP, decisões técnicas.

## Funcionalidades

- 🌊 Streaming SSE token-a-token com botão de parar
- 👁️ Preview ao vivo (iframe sandboxed) + visualização de código
- 💾 Histórico das últimas 50 gerações (localStorage via Zustand)
- 📋 Copiar / baixar resultado (.html ou .md)
- 🎯 Picker de modelo com indicador `ready` / `puxar`
- 📡 Status do Ollama em tempo real (header)
