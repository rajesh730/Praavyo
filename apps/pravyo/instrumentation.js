/** Next.js runs this once when the server starts, and for every error no route caught. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") (await import("@/lib/faults/faultLog")).watchServerErrors();
}

export async function onRequestError(...about) {
  if (process.env.NEXT_RUNTIME === "nodejs") await (await import("@/lib/faults/faultLog")).recordRequestError(...about);
}
