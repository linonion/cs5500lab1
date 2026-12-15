import path from "node:path";

import express from "express";

import { appConfig } from "./config/app.config";
import { closeDatabase, connectToDatabase } from "./config/database";
import { healthRouter } from "./routes/health.routes";
import { errorHandler } from "./middleware/errorHandler";
import { resourceRouter } from "./routes/resource.routes";
import { reservationRouter } from "./routes/reservation.routes";
import { sanitizeRequest } from "./middleware/sanitize";

const app = express();

app.use(express.json({ limit: "100kb", strict: true }));
app.use(sanitizeRequest);
app.use("/api/v1", healthRouter);
app.use("/api/v1", resourceRouter);
app.use("/api/v1", reservationRouter);
app.use(express.static(path.join(__dirname, "public")));
app.use(errorHandler);

async function startServer(): Promise<void> {
  try {
    await connectToDatabase();
    app.listen(appConfig.port, () => {
      console.log(`CampusHub API listening on port ${appConfig.port}`);
    });
  } catch (error) {
    console.error("Failed to start CampusHub API.", error);
    await closeDatabase();
    process.exitCode = 1;
  }
}

if (require.main === module) {
  void startServer();
}

export default app;
