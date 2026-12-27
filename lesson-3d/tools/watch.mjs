// Opens a lesson in the browser. Only this computer can reach it. Close the window to stop.
import { spawn } from "node:child_process";
import { serve } from "./server.mjs";
const name = process.argv[2] || "heart";
const server = serve();
server.listen(4310, "127.0.0.1", () => {
  const address = `http://localhost:4310/?lesson=${name}`;
  console.log(`\n  The film is open at ${address}\n  Keep this window open while you watch. Close it to stop.\n`);
  if (!process.argv.includes("--quiet")) spawn("cmd", ["/c", "start", "", address], { stdio: "ignore" });
});
server.on("error", (error) => { console.log(error.code === "EADDRINUSE" ? "The film is already running: open http://localhost:4310" : error.message); process.exitCode = 1; });
