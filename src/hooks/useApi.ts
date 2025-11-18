import { useState, useEffect } from 'react';
import { useAdminStore } from '../stores/adminStore';

const API_BASE_URL = 'http://localhost:3001/api';

export const useApi = () => {
  const { setLoading, setError, clearError } = useAdminStore();

  const request = async (endpoint: string, options: RequestInit = {}) => {
    setLoading(true);
    clearError();

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setError(message);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  return { request };
};

export const useSystemMetrics = () => {
  const { systemMetrics, setSystemMetrics } = useAdminStore();
  const { request } = useApi();

  const fetchMetrics = async () => {
    try {
      const data = await request('/metrics/system');
      setSystemMetrics(data);
    } catch (error) {
      console.error('Failed to fetch system metrics:', error);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  return { metrics: systemMetrics, refresh: fetchMetrics };
};

export const usePerceptionData = () => {
  const { currentPerception, setCurrentPerception } = useAdminStore();
  const { request } = useApi();

  const fetchCurrentPerception = async () => {
    try {
      const data = await request('/perception/latest');
      setCurrentPerception(data);
    } catch (error) {
      console.error('Failed to fetch current perception:', error);
    }
  };

  const ingestPerception = async (data: any) => {
    return request('/perception/ingest', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  };

  return { 
    currentPerception, 
    fetchCurrentPerception, 
    ingestPerception 
  };
};

export const usePersonaData = () => {
  const { currentPersona, setCurrentPersona } = useAdminStore();
  const { request } = useApi();

  const fetchCurrentPersona = async () => {
    try {
      const data = await request('/persona/current');
      setCurrentPersona(data);
    } catch (error) {
      console.error('Failed to fetch current persona:', error);
    }
  };

  const createSnapshot = async (perceptionId?: string, userContext?: any) => {
    const params = new URLSearchParams();
    if (perceptionId) params.append('perception_id', perceptionId);
    if (userContext) params.append('user_ctx', JSON.stringify(userContext));
    
    return request(`/persona/snapshot?${params.toString()}`);
  };

  return { 
    currentPersona, 
    fetchCurrentPersona, 
    createSnapshot 
  };
};

export const useBehaviorData = () => {
  const { candidates, setCandidates } = useAdminStore();
  const { request } = useApi();

  const generateCandidates = async (platform: string, numCandidates = 3) => {
    try {
      const data = await request('/behavior/generate', {
        method: 'POST',
        body: JSON.stringify({ platform, numCandidates }),
      });
      setCandidates(data.candidates);
      return data.candidates;
    } catch (error) {
      console.error('Failed to generate candidates:', error);
      return [];
    }
  };

  const scoreCandidate = async (content: string, metadata?: any) => {
    return request('/behavior/score', {
      method: 'POST',
      body: JSON.stringify({ content, metadata }),
    });
  };

  return { candidates, generateCandidates, scoreCandidate };
};

export const usePublishingData = () => {
  const { publishedContent, setPublishedContent, platforms, setPlatforms } = useAdminStore();
  const { request } = useApi();

  const publishContent = async (candidateId: string, platform: string) => {
    return request('/publisher/publish', {
      method: 'POST',
      body: JSON.stringify({ candidateId, platform }),
    });
  };

  const getPublishStatus = async (publishId: string) => {
    return request(`/publisher/status?publish_id=${publishId}`);
  };

  const fetchPlatforms = async () => {
    try {
      const data = await request('/publisher/platforms');
      setPlatforms(data.platforms);
    } catch (error) {
      console.error('Failed to fetch platforms:', error);
    }
  };

  return { 
    publishedContent, 
    platforms, 
    publishContent, 
    getPublishStatus, 
    fetchPlatforms 
  };
};

export const useEvolutionData = () => {
  const { evolutionHistory, evolutionStats, setEvolutionHistory, setEvolutionStats } = useAdminStore();
  const { request } = useApi();

  const fetchEvolutionHistory = async (limit = 50) => {
    try {
      const data = await request(`/evolution/history?limit=${limit}`);
      setEvolutionHistory(data.history);
    } catch (error) {
      console.error('Failed to fetch evolution history:', error);
    }
  };

  const fetchEvolutionStats = async () => {
    try {
      const data = await request('/evolution/stats');
      setEvolutionStats(data);
    } catch (error) {
      console.error('Failed to fetch evolution stats:', error);
    }
  };

  return { 
    evolutionHistory, 
    evolutionStats, 
    fetchEvolutionHistory, 
    fetchEvolutionStats 
  };
};