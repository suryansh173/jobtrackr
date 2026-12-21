import { createApp } from "./app.js";
import { createDb } from "./db.js";

const port = Number(process.env.PORT ?? 4000);
createApp(createDb(process.env.DB_FILE ?? "jobtrackr.db")).listen(port, () =>
  console.log(`API listening on http://localhost:${port}`)
);
