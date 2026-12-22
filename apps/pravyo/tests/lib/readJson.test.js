import fs from "fs";
import path from "path";
import { readJson, UNREADABLE_REPLY } from "@/lib/client/readJson";

describe("readJson", () => {
  it("returns the data of a normal reply", async () => {
    await expect(readJson(new Response('{"data":1}'))).resolves.toEqual({ data: 1 });
  });

  it("gives a plain message when the server answers with a web page", async () => {
    const reply = new Response("<!DOCTYPE html><html></html>", { status: 404 });
    await expect(readJson(reply)).rejects.toThrow(UNREADABLE_REPLY);
  });

  it("lets a cancelled request stay recognisable", async () => {
    const cancelled = Object.assign(new Error("cancelled"), { name: "AbortError" });
    await expect(readJson({ json: () => Promise.reject(cancelled) })).rejects.toBe(cancelled);
  });

  it("is used by every screen, so none shows the raw parse error", () => {
    const offenders = [];
    const visit = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== "api") visit(file);
        } else if (entry.name.endsWith(".js")) {
          fs.readFileSync(file, "utf8").split("\n").forEach((line, index) => {
            if (/\.json\(\)(?!\s*\.catch\()/.test(line) && !/try \{ data = /.test(line)) {
              offenders.push(`${path.relative(process.cwd(), file)}:${index + 1}`);
            }
          });
        }
      }
    };
    ["app", "components"].forEach((dir) => visit(path.join(process.cwd(), dir)));
    expect(offenders).toEqual([]);
  });
});
