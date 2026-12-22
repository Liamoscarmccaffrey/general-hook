import yaml from "js-yaml";

// ── Helpers ───────────────────────────────────────────────────────────────────

const JSON_TYPE = /json|^\*\/\*$/i;

const HOST =
  /^(\{\{[^}]*\}\}|localhost|[\w-]+(\.[\w-]+)+)(:\d+|:\{\{[^}]*\}\})?(?=\/|$)/;

function extractPath(urlStr) {
  const path = String(urlStr || "")
    .trim()
    .split(/[?#]/)[0]
    .replace(/^[^/]*:\/\/[^/]*/, "")
    .replace(HOST, "")
    .replace(/\{\{\s*([^}]+?)\s*\}\}/g, "{$1}");
  return path.startsWith("/") ? path : "/" + path;
}

function resolveRef(node, root) {
  let current = node;
  const visited = new Set();
  while (current?.$ref) {
    const ref = current.$ref;
    if (!ref.startsWith("#/") || visited.has(ref)) return {};
    visited.add(ref);
    current = ref
      .slice(2)
      .split("/")
      .map((k) => decodeURIComponent(k).replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce((value, key) => value?.[key], root);
  }
  return current || {};
}

const STRING_FORMATS = {
  "date-time": "2026-01-01T00:00:00Z",
  date: "2026-01-01",
  email: "user@example.com",
  uuid: "00000000-0000-4000-8000-000000000000",
  uri: "https://example.com",
};

function inferExample(schemaOrRef, root, parents = []) {
  const schema = resolveRef(schemaOrRef, root);
  if (parents.includes(schema)) return null;
  const path = [...parents, schema];

  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.examples) && schema.examples.length) return schema.examples[0];
  if (schema.default !== undefined) return schema.default;
  if (schema.const !== undefined) return schema.const;
  if (schema.enum?.length) return schema.enum[0];

  const variant = schema.oneOf?.[0] || schema.anyOf?.[0];
  if (variant) return inferExample(variant, root, path);

  const type = Array.isArray(schema.type)
    ? schema.type.find((t) => t !== "null")
    : schema.type;

  if (type === "array") {
    const item = inferExample(schema.items || {}, root, path);
    return item === null ? [] : [item];
  }
  if (type === "object" || schema.properties || schema.allOf) {
    const obj = {};
    for (const part of schema.allOf || []) {
      Object.assign(obj, inferExample(part, root, path));
    }
    for (const [k, v] of Object.entries(schema.properties || {})) {
      obj[k] = inferExample(v, root, path);
    }
    return obj;
  }
  if (type === "string") return STRING_FORMATS[schema.format] || "string";
  if (type === "integer" || type === "number") return 0;
  if (type === "boolean") return false;
  return {};
}

function pickResponse(op, root) {
  const responses = op.responses || {};
  const code =
    Object.keys(responses).find((c) => /^2/.test(c)) ||
    (responses.default ? "default" : null);
  return {
    status: /^\d{3}$/.test(code) ? Number(code) : 200,
    response: resolveRef(responses[code], root),
  };
}

// ── OpenAPI 3.x → routes[] ────────────────────────────────────────────────────

export function openapiToRoutes(spec) {
  const routes = [];
  const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

  for (const [path, pathItem] of Object.entries(spec.paths || {})) {
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op) continue;

      const { status, response } = pickResponse(op, spec);
      const types = response.content || {};
      const jsonType = Object.keys(types).find((t) => JSON_TYPE.test(t));
      const content = types[jsonType] || {};
      const named = resolveRef(Object.values(content.examples || {})[0], spec);

      let body;
      if (content.example !== undefined)           body = content.example;
      else if (named.value !== undefined)          body = named.value;
      else if (op["x-mock-response"] !== undefined) body = op["x-mock-response"];
      else                                         body = inferExample(content.schema || {}, spec);

      routes.push({ method: method.toUpperCase(), path, status, body });
    }
  }
  return routes;
}

// ── Swagger 2.0 → routes[] ────────────────────────────────────────────────────

function swagger2ToRoutes(spec) {
  const routes = [];
  const basePath = (spec.basePath || "").replace(/\/$/, "");
  const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

  for (const [pathStr, pathItem] of Object.entries(spec.paths || {})) {
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!op) continue;

      const { status, response } = pickResponse(op, spec);
      const examples = response.examples || {};
      const jsonType = Object.keys(examples).find((t) => JSON_TYPE.test(t));

      let body = {};
      if (jsonType)                                body = examples[jsonType];
      else if (op["x-mock-response"] !== undefined) body = op["x-mock-response"];
      else if (response.schema)                    body = inferExample(response.schema, spec);

      routes.push({ method: method.toUpperCase(), path: basePath + pathStr, status, body });
    }
  }
  return routes;
}

// ── Postman v2 to routes ───────────────────────────────────────

function postmanToRoutes(collection) {
  const routes = [];

  function processItems(items) {
    for (const item of items || []) {
      if (item.item) { processItems(item.item); continue; } // folder

      const req = item.request;
      if (!req) continue;

      const urlVal = req.url;
      let path = "/";
      if (typeof urlVal === "string") {
        path = extractPath(urlVal);
      } else if (urlVal?.raw) {
        path = extractPath(urlVal.raw);
      } else if (urlVal?.path) {
        path = extractPath("/" + [].concat(urlVal.path).join("/"));
      }

      // Use the first saved response
      let status = 200;
      let body = {};
      const responses = item.response || [];
      if (responses.length > 0) {
        const first = responses[0];
        status = first.code || 200;
        if (first.body) {
          try { body = JSON.parse(first.body); } catch (_) { body = first.body; }
        }
      }

      routes.push({ method: (req.method || "GET").toUpperCase(), path, status, body });
    }
  }

  processItems(collection.item);
  return routes;
}

// ── HAR → routes[] ────────────────────────────────────────────────────────────

// Page files, not API calls
const PAGE_FILE = /^(image|font|audio|video)\/|html|css|javascript|wasm/;

function harText({ text = "", encoding }) {
  if (encoding !== "base64") return text;
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function harToRoutes(har) {
  const routes = [];
  const seen = new Set();

  for (const { request: req, response: res } of har.log?.entries || []) {
    if (!req || !res?.status || req.method === "OPTIONS") continue;

    const type = (res.content?.mimeType || "").toLowerCase().split(";")[0];
    if (PAGE_FILE.test(type)) continue;

    const path = extractPath(req.url);
    const key = req.method + " " + path;
    if (seen.has(key)) continue; // keep first occurrence only
    seen.add(key);

    // A cached reply has its body
    const status = res.status === 304 ? 200 : res.status;
    const route = { method: (req.method || "GET").toUpperCase(), path, status, body: {} };
    const text = harText(res.content || {});
    if (text && type.includes("json")) {
      try { route.body = JSON.parse(text); } catch (_) {}
    } else if (text && /^text\/|xml/.test(type)) {
      Object.assign(route, { contentType: type, body: text });
    }
    routes.push(route);
  }
  return routes;
}

// ── Insomnia v4 to routes ────────────────────────────────────────────

function insomniaToRoutes(data) {
  const routes = [];
  const requests = (data.resources || []).filter((r) => r._type === "request");

  for (const req of requests) {
    const path = extractPath(req.url || "/");
    routes.push({ method: (req.method || "GET").toUpperCase(), path, status: 200, body: {} });
  }
  return routes;
}

// ── Format detection ──────────────────────────────────────────────────────────

function detectFormat(parsed) {
  if (parsed.openapi)                                                    return "openapi3";
  if (parsed.swagger)                                                    return "swagger2";
  if (parsed.info?.schema?.includes("getpostman.com") || (parsed.info && parsed.item)) return "postman";
  if (parsed.log?.entries)                                               return "har";
  if (parsed._type === "export" || parsed.resources?.some((r) => r._type === "request")) return "insomnia";
  if (Array.isArray(parsed))                                             return "routes";
  return null;
}

const FORMAT_LABELS = {
  openapi3:  "OpenAPI 3.x",
  swagger2:  "Swagger 2.0",
  postman:   "Postman Collection",
  har:       "HAR",
  insomnia:  "Insomnia Export",
  routes:    "routes.json",
};

// ── Public parse entry point ──────────────────────────────────────────────────

export function parseUploadedFile(filename, content) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".js")) return { type: "raw", formatLabel: "Server file" };

  let parsed;
  try {
    parsed = yaml.load(content);
  } catch (e) {
    throw new Error("Could not parse file: " + e.message);
  }

  const format = detectFormat(parsed);
  const formatLabel = FORMAT_LABELS[format] || "Unknown";

  if (!format) {
    throw new Error(
      "Unrecognized format. Supported: OpenAPI 3.x, Swagger 2.0, Postman Collection, HAR, Insomnia, routes.json, server.js"
    );
  }

  let routes;
  switch (format) {
    case "openapi3": routes = openapiToRoutes(parsed);    break;
    case "swagger2": routes = swagger2ToRoutes(parsed);   break;
    case "postman":  routes = postmanToRoutes(parsed);    break;
    case "har":      routes = harToRoutes(parsed);        break;
    case "insomnia": routes = insomniaToRoutes(parsed);   break;
    case "routes":
      for (const r of parsed) {
        if (!r.method || !r.path) throw new Error("Every route needs a method and a path.");
      }
      routes = parsed;
      break;
  }

  return { type: format === "routes" ? "routes" : "openapi", routes, formatLabel };
}

// ── Spec generator ────────────────────────────────────────────────────────────

export function buildOpenApiSpec(info, endpoints) {
  const paths = {};

  for (const ep of endpoints) {
    if (!paths[ep.path]) paths[ep.path] = {};
    const method = ep.method.toLowerCase();
    const op = {
      responses: {
        [String(ep.status)]: {
          description: ep.status >= 200 && ep.status < 300 ? "Success" : "Response",
          content: { "application/json": { schema: { example: ep.body } } },
        },
      },
    };
    if (ep.summary) op.summary = ep.summary;
    paths[ep.path][method] = op;
  }

  return {
    openapi: "3.0.3",
    info: { title: info.title || "", version: info.version || "" },
    paths,
  };
}

export function specToYaml(spec) {
  return yaml.dump(spec, { lineWidth: 100, noRefs: true, quotingType: '"' });
}

export function specToRoutes(info, endpoints) {
  return openapiToRoutes(buildOpenApiSpec(info, endpoints));
}
