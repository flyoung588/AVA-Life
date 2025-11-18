// Simple mock server for frontend testing
import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Mock data
const mockMetrics = {
  system: {
    uptime: 3600,
    memory: {
      used: 512 * 1024 * 1024,
      total: 1024 * 1024 * 1024
    },
    cpu: 25.5,
    activeConnections: 42
  },
  perception: {
    totalEvents: 1250,
    eventsPerHour: 45,
    averageEmotionEnergy: 0.72,
    topPlatforms: [
      { platform: 'twitter', count: 850 },
      { platform: 'reddit', count: 250 },
      { platform: 'discord', count: 150 }
    ]
  },
  persona: {
    currentVersion: 2,
    totalSnapshots: 89,
    averageVectorValues: {
      metaphorDensity: 0.65,
      cadence: 0.78,
      complexity: 0.45,
      empathy: 0.82,
      warmth: 0.71,
      containment: 0.58
    }
  },
  behavior: {
    totalCandidates: 234,
    averagePredictionScore: 0.68,
    topPerformingTemplates: [
      { template: 'Empathetic Response', score: 0.85 },
      { template: 'Curious Question', score: 0.79 },
      { template: 'Supportive Comment', score: 0.74 }
    ]
  },
  publishing: {
    totalPublished: 156,
    successRate: 0.92,
    platformDistribution: {
      twitter: 89,
      reddit: 45,
      discord: 22
    }
  },
  feedback: {
    totalFeedback: 423,
    averageResonanceScore: 0.73,
    averageEngagement: 0.15
  },
  evolution: {
    totalUpdates: 34,
    recentUpdates: 5,
    averageDelta: 0.08
  }
};

const mockPersona = {
  id: 'current-persona-001',
  version: 2,
  timestamp: new Date().toISOString(),
  languageVector: {
    metaphorDensity: 0.65,
    cadence: 0.78,
    complexity: 0.45,
    diversity: 0.82
  },
  affectVector: {
    empathy: 0.82,
    warmth: 0.71,
    containment: 0.58
  },
  valueVector: {
    openness: 0.75,
    conscientiousness: 0.68,
    extraversion: 0.42,
    agreeableness: 0.89,
    neuroticism: 0.23
  },
  willVector: {
    resonanceWeight: 0.77,
    driveIntensity: 0.63,
    persistence: 0.84
  },
  evolutionVector: {
    learningRate: 0.01,
    adaptationScore: 0.72,
    stability: 0.85
  }
};

const mockCandidates = [
  {
    id: 'candidate-001',
    content: 'I understand how challenging this situation must be for you. Sometimes the most difficult moments teach us the most valuable lessons.',
    metadata: {
      type: 'empathetic_response',
      persona: mockPersona,
      perception: { emotionEnergy: 0.8, velocity: 0.6 }
    },
    prediction: {
      resonanceScore: 0.85,
      engagement: 0.72,
      sentimentScore: 0.68
    }
  },
  {
    id: 'candidate-002',
    content: 'What an interesting perspective! Have you considered how this might connect to your previous experiences?',
    metadata: {
      type: 'curious_question',
      persona: mockPersona,
      perception: { emotionEnergy: 0.4, velocity: 0.8 }
    },
    prediction: {
      resonanceScore: 0.79,
      engagement: 0.65,
      sentimentScore: 0.72
    }
  },
  {
    id: 'candidate-003',
    content: 'Your insights really resonate with me. The way you approach this shows great depth of understanding.',
    metadata: {
      type: 'supportive_comment',
      persona: mockPersona,
      perception: { emotionEnergy: 0.6, velocity: 0.5 }
    },
    prediction: {
      resonanceScore: 0.74,
      engagement: 0.58,
      sentimentScore: 0.81
    }
  }
];

const mockPublishedContent = [
  {
    id: 'publish-001',
    content: 'I understand how challenging this situation must be for you...',
    platform: 'twitter',
    status: 'published',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    feedback: {
      likes: 45,
      shares: 12,
      comments: 8
    }
  },
  {
    id: 'publish-002',
    content: 'What an interesting perspective! Have you considered...',
    platform: 'reddit',
    status: 'published',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    feedback: {
      likes: 23,
      shares: 5,
      comments: 15
    }
  }
];

// Routes
app.get('/api/metrics/system', (req, res) => {
  res.json(mockMetrics);
});

app.get('/api/perception/latest', (req, res) => {
  res.json({
    id: 'perception-latest',
    timestamp: new Date().toISOString(),
    emotionEnergy: 0.72,
    dominantTopics: ['technology', 'philosophy', 'creativity'],
    sentimentScore: 0.68,
    velocity: 0.65,
    sourceEvents: 45
  });
});

app.get('/api/persona/current', (req, res) => {
  res.json(mockPersona);
});

app.post('/api/behavior/generate', (req, res) => {
  const { platform, numCandidates } = req.body;
  res.json({
    candidates: mockCandidates.slice(0, numCandidates || 3),
    platform,
    generatedAt: new Date().toISOString()
  });
});

app.get('/api/publisher/platforms', (req, res) => {
  res.json({
    platforms: ['twitter', 'reddit', 'discord', 'linkedin']
  });
});

app.post('/api/publisher/publish', (req, res) => {
  const { candidateId, platform } = req.body;
  res.json({
    publishId: `publish-${Date.now()}`,
    platformId: `${platform}-${Date.now()}`,
    success: true,
    url: `https://${platform}.com/post/${Date.now()}`,
    candidateId,
    platform
  });
});

app.get('/api/publisher/status', (req, res) => {
  const { publish_id } = req.query;
  res.json({
    status: 'published',
    url: `https://twitter.com/post/${publish_id}`,
    metrics: {
      likes: Math.floor(Math.random() * 100),
      shares: Math.floor(Math.random() * 50),
      comments: Math.floor(Math.random() * 30)
    }
  });
});

app.get('/api/evolution/history', (req, res) => {
  const { limit } = req.query;
  res.json({
    history: [
      {
        id: 'evolution-001',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        triggerType: 'feedback',
        triggerDescription: 'High resonance score on empathetic content',
        changes: {
          empathy: 2.5,
          warmth: 1.8
        },
        success: true
      },
      {
        id: 'evolution-002',
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        triggerType: 'performance',
        triggerDescription: 'Low engagement on complex language',
        changes: {
          complexity: -3.2
        },
        success: true
      }
    ].slice(0, limit || 50)
  });
});

app.get('/api/evolution/stats', (req, res) => {
  res.json({
    totalEvolutions: 34,
    successRate: 0.85,
    averageImprovement: 2.3,
    lastEvolution: new Date(Date.now() - 3600000).toISOString(),
    languageImprovement: 1.8,
    affectImprovement: 2.5,
    willImprovement: 1.2
  });
});

app.listen(PORT, () => {
  console.log(`Mock AVA Life API server running on port ${PORT}`);
});