import { readJson } from "@/lib/client/readJson";

/** Sends a request and gives back the reply. A refusal is thrown with its reason, and its `code` when it has one. */
export async function sendJson(method, url, body) {
  const response = await fetch(url, {
    method,
    cache: "no-store",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const reply = await readJson(response);
  if (!response.ok) throw Object.assign(new Error(reply.message || "Please try again."), { code: reply.code });
  return reply;
}
