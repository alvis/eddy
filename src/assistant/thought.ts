import type {
  BetaContentBlock,
  BetaMessageParam,
  BetaStopReason,
  BetaTool,
} from '@anthropic-ai/sdk/resources/beta/messages';

/** conversation with Claude, in the words of its service */
export interface ThoughtRequest {
  /** who Eddy is and how it works */
  system: string;
  tools: BetaTool[];
  messages: BetaMessageParam[];
}

/** answer of Claude, which may ask for tools */
export interface Thought {
  content: BetaContentBlock[];
  /** why the answer ends */
  reason: BetaStopReason | null;
}
