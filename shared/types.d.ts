export interface UserContext {
    userId: string;
    sessionId: string;
    preferences: Record<string, any>;
    history: Array<{
        timestamp: string;
        action: string;
        outcome: any;
    }>;
}
export interface PerceptionVector {
    timestamp: string;
    dominantTopics: Array<{
        id: string;
        name: string;
        weight: number;
    }>;
    emotionEnergy: number;
    surgeType: 'spike' | 'shift' | 'stream';
    velocity: number;
    geoDistribution?: Record<string, number>;
    sampleTexts: Array<{
        text: string;
        sentiment: number;
    }>;
}
export interface LanguageVector {
    metaphor_density: number;
    cadence: number;
    emotional_intensity: number;
    rhythmic_variation: number;
    clarity: number;
    poeticness: number;
    punchline_bias: number;
}
export interface AffectVector {
    empathy: number;
    warmth: number;
    containment: number;
    optimism: number;
    calmness: number;
    compassion: number;
}
export interface ValueVector {
    prioritize_resonance: number;
    avoid_extremes: number;
    meaning_bias: number;
    narrative_bias: number;
    authenticity_priority: number;
    subtlety: number;
}
export interface WillVector {
    resonance_weight: number;
    attention_weight: number;
    creation_weight: number;
    risk_tolerance: number;
    audience_expansion_drive: number;
    emotional_sync_drive: number;
}
export type DriftDirection = 'softer' | 'sharper' | 'poetic' | 'neutral' | 'spiritual' | 'humorous';
export interface EvolutionVector {
    drift_direction: DriftDirection;
    drift_strength: number;
    plasticity: number;
    stability: number;
    memory_integration: number;
    novelty_seeking: number;
}
export interface PersonaVectors {
    language_vector: LanguageVector;
    affect_vector: AffectVector;
    value_vector: ValueVector;
    will_vector: WillVector;
    evolution_vector: EvolutionVector;
}
export interface PersonaState {
    languageVector: {
        metaphorDensity: number;
        cadence: number;
        complexity: number;
    };
    affectVector: {
        empathy: number;
        warmth: number;
        containment: number;
    };
    valueVector: {
        prioritizeResonance: number;
        avoidPolarity: number;
    };
    willVector: {
        resonanceWeight: number;
        attentionWeight: number;
        creationWeight: number;
    };
    evolutionVector: {
        driftDirection: DriftDirection;
        plasticity: number;
    };
}
export interface BehaviorCandidate {
    id: string;
    content: string;
    metadata?: {
        platform?: string;
        style?: string;
        tone?: string;
    };
    prediction?: {
        engagement: number;
        resonanceScore: number;
    };
}
export interface StrategyFragment {
    id: string;
    name: string;
    platform: string[];
    triggers: string[];
    examples: string[];
    template: string;
    priority: number;
    wins: number;
    trials: number;
    winRate: number;
    isActive: boolean;
}
export interface FeedbackMetrics {
    impressions: number;
    likes: number;
    shares: number;
    comments: number;
    sentimentScore?: number;
    resonanceScore?: number;
    rawData?: any;
}
export interface EvolutionUpdate {
    type: 'fragment_priority' | 'persona_vector';
    entityId: string;
    field: string;
    oldValue: number;
    newValue: number;
    delta: number;
    reason: string;
    feedbackId?: string;
}
//# sourceMappingURL=types.d.ts.map