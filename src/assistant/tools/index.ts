import { CUT_TOOLS } from './cut';
import { LAYER_TOOLS } from './layers';
import { LOOK_TOOLS } from './look';
import { SCRIPT_TOOLS } from './script';
import { WORD_TOOLS } from './words';

import type { Tool, ToolGroup } from '../tool';

/** everything Eddy can do, in the order the person sees it */
export const TOOLS: Tool[] = [
  ...LOOK_TOOLS,
  ...WORD_TOOLS,
  ...SCRIPT_TOOLS,
  ...CUT_TOOLS,
  ...LAYER_TOOLS,
];

/** names of the groups of tools */
export const TOOL_GROUPS: Array<{ group: ToolGroup; label: string }> = [
  { group: 'look', label: 'Look' },
  { group: 'words', label: 'Words' },
  { group: 'cut', label: 'Cut' },
  { group: 'finish', label: 'Finish' },
];
