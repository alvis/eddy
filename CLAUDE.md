# Eddy

Read [docs/architecture.md](docs/architecture.md) before you change code, and [README.md](README.md) for the commands.

- This is a greenfield project. Breaking changes are fine, and nothing is kept for old versions.
- Presetter generates the configuration files. Change `presetter.config.ts`, never a generated file.
- Follow the standards of the `coding`, `react` and `web` plugins in [alvis/.agents](https://github.com/alvis/.agents).
- Every change to a film goes through an `Edit`, so it can be undone, saved and used by the assistant.
- A change to how a frame looks needs the same change in the preview (`src/features/editing/playback`) and in the export (`src/render`).
- The lime color means the assistant and nothing else.
- Write every text in the window in plain, full words. American spelling.
