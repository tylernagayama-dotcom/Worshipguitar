import { checkSong } from "./check-song.mjs";
import { readSongs } from "./private-songs.mjs";

let count = 0;
let failed = false;
for (const published of [true, false]) {
  for (const song of readSongs(published ? "songs/public" : "songs/private")) {
    count++;
    const wrong = checkSong(song, { published });
    if (wrong.length > 0) failed = true;
    console.log(`${wrong.length > 0 ? "✗" : "✓"} ${song.info.title}${wrong.map((line) => `\n    ${line}`).join("")}`);
  }
}
console.log(`songs:check: ${count === 0 ? "no songs to validate" : `${count} checked`}.`);
if (failed) process.exit(1);
