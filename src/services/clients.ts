import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

import type { Service } from '#bridge';

/** names of the services as the person knows them */
export const SERVICE_NAMES: Record<Service, string> = {
  claude: 'Claude',
  openai: 'OpenAI',
};

/** answers of a service that need an explanation of what to do */
const STATUS = { unauthorized: 401, forbidden: 403, tooMany: 429, broken: 500 };

/**
 * makes a client for a service
 * @param key key of the person
 * @returns client for Claude
 */
export function createClaude(key: string): Anthropic {
  return new Anthropic({ apiKey: key });
}

/**
 * makes a client for a service
 * @param key key of the person
 * @returns client for OpenAI
 */
export function createOpenAI(key: string): OpenAI {
  return new OpenAI({ apiKey: key });
}

/**
 * calls a service and explains in plain words when that fails
 * @param service service that is called
 * @param call request to make
 * @returns answer of the service
 * @throws {Error} with a sentence for the person
 */
export async function callService<T>(
  service: Service,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw explain(service, error);
  }
}

/**
 * checks a key with a request that costs nothing
 * @param service service the key belongs to
 * @param key key to check
 * @throws {Error} when the service does not know the key
 */
export async function checkKey(service: Service, key: string): Promise<void> {
  try {
    await (service === 'claude'
      ? createClaude(key).models.list()
      : createOpenAI(key).models.list());
  } catch (error) {
    // a key may be limited to answers, and is good all the same
    if (getStatus(error) !== STATUS.forbidden) {
      throw explain(service, error);
    }
  }
}

/**
 * turns the failure of a service into a sentence for the person
 * @param service service that was called
 * @param error what went wrong
 * @returns error to show, or the same one when it is not about the service
 */
function explain(service: Service, error: unknown): unknown {
  const name = SERVICE_NAMES[service];
  const status = getStatus(error);
  const isConnectionError =
    error instanceof Anthropic.APIConnectionError ||
    error instanceof OpenAI.APIConnectionError;

  if (isConnectionError) {
    return new Error(
      `${name} cannot be reached. Check the internet connection and try again.`,
      { cause: error },
    );
  }

  if (status === undefined) {
    return error;
  }

  const explanations: Record<number, string> = {
    [STATUS.unauthorized]: `${name} does not accept the key. Connect ${name} with a new one.`,
    [STATUS.tooMany]: `${name} takes no more requests now. Wait a minute, or check the credit of the account.`,
  };
  const reason =
    status >= STATUS.broken
      ? `${name} has a problem at the moment. Try again in a few minutes.`
      : `${name} refused the request: ${(error as Error).message}`;

  return new Error(explanations[status] ?? reason, { cause: error });
}

/**
 * finds the status a service answered with
 * @param error what went wrong
 * @returns status, or nothing when there was no answer
 */
function getStatus(error: unknown): number | undefined {
  return error instanceof Anthropic.APIError || error instanceof OpenAI.APIError
    ? (error.status as number | undefined)
    : undefined;
}
