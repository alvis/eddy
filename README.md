# Eddy

An AI video editor and teleprompter that runs on your own Mac.

![The Edit screen with the library, the picture and a timeline of layers](docs/images/edit.png)

This version records and cuts. You paste a script and read it from the teleprompter, or import recordings. Then you cut the pauses in one click, arrange clips and layers on a timeline, and export a finished film. Writing, versions, reviewing and the assistant called Eddy come next, following the [approved design](https://claude.ai/artifact/MFjqbVTuRqkQGz62aPmGSi).

![The Record screen with the lines of a script, the camera with the text over it, and the settings](docs/images/record.png)

## What works

- **Record**: paste a script, and every paragraph becomes a line. The text stays right below the lens and moves while you speak. Before each line you hear the clip in front of it, and afterward you keep the take, record it once more, or hear it in the film.
- **Ways to record**: one line, all missing lines in a row, only your voice, or a live talk that is shown but not recorded. A screen can be recorded together with the camera, as a file of its own. The text can move to a small window that stays above all others.
- **Takes**: every recording of a line is kept. Select a clip in Edit to use another take.
- **Library**: import video, sound and pictures, or drop them on the window. Phone video in high dynamic range, turned video and songs with a cover are handled.
- **Timeline**: any number of screen, effects and music layers. Hide, mute, solo or lock a layer, and drag pieces along or between layers. Clips always close the gap.
- **Edits**: trim, split, move and remove clips, eight kinds of cut and transition, zooms, places for a screen such as a face in a circle, undo and redo. Every step is saved.
- **Cut the pauses**: finds the silences on your computer.
- **Export**: H.264 and AAC at the loudness that video sites expect. The exported file has the same frames that the window shows.

Films are 1920x1080 at 30 frames a second for now.

## Record on a Mac

- The first recording asks for the camera, the microphone and the screen. All three can be changed later under System Settings > Privacy & Security.
- With an OpenAI account, the text follows the very words you say, in every language that OpenAI understands, and waits when you say something else. Your voice is sent to OpenAI for that while you read. Without an account the text follows the pace of your voice, and nothing leaves the computer.
- Choose a window to record a screen without the text. A whole screen can show the text, because newer versions of macOS do not let an app hide its windows from recordings.
- An iPhone can be the camera, but it only sends a picture to a packaged app. That comes later. Any other camera works.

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

In Edit:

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

In Record:

| Key      | What it does                                                   |
| -------- | -------------------------------------------------------------- |
| Space    | Starts, starts at once during the wait, stops, or once more    |
| Return   | Keeps the take and goes on to the next line                    |
| Up, Down | Previous or next line, or a few words back or on while reading |
| E        | Changes the words of the line, also while you read             |
| Escape   | Leaves the wait or the take, and saves a recording that runs   |

## Settings

Settings are read from `~/Library/Application Support/eddy/eddy.toml` when the app starts. Everything is optional:

```toml
[files]
films = "~/Movies/Eddy" # one folder for each film

[tools]
ffmpeg = "ffmpeg"
ffprobe = "ffprobe"

[models]
prompter = "gpt-live-transcribe" # hears the words you read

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
| `pnpm test:e2e`      | The whole app, with real files and an imitated camera        |
| `pnpm storybook`     | Shows every part of the window on its own                    |
