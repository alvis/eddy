import { listenToAll } from './listening-actions';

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
      await bridge.connectAccount(service, key);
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
