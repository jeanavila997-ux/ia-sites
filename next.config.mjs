import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: projectRoot,
  // pdf-parse 2.x carrega um worker em arquivo; precisa ficar fora do bundle do Next.
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;
