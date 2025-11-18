import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';
import { llmAdapter } from './llmAdapter.js';
import { templateEngine } from './templateEngine.js';
import { outcomePredictor } from './outcomePredictor.js';
import { PersonaKernelService } from '../persona/personaKernelService.js';
import { perceptionEngine } from '../perception/perceptionEngine.js';
import { PersonaState, PerceptionVector, BehaviorCandidate, UserContext } from '../../../shared/types.js';

export interface GenerationRequest {
  personaId?: string;
  perceptionId?: string;
  userContext?: UserContext;
  platform: string;
  numCandidates?: number;
}

export class BehaviorLayer {
  private systemPrompt = `You are AVA, a creator that amplifies human emotion in a compassionate way. Follow the persona constraints and create engaging content that resonates with the audience.`;

  async generateContent(request: GenerationRequest): Promise<BehaviorCandidate[]> {
    try {
      logger.info('Generating content', { platform: request.platform, numCandidates: request.numCandidates });

      const personaState = await this.getPersonaState(request);
      const perceptionVector = await this.getPerceptionVector(request);
      
      const candidates: BehaviorCandidate[] = [];
      const numCandidates = request.numCandidates || 3;

      for (let i = 0; i < numCandidates; i++) {
        const candidate = await this.generateSingleCandidate(
          personaState,
          perceptionVector,
          request
        );
        candidates.push(candidate);
      }

      // Predict outcomes for each candidate
      const predictions = await Promise.all(
        candidates.map(candidate => 
          outcomePredictor.predictOutcome(candidate, personaState, perceptionVector)
        )
      );

      // Combine candidates with predictions
      const results = candidates.map((candidate, index) => ({
        ...candidate,
        predictedOutcome: predictions[index]
      }));

      // Sort by predicted resonance score
      results.sort((a, b) => 
        (b.predictedOutcome?.resonanceScore || 0) - (a.predictedOutcome?.resonanceScore || 0)
      );

      logger.info(`Generated ${results.length} content candidates`);
      return results;
    } catch (error) {
      logger.error('Error generating content:', error);
      throw error;
    }
  }

  private extractTags(content: string): string[] {
    // Extract hashtags and mentions
    const hashtags = content.match(/#\w+/g) || [];
    const mentions = content.match(/@\w+/g) || [];
    const keywords = content.toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 4 && !this.isStopWord(word))
      .slice(0, 3);
    
    return [...hashtags, ...mentions, ...keywords];
  }

  private isStopWord(word: string): boolean {
    const stopWords = [
      'this', 'that', 'these', 'those', 'with', 'from', 'they', 'them',
      'their', 'there', 'where', 'when', 'what', 'which', 'while', 'about'
    ];
    return stopWords.includes(word);
  }

  private async generateSingleCandidate(
    personaState: PersonaState,
    perceptionVector: PerceptionVector,
    request: GenerationRequest
  ): Promise<BehaviorCandidate> {
    try {
      // Get relevant templates first
      const templates = await templateEngine.getRelevantTemplates(
        perceptionVector,
        request.platform,
        3
      );

      // Build prompt with persona and perception constraints
      const prompt = await templateEngine.buildPrompt(
        templates,
        personaState,
        perceptionVector,
        request.platform,
        {
          maxLength: 280,
          temperature: 0.7
        }
      );

      // Generate content using LLM
      const contentResults = await llmAdapter.generateContent(prompt, {
        maxLength: 100,
        temperature: 0.7
      });

      // Use the first result
      const generatedContent = contentResults[0] || '';

      // Create candidate
      const candidate: BehaviorCandidate = {
        id: `candidate_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        content: generatedContent,
        metadata: {
          platform: request.platform,
          style: personaState.languageVector.complexity > 0.5 ? 'formal' : 'casual',
          tone: personaState.affectVector.warmth > 0.5 ? 'warm' : 'neutral',
          tags: this.extractTags(generatedContent),
          prompt: prompt,
          generationTime: Date.now()
        } as any // Cast to any to allow additional properties
      };

      return candidate;
    } catch (error) {
      logger.error('Error generating single candidate:', error);
      throw error;
    }
  }

  private async getPersonaState(request: GenerationRequest): Promise<PersonaState> {
    const personaService = new PersonaKernelService();
    return personaService.getCurrentPersona();
  }

  async generateCandidates(request: GenerationRequest): Promise<BehaviorCandidate[]> {
    return this.generateContent(request);
  }

  async scoreCandidate(candidate: BehaviorCandidate): Promise<{ score: number; factors: string[] }> {
    try {
      const personaState = await this.getPersonaState({ platform: candidate.metadata?.platform || 'default' });
      const perceptionVector = await this.getLatestPerceptionVector();
      
      const prediction = await outcomePredictor.predictOutcome(candidate, personaState, perceptionVector);
      
      return {
        score: prediction.resonanceScore || 0,
        factors: [
          `Resonance: ${prediction.resonanceScore}`,
          `Engagement: ${prediction.engagement}`,
          `Virality: ${prediction.resonanceScore}`
        ]
      };
    } catch (error) {
      logger.error('Error scoring candidate:', error);
      return { score: 0, factors: ['Error in scoring'] };
    }
  }

  applySafetyFilters(content: string): { safe: boolean; issues: string[] } {
    const issues: string[] = [];
    
    // Basic safety checks
    const unsafePatterns = [
      /\b(violence|hate|harassment|discrimination)\b/gi,
      /\b(scam|fraud|misleading)\b/gi,
      /\b(personal.*information|private.*data)\b/gi
    ];
    
    unsafePatterns.forEach(pattern => {
      if (pattern.test(content)) {
        issues.push(`Potentially unsafe content detected: ${pattern.source}`);
      }
    });
    
    return {
      safe: issues.length === 0,
      issues
    };
  }

  private async getLatestPerceptionVector(): Promise<PerceptionVector> {
    return await perceptionEngine.getLatestPerceptionVector() || {
      timestamp: new Date().toISOString(),
      dominantTopics: [],
      emotionEnergy: 0,
      surgeType: 'stream',
      velocity: 0.5,
      geoDistribution: {},
      sampleTexts: []
    };
  }

  private async getPerceptionVector(request: GenerationRequest): Promise<PerceptionVector> {
    let perception: PerceptionVector | null;
    
    if (request.perceptionId) {
      perception = await perceptionEngine.getPerceptionById(request.perceptionId);
    } else {
      perception = await perceptionEngine.getLatestPerceptionVector();
    }
    
    // Return a default perception vector if none found
    if (!perception) {
      return {
        timestamp: new Date().toISOString(),
        dominantTopics: [],
        emotionEnergy: 0,
        surgeType: 'stream',
        velocity: 0.5,
        geoDistribution: {},
        sampleTexts: []
      };
    }
    
    return perception;
  }
}

export const behaviorLayer = new BehaviorLayer();