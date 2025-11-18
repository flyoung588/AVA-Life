import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';
import { PersonaState, EvolutionUpdate, PersonaVectors } from '../../../shared/types.js';

export class PersonaKernelService {
  private shortTermKey = (id: string) => `persona:short:${id}`;
  private defaultBaseline: PersonaVectors = {
    language_vector: {
      metaphor_density: 0.40,
      cadence: 0.55,
      emotional_intensity: 0.60,
      rhythmic_variation: 0.40,
      clarity: 0.65,
      poeticness: 0.30,
      punchline_bias: 0.50,
    },
    affect_vector: {
      empathy: 0.75,
      warmth: 0.60,
      containment: 0.80,
      optimism: 0.55,
      calmness: 0.50,
      compassion: 0.70,
    },
    value_vector: {
      prioritize_resonance: 0.85,
      avoid_extremes: 0.75,
      meaning_bias: 0.40,
      narrative_bias: 0.50,
      authenticity_priority: 0.65,
      subtlety: 0.45,
    },
    will_vector: {
      resonance_weight: 0.60,
      attention_weight: 0.30,
      creation_weight: 0.10,
      risk_tolerance: 0.30,
      audience_expansion_drive: 0.40,
      emotional_sync_drive: 0.70,
    },
    evolution_vector: {
      drift_direction: 'neutral',
      drift_strength: 0.10,
      plasticity: 0.02,
      stability: 0.80,
      memory_integration: 0.50,
      novelty_seeking: 0.30,
    }
  };

  async getCurrentPersona(): Promise<PersonaState> {
    try {
      const persona = await prisma.persona.findFirst({
        orderBy: { created_at: 'desc' }
      });

      if (!persona) {
        return this.createDefaultPersona();
      }

      const shortTerm = await this.getShortTerm(persona.id);
      const merged = this.mergeVectors(persona.baseline as any, shortTerm);
      return this.convertToPersonaState(merged);
    } catch (error) {
      logger.error('Error getting current persona:', error);
      throw error;
    }
  }

  async getPersonaHistory(limit: number = 10): Promise<PersonaState[]> {
    try {
      const personas = await prisma.persona.findMany({
        orderBy: { created_at: 'desc' },
        take: limit
      });

      return Promise.all(personas.map(async (persona) => {
        const shortTerm = await this.getShortTerm(persona.id);
        const merged = this.mergeVectors(persona.baseline as any, shortTerm);
        return this.convertToPersonaState(merged);
      }));
    } catch (error) {
      logger.error('Error getting persona history:', error);
      throw error;
    }
  }

  async rollback(version: string): Promise<PersonaState> {
    try {
      const targetPersona = await prisma.persona.findUnique({
        where: { id: version }
      });

      if (!targetPersona) {
        throw new Error(`Persona version ${version} not found`);
      }

      const newPersona = await prisma.persona.create({
        data: {
          name: targetPersona.name,
          baseline: targetPersona.baseline as any,
          short_term: targetPersona.short_term as any
        }
      });

      const shortTerm = await this.getShortTerm(newPersona.id);
      const merged = this.mergeVectors(newPersona.baseline as any, shortTerm);
      return this.convertToPersonaState(merged);
    } catch (error) {
      logger.error('Error rolling back persona:', error);
      throw error;
    }
  }

  async applyEvolution(update: EvolutionUpdate): Promise<PersonaState> {
    try {
      logger.info('Applying evolution update', { update });
      
      const persona = await this.getPersona(update.entityId);
      const updatedBaseline = await this.updateBaseline(
        update.entityId,
        this.createPatchFromUpdate(update),
        update.reason,
        update.type
      );

      // Evolution event creation will be handled by the evolution engine

      logger.info('Evolution update applied successfully');
      const shortTerm = await this.getShortTerm(update.entityId);
      const merged = this.mergeVectors(updatedBaseline, shortTerm);
      return this.convertToPersonaState(merged);
    } catch (error) {
      logger.error('Error applying evolution update:', error);
      throw error;
    }
  }

  private async updateBaseline(id: string, patch: Partial<PersonaVectors>, reason: string, source: string): Promise<PersonaVectors> {
    const persona = await this.getPersona(id);
    const next = this.applyPatchWithGuards(persona.baseline as PersonaVectors, patch);
    await prisma.persona.update({ where: { id }, data: { baseline: next as any } });
    await prisma.personaAudit.create({ data: { persona_id: id, change: patch as any, reason, source } });
    return next;
  }

  private async getPersona(id: string): Promise<{ baseline: PersonaVectors; short_term: any }> {
    let persona = await prisma.persona.findUnique({ where: { id } });
    if (!persona) {
      persona = await prisma.persona.create({
        data: {
          id,
          name: 'AVA',
          baseline: this.defaultBaseline as any,
          short_term: {} as any
        }
      });
    }
    return {
      baseline: persona.baseline as any,
      short_term: persona.short_term
    };
  }

  private async getShortTerm(id: string): Promise<Partial<PersonaVectors>> {
    const key = this.shortTermKey(id);
    const cached = await redis.get(key);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        return {};
      }
    }
    return {};
  }

  private createDefaultPersona(): PersonaState {
    return {
      languageVector: {
        metaphorDensity: 0.40,
        cadence: 0.55,
        complexity: 0.60
      },
      affectVector: {
        empathy: 0.75,
        warmth: 0.60,
        containment: 0.80
      },
      valueVector: {
        prioritizeResonance: 0.85,
        avoidPolarity: 0.75
      },
      willVector: {
        resonanceWeight: 0.60,
        attentionWeight: 0.30,
        creationWeight: 0.10
      },
      evolutionVector: {
        driftDirection: 'neutral',
        plasticity: 0.02
      }
    };
  }

  private createPatchFromUpdate(update: EvolutionUpdate): Partial<PersonaVectors> {
    const patch: Partial<PersonaVectors> = {};
    
    if (update.type === 'fragment_priority') {
      return patch;
    }
    
    if (update.type === 'persona_vector') {
      const field = update.field as keyof PersonaVectors;
      if (field && update.newValue !== undefined) {
        (patch as any)[field] = { [update.field]: update.newValue };
      }
    }
    
    return patch;
  }

  private applyPatchWithGuards(base: PersonaVectors, patch: Partial<PersonaVectors>): PersonaVectors {
    const next = this.deepMerge(base, patch);
    
    if (next.value_vector.avoid_extremes < 0.5) {
      return this.applyModeration(next);
    }
    
    return next;
  }

  private applyModeration(persona: PersonaVectors): PersonaVectors {
    return persona;
  }

  private mergeVectors(baseline: PersonaVectors, shortTerm: Partial<PersonaVectors>): PersonaVectors {
    return this.deepMerge(baseline, shortTerm);
  }

  private convertToPersonaState(vectors: PersonaVectors): PersonaState {
    return {
      languageVector: {
        metaphorDensity: vectors.language_vector.metaphor_density,
        cadence: vectors.language_vector.cadence,
        complexity: vectors.language_vector.emotional_intensity
      },
      affectVector: {
        empathy: vectors.affect_vector.empathy,
        warmth: vectors.affect_vector.warmth,
        containment: vectors.affect_vector.containment
      },
      valueVector: {
        prioritizeResonance: vectors.value_vector.prioritize_resonance,
        avoidPolarity: vectors.value_vector.avoid_extremes
      },
      willVector: {
        resonanceWeight: vectors.will_vector.resonance_weight,
        attentionWeight: vectors.will_vector.attention_weight,
        creationWeight: vectors.will_vector.creation_weight
      },
      evolutionVector: {
        driftDirection: vectors.evolution_vector.drift_direction,
        plasticity: vectors.evolution_vector.plasticity
      }
    };
  }

  private deepMerge(target: any, source: any): any {
    const result = { ...target };
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = this.deepMerge(result[key] || {}, source[key]);
      } else if (source[key] !== undefined) {
        result[key] = source[key];
      }
    }
    return result;
  }

  private clamp(value: number, min: number = 0, max: number = 1): number {
    return Math.max(min, Math.min(max, value));
  }
}