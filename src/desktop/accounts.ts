import { z } from 'zod';

import { checkKey, SERVICE_NAMES } from '#services';

import { readJson, writeJson } from './json-file';

import type { Account, Service } from '#bridge';

/** place where the computer keeps secrets, such as the keychain of a Mac */
export interface Vault {
  encrypt: (text: string) => Promise<Buffer>;
  decrypt: (secret: Buffer) => Promise<string>;
}

/** where keys come from */
export interface AccountsParams {
  /** file with the encrypted keys */
  path: string;
  vault: Vault;
  /** variables the app was started with, which can hold keys as well */
  environment: Record<string, string | undefined>;
}

const VARIABLES: Record<Service, string> = {
  claude: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
};

const SERVICES: Service[] = ['openai', 'claude'];

/** encrypted keys in base64 */
const secretsSchema = z.object({
  claude: z.string().optional(),
  openai: z.string().optional(),
});

/** keys of the services, which never leave the desktop side */
export class Accounts {
  readonly #params: AccountsParams;

  /**
   * opens the accounts of a person
   * @param params where keys come from
   */
  constructor(params: AccountsParams) {
    this.#params = params;
  }

  /**
   * tells which services can be used
   * @returns one entry for each service
   */
  public async list(): Promise<Account[]> {
    const secrets = await this.#readSecrets();

    return SERVICES.map((service) => ({
      service,
      isConnected: Boolean(
        secrets[service] ?? this.#params.environment[VARIABLES[service]],
      ),
    }));
  }

  /**
   * finds the key of a service
   * @param service service to call
   * @returns key that was entered, or the one from the environment
   * @throws {Error} when there is no key
   */
  public async getKey(service: Service): Promise<string> {
    const { vault, environment } = this.#params;
    const secrets = await this.#readSecrets();
    const secret = secrets[service];
    const key = secret
      ? await vault.decrypt(Buffer.from(secret, 'base64'))
      : environment[VARIABLES[service]];

    if (!key) {
      throw new Error(`Connect ${SERVICE_NAMES[service]} first.`);
    }

    return key;
  }

  /**
   * checks a key and keeps it
   * @param service service the key belongs to
   * @param key key as the person entered it
   */
  public async connect(service: Service, key: string): Promise<void> {
    const { path, vault } = this.#params;
    const trimmed = key.trim();

    await checkKey(service, trimmed);

    const secret = await vault.encrypt(trimmed);

    await writeJson(path, {
      ...(await this.#readSecrets()),
      [service]: secret.toString('base64'),
    });
  }

  /**
   * forgets the key of a service
   * @param service service that is no longer used
   */
  public async disconnect(service: Service): Promise<void> {
    await writeJson(this.#params.path, {
      ...(await this.#readSecrets()),
      [service]: undefined,
    });
  }

  /**
   * reads the keys that were entered
   * @returns encrypted keys
   */
  async #readSecrets(): Promise<z.infer<typeof secretsSchema>> {
    return (
      (await readJson(this.#params.path, (value) =>
        secretsSchema.parse(value),
      )) ?? {}
    );
  }
}
