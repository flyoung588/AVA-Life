import { prisma } from '../../config/database.js';
import { logger } from '../../utils/logger.js';
import { BehaviorCandidate } from '../../../shared/types.js';

export class OutcomePredictor {
  private model: any;
  private features: string[] = [
    'persona_empathy',
    'persona_warmth',
    'persona_resonance_weight',
    'perception_emotion_energy',
    'perception_velocity',
    'content_length',
    'sentiment_score',
    'has_hashtag',
    'has_mention',
    'word_count'
  ];

  constructor() {
    this.initializeModel();
  }

  /**
   * Initialize simple prediction model
   */
  private initializeModel(): void {
    // Simple heuristic-based model for MVP
    // In production, this would be a trained ML model
    this.model = {
      weights: {
        persona_empathy: 0.15,
        persona_warmth: 0.12,
        persona_resonance_weight: 0.18,
        perception_emotion_energy: 0.20,
        perception_velocity: 0.10,
        content_length: -0.05,
        sentiment_score: 0.08,
        has_hashtag: 0.05,
        has_mention: 0.03,
        word_count: 0.04
      },
      bias: 0.5
    };
  }

  /**
   * Predict outcome for a candidate with persona state and perception vector
   */
  async predictOutcome(
    candidate: BehaviorCandidate,
    personaState: any,
    perceptionVector: any
  ): Promise<{
    engagement: number;
    resonanceScore: number;
  }> {
    try {
      // Use existing predict method but incorporate persona and perception data
      const basePrediction = await this.predict(candidate);
      
      // Adjust based on persona state and perception
      const personaAdjustment = (personaState?.empathy || 0.5) * 0.2;
      const perceptionAdjustment = (perceptionVector?.energy || 0.5) * 0.1;
      
      return {
        engagement: Math.max(0, Math.min(1, basePrediction.engagement + personaAdjustment + perceptionAdjustment)),
        resonanceScore: Math.max(0, Math.min(1, basePrediction.resonanceScore + personaAdjustment * 0.8))
      };
    } catch (error) {
      logger.error('Error predicting outcome:', error);
      return {
        engagement: 0.5,
        resonanceScore: 0.5
      };
    }
  }

  /**
   * Predict engagement and resonance scores for a candidate
   */
  async predict(candidate: BehaviorCandidate): Promise<{
    engagement: number;
    resonanceScore: number;
  }> {
    try {
      const features = this.extractFeatures(candidate);
      const prediction = this.predictWithModel(features);

      logger.debug(`Prediction for candidate: engagement=${prediction.engagement}, resonance=${prediction.resonanceScore}`);

      return prediction;
    } catch (error) {
      logger.error('Error predicting outcome:', error);
      return {
        engagement: 0.5,
        resonanceScore: 0.5
      };
    }
  }

  /**
   * Update model with feedback (simple reinforcement learning)
   */
  async updateWithFeedback(
    candidateId: string,
    actualEngagement: number,
    actualResonance: number
  ): Promise<void> {
    try {
      // Get candidate data
      const candidate = await prisma.behaviorCandidate.findUnique({
        where: { id: candidateId }
      });

      if (!candidate || !candidate.prediction) {
        return;
      }

      const predicted = candidate.prediction as any;
      const engagementError = actualEngagement - predicted.engagement;
      const resonanceError = actualResonance - predicted.resonanceScore;

      // Simple weight adjustment (learning rate = 0.01)
      const learningRate = 0.01;
      
      Object.keys(this.model.weights).forEach(key => {
        this.model.weights[key] += learningRate * (engagementError + resonanceError) * 0.1;
        // Keep weights in reasonable range
        this.model.weights[key] = Math.max(-1, Math.min(1, this.model.weights[key]));
      });

      logger.debug(`Model updated with feedback: engagement_error=${engagementError}, resonance_error=${resonanceError}`);
    } catch (error) {
      logger.error('Error updating model with feedback:', error);
    }
  }

  private extractFeatures(candidate: BehaviorCandidate): Record<string, number> {
    const content = candidate.content;
    const metadata = candidate.metadata || {};
    
    return {
      persona_empathy: 0.5,
      persona_warmth: 0.5,
      persona_resonance_weight: 0.5,
      perception_emotion_energy: 0,
      perception_velocity: 0.5,
      content_length: content.length / 280, // Normalize to tweet length
      sentiment_score: this.calculateSentimentScore(content),
      has_hashtag: content.includes('#') ? 1 : 0,
      has_mention: content.includes('@') ? 1 : 0,
      word_count: content.split(/\s+/).length / 50 // Normalize
    };
  }

  private predictWithModel(features: Record<string, number>): {
    engagement: number;
    resonanceScore: number;
  } {
    let score = this.model.bias;
    
    Object.keys(features).forEach(key => {
      if (this.model.weights[key] !== undefined) {
        score += this.model.weights[key] * features[key];
      }
    });

    // Convert to probabilities
    const engagement = this.sigmoid(score);
    const resonanceScore = this.sigmoid(score * 0.8 + 0.1); // Slightly different for resonance

    return {
      engagement: Math.max(0, Math.min(1, engagement)),
      resonanceScore: Math.max(0, Math.min(1, resonanceScore))
    };
  }

  private calculateSentimentScore(text: string): number {
    // Simple sentiment analysis
    const positiveWords = ['good', 'great', 'amazing', 'wonderful', 'excellent', 'love', 'best', 'happy', 'joy'];
    const negativeWords = ['bad', 'terrible', 'awful', 'horrible', 'worst', 'hate', 'sad', 'angry', 'disappointed'];
    
    const words = text.toLowerCase().split(/\s+/);
    let positiveCount = 0;
    let negativeCount = 0;
    
    words.forEach(word => {
      if (positiveWords.some(pw => word.includes(pw))) positiveCount++;
      if (negativeWords.some(nw => word.includes(nw))) negativeCount++;
    });
    
    const totalSentimentWords = positiveCount + negativeCount;
    if (totalSentimentWords === 0) return 0.5;
    
    return positiveCount / totalSentimentWords;
  }

  private sigmoid(x: number): number {
    return 1 / (1 + Math.exp(-x));
  }
}

export const outcomePredictor = new OutcomePredictor();