# Worship Guitar: build plan for Claude Code

Build one hymn end to end first, then every control in the mocks, then importing, then five songs.

Work through the phases in order, one session per phase. Each has a prompt to paste and a check that decides whether it is done.

## Before phase 1

1. Make an empty folder and put `PLAN.md` and `CLAUDE.md` in it. Run `git init`.
2. Connect Figma: `claude plugin install figma@claude-plugins-official`. If that fails, use `claude mcp add --transport http figma https://mcp.figma.com/mcp`.
3. Start `claude` in the folder, type `/mcp`, choose figma and sign in.
4. Paste the phase 1 prompt.

Run `/clear` between phases so each one starts fresh.

## What we are building

A visitor picks a song, picks a section, slows it down, loops it, and watches where each finger goes while the part plays.

**In version one:** song page, five songs, lead and rhythm parts, key change, octave, note labels, hand overlay, sections, loop, speed, count-in, dark and light, desktop and mobile, and opening your own tab file.

**Not in version one:** accounts, saved progress, a database, microphone listening, sharing uploads, Key shapes lessons, the Liquid Glass theme. Hide the Top songs and Key shapes links until they exist.

## Stack

- Vite, React, TypeScript (strict). A static site; no server.
- `@coderline/alphatab` and `@coderline/alphatab-vite`, tested at 1.10.0. Reads Guitar Pro, MusicXML and alphaTex, and plays them with a built-in synth.
- Plain CSS with variables for the two themes. No UI kit.
- Vitest for music logic, Playwright for the page.

## Design source

File: https://www.figma.com/design/8BX3IBGi8eI64cedmOKBgS/Untitled

| Screen | Node |
| --- | --- |
| Desktop, dark | `8:2` |
| Desktop, light | `13:1381` |
| Desktop, dark, hand off | `13:997` |
| Desktop, light, hand off | `13:1715` |
| Mobile, dark | `8:207` |
| Mobile, light | `13:1548` |
| Mobile, dark, settings open | `13:2149` |
| Mobile, light, settings open | `13:2330` |
| Liquid Glass (later) | `13:2511`, `13:2682`, `13:2865` |

Ignore the older frames `1:2`, `7:2` and `7:7`.

Font: Inter. Content is 992 px wide in a 1200 px frame. Controls are at least 44 px tall.

| Token | Dark | Light |
| --- | --- | --- |
| Page | `#161616` | `#fafafa` |
| Playback bar | `#202020` | `#f0f0f0` |
| Button fill | `#2b2b2b` | `#f2f2f2` |
| Button border | `#818181` | `#777777` |
| Segmented control / selected | `#292929` / `#454545` | `#eeeeee` / `#dddddd` |
| Text / secondary text | `#f3f3f3` / `#c5c5c5` | `#202020` / `#555555` |
| Accent | `#a8cbb3` | `#315d43` |
| Loop range on timeline | `#8aad96` | `#6e937a` |
| Active note / its text | `#ecd2b8` / `#211a15` | `#f3d9ba` / `#211a15` |
| Hand | `#ffffff6b` | `#827c758a` |

### Where the build differs from the mocks

1. **String order.** The mocks put high e on top. Seen from in front of a right-handed player, low E is on top. Flip the strings and keep the nut on the right.
2. **Draw the neck in code.** Do not use the exported neck image: its strings are in the wrong order and it cannot slide past fret 5.
3. **Fret window.** Show five frets and slide to follow the part. Move only between phrases, never mid-phrase. Add a slim full-neck strip showing where the window is.
4. **Finger spacing.** One finger per fret, as in `13:2865`.
5. **Several notes at once.** Rhythm parts need several dots, a barre, and open and muted string marks.
6. **What comes next.** Show the next note as a faded dot, and a scrolling tab strip under the fretboard. The strip is standard tab (high e on top, reads left to right), so label it "Tab".
7. **Phrase card.** Between the fretboard and Part selection: "Phrase 2 of 6", a title, a short playing tip, and previous and next. No Figma design exists, so propose one in the existing style and show it first.
8. **Lead / Rhythm switch** beside the key menu.
9. **Repeated sections** get numbered names. The section row must wrap or scroll past six.
10. **Key label.** Show "(Original)" only on the song's real original key.

### Ideas taken from OrbKord

[OrbKord](https://orbkord.net/) is a broad tool for studying recordings. Borrow four things: phrases as the unit of practice, a short tip for each, a tab that scrolls under a fixed line, and a speed trainer. Use original layout, wording and artwork.

Do not borrow its density. This site is for beginners, with songs a guitarist has already checked, so it needs no transcription settings, confidence labels or tone controls. Its advantages are the teacher view, the hand and the worship songs.

## Fretboard and hand

- Window of frets `first` to `first + 4`. The lowest fret is on the right; the nut shows only when `first` is 1.
- Fret spacing follows a real neck: distance from the nut to fret `n` is `1 - 2^(-n/12)` of the string length. Scale the visible window to fill the width.
- Rows from top to bottom: E, A, D, G, B, e. The low E is drawn thickest.
- A dot sits midway between its two fret wires. Inlay dots at 3, 5, 7, 9, 15, 17; double at 12.
- Fingers rise from below the neck, with the index nearest the nut (right) and the pinky nearest the body (left). The sounding finger's tip reaches its string; the others rest as in the mock.
- Dot text follows the label mode: note name, fret number or Nashville number. The readout always shows all three.
- Spell notes for the key: C♯ in D, not D♭.
- Respect `prefers-reduced-motion`. Announce the current note to screen readers only while paused.

## Songs

```
songs/
  public/<slug>/song.gp | .musicxml | .alphatex
  public/<slug>/song.json
  private/            # git-ignored, local only
```

```ts
type SongInfo = {
  title: string;
  credits: string;            // writers, arranger, copyright line
  rights: "public-domain" | "own-work" | "licensed";
  rightsProof: string;        // source link, or license reference
  originalKey: string;        // "D"
  keys: string[];             // keys a person has played and approved
  tracks: { lead?: string; rhythm?: string };  // track names in the file
  phrases: Phrase[];          // may be empty; the card hides
};

type Phrase = {
  track: "lead" | "rhythm";
  bars: [number, number];     // first and last bar, from 1
  title: string;              // "Climb to the high D"
  tip: string;                // up to two sentences, written by a guitarist
  techniques: string[];       // "slide", "bend", "hammer-on"
};
```

Sections, tempo, notes and fingers come from the tab file itself, not from `song.json`.

`npm run songs:check` fails with the song, track and bar number when:

- there are no section markers, or a named track is missing
- a note has no string and fret, or no finger (open strings need none)
- a fretted note is outside frets 1 to 22, or a chord spans more than four frets
- a public song has no `rightsProof`
- a phrase falls outside the song or crosses a section marker

The production build includes `songs/public` only. Add a test that puts a dummy song in `songs/private`, runs the build, and confirms nothing from it is in `dist`.

### Where tabs come from

| Source | Use it for | Publish on the site? |
| --- | --- | --- |
| Public-domain hymn melodies, as MusicXML or ABC (Hymnary.org, Open Hymnal Project) | The four hymns | Yes, once the file's own notice is checked |
| Tabs you write in Guitar Pro or MuseScore | Hymn arrangements | Yes for public-domain songs. Modern songs need the publisher's permission |
| A video of you playing, turned into a Guitar Pro file by [OrbKord](https://orbkord.net/manual/guitar.html) | The fastest route for your own arrangements | Same as the row above: the song decides, not the tool |
| A tab file you bought or downloaded with a subscription | Your own practice, opened in the browser | No |
| Tab websites, copied or scraped | Nothing | No. Songsterr and Ultimate Guitar both restrict it |

### Video of your playing to guitar tab

Not tested yet. Try one 15-second free sample before relying on it.

1. Film one clean guitar with no backing track, with the fretting hand in view throughout.
2. Run it through OrbKord's Advanced tab. Its results are estimates, so step through the notes it marks as unsure.
3. Confirm the bars, then export Guitar Pro.
4. Open the file in Guitar Pro. Add the section markers and correct the fingers, then save it into `songs/`.

Running someone else's video lesson through it does not give you the right to publish the tab.

### Hymn melody to guitar tab

Hymn files hold notes but no strings, frets or fingers. Write `npm run songs:from-melody <file>` to add them:

1. Read the melody. Convert ABC to MusicXML first with Python's `music21`.
2. Try each hand position. Score it by string jumps, stretches and distance from the nut, and keep the best.
3. Assign one finger per fret from that position.
4. Write alphaTex, then check every pitch is unchanged.
5. A guitarist corrects the result. The script gives a playable draft, not an arrangement.

This approach was tried on the opening of Old 100th: it gave a one-position fingering and kept every pitch.

### Open your own file

An "Open a tab file" button accepts Guitar Pro and MusicXML files. The file is read in the browser and never uploaded. If fingers are missing, estimate them and say so. If sections are missing, offer the full song and a bar-range loop.

## Playback

- Use alphaTab's player: `playbackSpeed`, `playbackRange`, `isLooping`, `countInVolume`, `metronomeVolume`.
- Drive dots and hand from `activeBeatsChanged`. Do not run a separate timer.
- A section's range runs from its marker to the next marker. "Full song" clears the range.
- Previous and next move by section. Dragging the timeline outside the loop turns the loop off.
- Speeds: 0.5×, 0.75×, 0.9×, 1×. Times shown are at the original tempo.
- Loop a section, a phrase, or any stretch dragged on the tab strip. Drags snap to beats.
- Speed trainer: start slow and rise one step after three loops, up to 1×. It cannot hear the player, so include a "Not yet" button that holds the speed.
- The tab strip scrolls under a fixed line. The note on the line is the note you hear.
- Listen to the built-in guitar sound early. If it sounds thin, replace the SoundFont with a better clean electric one whose license allows web use.
- Browsers block sound until a tap. Load the sound after the page is usable and show a loading state on Play.
- Mute the part being practised with a "Mute my part" option once two tracks exist.

## Changing key and octave

`transpose(score, semitones)` returns new positions; it never edits the original.

1. Shift every fret by the semitones, choosing the smaller direction.
2. If any note falls below fret 0 or above 22, shift the whole part by 12 frets.
3. If the part used open strings, rerun the fingering step from the hymn importer for those phrases.
4. If it still cannot be played, that key is not offered.

- The key menu lists only `keys` from `song.json`.
- Octave −1 and +1 use the same function with ±12. Disable a button when any note will not fit. For example, C♯ on the A string, fret 4 has no lower octave in standard tuning.
- Rhythm parts get a capo option: same shapes, capo fret shown on the neck.

## First five songs

| Order | Song | Part | Proves |
| --- | --- | --- | --- |
| 1 | Doxology (Old 100th) | Lead | The whole pipeline, on slow, even notes |
| 2 | Amazing Grace | Lead | 3/4 time, slides, bends. Show a bend by moving the string |
| 3 | Come Thou Fount | Lead and rhythm | Part switch, picked chords |
| 4 | Holy, Holy, Holy | Rhythm | Chord changes, barre, capo |
| 5 | All Hail King Jesus | Lead | The mocked page. Stays in `songs/private` until licensed |

Use only the original public-domain tune and words, with your own arrangement. Modern versions of old hymns can still be protected.

---

## Phase 1: hear it and see it

> Read PLAN.md and CLAUDE.md. Do phase 1 only. Set up the Vite, React and TypeScript project with the commands listed in CLAUDE.md. Write a four-bar original test pattern in alphaTex with two sections and fingers. Play it with alphaTab, and show the sounding note on a teacher-view fretboard drawn in code. Style it plainly. Write the tests first for string numbering and dot position. Show me screenshots, then stop.

**Done when**
- Tests prove low E is the top row, the nut is on the right, and alphaTab string 2 is the A string.
- A Playwright test plays the pattern and sees each expected dot, in order, at 0.5× and 1×.
- By ear and eye, the dots match the sound on a laptop and a phone.

## Phase 2: the practice screen

> Read PLAN.md. Do phase 2 only. Use the Figma tools to read the desktop and mobile frames, dark and light, then build the practice screen on top of phase 1. Follow "Where the build differs from the mocks" over the mocks. Include sections, loop, speed, speed trainer, count-in, phrase card, note labels, hand, next-note dot, tab strip and the mobile settings panel. Leave key and octave disabled. Compare your screenshots with the Figma frames and fix differences, then stop.

**Done when**
- Screenshots at 1200 and 390 px wide match Figma in both themes, apart from the listed differences.
- Every control works by keyboard. Space plays and pauses.
- Looping a section, a phrase or a dragged stretch repeats cleanly, with the hand following.
- The speed trainer rises after three loops and holds when "Not yet" is pressed.

## Phase 3: importing and the first hymn

> Read PLAN.md. Do phase 3 only. Build the songs folder, songs:check, the private-song guard, songs:from-melody and "Open a tab file". I will give you a public-domain melody file for Old 100th. Check its copyright notice, convert it, and add it as the first public song. Show me the draft fingering bar by bar so I can correct it, then stop.

**Done when**
- Doxology plays from its own folder, with no song-specific code.
- A broken test song fails `songs:check` with the right bar number.
- The build test proves private songs are left out.
- A Guitar Pro file opened from disk plays, with no network request carrying it.

## Phase 4: keys and octaves

> Read PLAN.md. Do phase 4 only. Build transpose and octave as pure functions with tests first, then connect the key menu and octave buttons. Changing key while playing should pause, keep the same section and musical position, and resume. Then stop.

**Done when**
- For every offered key, tests confirm each note moved by the same number of semitones and is playable.
- Sound, dot, label and tab strip agree after each change.
- A guitarist has played along in each key and approved the fingering.

## Phase 5: chords and the other songs

> Read PLAN.md. Do phase 5 only. Add several dots, barre, open and muted strings, the Lead / Rhythm switch, capo and "Mute my part". Then add the remaining public songs one at a time, stopping after each for me to check.

**Done when**
- All public songs pass `songs:check` and have been played through by a guitarist.
- Two beginners have looped a section without help.

## Phase 6: launch

> Read PLAN.md. Do phase 6 only. Add a home page with the song list and search, a credits line on each song, page titles, an error page and a friendly message for unsupported browsers. Check accessibility and phone loading speed, then prepare deployment as a static site. Ask me before deploying.

**Done when**
- `npm run check`, `test:e2e` and `build` pass.
- Every song on the live site has its rights recorded.
- The site works on a real iPhone, a real Android phone and a laptop.

## Rights, in short

General information, not legal advice.

- Showing a modern song's notes on a web page generally needs a print license from the publisher, even if you worked out the tab yourself.
- Making the site private lowers its reach but does not by itself remove that need. If it is only for your worship team, ask CCLI in writing whether your church's license covers it.
- All Hail King Jesus is CCLI song 7097216. Contact Bethel Music Publishing and Essential Music Publishing.
- Nothing in phases 1 to 6 depends on the answer.

## Sources

- alphaTab: https://alphatab.net/
- OrbKord: https://orbkord.net/ and https://orbkord.net/manual/guitar.html
- Figma in Claude Code: https://developers.figma.com/docs/figma-mcp-server/remote-server-installation
- Claude Code best practices: https://code.claude.com/docs/en/best-practices
- Print licenses: https://support.easysong.com/hc/en-us/articles/360039405974
- Songsterr terms: https://www.songsterr.com/a/wa/terms
- Ultimate Guitar terms: https://www.ultimate-guitar.com/about/tos.htm
