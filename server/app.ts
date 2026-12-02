import fs from "node:fs";
import path from "node:path";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import type { DatabaseSync } from "node:sqlite";
import { createDatabase } from "./db.js";
import { EventService, HttpError } from "./eventService.js";

export interface AppContext {
  app: express.Express;
  db: DatabaseSync;
  service: EventService;
}

export function createApp(options?: {
  dbPath?: string;
  serveStatic?: boolean;
}): AppContext {
  const db = createDatabase(options?.dbPath);
  const service = new EventService(db);
  const app = express();

  app.use(express.json({ limit: "100kb" }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get("/api/event", (_req: Request, res: Response) => {
    const event = service.getCurrentEvent();
    res.json({ event });
  });

  app.post("/api/event", (req: Request, res: Response) => {
    const event = service.saveConfirmedEvent(req.body);
    res.status(201).json({ event });
  });

  app.post("/api/event/draw", (_req: Request, res: Response) => {
    const event = service.drawCurrentEvent();
    res.json({ event });
  });

  app.delete("/api/event", (_req: Request, res: Response) => {
    service.resetCurrentEvent();
    res.status(204).send();
  });

  app.get("/api/sorteio/:code", (req: Request, res: Response) => {
    const code = String(req.params.code ?? "");
    const event = service.getPublicEventByCode(code);
    res.json({ event });
  });

  app.post("/api/sorteio/:code/reveal", (req: Request, res: Response) => {
    const code = String(req.params.code ?? "");
    const participantId = Number(req.body?.participantId);
    const result = service.revealSecretFriend(code, participantId);
    res.json(result);
  });

  // Fallback para rotas de API inexistentes
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "Rota de API não encontrada." });
  });

  const shouldServeStatic =
    options?.serveStatic ?? process.env.NODE_ENV === "production";
  const distDir = path.resolve(process.cwd(), "dist");

  if (shouldServeStatic && fs.existsSync(path.join(distDir, "index.html"))) {
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({
        error: err.message,
        ...(err.duplicates ? { duplicates: err.duplicates } : {}),
      });
      return;
    }

    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "JSON inválido na requisição." });
      return;
    }

    console.error("Erro interno:", err);
    res.status(500).json({ error: "Erro interno do servidor." });
  });

  return { app, db, service };
}
