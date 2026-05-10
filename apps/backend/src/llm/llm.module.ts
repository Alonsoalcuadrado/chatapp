import { Module } from '@nestjs/common';
import { ToolModule } from '../tools/tool.module';
import { DomainPolicyService } from './domain-policy.service';
import { LocalAdvisorService } from './local-advisor.service';
import { LlmService } from './llm.service';

@Module({
  imports: [ToolModule],
  providers: [DomainPolicyService, LocalAdvisorService, LlmService],
  exports: [LlmService]
})
export class LlmModule {}
