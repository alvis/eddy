import { listenToAll } from './listening-actions';
import { getReason } from './reasons';

import type { AccountActions, StoreTools } from './state';

/**
 * creates the actions that connect the services
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createAccountActions(tools: StoreTools): AccountActions {
  const { get, set, bridge } = tools;

  return {
    connectAccount: async (service, key) => {
      try {
        await bridge.connectAccount(service, key);
      } catch (error) {
        throw new Error(getReason(error), { cause: error });
      }

      set({ accounts: await bridge.listAccounts() });

      if (service === 'openai') {
        void listenToAll(tools, get().history.film.sources);
      }
    },
    disconnectAccount: async (service) => {
      await bridge.disconnectAccount(service);
      set({ accounts: await bridge.listAccounts() });
    },
  };
}
