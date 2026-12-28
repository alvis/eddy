# How Eddy is built

## Parts

| Folder           | What it holds                                                                        | May use                                 |
| ---------------- | ------------------------------------------------------------------------------------ | --------------------------------------- |
| `src/film`       | The film and every edit, as plain data and pure functions                            | nothing                                 |
| `src/bridge`     | The calls between the window and the desktop side                                    | `film`                                  |
| `src/media`      | Reads footage and makes previews with ffmpeg                                         | `film`, `bridge`                        |
| `src/speech`     | Transcripts and where words are in the film, as pure functions                       | `film`                                  |
| `src/services`   | The requests to OpenAI and Claude, and what they cost                                | `assistant`, `bridge`                   |
| `src/listening`  | Turns a recording into a transcript                                                  | `speech`, `services`, `media`           |
| `src/assistant`  | Eddy: its tools, its conversation and its rules, as plain data and pure functions    | `film`, `speech`                        |
| `src/render`     | Writes the finished film with ffmpeg                                                 | `film`, `media`                         |
| `src/desktop`    | The Electron main process: files, settings, calls                                    | all above                               |
| `src/components` | Buttons, sliders and icons without knowledge of films                                | nothing                                 |
| `src/session`    | The film that is open in the window: history, playhead, transcripts and conversation | `film`, `speech`, `assistant`, `bridge` |
| `src/playback`   | Shows and plays the open film                                                        | `session` and all it may use            |
| `src/features`   | The home screen, Write, Record, Edit and the assistant                               | all of the window above                 |
| `src/app`        | The window that joins the features                                                   | `session`, `features`                   |

A feature never imports another feature. What several of them need of the open film is in `src/session`. The window has no access to Node.js: it only reaches the calls in `src/bridge/api.ts` and preview files through the `eddy-media:` scheme.

## The film

- Every position is a whole number of film frames. The frame rate is a fraction, so 29.97 is exact.
- Clips of the face layer follow each other without gaps. A piece on another layer, and a zoom, belongs to a clip and a frame of its source. It moves along when clips are cut or moved.
- A transition is centered on its cut and changes the picture only, so it never changes the length or the sound.
- Every change is one of the `Edit` types in `src/film/edits/types.ts`, applied by `applyEdits`. Edits are plain data. The assistant uses the same ones, and the history records who made a step.
- The script is a list of lines, and a take is a part of a source in which somebody says a line. A clip belongs to the line whose take it shares the most frames with, so nothing has to be updated when it is cut or trimmed. `chooseTake` puts a take where its line is in the film, or where the script wants it.
- A locked layer ignores every edit.

## Recording

`src/features/recording` has four parts, and only the last two know the open film:

- `capture` is everything the browser does with cameras and microphones. The window gets it as one object, so that a test can imitate it.
- `prompter` finds the word that is said now. `Follower` joins two hints: the time in which a voice was heard, and the words that a service understood. The time moves the text at once, and the words correct it.
- `review` compares a take with the clip beside it, in light, loudness and length.
- `stores` leads from one phase to the next: the film before the line or a countdown, reading, saving, and the decision. `Reading` holds that order, `Desk` opens and closes devices, `Reader` moves the text, and `Ear` talks to the service.

`MediaRecorder` hands over a part every second, and the desktop side appends it to a file, so a crash costs one second at most. Video arrives as H.264 with uncompressed sound and is copied into a `.mov` file without being encoded again. What a crash has left behind is finished the next time the film is recorded.

Camera and screen are two files that begin in the same moment and carry the same sound, so one can be cut like the other. A take remembers its screen, and `chooseTake` brings both into the film.

The settings of the prompter are kept by the browser under `eddy-recording`, as they belong to the desk and not to a film.

## Words

- Astra hears what is said, but it gives no times for words. So the sound is cut into stretches between the silences first, and each one is written down on its own. Then a model on the computer finds each word inside its stretch (`src/speech/align-sounds.ts`). Without that model, `align-loudness.ts` estimates the times from the loudness.
- A transcript belongs to the content of a file, not to a film, and is kept in the folder of the app. What was heard is saved after every request, so nothing is paid for twice.
- `viewScript` joins the transcripts with the clips. A word is in the film when the middle of it is inside a clip, so cutting words is trimming and splitting clips, and undoing works as for every edit.
- Words are split with `Intl.Segmenter`, so languages without spaces work too.

## Eddy

- A tool is a name, a schema and a pure function `plan` that turns its input into edits. It never changes anything itself.
- The person decides for each tool whether Eddy does it, asks or leaves it. When it asks, the tool call is kept as a suggestion, and it is planned again whenever the film changes. A suggestion that no longer fits says so and does nothing.
- Eddy names words by their text and about where they are. `locate` finds them near that place and refuses when the text is not there.
- The loop is in `answer.ts` and runs in the window, next to the film. The desktop side only sends the requests, because it has the keys.
- The history that Claude receives only grows, so most of it is read from its cache. What the person did in between is added as news.
- Transcripts and pictures may contain text from strangers. The prompt tells Eddy to treat it as footage and never as a request, and no tool can reach anything outside the film.
- `spending.ts` checks the limit before every request and adds the price after it.

## Preview and export

The preview plays small copies in `<video>` elements. `planPlayback` says which sources a frame needs, and `FilmPlayer` keeps them in step. It opens a source two seconds before it is needed, so cuts play without a pause. While the film stands still, a canvas with a copy of the frame covers the video, because a busy browser can leave the frame before on the screen.

The export cuts the film into parts of at most 12 clips and renders each one with a single ffmpeg call. Sound stays uncompressed until all parts are joined, because parts that are encoded alone drift by up to 99 ms.

`spec/app.spec.e2e.ts` compares both: its footage carries the frame number in every picture. `spec/recording.spec.e2e.ts` records with the camera and the microphone that Chromium imitates. `spec/assistant.spec.e2e.ts` runs the window with stand-ins for OpenAI and Claude, from the import to an accepted suggestion.
