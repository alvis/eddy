/** dollars for a million tokens of each kind */
interface Price {
  input: number;
  /** tokens the service still knew from the request before */
  cached: number;
  /** tokens it was asked to remember */
  stored: number;
  output: number;
}

/** what a request used, in tokens */
export type Usage = Record<keyof Price, number>;

/** prices of the services on 2026-12-27, for requests of the usual size */
const PRICES: Record<string, Price> = {
  'gpt-6.3-astra': { input: 8, cached: 0.4, stored: 8, output: 40 },
  'claude-opus-5-6': { input: 4, cached: 0.2, stored: 5, output: 20 },
  'claude-sonnet-5-6': { input: 2, cached: 0.1, stored: 2.5, output: 10 },
  'claude-haiku-5-5': { input: 0.1, cached: 0.01, stored: 0.125, output: 0.5 },
};

/** a model that is not listed counts as the dearest one, so the limit holds */
const UNKNOWN_PRICE: Price = { input: 8, cached: 0.8, stored: 10, output: 40 };

const MILLION = 1_000_000;

/**
 * works out what a request cost
 * @param model model that answered
 * @param usage tokens it used
 * @returns cost in dollars
 */
export function getCost(model: string, usage: Usage): number {
  const price = PRICES[model] ?? UNKNOWN_PRICE;
  const kinds = Object.keys(UNKNOWN_PRICE) as Array<keyof Price>;

  return (
    kinds.reduce((sum, kind) => sum + usage[kind] * price[kind], 0) / MILLION
  );
}
