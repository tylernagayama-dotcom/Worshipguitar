import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { expect, it } from "vitest";
import { checkSong } from "./check-song.mjs";
import { readSongs } from "./private-songs.mjs";

const info = { title: "Dummy", rights: "private-use", rightsProof: "x", tracks: { lead: "Lead" }, phrases: [] };
const song = (bars, more = {}) => ({ tex: `\\track "Lead" \\ts 4 4 ${bars}`, info: { ...info, ...more } });

it("names the track and bar of every mistake", () => {
  const good = String.raw`\section "A" 5.1{lf 2}.1 | \section "B" 0.1.1 |`;
  expect(checkSong(song(good), { published: false })).toEqual([]);
  expect(checkSong(song("5.1{lf 2}.1 | 5.1.1 |"), { published: false })).toEqual(["no section markers", "Lead, bar 2: a note has no finger"]);
  expect(checkSong(song(good, { phrases: [{ title: "P", bars: [1, 2] }] }), { published: false })).toEqual(['phrase "P" crosses a section marker']);
  expect(checkSong(song(good), { published: true })).toEqual(['rights "private-use" may not be published']);
});

it("leaves private songs out of a build", async () => {
  const dummy = "songs/private/guard-test";
  const out = mkdtempSync(join(tmpdir(), "guard-"));
  mkdirSync(dummy, { recursive: true });
  try {
    writeFileSync(join(dummy, "song.alphatex"), '\\title "zzPrivateTabzz"');
    writeFileSync(join(dummy, "song.json"), JSON.stringify({ ...info, title: "zzPrivateSongzz" }));
    const titles = readSongs("songs/private").map((s) => s.info.title);
    await build({ logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
    const code = readdirSync(out, { recursive: true }).filter((f) => /\.(js|css|html|json|map)$/.test(f)).map((f) => readFileSync(join(out, f), "utf8")).join("");
    expect(code).toContain("Practice pattern");
    for (const secret of ["zzPrivateTabzz", ...titles]) expect(code).not.toContain(secret);
  } finally {
    rmSync(dummy, { recursive: true });
    rmSync(out, { recursive: true });
  }
}, 60_000);
