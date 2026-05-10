export interface RoomAssessmentInput {
  room: string;
  concern?: string;
}

export interface RoomAssessmentGuidance {
  room: string;
  concern: string;
  checkpoints: string[];
  redFlags: string[];
  nextSteps: string[];
}
