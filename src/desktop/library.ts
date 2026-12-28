import { existsSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';

import { createFilm, filmSchema, layoutFilm, toSeconds } from '#film';

import type { FilmSummary, OpenedFilm } from '#bridge';
import type { Film } from '#film';

const FILM_FILE = 'film.json';

/** characters that file systems or addresses do not take */
const UNSAFE = /[/\\:*?"<>|\p{Cc}\s]+/gu;

/** films saved in one folder, each in a folder of its own */
export class FilmLibrary {
  readonly #directory: string;

  /**
   * opens a folder with films
   * @param params where the films are
   * @param params.directory folder with one folder for each film
   */
  constructor(params: { directory: string }) {
    this.#directory = params.directory;
  }

  /**
   * lists all films
   * @returns films, the one changed last first
   */
  public async list(): Promise<FilmSummary[]> {
    await mkdir(this.#directory, { recursive: true });

    const names = await readdir(this.#directory);
    const summaries = await Promise.all(
      names
        .filter((id) => existsSync(this.getPath(id, FILM_FILE)))
        .map(async (id) => this.#summarize(id)),
    );

    return summaries.toSorted((a, b) => b.changedAt - a.changedAt);
  }

  /**
   * makes a new film in a folder with its name
   * @param name title of the film
   * @returns empty film
   */
  public async create(name: string): Promise<OpenedFilm> {
    const id = this.#findFreeName('', cleanName(name));
    const film = createFilm(name);

    await mkdir(this.getPath(id), { recursive: true });
    await this.save(id, film);

    return { id, film };
  }

  /**
   * reads a film
   * @param id folder of the film
   * @returns film as it was saved
   */
  public async open(id: string): Promise<OpenedFilm> {
    const text = await readFile(this.getPath(id, FILM_FILE), 'utf8');

    return { id, film: filmSchema.parse(JSON.parse(text)) };
  }

  /**
   * saves a film, so that a crash never leaves half a file
   * @param id folder of the film
   * @param film film to save
   */
  public async save(id: string, film: Film): Promise<void> {
    const target = this.getPath(id, FILM_FILE);
    const draft = `${target}.draft`;

    await writeFile(draft, JSON.stringify(film, null, 2));
    await rename(draft, target);
  }

  /**
   * finds a name for an export that does not replace an older one
   * @param id folder of the film
   * @param name title of the film
   * @returns path of a file that does not exist
   */
  public getExportPath(id: string, name: string): string {
    const file = this.#findFreeName(id, cleanName(name), '.mp4');

    return this.getPath(id, file);
  }

  /**
   * finds something in the folder of a film
   * @param parts folder of the film, and a file in it
   * @returns full path
   */
  public getPath(...parts: string[]): string {
    return join(this.#directory, ...parts);
  }

  /**
   * reads what the start screen shows of a film
   * @param id folder of the film
   * @returns summary of the film
   */
  async #summarize(id: string): Promise<FilmSummary> {
    const { film } = await this.open(id);
    const { mtimeMs } = await stat(this.getPath(id, FILM_FILE));
    const { frames, clips } = layoutFilm(film);

    return {
      id,
      name: film.name,
      seconds: toSeconds(frames, film.rate),
      changedAt: mtimeMs,
      cover: clips.at(0)?.source.key,
    };
  }

  /**
   * adds a number to a name until it is free
   * @param folder folder to look in
   * @param name wanted name
   * @param extension end of the file name
   * @returns free name such as `Launch 2`
   */
  #findFreeName(folder: string, name: string, extension = ''): string {
    const getName = (count: number): string =>
      `${[name, ...(count > 1 ? [count] : [])].join(' ')}${extension}`;
    let count = 1;

    while (existsSync(this.getPath(folder, getName(count)))) {
      count++;
    }

    return getName(count);
  }
}

/**
 * turns a title into a name that every file system takes
 * @param title title of a film
 * @returns name for a folder or a file
 */
function cleanName(title: string): string {
  return title.replaceAll(UNSAFE, ' ').trim() || 'Film';
}
