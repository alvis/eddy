# Eddy

An AI video editor and teleprompter that runs on your own Mac.

![The Edit screen with the words of the film, the picture, a timeline of layers and the assistant with two suggestions](docs/images/edit.png)

You paste a script and read it from the teleprompter, or import recordings. You cut them by their words, arrange clips and layers on a timeline, and export a finished film. An assistant called Eddy reads the film with you and suggests changes. Versions and reviewing come next, following the [approved design](https://claude.ai/artifact/MFjqbVTuRqkQGz62aPmGSi).

![The Record screen with the lines of a script, the camera with the text over it, and the settings](docs/images/record.png)

## What works

- **Record**: paste a script, and every paragraph becomes a line. The text stays right below the lens and moves while you speak. Before each line you hear the clip in front of it, and afterward you keep the take, record it once more, or hear it in the film.
- **Ways to record**: one line, all missing lines in a row, only your voice, or a live talk that is shown but not recorded. A screen can be recorded together with the camera, as a file of its own. The text can move to a small window that stays above all others.
- **Takes**: every recording of a line is kept. Select a clip in Edit to use another take.
- **Library**: import video, sound and pictures, or drop them on the window. Phone video in high dynamic range, turned video and songs with a cover are handled.
- **Script**: GPT-6.3 Astra writes down what is said and seen in every recording. Click words to cut them or bring them back, and search all footage for what is said or seen.
- **Eddy**: ask for a first cut, a shorter version or a stronger beginning. Eddy uses the same edits as you and shows them as suggestions that you can play, accept or decline. You decide for each of its tools whether it does the work, asks first or stays off.
- **Write**: the script as a page. Eddy can write, change and check lines, and each line knows whether it is recorded.
- **Timeline**: any number of screen, effects and music layers. Hide, mute, solo or lock a layer, and drag pieces along or between layers. Clips always close the gap.
- **Edits**: trim, split, move and remove clips, eight kinds of cut and transition, zooms, places for a screen such as a face in a circle, undo and redo. Every step is saved.
- **Cut the pauses**: finds the silences on your computer, without any service.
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

## Connect the services

Eddy asks for two keys at the right side of a film. They stay encrypted on your computer, and you pay the services for what you use. Everything else works without them.

| Service                                             | What it does                                                               | What it receives                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [OpenAI](https://platform.openai.com/api-keys)      | Listens to recordings and looks at them, follows your voice while you read | The sound where somebody speaks, small pictures, the script, your voice while you read |
| [Claude](https://platform.claude.com/keys/api-keys) | Thinks, writes and edits as Eddy                                           | The words, the script and the plan of the film, no pictures                            |

The top of the window shows what both cost in this month. Eddy stops at 20 dollars unless you set another limit.

To find where each word begins and ends, the app downloads a [model for 1600 languages](https://huggingface.co/Cis-Labs/omniasr-ctc-300m-forced-aligner) once (367 MB) and runs it on your computer. Until it is there, the times of words are estimated from the loudness, and they are corrected when you open the film again.

## Keyboard

In Edit:

| Key         | What it does                                |
| ----------- | ------------------------------------------- |
| Space       | Plays and pauses                            |
| Left, Right | One frame back or on, ten with Shift        |
| Up, Down    | Previous or next cut                        |
| Home, End   | Start or end of the film                    |
| S           | Splits the clip at the playhead             |
| Delete      | Removes what is selected, words too         |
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
prompter = "gpt-live-transcribe" # hears the words you read, a model of OpenAI
footage = "gpt-6.3-astra"        # listens and watches, a model of OpenAI
eddy = "claude-opus-5-6"         # thinks as Eddy, a model of Claude
effort = "medium"                # how long Eddy thinks: low, medium, high, xhigh or max

[spending]
monthly = 20 # dollars that both services together may cost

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
