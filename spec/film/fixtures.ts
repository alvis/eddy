import { applyEdits, createFilm } from '#film';

/** film with one video, one screen recording, one song and two clips */
export const film = applyEdits(createFilm('Launch'), [
  {
    type: 'addSource',
    source: {
      key: 'talk',
      name: 'talk.mov',
      path: '/footage/talk.mov',
      kind: 'video',
      frames: 900,
      size: { width: 1920, height: 1080 },
      hasSound: true,
    },
  },
  {
    type: 'addSource',
    source: {
      key: 'screen',
      name: 'screen.mp4',
      path: '/footage/screen.mp4',
      kind: 'video',
      frames: 600,
      size: { width: 1920, height: 1080 },
      hasSound: false,
    },
  },
  {
    type: 'addSource',
    source: {
      key: 'song',
      name: 'song.mp3',
      path: '/footage/song.mp3',
      kind: 'audio',
      frames: 5400,
      hasSound: true,
    },
  },
  {
    type: 'addClips',
    clips: [
      { source: 'source-1', in: 100, out: 200 },
      { source: 'source-1', in: 300, out: 400 },
    ],
  },
]);
