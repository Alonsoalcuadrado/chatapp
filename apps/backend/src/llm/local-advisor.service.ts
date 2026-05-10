import { Injectable } from '@nestjs/common';

type LocalIntent =
  | 'lighting'
  | 'stairs'
  | 'childSafety'
  | 'roof'
  | 'basement'
  | 'kitchen'
  | 'planning'
  | 'general';

@Injectable()
export class LocalAdvisorService {
  answer(message: string): string {
    const intent = this.detectIntent(message);
    return this.answerForIntent(intent);
  }

  answerWithProviderNotice(message: string): string {
    return this.answer(message);
  }

  private detectIntent(message: string): LocalIntent {
    const normalized = message.toLowerCase();

    if (this.includesAny(normalized, ['light', 'lights', 'fixture', 'switch', 'luces'])) {
      return 'lighting';
    }

    if (this.includesAny(normalized, ['stairs', 'stair', 'steps', 'escalera', 'escaleras'])) {
      return 'stairs';
    }

    if (this.includesAny(normalized, ['child', 'children', 'kid', 'kids', 'baby', 'niño', 'niños'])) {
      return 'childSafety';
    }

    if (this.includesAny(normalized, ['roof', 'attic', 'shingle', 'flashing'])) {
      return 'roof';
    }

    if (this.includesAny(normalized, ['basement', 'crawlspace', 'foundation', 'sump'])) {
      return 'basement';
    }

    if (this.includesAny(normalized, ['kitchen', 'dishwasher', 'sink', 'countertop'])) {
      return 'kitchen';
    }

    if (this.includesAny(normalized, ['plan', 'schedule', 'week', 'organize'])) {
      return 'planning';
    }

    return 'general';
  }

  private answerForIntent(intent: LocalIntent): string {
    const answers: Record<LocalIntent, string> = {
      lighting:
        'For installing lights, first confirm whether you are replacing an existing fixture or adding new wiring. Turn power off at the breaker, verify the circuit is dead with a tester, use a rated junction box, keep grounding intact, and match the fixture to the location. If you need new wiring, panel work, wet-area lighting, or you see aluminum wiring, use a licensed electrician.',
      stairs:
        'For stairs, start with safety and code basics: consistent rise and run, solid stringers, secure treads, proper headroom, a stable landing, and a continuous handrail where required. Do not guess dimensions from appearance; measure carefully and check local code before cutting materials. For structural stairs, bring in a qualified contractor or inspector.',
      childSafety:
        'For a safer place for children, start with the highest-risk items: anchor heavy furniture, cover or replace outlets with tamper-resistant receptacles, add safety gates at stairs, lock chemicals and medicines, secure blind cords, use window stops, test smoke and carbon monoxide alarms, and set water heaters to a safer temperature. Walk room by room at child height to spot sharp edges, climbable furniture, and choking hazards.',
      roof:
        'For roof concerns, look for missing or curled shingles, damaged flashing, soft decking, stains in the attic, and drainage problems at gutters. The priority is water control: active leaks, wet insulation, and stained sheathing should be handled before cosmetic work.',
      basement:
        'For a basement or crawlspace, check moisture first: wall stains, musty odors, efflorescence, sump pump operation, floor drains, and grading outside. Red flags include active water entry, horizontal foundation cracks, unsafe wiring near damp areas, or temporary structural supports.',
      kitchen:
        'For a kitchen assessment, check under-sink plumbing, dishwasher seals, GFCI protection near water, appliance ventilation, flooring softness, and cabinet damage. Active leaks and electrical safety issues should come before cosmetic upgrades.',
      planning:
        'Yes, I can help you plan. My main specialty is home assessment, so I use a practical risk-first approach: list what matters, separate urgent from optional, block time for the highest-impact tasks, and leave a short buffer for surprises. If this is a home project plan, start with safety, water, electrical, and structural items before finishes.',
      general:
        'Yes, I can help with that. My main focus is home assessment and practical safety, so I will keep the answer grounded: clarify the goal, identify the main risk, list constraints, choose one next action, and verify anything high-stakes with a qualified professional.'
    };

    return answers[intent];
  }

  private includesAny(value: string, terms: string[]): boolean {
    return terms.some((term) => value.includes(term));
  }
}
