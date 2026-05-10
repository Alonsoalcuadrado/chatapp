import { Injectable } from '@nestjs/common';

@Injectable()
export class DomainPolicyService {
  private readonly homeFocusTerms = [
    'home',
    'house',
    'property',
    'inspection',
    'assessment',
    'maintenance',
    'repair',
    'roof',
    'attic',
    'basement',
    'crawlspace',
    'foundation',
    'plumbing',
    'electrical',
    'hvac',
    'mold',
    'moisture',
    'leak',
    'drainage',
    'safe',
    'safety',
    'child',
    'children',
    'childproof',
    'babyproof',
    'stair',
    'outlet',
    'furniture',
    'pool',
    'smoke alarm',
    'carbon monoxide',
    'kitchen',
    'bathroom',
    'garage',
    'siding',
    'gutter',
    'floor',
    'wall',
    'ceiling',
    'window',
    'door'
  ];

  isHomeFocused(message: string): boolean {
    const normalized = message.toLowerCase();

    return this.homeFocusTerms.some((term) => normalized.includes(term));
  }
}
