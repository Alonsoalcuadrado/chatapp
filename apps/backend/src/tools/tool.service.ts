import { Injectable } from '@nestjs/common';
import {
  RoomAssessmentGuidance,
  RoomAssessmentInput
} from './home-assessment-tool.type';

const ROOM_GUIDANCE: Record<string, Omit<RoomAssessmentGuidance, 'room' | 'concern'>> = {
  basement: {
    checkpoints: [
      'Inspect foundation walls for horizontal cracks, staining, and efflorescence.',
      'Check for musty odors, standing water, or a dehumidifier running constantly.',
      'Review exposed plumbing, electrical panels, sump pump operation, and floor drains.'
    ],
    redFlags: [
      'Active water intrusion or fresh mineral deposits near cracks.',
      'Improvised electrical work around moisture-prone areas.',
      'Sagging beams, temporary jack posts, or unexplained structural supports.'
    ],
    nextSteps: [
      'Document findings with photos and dates.',
      'Ask for repair invoices and waterproofing warranties.',
      'Escalate structural movement or active leaks to a licensed inspector.'
    ]
  },
  roof: {
    checkpoints: [
      'Look for missing shingles, curling edges, damaged flashing, and uneven roof planes.',
      'Check attic sheathing for dark staining, daylight penetration, or damp insulation.',
      'Confirm gutters are secure, clear, and draining away from the foundation.'
    ],
    redFlags: [
      'Multiple layers of shingles with soft decking underneath.',
      'Water stains around chimneys, valleys, skylights, or vent boots.',
      'Recent interior ceiling paint that may hide prior leaks.'
    ],
    nextSteps: [
      'Ask for roof age, material, and transferable warranty details.',
      'Schedule a roofing contractor if leaks or widespread wear are visible.',
      'Prioritize drainage fixes before cosmetic repairs.'
    ]
  },
  kitchen: {
    checkpoints: [
      'Test sink drainage, cabinet floors, dishwasher seals, and visible supply lines.',
      'Run appliances long enough to observe unusual sounds, heat, or leaks.',
      'Check GFCI protection near water sources.'
    ],
    redFlags: [
      'Soft flooring near the sink, refrigerator, or dishwasher.',
      'Burn marks, loose outlets, or missing GFCI protection.',
      'Persistent sewer gas or mold odors.'
    ],
    nextSteps: [
      'Keep appliance model numbers and ages in the assessment notes.',
      'Repair active leaks before flooring or cabinet work.',
      'Use a licensed electrician for outlet or circuit concerns.'
    ]
  },
  general: {
    checkpoints: [
      'Walk the exterior first, checking drainage, grading, siding, trim, and visible penetrations.',
      'Review safety items such as smoke alarms, carbon monoxide alarms, handrails, and trip hazards.',
      'Check major systems by age, condition, maintenance records, and visible performance.'
    ],
    redFlags: [
      'Water stains, active leaks, mold-like growth, or persistent odors.',
      'Unpermitted additions, overloaded panels, or unsafe temporary repairs.',
      'Foundation movement, sloped floors, or doors that no longer close squarely.'
    ],
    nextSteps: [
      'Separate safety concerns from maintenance items.',
      'Prioritize water control, electrical safety, and structural concerns first.',
      'Bring in licensed specialists for high-risk findings.'
    ]
  }
};

@Injectable()
export class ToolService {
  getRoomAssessmentGuidance(input: RoomAssessmentInput): RoomAssessmentGuidance {
    const roomKey = this.normalizeRoom(input.room);
    const guidance = ROOM_GUIDANCE[roomKey] ?? ROOM_GUIDANCE.general;

    return {
      room: roomKey,
      concern: input.concern?.trim() || 'general assessment',
      checkpoints: guidance.checkpoints,
      redFlags: guidance.redFlags,
      nextSteps: guidance.nextSteps
    };
  }

  private normalizeRoom(room: string): string {
    const normalized = room.trim().toLowerCase();

    if (
      normalized.includes('child') ||
      normalized.includes('baby') ||
      normalized.includes('safe')
    ) {
      return 'general';
    }

    if (normalized.includes('basement') || normalized.includes('crawl')) {
      return 'basement';
    }

    if (normalized.includes('roof') || normalized.includes('attic')) {
      return 'roof';
    }

    if (normalized.includes('kitchen')) {
      return 'kitchen';
    }

    return 'general';
  }
}
