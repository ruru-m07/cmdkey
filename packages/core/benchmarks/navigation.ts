import { type Command, CommandStore } from "../src/index.js";

const iterations = 200;
const queries = 12;
const results = [];

for (const count of [1_000, 10_000]) {
  const commands: Command[] = Array.from({ length: count }, (_, index) => ({
    id: String(index).padStart(5, "0"),
    title: `Command ${index}`,
    run: () => {},
  }));

  const created = performance.now();
  const store = new CommandStore();
  store.registerAll(commands);
  store.open();
  store.list();
  const startupMs = performance.now() - created;

  // Arrow keys write activeId and must not rebuild the cached list.
  const list = store.list();
  const moved = performance.now();
  for (let index = 0; index < iterations; index += 1) store.move("next");
  const navigationMs = performance.now() - moved;
  if (store.list() !== list) throw new Error("move() rebuilt list()");

  const queried = performance.now();
  for (let index = 0; index < queries; index += 1) {
    store.setQuery(`command ${index}`);
    store.list();
  }
  const queryMs = performance.now() - queried;

  results.push({
    count,
    startupMs: +startupMs.toFixed(2),
    moveMeanMs: +(navigationMs / iterations).toFixed(4),
    queryMeanMs: +(queryMs / queries).toFixed(3),
  });
  store.destroy();
}
console.table(results);
