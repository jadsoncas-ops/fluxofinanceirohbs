import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: { enabled: true },
      includeAssets: ["brand/croquio-favicon.svg", "brand/favicon-32.png", "brand/apple-touch-icon.png"],
      manifest: {
        name: "Croquio",
        short_name: "Croquio",
        description: "Croquio: gestão para escritórios de engenharia e arquitetura. Clientes, trabalhos, documentos e financeiro.",
        start_url: "/",
        display: "standalone",
        background_color: "#0A1628",
        theme_color: "#0A1628",
        icons: [
          { src: "/brand/croquio-icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/brand/croquio-icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
        ],
      },
      workbox: {
        // Precacha todo o build (app shell inteiro) para que qualquer rota abra offline,
        // não só a home — essencial numa SPA onde o roteamento é 100% client-side.
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"],
        // O bundle principal passou dos 2 MiB padrão do Workbox — sem isso o build falha
        // (e o app deixaria de abrir offline). 4 MiB dá folga até dividir o bundle em partes.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: "/index.html",
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: { cacheName: "hbs-fonts" },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
