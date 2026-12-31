// The real song validator arrives in phase 3. Until then this passes only while
// there are no songs, so an unchecked song can never look like a checked one.
import { existsSync, readdirSync } from "node:fs";

const songs = ["songs/public", "songs/private"].flatMap((dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `${dir}/${e.name}`)
    : [],
);

if (songs.length > 0) {
  console.error(`Found songs, but the validator is not built yet (phase 3):\n${songs.join("\n")}`);
  process.exit(1);
}
console.log("songs:check: no songs yet, nothing to validate.");
