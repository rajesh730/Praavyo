import fs from "fs";
import path from "path";

// Opening this address used to reset every student password in the school.
it("cannot reset student logins from a plain visit", () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), "app/api/students/fix-credentials/route.js"),
    "utf8"
  );
  expect(source).not.toMatch(/export (async function|const) (GET|HEAD)\b/);
  expect(source).toMatch(/export async function POST\b/);
});
