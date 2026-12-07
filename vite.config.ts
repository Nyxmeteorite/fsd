import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // lets you keep writing:  import { Button } from "@/components/ui/button"
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // In dev, "/api/..." is forwarded to the Express backend (npm run dev in /server).
  server: { port: 3000, proxy: { "/api": "http://localhost:5000" } },
  preview: { port: 3000, proxy: { "/api": "http://localhost:5000" } },
});
