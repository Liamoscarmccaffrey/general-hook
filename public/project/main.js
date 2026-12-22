var express = require("express");
var fs = require("fs");
var app = express();

app.use(express.json());

// Let web pages call the mock
app.use(function (req, res, next) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") { res.status(200).end(); return; }
  next();
});

// Written before startup
var routes = [];
try {
  routes = JSON.parse(fs.readFileSync("/project/routes.json", "utf-8"));
  console.log("Loaded " + routes.length + " route(s) from routes.json");
} catch (e) {
  console.error("Could not read routes.json: " + e.message);
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function routeCard(r) {
  var body = typeof r.body !== "string" ? JSON.stringify(r.body, null, 2)
    : r.body.startsWith("data:") ? "Uploaded file" : r.body;
  return `<div class="window"><div class="bar"><b class="${esc(r.method)}">${esc(r.method)}</b><code>${esc(r.path)}</code><span>${esc(r.status)}</span></div>
<div style="padding: 20px"><pre>${esc(body)}</pre></div></div>`;
}

// Page at the public URL
app.get("/", function (req, res) {
  res.type("html").send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mock API | General Hook</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Press+Start+2P&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { min-height: 100vh; padding: 0 24px 80px; background: #0c2f48; color: #f6f1e4; font: 16px/1.6 "IBM Plex Mono", ui-monospace, Menlo, monospace; }
  main { max-width: 1120px; margin: 0 auto; }
  header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 12px 32px; padding: 40px 0 32px; }
  h1 { color: #fff6df; font: 400 20px/1.6 "Press Start 2P", monospace; text-shadow: 3px 3px 0 #050914; }
  h2 { margin-bottom: 8px; color: #b9c7cf; font-size: 14px; }
  .window { margin-bottom: 36px; background: #0a0e17; box-shadow: 0 -4px 0 #f1e8d2, 0 4px 0 #f1e8d2, -4px 0 0 #f1e8d2, 4px 0 0 #f1e8d2, 8px 12px 0 rgba(2, 6, 14, .55); }
  .bar { display: flex; align-items: center; gap: 14px; padding: 10px 20px; background: #162436; }
  .bar code { flex: 1; min-width: 0; font: inherit; font-weight: 600; overflow-wrap: anywhere; }
  .bar span { color: #b9c7cf; font-size: 14px; }
  b { font-weight: 600; color: #ffd200; }
  .GET { color: #00ff8c; } .POST { color: #24e3ef; } .DELETE { color: #ff7a7a; }
  .cols { display: grid; grid-template-columns: 1.15fr 1fr; gap: 32px; padding: 20px; }
  .cols > div { min-width: 0; }
  pre { max-height: 520px; overflow: auto; color: #6cf0a8; font: 15px/1.6 "IBM Plex Mono", ui-monospace, Menlo, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
  dt { color: #b9c7cf; font-size: 14px; }
  dd { margin-bottom: 8px; font-size: 15px; overflow-wrap: anywhere; }
  @media (max-width: 760px) { body { padding: 0 20px 60px; } .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body>
<main>
  <header><h1>Mock API</h1><p>${routes.length} route${routes.length === 1 ? "" : "s"}</p></header>
  ${routes.map(routeCard).join("")}
</main>
</body>
</html>`);
});

function toExpressPath(path) {
  return path
    .split("?")[0]
    .replace(/\{([^{}]+)\}/g, function (_, name) {
      return ":" + name.replace(/\W/g, "_").replace(/^(\d)/, "_$1");
    })
    .replace(/[*+()[\]!{}]/g, "\\$&");
}

function countParams(path) {
  return (path.match(/\/:/g) || []).length;
}

// Fixed paths go first
var registered = routes.map(function (r) {
  return Object.assign({}, r, { expressPath: toExpressPath(r.path) });
}).sort(function (a, b) {
  return countParams(a.expressPath) - countParams(b.expressPath);
});

function register(r) {
  var method = r.method.toLowerCase();
  if (typeof app[method] !== "function") return;
  app[method](r.expressPath, function (req, res) {
    res.status(r.status);
    var ct = r.contentType || "application/json";
    res.set("Content-Type", ct);
    // Files are stored as data URIs
    if (typeof r.body === "string" && r.body.startsWith("data:")) {
      var comma = r.body.indexOf(",");
      var b64   = comma !== -1 ? r.body.slice(comma + 1) : r.body;
      res.send(Buffer.from(b64, "base64"));
    } else if (ct === "application/json") {
      res.json(r.body);
    } else {
      res.send(typeof r.body === "string" ? r.body : JSON.stringify(r.body));
    }
  });
  console.log("  " + r.method + " " + r.path + "  ->  " + r.status + "  [" + (r.contentType || "application/json") + "]");
}

registered.forEach(function (r) {
  try { register(r); }
  catch (e) { console.error("Skipped " + r.method + " " + r.path + ": " + e.message); }
});

// 404 for anything not matched
app.use(function (req, res) {
  res.status(404).json({ error: "No matching route", method: req.method, path: req.path });
});

app.listen(3000, function () {
  console.log("Mock API server running on port 3000");
});
