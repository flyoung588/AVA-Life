import { prisma } from '../../config/database.js';
import { logger } from '../../utils/logger.js';
import { StrategyFragment, BehaviorCandidate } from '../../../shared/types.js';
import { PersonaState } from '../../../shared/types.js';

export class TemplateEngine {
  private templates: Map<string, StrategyFragment> = new Map();

  constructor() {
    this.loadTemplates();
  }

  /**
   * Load strategy fragments from database
   */
  private async loadTemplates(): Promise<void> {
    try {
      const fragments = await prisma.strategyFragment.findMany({
        where: { isActive: true },
        orderBy: { priority: 'desc' }
      });

      this.templates.clear();
      fragments.forEach((fragment: any) => {
        this.templates.set(fragment.id, {
          id: fragment.id,
          name: fragment.name,
          platform: fragment.platform,
          triggers: fragment.triggers,
          examples: fragment.examples,
          template: fragment.template,
          priority: fragment.priority,
          wins: fragment.wins,
          trials: fragment.trials,
          winRate: fragment.winRate,
          isActive: fragment.isActive,
        });
      });

      logger.info(`Loaded ${this.templates.size} strategy fragments`);
    } catch (error) {
      logger.error('Error loading templates:', error);
    }
  }

  /**
   * Build prompt for content generation
   */
  async buildPrompt(
    templates: StrategyFragment[],
    persona: PersonaState,
    perception: any,
    platform: string,
    options?: {
      maxLength?: number;
      temperature?: number;
      topP?: number;
      numReturnSequences?: number;
    }
  ): Promise<string> {
    // Build context from templates and persona
    const context = templates.map(t => this.applyTemplate(t, persona, perception)).join('\n');
    
    // Create structured prompt
    const prompt = `You are an AI assistant with the following characteristics:

Personality Profile:
- Empathy: ${persona.affectVector.empathy}
- Warmth: ${persona.affectVector.warmth}
- Resonance Weight: ${persona.valueVector.prioritizeResonance}

Communication Style:
- Metaphor Density: ${persona.languageVector.metaphorDensity}
- Complexity: ${persona.languageVector.complexity}
- Cadence: ${persona.languageVector.cadence}

Current Context:
${JSON.stringify(perception, null, 2)}

Available Templates:
${context}

Platform: ${platform}

Generate content that:
1. Matches the persona characteristics above
2. Resonates with the current context
3. Uses appropriate templates
4. Follows platform conventions
5. Maximizes engagement and resonance

${options?.maxLength ? `Maximum length: ${options.maxLength} characters` : ''}
`;

    return prompt;
  }

  /**
   * Get relevant templates for given context
   */
  async getRelevantTemplates(
    perception: any,
    platform: string,
    limit: number = 5
  ): Promise<StrategyFragment[]> {
    await this.loadTemplates(); // Refresh from database

    const relevant = Array.from(this.templates.values())
      .filter(template => 
        template.platform.includes(platform) &&
        this.matchesTriggers(template, perception)
      )
      .sort((a, b) => b.priority - a.priority)
      .slice(0, limit);

    return relevant;
  }

  /**
   * Apply template to generate content
   */
  applyTemplate(
    template: StrategyFragment,
    persona: PersonaState,
    perception: any,
    userContext?: any
  ): string {
    let content = template.template;

    // Replace placeholders
    content = content.replace(/\{\{persona\.([^}]+)\}\}/g, (match, path) => {
      return this.getNestedValue(persona, path) || match;
    });

    content = content.replace(/\{\{perception\.([^}]+)\}\}/g, (match, path) => {
      return this.getNestedValue(perception, path) || match;
    });

    // Apply persona constraints
    content = this.applyPersonaConstraints(content, persona);

    return content;
  }

  /**
   * Create new strategy fragment
   */
  async createTemplate(data: {
    name: string;
    platform: string[];
    triggers: string[];
    examples: string[];
    template: string;
  }): Promise<StrategyFragment> {
    const fragment = await prisma.strategyFragment.create({
      data: {
        name: data.name,
        platform: data.platform,
        triggers: data.triggers,
        examples: data.examples,
        template: data.template,
        priority: 0.5,
      }
    });

    await this.loadTemplates(); // Refresh cache

    return {
      id: fragment.id,
      name: fragment.name,
      platform: fragment.platform,
      triggers: fragment.triggers,
      examples: fragment.examples,
      template: fragment.template,
      priority: fragment.priority,
      wins: fragment.wins,
      trials: fragment.trials,
      winRate: fragment.winRate,
      isActive: fragment.isActive,
    };
  }

  /**
   * Update template performance metrics
   */
  async updateTemplatePerformance(
    templateId: string,
    success: boolean
  ): Promise<void> {
    const template = this.templates.get(templateId);
    if (!template) return;

    template.trials += 1;
    if (success) {
      template.wins += 1;
    }
    template.winRate = template.wins / template.trials;

    // Update in database
    await prisma.strategyFragment.update({
      where: { id: templateId },
      data: {
        wins: template.wins,
        trials: template.trials,
        winRate: template.winRate,
      }
    });
  }

  private matchesTriggers(template: StrategyFragment, perception: any): boolean {
    if (template.triggers.length === 0) return true;

    const text = JSON.stringify(perception).toLowerCase();
    return template.triggers.some(trigger => 
      text.includes(trigger.toLowerCase())
    );
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private applyPersonaConstraints(content: string, persona: PersonaState): string {
    // Apply metaphor density
    if (persona.languageVector.metaphorDensity < 0.3) {
      content = content.replace(/\b(metaphor|like|as if|symbolizes)\b/gi, '');
    }

    // Apply complexity
    if (persona.languageVector.complexity < 0.4) {
      // Simplify complex words
      content = content.replace(/\b(utilize|implement|facilitate)\b/gi, (match) => {
        const simpleWords: Record<string, string> = {
          'utilize': 'use',
          'implement': 'do',
          'facilitate': 'help'
        };
        return simpleWords[match.toLowerCase()] || match;
      });
    }

    // Apply cadence
    if (persona.languageVector.cadence > 0.7) {
      // Add rhythm and flow
      content = content.replace(/\./g, '... ');
    }

    return content.trim();
  }
}

export const templateEngine = new TemplateEngine();
