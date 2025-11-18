import { create } from 'zustand';

interface AdminState {
  // System status
  isConnected: boolean;
  systemMetrics: any | null;
  
  // Perception data
  perceptionVectors: any[];
  currentPerception: any | null;
  
  // Persona data
  currentPersona: any | null;
  personaHistory: any[];
  
  // Behavior data
  candidates: any[];
  templates: any[];
  
  // Publishing data
  publishedContent: any[];
  platforms: string[];
  
  // Feedback data
  feedbackHistory: any[];
  
  // Evolution data
  evolutionHistory: any[];
  evolutionStats: any | null;
  
  // UI state
  selectedTab: string;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  setConnectionStatus: (connected: boolean) => void;
  setSystemMetrics: (metrics: any) => void;
  setPerceptionVectors: (vectors: any[]) => void;
  setCurrentPerception: (perception: any) => void;
  setCurrentPersona: (persona: any) => void;
  setPersonaHistory: (history: any[]) => void;
  setCandidates: (candidates: any[]) => void;
  setTemplates: (templates: any[]) => void;
  setPublishedContent: (content: any[]) => void;
  setPlatforms: (platforms: string[]) => void;
  setFeedbackHistory: (history: any[]) => void;
  setEvolutionHistory: (history: any[]) => void;
  setEvolutionStats: (stats: any) => void;
  setSelectedTab: (tab: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  // Initial state
  isConnected: false,
  systemMetrics: null,
  perceptionVectors: [],
  currentPerception: null,
  currentPersona: null,
  personaHistory: [],
  candidates: [],
  templates: [],
  publishedContent: [],
  platforms: [],
  feedbackHistory: [],
  evolutionHistory: [],
  evolutionStats: null,
  selectedTab: 'overview',
  isLoading: false,
  error: null,

  // Actions
  setConnectionStatus: (connected) => set({ isConnected: connected }),
  setSystemMetrics: (metrics) => set({ systemMetrics: metrics }),
  setPerceptionVectors: (vectors) => set({ perceptionVectors: vectors }),
  setCurrentPerception: (perception) => set({ currentPerception: perception }),
  setCurrentPersona: (persona) => set({ currentPersona: persona }),
  setPersonaHistory: (history) => set({ personaHistory: history }),
  setCandidates: (candidates) => set({ candidates: candidates }),
  setTemplates: (templates) => set({ templates: templates }),
  setPublishedContent: (content) => set({ publishedContent: content }),
  setPlatforms: (platforms) => set({ platforms: platforms }),
  setFeedbackHistory: (history) => set({ feedbackHistory: history }),
  setEvolutionHistory: (history) => set({ evolutionHistory: history }),
  setEvolutionStats: (stats) => set({ evolutionStats: stats }),
  setSelectedTab: (tab) => set({ selectedTab: tab }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error: error }),
  clearError: () => set({ error: null }),
}));