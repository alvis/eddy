import type { Service } from '#bridge';

import type { Accounts } from './accounts';
import type { SpendingBook } from './spending';

/** what is needed to pay for a call */
export interface Wallet {
  accounts: Accounts;
  spending: SpendingBook;
}

/**
 * calls a service that costs money, unless the limit of the month is reached
 * @param service service to call
 * @param wallet key and spending so far
 * @param call makes the call with the key
 * @returns whatever the service answers
 */
export async function payFor<T extends { dollars: number }>(
  service: Service,
  wallet: Wallet,
  call: (key: string) => Promise<T>,
): Promise<T> {
  const { accounts, spending } = wallet;

  await spending.check();

  const answer = await call(await accounts.getKey(service));

  await spending.add({ service, dollars: answer.dollars });

  return answer;
}
