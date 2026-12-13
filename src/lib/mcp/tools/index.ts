import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerProfileTools } from './profile';
import { registerAboutTools } from './about';
import { registerHeroTools } from './hero';
import { registerProjectTools } from './projects';
import { registerExperienceTools } from './experience';
import { registerSkillTools } from './skills';
import { registerCertificateTools } from './certificates';
import { registerCaseStudyTools } from './case-studies';
import { registerArchitectureTools } from './architecture';
import { registerNowTools } from './now';
import { registerSystemTools } from './system';

export function registerAllPortfolioTools(server: McpServer): void {
  registerProfileTools(server);
  registerAboutTools(server);
  registerHeroTools(server);
  registerProjectTools(server);
  registerExperienceTools(server);
  registerSkillTools(server);
  registerCertificateTools(server);
  registerCaseStudyTools(server);
  registerArchitectureTools(server);
  registerNowTools(server);
  registerSystemTools(server);
}
