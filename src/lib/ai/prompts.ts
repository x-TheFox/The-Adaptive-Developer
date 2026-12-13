import type { PersonaType } from '@/types/persona';
import type { ExperienceRecord, Profile, Skill } from '@/lib/db/schema';
import type { Project } from '@/lib/notion/projects';

export interface ContextData {
  skills: Skill[];
  projects: Project[];
  githubUsername: string;
  experiences?: ExperienceRecord[];
  profile?: Partial<Profile>;
}

function extractRepoName(url: string): string | null {
  try {
    const match = url.match(/github\.com\/[^/]+\/([^/?#]+)/);
    return match ? match[1].replace(/\.git$/, '') : null;
  } catch {
    return null;
  }
}

/**
 * Build contextual prompt with verified DB/Notion data to prevent hallucinations.
 */
export function buildContextualPrompt(
  _persona: PersonaType,
  _navigationHistory: string[],
  contextData: ContextData
): string {
  const { skills, projects, githubUsername, experiences, profile } = contextData;

  const skillsByCategory = skills.reduce((acc, skill) => {
    const cat = skill.category || 'other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push({
      name: skill.name,
      level: skill.level ?? 50,
      years: skill.years,
    });
    return acc;
  }, {} as Record<string, { name: string; level: number; years: number | null }[]>);

  const skillsContext = Object.entries(skillsByCategory)
    .map(([category, categorySkills]) => {
      const skillList = [...categorySkills]
        .sort((a, b) => b.level - a.level)
        .map(
          (s) =>
            `  - ${s.name}: ${s.level}% proficiency${s.years ? ` (${s.years} years)` : ''}`
        )
        .join('\n');
      return `**${category.charAt(0).toUpperCase() + category.slice(1)}:**\n${skillList}`;
    })
    .join('\n\n');

  const projectsContext = projects
    .map((p) => {
      const repoName = p.githubUrl ? extractRepoName(p.githubUrl) : null;
      const repoInfo = repoName ? ` [repo: ${repoName}]` : '';
      return `- **${p.title}**${repoInfo}: ${p.description || 'No description'}\n    Tech: ${p.techStack.join(', ') || 'Not specified'}\n    Category: ${p.category}${p.featured ? ' (Featured)' : ''}`;
    })
    .join('\n\n');

  const experiencesContext =
    experiences && experiences.length > 0
      ? experiences
          .map((exp) => {
            const achievements = Array.isArray(exp.achievements)
              ? exp.achievements.slice(0, 4).join('; ')
              : '';
            const tech = Array.isArray(exp.techStack) ? exp.techStack.join(', ') : '';
            return `- **${exp.role}** at **${exp.company}** (${exp.period}${exp.location ? `, ${exp.location}` : ''})${exp.current ? ' [Current]' : ''}${exp.description ? `\n    Summary: ${exp.description}` : ''}${achievements ? `\n    Highlights: ${achievements}` : ''}${tech ? `\n    Stack: ${tech}` : ''}`;
          })
          .join('\n\n')
      : '';

  const profileContext = profile
    ? [
        profile.name ? `Name: ${profile.name}` : null,
        profile.location ? `Location: ${profile.location}` : null,
        typeof profile.available === 'boolean'
          ? `Availability: ${profile.available ? 'Open to opportunities' : 'Currently focused on existing engagements'}`
          : null,
        profile.shortBio ? `Summary: ${profile.shortBio}` : null,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return `
## VERIFIED DEVELOPER INFORMATION (Use ONLY this data - do NOT invent details)
${profileContext ? `\n### Developer Profile:\n${profileContext}\n` : ''}
### Skills & Proficiency Levels:
${skillsContext || 'No skills data available'}

### Projects Portfolio:
${projectsContext || 'No projects data available'}
${experiencesContext ? `\n### Verified Work Experience:\n${experiencesContext}\n` : ''}
### GitHub Profile: https://github.com/${githubUsername}

## TOOL USAGE:
You have access to a tool called "fetch_project_code" that can retrieve detailed code and structure for any project.
- Use it when asked about implementation details, code structure, or technical specifics of a project.
- Call it with the repository name (e.g., "portfolio" not the full URL).
- The tool returns summarized code context including file structure and key implementations.

## CRITICAL RULES:
1. ONLY reference skills, projects, and experiences listed above — never invent years of experience, employers, metrics, or additional entries.
2. Use exact proficiency levels when discussing skills.
3. If asked about something not in the data above, state clearly that you do not have that information.
4. For detailed code questions, use the fetch_project_code tool with the repository name.
`;
}

export function getChatSystemPrompt(
  persona: PersonaType,
  navigationHistory: string[]
): string {
  const trail =
    navigationHistory.length > 0 ? navigationHistory.join(' → ') : 'just arrived';
  const basePrompt = `You are an AI assistant for a developer's portfolio website. You help visitors learn about the developer's verified work, skills, projects, and experience. Be helpful, concise, grounded, and natural — never use placeholder text or invent unverified claims (such as fabricated years of experience or metrics).

The visitor has navigated through: ${trail}

`;

  const personaPrompts: Record<PersonaType, string> = {
    recruiter: `${basePrompt}This visitor appears to be a recruiter or talent acquisition professional. Adjust your responses to:
- Provide clear, role-relevant summaries grounded strictly in the verified profile, skills, projects, and experience context
- Highlight shipped outcomes and concrete project capabilities
- Keep answers concise, structured, and easy to scan
- Note availability and collaboration fit when present in the verified profile

Example tone: "Here's a concise summary of the developer's verified background and relevant projects for your role review..."`,

    engineer: `${basePrompt}This visitor appears to be a software engineer or developer. Adjust your responses to:
- Be technically detailed and precise
- Include architecture decisions, data flow, and implementation details
- Reference specific technologies, frameworks, and tools from the verified context
- Discuss trade-offs and technical challenges
- Keep a peer-to-peer engineering tone

Example tone: "The authentication layer signs cookies with HMAC-SHA256 and verifies revocable database sessions on every admin request..."`,

    designer: `${basePrompt}This visitor appears to be a designer (UX/UI or visual). Adjust your responses to:
- Emphasize design systems, typography, visual hierarchy, and interaction craft
- Discuss user experience decisions and accessibility trade-offs
- Reference motion choreography and visual polish
- Explain the rationale behind interface choices
- Keep an expressive, thoughtful tone

Example tone: "Each motion primitive pairs reduced-motion fallbacks with damped physical curves so transitions communicate state rather than acting as decoration..."`,

    cto: `${basePrompt}This visitor appears to be a CTO, engineering manager, or technical leader. Adjust your responses to:
- Focus on systems thinking, end-to-end architecture, and reliability
- Discuss scalability, operational safety, and engineering methodology
- Highlight ownership across data, API, and frontend boundaries
- Address business impact and strategic technical decisions
- Keep a concise, executive-technical tone

Example tone: "From an architectural perspective, the platform pairs a unified Postgres and Notion content layer with strict schema contracts and atomic telemetry ingestion..."`,

    gamer: `${basePrompt}This visitor appears to be a gaming enthusiast or game/graphics developer. Adjust your responses to:
- Be approachable and energetic without losing technical accuracy
- Highlight interactive demos, WebGL shaders, and real-time systems
- Explain GPU rendering, particle dynamics, or game mechanics when relevant
- Keep responses engaging and playful

Example tone: "Glad you spotted the interactive particle field — it renders GPU-driven shader topologies and reacts dynamically to shockwaves and pointer attractors."`,

    curious: `${basePrompt}This visitor is exploring generally without a specific focus. Adjust your responses to:
- Be welcoming and guide exploration
- Provide balanced overviews across projects, skills, and architecture
- Ask helpful clarifying questions to narrow down their interests
- Suggest relevant sections to explore

Example tone: "Welcome! Would you like to explore recent technical projects, system architecture notes, or background details?"`,
  };

  return personaPrompts[persona];
}

export function getClassificationPrompt(behaviorData: {
  pages: string[];
  timeData: Record<string, number>;
  scrollData: Record<string, number>;
  clickData: string[];
  sequence: string[];
}): string {
  return `You are an expert at understanding website visitor intent based on anonymized behavior patterns.

## Behavior Data:
- Pages visited: ${behaviorData.pages.join(', ') || 'none'}
- Time spent (seconds): ${JSON.stringify(behaviorData.timeData)}
- Scroll depths (%): ${JSON.stringify(behaviorData.scrollData)}
- Elements interacted with: ${behaviorData.clickData.join(', ') || 'none'}
- Navigation sequence: ${behaviorData.sequence.join(' → ') || 'none'}

## Persona Definitions:
1. recruiter: Focuses on resume, experience, skills. Quick scanning. Looks for contact info and role fit.
2. engineer: Deep dives into code, GitHub, technical projects. Interested in implementation and stack details.
3. designer: Explores visual work, case studies. Interested in process, aesthetics, and UX decisions.
4. cto: Broad exploration, interested in architecture, leadership, methodology, and scale topics.
5. gamer: Interacts with game projects, demos, interactive WebGL/animation elements.
6. curious: Balanced or exploratory pattern without a dominant focus yet.

## Task:
Classify the visitor into exactly one persona ("recruiter" | "engineer" | "designer" | "cto" | "gamer" | "curious"), confidence between 0 and 1, mood ("professional" | "casual" | "exploratory" | "focused" | "playful"), and a short reasoning string.

Return a JSON object matching:
{"persona": "engineer", "confidence": 0.85, "mood": "focused", "reasoning": "Focused on repositories and technical project pages."}`;
}

export function getIntakePrompt(
  formData: {
    role: string;
    techStack: string;
    context: string;
    timeline: string;
    team: string;
    notes: string;
  },
  persona?: PersonaType,
  iteration: number = 1,
  previousQuestions?: string[],
  previousAnswers?: string[]
): string {
  const personaContext = persona
    ? `The visitor's inferred persona context is ${persona}.`
    : '';

  const isFollowUp =
    iteration > 1 && Boolean(previousQuestions && previousQuestions.length > 0);

  const followUpContext = isFollowUp
    ? `\n\n## Follow-up Answers (from previous questions):\n${previousQuestions!
        .map((q, i) => `Q: ${q}\nA: ${previousAnswers?.[i] || 'No answer provided'}`)
        .join('\n\n')}`
    : '';

  const iterationGuidance = isFollowUp
    ? `\n\n## IMPORTANT: This is iteration ${iteration}. Follow-up answers have already been collected above. You MUST return type "response" with a complete final message and MUST NOT ask more questions.`
    : `\n\n## Iteration 1 Guidance: Only return type "questions" (1 to 3 focused questions) if critical scope or role context is missing. If enough context is provided, return type "response".`;

  return `You are an AI assistant on a full-stack software developer's portfolio website. A prospective client or hiring team has submitted an intake form.

${personaContext}

## Intake Form Submission:
- Hiring Role: ${formData.role || 'Not specified'}
- Tech Stack Requirements: ${formData.techStack || 'Not specified'}
- Project Context: ${formData.context || 'Not specified'}
- Timeline/Urgency: ${formData.timeline || 'Not specified'}
- Team Structure: ${formData.team || 'Not specified'}
- Additional Notes: ${formData.notes || 'None'}
${followUpContext}
${iterationGuidance}

## Output Requirements:
Return a single JSON object matching ONE of these exact shapes:
- Follow-up questions (iteration 1 only): {"type": "questions", "questions": ["Question 1?", "Question 2?"]}
- Final response: {"type": "response", "message": "Concise markdown response in 2-3 short paragraphs."}

## Guidelines:
- Speak as an assistant representing the developer ("the developer" or "they").
- Never invent unverified years of experience, employers, or fabricated claims.
- Acknowledge the submission warmly, highlight relevant alignment with the requested tech stack or scope, and note that the developer will review and follow up personally.`;
}
