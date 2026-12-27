import type { Service } from './api';

/** pages where the person makes a key, the only ones the app opens in the browser */
export const KEY_PAGES: Record<Service, string> = {
  claude: 'https://platform.claude.com/keys/api-keys',
  openai: 'https://platform.openai.com/api-keys',
};
