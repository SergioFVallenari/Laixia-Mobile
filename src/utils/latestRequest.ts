// Requests may finish out of order. Only the most recent ticket can update UI.
export function createLatestRequest() {
  let version = 0;
  return {
    start() {
      const ticket = ++version;
      return () => ticket === version;
    },
    invalidate() { version++; },
  };
}
