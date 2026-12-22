import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";

const partial = (name) => readFileSync(`./partials/${name}.html`, "utf8").trim();

// Links to a page's sections
function contents(html) {
  return [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)]
    .map(([, id, title]) => `<a href="#${id}">${title.trim()}</a>`)
    .join("\n");
}

// Column names for phones
function labelCells(table) {
  const names = [...table.matchAll(/<th>(.*?)<\/th>/g)].map((m) => m[1]);
  return table.replace(/<tr><td>.*?<\/tr>/gs, (row) => {
    let i = 0;
    return row.replace(/<td>/g, () => `<td data-label="${names[i++]}">`);
  });
}

const partials = {
  name: "partials",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html
        .replace("<!-- contents -->", () => contents(html))
        .replace(/<!-- include (\S+) -->/g, (_, name) => partial(name))
        .replace(/<table>[\s\S]*?<\/table>/g, labelCells),
  },
};

const input = [".", "compare"].flatMap((dir) =>
  readdirSync(dir).filter((file) => file.endsWith(".html")).map((file) => `${dir}/${file}`)
);

export default defineConfig({
  plugins: [partials],
  build: {
    target: "esnext",
    rollupOptions: { input },
  },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
  server: {
    headers: {
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Opener-Policy": "same-origin",
    },
  },
});
