# Eddy

An AI video editor and teleprompter that runs on your own Mac.

![The Edit screen with the library, the picture and a timeline of layers](docs/images/edit.png)

This first version cuts real footage. You import recordings, cut the pauses in one click, arrange clips and layers on a timeline, and export a finished film. Writing, recording, versions, reviewing and the assistant called Eddy come next, following the [approved design](https://claude.ai/artifact/MFjqbVTuRqkQGz62aPmGSi).

## What works

- **Library**: import video, sound and pictures, or drop them on the window. Phone video in high dynamic range, turned video and songs with a cover are handled.
- **Timeline**: any number of screen, effects and music layers. Hide, mute, solo or lock a layer, and drag pieces along or between layers. Clips always close the gap.
- **Edits**: trim, split, move and remove clips, eight kinds of cut and transition, zooms, places for a screen such as a face in a circle, undo and redo. Every step is saved.
- **Cut the pauses**: finds the silences on your computer. No AI service is used yet, and nothing leaves the computer.
- **Export**: H.264 and AAC at the loudness that video sites expect. The exported file has the same frames that the window shows.

Films are 1920x1080 at 30 frames a second for now.

## Run it on a Mac

You need [Node.js](https://nodejs.org) 24, [pnpm](https://pnpm.io) 12 and ffmpeg.

```bash
brew install ffmpeg
pnpm install
pnpm build
pnpm start
```

`pnpm dev` opens the app and reloads it while you change the code.

## Keyboard

| Key         | What it does                                |
| ----------- | ------------------------------------------- |
| Space       | Plays and pauses                            |
| Left, Right | One frame back or on, ten with Shift        |
| Up, Down    | Previous or next cut                        |
| Home, End   | Start or end of the film                    |
| S           | Splits the clip at the playhead             |
| Delete      | Removes what is selected                    |
| Command Z   | Takes a step back, with Shift does it again |
| +, -        | Zooms the timeline                          |
| Escape      | Selects nothing, or cancels a drag          |

## Settings

Settings are read from `~/Library/Application Support/eddy/eddy.toml` when the app starts. Everything is optional:

```toml
[files]
films = "~/Movies/Eddy" # one folder for each film

[tools]
ffmpeg = "ffmpeg"
ffprobe = "ffprobe"

[export]
encoder = "auto" # "hardware" uses the chip of the Mac, "software" works everywhere
loudness = -14   # in LUFS
parallel = 2     # parts that are rendered at the same time
```

## Work on it

[docs/architecture.md](docs/architecture.md) explains how the parts fit together.

| Command              | What it checks                                               |
| -------------------- | ------------------------------------------------------------ |
| `pnpm lint`          | Style, and repairs what it can                               |
| `pnpm typecheck`     | Types                                                        |
| `pnpm test`          | The logic, in a second                                       |
| `pnpm test:int`      | Export, previews and files, with real footage made by ffmpeg |
| `pnpm test:sto`      | Every part of the window, in a browser                       |
| `pnpm test:coverage` | The three above together, which must cover every line        |
| `pnpm test:e2e`      | The whole app, from the import to the exported file          |
| `pnpm storybook`     | Shows every part of the window on its own                    |
