import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ID = "virtual:private-songs";

/** Folders in songs/public or songs/private: { dir, tex, info }. */
export function readSongs(root) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => {
      const dir = join(root, name);
      return {
        dir,
        tex: readFileSync(join(dir, "song.alphatex"), "utf8"),
        info: JSON.parse(readFileSync(join(dir, "song.json"), "utf8")),
      };
    });
}

/**
 * Gives the local site the songs in songs/private. Every build gets an empty
 * list, and the folder is not even read, so nothing in it can be published.
 */
export function privateSongs() {
  let local = false;
  let root = "";
  return {
    name: "private-songs",
    configResolved(config) {
      local = config.command === "serve";
      root = join(config.root, "songs/private");
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return;
      if (!local) return "export default []";
      const songs = readSongs(root);
      for (const { dir } of songs) for (const file of ["song.alphatex", "song.json"]) this.addWatchFile(join(dir, file));
      return `export default ${JSON.stringify(songs.map(({ tex, info }) => ({ tex, info })))}`;
    },
  };
}
