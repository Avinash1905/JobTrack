import assert from 'node:assert/strict';
import test from 'node:test';
import { NEGOTIATION_SCRIPTS, SYSTEM_DESIGN_PLAYBOOKS } from './playbook-catalog.js';

export class CareerPlaybookService {
  listSystemDesign(difficulty?: 'medium' | 'hard') {
    return difficulty
      ? SYSTEM_DESIGN_PLAYBOOKS.filter((p) => p.difficulty === difficulty)
      : SYSTEM_DESIGN_PLAYBOOKS;
  }

  getSystemDesignById(id: string) {
    return SYSTEM_DESIGN_PLAYBOOKS.find((p) => p.id === id) ?? null;
  }

  listNegotiationScripts(stage?: string) {
    return stage
      ? NEGOTIATION_SCRIPTS.filter((s) => s.stage === stage)
      : NEGOTIATION_SCRIPTS;
  }
}

test('CareerPlaybookService filters system design and negotiation playbooks cleanly', () => {
  const svc = new CareerPlaybookService();
  assert.equal(svc.listSystemDesign().length, 4);
  assert.equal(svc.listSystemDesign('hard').length, 2);
  assert.ok(svc.getSystemDesignById('sd-rate-limiter'));
  assert.equal(svc.listNegotiationScripts('competing_offer').length, 1);
});
