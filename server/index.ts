import { createApp } from "./app.js";

const PORT = Number(process.env.PORT ?? 3001);
const isProduction =
  process.env.NODE_ENV === "production" ||
  process.argv.includes("--production");

const { app } = createApp({ serveStatic: isProduction });

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor Amigo Secreto rodando em http://0.0.0.0:${PORT}`);
});
