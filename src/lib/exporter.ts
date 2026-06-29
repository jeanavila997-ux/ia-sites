// Cria um zip com HTML gerado + assets embutidos (imagens convertidas em data URLs)
import JSZip from "jszip";

interface ExportOptions {
  title: string;
  html: string;
  images?: { name: string; dataUrl: string }[];
  model?: string;
  brief?: string;
  mode?: string;
}

function escapeXml(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

export async function buildSiteZip(opts: ExportOptions): Promise<Blob> {
  const zip = new JSZip();
  const safeTitle = opts.title.replace(/[^a-z0-9-_]/gi, "-").slice(0, 60) || "site";

  // processa HTML: extrai <img src="..."> e converte data URLs em assets/
  const imgRegex = /<img\s+[^>]*src=["']([^"']+)["'][^>]*>/gi;
  const seen = new Map<string, string>();
  const replaced = opts.html.replace(imgRegex, (full, src) => {
    if (!src.startsWith("data:")) return full;
    if (seen.has(src)) return full.replace(src, seen.get(src)!);
    const ext = src.startsWith("data:image/png") ? "png" : src.startsWith("data:image/jpeg") ? "jpg" : "img";
    const name = `assets/img-${seen.size + 1}.${ext}`;
    seen.set(src, name);
    const b64 = src.split(",")[1];
    if (b64) zip.file(name, b64, { base64: true });
    return full.replace(src, name);
  });

  // injeta imagens extras passadas pelo usuário
  (opts.images ?? []).forEach((img) => zip.file(`assets/${img.name}`, img.dataUrl.split(",")[1], { base64: true }));

  zip.file("index.html", replaced);

  // README com metadados
  const readme = [
    `# ${opts.title}`,
    "",
    `Gerado por **IA Sites** em ${new Date().toISOString()}`,
    "",
    opts.model ? `- **Modelo:** ${opts.model}` : "",
    opts.mode ? `- **Modo:** ${opts.mode}` : "",
    opts.brief ? `- **Briefing:** ${escapeXml(opts.brief)}` : "",
    "",
    `## Como abrir`,
    "",
    `1. Abra \`index.html\` no navegador`,
    `2. Ou sirva localmente:`,
    `   \`\`\`bash`,
    `   npx serve .`,
    `   \`\`\``,
  ].filter(Boolean).join("\n");
  zip.file("README.md", readme);

  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
