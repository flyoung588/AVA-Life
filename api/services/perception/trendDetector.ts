import { mean, standardDeviation } from 'simple-statistics';
import { logger } from '../../utils/logger.js';

export interface TrendData {
  timestamp: number;
  value: number;
  topic?: string;
}

export interface SpikeDetection {
  isSpike: boolean;
  zScore: number;
  threshold: number;
  window: TrendData[];
}

export interface ShiftDetection {
  isShift: boolean;
  cosineChange: number;
  threshold: number;
  direction: string;
}

export class TrendDetector {
  private spikeThreshold: number = 3.0;
  private shiftThreshold: number = 0.3;
  private windowSize: number = 60; // minutes

  constructor(options?: {
    spikeThreshold?: number;
    shiftThreshold?: number;
    windowSize?: number;
  }) {
    if (options) {
      this.spikeThreshold = options.spikeThreshold || this.spikeThreshold;
      this.shiftThreshold = options.shiftThreshold || this.shiftThreshold;
      this.windowSize = options.windowSize || this.windowSize;
    }
  }

  /**
   * Detect spikes in time series data using z-score method
   */
  detectSpike(data: TrendData[], topic?: string): SpikeDetection {
    const window = this.getTimeWindow(data, this.windowSize);
    const values = window.map(d => d.value);
    
    if (values.length < 10) {
      return {
        isSpike: false,
        zScore: 0,
        threshold: this.spikeThreshold,
        window
      };
    }

    const meanValue = mean(values);
    const stdDev = standardDeviation(values);
    
    if (stdDev === 0) {
      return {
        isSpike: false,
        zScore: 0,
        threshold: this.spikeThreshold,
        window
      };
    }

    const currentValue = data[data.length - 1]?.value || 0;
    const zScore = Math.abs((currentValue - meanValue) / stdDev);
    
    const isSpike = zScore > this.spikeThreshold;

    logger.debug(`Spike detection for ${topic || 'general'}: zScore=${zScore.toFixed(2)}, isSpike=${isSpike}`);

    return {
      isSpike,
      zScore,
      threshold: this.spikeThreshold,
      window
    };
  }

  /**
   * Detect shifts in topic distribution or sentiment patterns
   */
  detectShift(currentVector: number[], historicalVector: number[]): ShiftDetection {
    if (currentVector.length !== historicalVector.length) {
      logger.warn('Vector dimensions do not match for shift detection');
      return {
        isShift: false,
        cosineChange: 0,
        threshold: this.shiftThreshold,
        direction: 'unknown'
      };
    }

    const cosineSimilarity = this.calculateCosineSimilarity(currentVector, historicalVector);
    const cosineChange = 1 - cosineSimilarity;
    
    const isShift = cosineChange > this.shiftThreshold;
    const direction = this.determineShiftDirection(currentVector, historicalVector);

    logger.debug(`Shift detection: cosineChange=${cosineChange.toFixed(3)}, isShift=${isShift}, direction=${direction}`);

    return {
      isShift,
      cosineChange,
      threshold: this.shiftThreshold,
      direction
    };
  }

  /**
   * Detect streams - long-term trending topics
   */
  detectStream(data: TrendData[], minDuration: number = 360): boolean {
    const streamWindow = this.getTimeWindow(data, minDuration);
    
    if (streamWindow.length < 20) {
      return false;
    }

    // Calculate trend slope
    const values = streamWindow.map(d => d.value);
    const timestamps = streamWindow.map(d => d.timestamp);
    
    const slope = this.calculateLinearRegressionSlope(timestamps, values);
    const avgValue = mean(values);
    
    // Consider it a stream if there's a consistent trend
    const minSlope = 0.01;
    const minValue = 0.1;
    
    return Math.abs(slope) > minSlope && avgValue > minValue;
  }

  private getTimeWindow(data: TrendData[], windowMinutes: number): TrendData[] {
    const now = Date.now();
    const windowStart = now - (windowMinutes * 60 * 1000);
    
    return data.filter(d => d.timestamp >= windowStart);
  }

  private calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  private determineShiftDirection(current: number[], historical: number[]): string {
    const avgCurrent = mean(current);
    const avgHistorical = mean(historical);
    
    if (avgCurrent > avgHistorical * 1.1) {
      return 'positive';
    } else if (avgCurrent < avgHistorical * 0.9) {
      return 'negative';
    } else {
      return 'neutral';
    }
  }

  private calculateLinearRegressionSlope(x: number[], y: number[]): number {
    const n = x.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);
    
    return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  }
}