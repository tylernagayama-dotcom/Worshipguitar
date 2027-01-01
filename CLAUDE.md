# Worship Guitar

A practice site that teaches beginners worship songs on electric guitar. Read `PLAN.md` before starting a phase; it holds the spec, the Figma links and the checks.

## Rules that are easy to get wrong

- **Teacher view.** The fretboard shows a right-handed player facing you: nut on the RIGHT, low E on TOP, high e on the BOTTOM. The Figma frames have the strings upside down; this file wins.
- **alphaTab counts strings from low E.** In its note model, string 1 is low E and string 6 is high e. In alphaTex text it is the reverse (`4.5` is fret 4 on the A string). Convert in one place only: `src/music/strings.ts`.
- **Never use alphaTab's transpose setting.** It changes the sound but not the frets. Change key by rewriting string and fret on the notes, then reload the score.
- **One source of truth.** Sound, dots, hand, labels and tab strip all read the same transformed score.
- **Rights.** Anything in `songs/private/` must never reach a production build. Do not download, scrape or copy tabs from tab websites.
- Bought music goes in `songs/private/<name>/` as `song.alphatex` and `song.json` with `"rights": "private-use"`. The local site opens the first one it finds; builds never read the folder.
- Do not put Guitar Pro files, tabs or lyrics of copyrighted songs in tests or examples.

## Commands

- `npm run dev`: local site, including private songs
- `npm run check`: types, lint, unit tests and song checks. Must pass before a phase is done
- `npm run test:e2e`: Playwright browser tests
- `npm run songs:check`: validate every song file
- `npm run build`: production build, public songs only

## Working style

- The owner is a designer. Explain choices in plain language and show screenshots.
- Finish one phase, show it working, then stop for review.
