import { makeApp } from "./index.ts";
const port = Number(process.env.PORT || 4173);
makeApp(180, process.env.PROJECTFLOW_DATA_FILE || "data/workspace.json").listen(
  port,
  "127.0.0.1",
  () => console.log("ProjectFlow A3  http://127.0.0.1:" + port),
);
