const express = require("express");
const app = express();

const webhooks = [];
let lastId = 0;

// Keep the exact bytes
app.use(function (req, res, next) {
  var chunks = [];
  req.on("data", function (chunk) { chunks.push(chunk); });
  req.on("end", function () {
    var bytes = Buffer.concat(chunks);
    var text = bytes.toString("utf8");
    req.isBinary = !Buffer.from(text, "utf8").equals(bytes);
    req.rawBody = req.isBinary ? bytes.toString("base64") : text;
    req.bodySize = bytes.length;
    if (req.isBinary) {
      req.parsedBody = "Binary data, " + bytes.length + " bytes";
    } else if (text.trim()) {
      try { req.parsedBody = JSON.parse(text); }
      catch (_) { req.parsedBody = text; }
    } else {
      req.parsedBody = null;
    }
    next();
  });
});

// Page at the public URL
app.get("/", function (req, res) {
  res.setHeader("Content-Type", "text/html");
  res.send(DASHBOARD);
});

app.get("/favicon.ico", function (req, res) { res.status(204).end(); });

// The page asks this for news
app.get("/__webhooks", function (req, res) {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(webhooks));
});

// Any other request is a webhook
app.use(function (req, res) {
  var entry = {
    id: ++lastId,
    method: req.method,
    path: req.originalUrl,
    headers: req.headers,
    body: req.parsedBody,
    rawBody: req.rawBody,
    isBinary: req.isBinary,
    size: req.bodySize,
    receivedAt: new Date().toISOString(),
  };

  webhooks.unshift(entry);
  if (webhooks.length > 100) webhooks.pop();

  console.log("[#" + entry.id + "] " + entry.method + " " + entry.path);

  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ received: true, id: entry.id }));
});

app.listen(3000, function () {
  console.log("Webhook receiver running on port 3000");
});

// ── Page ──
var DASHBOARD = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Webhook receiver | General Hook</title>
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
  summary { padding: 0 20px 18px; color: #7ff0f2; font-size: 15px; font-weight: 600; cursor: pointer; }
  details pre { padding: 0 20px 20px; }
  #empty { padding: 28px 24px; }
  #empty pre { margin-top: 8px; color: #ffd200; }
</style>
</head>
<body>
<main>
  <header><h1>Webhook receiver</h1><p id="count">Waiting for the first request</p></header>
  <div class="window" id="empty"><p>Send a request to any path on this URL.</p><pre id="try"></pre></div>
  <div id="list"></div>
</main>
<script>
var seen = 0;
var $ = function (id) { return document.getElementById(id); };
$("try").textContent = "curl -d '{\"hello\":\"world\"}' " + location.origin + "/test";

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function card(w) {
  var body = w.body === null ? "Empty" : typeof w.body === "string" ? w.body : JSON.stringify(w.body, null, 2);
  // Proxy headers go last
  var added = /^(cf-|x-forwarded-|x-real-ip|connection$|host$)/;
  var names = Object.keys(w.headers).sort(function (a, b) {
    return added.test(a) - added.test(b);
  });
  var headers = names.map(function (name) {
    return "<dt>" + esc(name) + "</dt><dd>" + esc(w.headers[name]) + "</dd>";
  }).join("");
  var raw = w.rawBody
    ? "<details><summary>Raw body" + (w.isBinary ? " as base64" : "") + ", " + w.size + " bytes</summary><pre>" + esc(w.rawBody) + "</pre></details>"
    : "";
  return '<div class="window"><div class="bar"><b class="' + esc(w.method) + '">' + esc(w.method) + "</b><code>" + esc(w.path) +
    "</code><span>#" + w.id + " at " + new Date(w.receivedAt).toLocaleTimeString() + "</span></div>" +
    '<div class="cols"><div><h2>Body</h2><pre>' + esc(body) + "</pre></div><div><h2>Headers</h2><dl>" + headers + "</dl></div></div>" + raw + "</div>";
}

async function poll() {
  try {
    var list = await (await fetch("/__webhooks", { signal: AbortSignal.timeout(8000) })).json();
    if (list.length && list[0].id !== seen) {
      seen = list[0].id;
      $("empty").hidden = true;
      $("list").innerHTML = list.map(card).join("");
    }
    if (seen) $("count").textContent = seen + " received" + (seen > list.length ? ", latest " + list.length + " shown" : "");
  } catch (_) {
    $("count").textContent = "The receiver has stopped responding";
  }
  setTimeout(poll, 2000);
}
poll();
</script>
</body>
</html>`;
