export const UNREADABLE_REPLY =
  "The app could not reach this part of Praavyo. Please try again in a moment.";

/**
 * Read an API reply as JSON.
 *
 * A server that is restarting, overloaded or missing a route answers with an
 * HTML page. Parsing that throws "Unexpected token '<'", which screens then
 * show to people. This throws the same kind of failure in plain words.
 */
export async function readJson(response) {
  try {
    return await response.json();
  } catch (error) {
    // Leaving a screen cancels its request; callers check for that by name.
    if (error?.name === "AbortError") throw error;
    throw new Error(UNREADABLE_REPLY, { cause: error });
  }
}
