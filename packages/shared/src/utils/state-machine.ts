import { ConflictError } from '../errors/app-error.js';

export interface TransitionRule<TState extends string, TContext = unknown> {
  from: TState | readonly TState[];
  to: TState;
  guard?: (context: TContext) => boolean | string;
}

export interface TransitionResult<TState extends string> {
  from: TState;
  to: TState;
  transitionedAt: string;
}

export class StateMachine<TState extends string, TContext = unknown> {
  private readonly transitions = new Map<TState, Map<TState, TransitionRule<TState, TContext>>>();

  constructor(rules: readonly TransitionRule<TState, TContext>[]) {
    for (const rule of rules) {
      const sources = Array.isArray(rule.from) ? rule.from : [rule.from];
      for (const source of sources) {
        let targets = this.transitions.get(source);
        if (!targets) {
          targets = new Map();
          this.transitions.set(source, targets);
        }
        targets.set(rule.to, rule);
      }
    }
  }

  getAllowedTargets(from: TState, context?: TContext): TState[] {
    const targets = this.transitions.get(from);
    if (!targets) return [];
    const allowed: TState[] = [];
    for (const [target, rule] of targets.entries()) {
      if (!rule.guard || context === undefined) {
        allowed.push(target);
        continue;
      }
      const guardOutcome = rule.guard(context);
      if (guardOutcome === true) {
        allowed.push(target);
      }
    }
    return allowed;
  }

  canTransition(from: TState, to: TState, context?: TContext): { allowed: boolean; reason?: string } {
    if (from === to) {
      return { allowed: false, reason: `Entity is already in state '${from}'` };
    }
    const rule = this.transitions.get(from)?.get(to);
    if (!rule) {
      return { allowed: false, reason: `Transition from '${from}' to '${to}' is not permitted` };
    }
    if (rule.guard && context !== undefined) {
      const outcome = rule.guard(context);
      if (outcome !== true) {
        return {
          allowed: false,
          reason: typeof outcome === 'string' ? outcome : `Transition guard rejected '${from}' -> '${to}'`,
        };
      }
    }
    return { allowed: true };
  }

  assertTransition(from: TState, to: TState, context?: TContext): TransitionResult<TState> {
    const check = this.canTransition(from, to, context);
    if (!check.allowed) {
      throw new ConflictError(check.reason ?? `Invalid state transition from '${from}' to '${to}'`);
    }
    return {
      from,
      to,
      transitionedAt: new Date().toISOString(),
    };
  }
}
