# How Eddy is built

## Parts

| Folder           | What it holds                                             | May use                      |
| ---------------- | --------------------------------------------------------- | ---------------------------- |
| `src/film`       | The film and every edit, as plain data and pure functions | nothing                      |
| `src/bridge`     | The calls between the window and the desktop side         | `film`                       |
| `src/media`      | Reads footage and makes previews with ffmpeg              | `film`, `bridge`             |
| `src/render`     | Writes the finished film with ffmpeg                      | `film`, `media`              |
| `src/desktop`    | The Electron main process: files, settings, calls         | all above                    |
| `src/components` | Buttons, sliders and icons without knowledge of films     | nothing                      |
| `src/session`    | The film that is open in the window: history and playhead | `film`, `bridge`             |
| `src/playback`   | Shows and plays the open film                             | `session` and all it may use |
| `src/features`   | The home screen, the recording desk and the editor        | all of the window above      |
| `src/app`        | The window that joins the features                        | `session`, `features`        |

A feature never imports another feature. What several of them need of the open film is in `src/session`. The window has no access to Node.js: it only reaches the calls in `src/bridge/api.ts` and preview files through the `eddy-media:` scheme.

## The film

- Every position is a whole number of film frames. The frame rate is a fraction, so 29.97 is exact.
- Clips of the face layer follow each other without gaps. A piece on another layer, and a zoom, belongs to a clip and a frame of its source. It moves along when clips are cut or moved.
- A transition is centered on its cut and changes the picture only, so it never changes the length or the sound.
- Every change is one of the `Edit` types in `src/film/edits/types.ts`, applied by `applyEdits`. Edits are plain data. The assistant will use the same ones, and the history already records who made a step.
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

## Preview and export

The preview plays small copies in `<video>` elements. `planPlayback` says which sources a frame needs, and `FilmPlayer` keeps them in step. It opens a source two seconds before it is needed, so cuts play without a pause. While the film stands still, a canvas with a copy of the frame covers the video, because a busy browser can leave the frame before on the screen.

The export cuts the film into parts of at most 12 clips and renders each one with a single ffmpeg call. Sound stays uncompressed until all parts are joined, because parts that are encoded alone drift by up to 99 ms.

`spec/app.spec.e2e.ts` compares both: its footage carries the frame number in every picture. `spec/recording.spec.e2e.ts` records with the camera and the microphone that Chromium imitates.
