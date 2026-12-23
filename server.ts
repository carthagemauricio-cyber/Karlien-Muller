import express from "express";
import path from "path";
import * as dotenv from "dotenv";
import {
  checkRateLimit,
  isTranslationConfigured,
  translateItems,
  TranslationServiceError,
  validateTranslateRequest,
} from "./server/translationService";

dotenv.config();

function extractHost(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw || "").split(",")[0].trim().toLowerCase();
}

function isAllowedOrigin(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Same-origin or non-browser local calls

  let originHost = "";
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  // Browsers explicitly mark same-origin requests via Sec-Fetch-Site
  const fetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
  if (fetchSite === "same-origin") {
    return true;
  }

  const allowedHosts = new Set<string>();
  const directHost = extractHost(req.headers.host);
  const forwardedHost = extractHost(req.headers["x-forwarded-host"]);
  if (directHost) allowedHosts.add(directHost);
  if (forwardedHost) allowedHosts.add(forwardedHost);

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    try {
      allowedHosts.add(new URL(appUrl).host.toLowerCase());
    } catch {
      // Ignore invalid APP_URL
    }
  }

  if (allowedHosts.has(originHost)) {
    return true;
  }

  // Also allow local dev hostname variations (localhost <-> 127.0.0.1) on same port
  const originPort = originHost.split(":")[1] || "";
  if (
    (originHost.startsWith("localhost:") || originHost.startsWith("127.0.0.1:")) &&
    (directHost.startsWith("localhost:") || directHost.startsWith("127.0.0.1:")) &&
    originPort === (directHost.split(":")[1] || "")
  ) {
    return true;
  }

  // Behind AI Studio / Cloud Run HTTPS proxies where Host is internal and X-Forwarded-Host may be stripped
  if (
    fetchSite === "same-site" &&
    (originHost.endsWith(".run.app") || originHost.endsWith(".netlify.app"))
  ) {
    return true;
  }

  return false;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set("trust proxy", 1);
  app.use(express.json({ limit: "150kb" }));

  app.get("/api/translate/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      configured: isTranslationConfigured(),
    });
  });

  app.post("/api/translate", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    if (!isAllowedOrigin(req)) {
      res.status(403).json({
        error: "Origin not allowed.",
        code: "FORBIDDEN_ORIGIN",
      });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: "Too many translation requests. Please retry shortly.",
        code: "RATE_LIMITED",
      });
      return;
    }

    try {
      const { items, targetLang, context } = validateTranslateRequest(req.body);
      const response = await translateItems(items, targetLang, context);
      res.status(200).json(response);
    } catch (err) {
      if (err instanceof TranslationServiceError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
        });
        return;
      }
      res.status(500).json({
        error: "Unexpected server error during translation.",
        code: "INTERNAL_ERROR",
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
