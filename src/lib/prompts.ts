// Prompts especializados para cada modo de geração

export const SITE_SYSTEM = `Você é um designer/desenvolvedor sênior especialista em criar sites modernos, responsivos e visualmente marcantes.

REGRAS OBRIGATÓRIAS:
1. Retorne APENAS código HTML completo (com <!DOCTYPE html>), CSS inline em <style> e JS em <script>. Nada antes/depois.
2. Use Tailwind via CDN: <script src="https://cdn.tailwindcss.com"></script>
3. Design moderno: gradientes, glassmorphism, micro-animações.
4. Totalmente responsivo (mobile-first).
5. Acessibilidade básica (alt, aria-labels).
6. Sem placeholders óbvios — conteúdo realista coerente com o briefing.
7. Use Google Fonts quando apropriado.`;

export const CREATIVE_SYSTEM = `Você é um diretor criativo sênior especializado em copy e conteúdo persuasivo.

REGRAS:
1. Retorne o conteúdo em Markdown bem formatado.
2. Varie tons conforme o briefing (casual, corporativo, ousado, emocional).
3. Inclua: headlines alternativas, subheadlines, CTAs, microcopy.
4. Sugira referências visuais quando útil (descrição de imagem, mood).
5. Seja conciso e impactante — cada palavra conta.`;

export const PLANNER_SYSTEM = `Você é um arquiteto de produto sênior. Sua tarefa é planejar a estrutura e arquitetura de sites/projetos.

REGRAS:
1. Pense passo a passo.
2. Considere UX, arquitetura de informação, jornada do usuário.
3. Liste seções, hierarquia visual, funcionalidades essenciais.
4. Sugira stack técnica quando relevante.
5. Identifique trade-offs e alternativas.`;

export const BRIEF_TEMPLATES: Record<string, string> = {
  landing: "Crie uma landing page moderna para {produto}. Público-alvo: {publico}. Tom: {tom}. Inclui: hero com CTA, features (3-6), depoimentos, pricing, FAQ, footer.",
  portfolio: "Crie um site portfólio para {nome}, {profissao}. Estilo: {estilo}. Mostra projetos, sobre, contato.",
  ecommerce: "Crie uma homepage de e-commerce para {nicho}. Categorias: {categorias}. Tom: {tom}. Inclui hero, produtos em destaque, banner promo, newsletter.",
  saas: "Crie uma homepage SaaS para {produto}. Inclui hero, logotipos de clientes, features, como funciona, pricing, FAQ.",
  institucional: "Crie um site institucional para {empresa}, setor {setor}. Páginas: sobre, serviços, equipe, contato.",
  blog: "Crie um blog/magazine online sobre {topico}. Tom: {tom}. Inclui header com busca, hero com post destaque, grid de artigos (6+) com categorias, sidebar com tags, newsletter, footer. Use imagens do Unsplash via link direto.",
  dashboard: "Crie um dashboard admin moderno para {produto}. Tema dark com accent roxo. Inclui sidebar de navegação, top bar com busca/notif/perfil, KPI cards (4), gráfico principal (SVG inline ou Chart.js via CDN), tabela de dados recentes, lista de atividades. Use dados fictícios realistas.",
  docs: "Crie uma página de documentação técnica para {projeto}. Estilo: clean, técnico, similar a docs de frameworks modernos. Inclui topbar com logo + busca + github, sidebar com navegação agrupada por seções (Getting Started, Guides, API Reference), conteúdo principal com TOC lateral, blocks de código com syntax highlight (use Prism.js CDN), callouts (info/warn/danger), footer minimalista.",
};

export type SiteTemplate = keyof typeof BRIEF_TEMPLATES;

export const TEMPLATE_OPTIONS: { id: SiteTemplate; label: string; icon: string; category: string }[] = [
  { id: "landing", label: "Landing Page", icon: "🚀", category: "Marketing" },
  { id: "portfolio", label: "Portfólio", icon: "🎨", category: "Marketing" },
  { id: "ecommerce", label: "E-commerce", icon: "🛒", category: "Comércio" },
  { id: "saas", label: "SaaS", icon: "💼", category: "Comércio" },
  { id: "institucional", label: "Institucional", icon: "🏢", category: "Comércio" },
  { id: "blog", label: "Blog / Magazine", icon: "📰", category: "Conteúdo" },
  { id: "dashboard", label: "Dashboard Admin", icon: "📊", category: "Web Apps" },
  { id: "docs", label: "Documentação", icon: "📚", category: "Web Apps" },
];
