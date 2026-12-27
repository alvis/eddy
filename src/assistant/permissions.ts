import { z } from 'zod';

import { permissionSchema } from './tool';

import type { Permission, Tool } from './tool';

/** contract of the file that holds what the person decided for every film */
export const preferencesSchema = z.object({
  /** what Eddy may do, by the name of the tool, the usual where it is missing */
  tools: z.record(z.string(), permissionSchema).default({}),
});

/** what the person decided for every film */
export type Preferences = z.infer<typeof preferencesSchema>;

/**
 * finds out what Eddy may do with a tool
 * @param preferences what the person decided
 * @param tool tool to look up
 * @returns decision, or what is usual for this tool
 */
export function getPermission(
  preferences: Preferences,
  tool: Tool,
): Permission {
  return preferences.tools[tool.name] ?? tool.permission;
}
