import { planSuggestion } from '#assistant';

import type { Plan, Suggestion, Talk, Workbench } from '#assistant';

import type { SessionState } from './state';

/** suggestion with what it would change now */
export interface PlannedSuggestion {
  suggestion: Suggestion;
  /** absent when the film has changed too much for it */
  plan?: Plan;
}

/** parts of the state that a tool of Eddy works with */
type BenchState = Pick<
  SessionState,
  'bridge' | 'history' | 'levels' | 'transcripts'
>;

const plans = new WeakMap<
  Talk,
  Omit<BenchState, 'bridge'> & { list: PlannedSuggestion[] }
>();

/**
 * puts the open film on the bench for the tools of Eddy
 * @param state state of the store
 * @param signal tells when the person presses Stop
 * @returns film with everything the tools need
 */
export function createBench(
  state: BenchState,
  signal?: AbortSignal,
): Workbench {
  const { bridge, history, levels, transcripts } = state;

  return {
    film: history.film,
    levels,
    transcripts,
    watch: async (source, request) => {
      // the answer may still take a while when nobody waits for it any more
      const stopped = new Promise<never>((_, reject) => {
        signal?.addEventListener('abort', () => {
          reject(new Error('The person pressed Stop.'));
        });
      });

      return Promise.race([bridge.askAboutFootage(source, request), stopped]);
    },
  };
}

/**
 * works out once what each waiting suggestion would change in the film as it is
 * @param state state of the store
 * @returns suggestions with their plans, oldest first
 */
export function getPlans(
  state: BenchState & Pick<SessionState, 'talk'>,
): PlannedSuggestion[] {
  const { talk, history, levels, transcripts } = state;
  const known = plans.get(talk);

  if (
    known?.history.film === history.film &&
    known.levels === levels &&
    known.transcripts === transcripts
  ) {
    return known.list;
  }

  const bench = createBench(state);
  const list = talk.entries
    .flatMap(({ suggestions }) => suggestions)
    .filter(({ state }) => state === 'waiting')
    .map((suggestion) => ({ suggestion, plan: findPlan(bench, suggestion) }));

  plans.set(talk, { history, levels, transcripts, list });

  return list;
}

/**
 * plans a suggestion when the film still allows it
 * @param bench film with everything the tools need
 * @param suggestion suggestion to plan
 * @returns plan, or nothing when it does not fit any more
 */
function findPlan(bench: Workbench, suggestion: Suggestion): Plan | undefined {
  try {
    return planSuggestion(bench, suggestion);
  } catch {
    return undefined;
  }
}
