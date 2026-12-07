import test from 'node:test';
import assert from 'node:assert/strict';
import { StateMachine } from './state-machine.js';

type Stage = 'saved' | 'applied' | 'interviewing' | 'offer' | 'rejected';

test('StateMachine enforces valid transitions and guard predicates', () => {
  const machine = new StateMachine<Stage, { hasResume: boolean }>([
    { from: 'saved', to: 'applied', guard: (ctx) => ctx.hasResume || 'Attach resume first' },
    { from: ['applied', 'interviewing'], to: 'rejected' },
    { from: 'applied', to: 'interviewing' },
    { from: 'interviewing', to: 'offer' },
  ]);

  assert.deepEqual(machine.getAllowedTargets('saved', { hasResume: false }), []);
  assert.deepEqual(machine.getAllowedTargets('saved', { hasResume: true }), ['applied']);

  assert.throws(
    () => machine.assertTransition('saved', 'applied', { hasResume: false }),
    /Attach resume first/
  );
  const res = machine.assertTransition('saved', 'applied', { hasResume: true });
  assert.equal(res.from, 'saved');
  assert.equal(res.to, 'applied');

  assert.throws(
    () => machine.assertTransition('saved', 'offer', { hasResume: true }),
    /not permitted/
  );
});
