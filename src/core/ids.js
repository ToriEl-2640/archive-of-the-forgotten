// The single ID generator. Injectable counter makes tests reproducible.

let counter = 0;

/**
 * Generate a unique id with a readable prefix.
 * @param {string} [prefix] short entity prefix, for example "rec"
 * @returns {string}
 */
export function newId(prefix = 'id') {
  counter += 1;
  const rand = Math.floor(Math.random() * 0xffffff).toString(36);
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}${rand}`;
}
