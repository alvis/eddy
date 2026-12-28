import { z } from 'zod';

import { readJson, writeJson } from './json-file';

import type { Service, Spending } from '#bridge';

/** length of a month such as `2026-12` at the start of a date */
const MONTH_LENGTH = 7;

/** dollars by month and service */
const monthsSchema = z.record(
  z.string(),
  z.object({
    claude: z.number().optional(),
    openai: z.number().optional(),
  }),
);

type Months = z.infer<typeof monthsSchema>;

/** counts what the services cost and stops at a limit */
export class SpendingBook {
  readonly #path: string;
  readonly #limit: number;
  readonly #onChange: (spending: Spending) => void;
  #writing: Promise<unknown> = Promise.resolve();

  /**
   * opens the book
   * @param params where it is and what it allows
   * @param params.path file with the costs of each month
   * @param params.limit dollars that may be spent in one month
   * @param params.onChange receives the sum after each cost
   */
  constructor(params: {
    path: string;
    limit: number;
    onChange: (spending: Spending) => void;
  }) {
    this.#path = params.path;
    this.#limit = params.limit;
    this.#onChange = params.onChange;
  }

  /**
   * adds up what this month has cost
   * @returns sum of all services with the limit
   */
  public async read(): Promise<Spending> {
    const { claude = 0, openai = 0 } =
      (await this.#readMonths())[getMonth()] ?? {};

    return { dollars: claude + openai, limit: this.#limit };
  }

  /**
   * makes sure that something may still be spent
   * @throws {Error} when the limit is reached
   */
  public async check(): Promise<void> {
    const { dollars, limit } = await this.read();

    if (dollars >= limit) {
      throw new Error(
        `Eddy has spent $${dollars.toFixed(2)} this month, and the limit is $${limit}. You can raise it in eddy.toml under [spending].`,
      );
    }
  }

  /**
   * notes a cost
   * @param cost what a request cost
   * @param cost.service service that was used
   * @param cost.dollars its price
   */
  public async add(cost: { service: Service; dollars: number }): Promise<void> {
    const { service, dollars } = cost;
    // one after the other, so no cost is lost when two requests end together
    const written = this.#writing.then(async () => {
      const months = await this.#readMonths();
      const month = months[getMonth()] ?? {};

      await writeJson(this.#path, {
        ...months,
        [getMonth()]: { ...month, [service]: (month[service] ?? 0) + dollars },
      });
    });

    this.#writing = Promise.allSettled([written]);
    await written;
    this.#onChange(await this.read());
  }

  /**
   * reads the costs of all months
   * @returns dollars by month and service
   */
  async #readMonths(): Promise<Months> {
    return (
      (await readJson(this.#path, (value) => monthsSchema.parse(value))) ?? {}
    );
  }
}

/**
 * names the current month
 * @returns month such as `2026-12`
 */
function getMonth(): string {
  return new Date().toISOString().slice(0, MONTH_LENGTH);
}
