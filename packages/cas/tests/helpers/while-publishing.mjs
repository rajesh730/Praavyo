const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Starts `action` when the first published card is about to be written to
 * `collection`, and gives it a moment to finish before the write goes on: a
 * teacher saving a mark in the middle of a publish.
 */
export function whilePublishing(collection, action) {
  const names = ['insertMany', 'findOneAndUpdate', 'bulkWrite'];
  let running = null;
  for (const name of names) {
    const original = collection[name];
    collection[name] = async function hooked(...args) {
      const written = JSON.stringify(args[0]) + JSON.stringify(args[1]?.$set || {});
      if (!running && written.includes('"PUBLISHED"')) {
        running = action().then(() => 'saved', (error) => error);
        await Promise.race([running, wait(1500)]);
      }
      return original.apply(this, args);
    };
  }
  return {
    outcome: () => running,
    restore() { for (const name of names) delete collection[name]; },
  };
}
