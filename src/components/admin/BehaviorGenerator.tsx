import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Lightbulb, Send, RefreshCw, Zap } from 'lucide-react';
import { useBehaviorData, usePublishingData } from '@/hooks/useApi';
import { useAdminStore } from '@/stores/adminStore';
import { toast } from 'sonner';

export const BehaviorGenerator: React.FC = () => {
  const { candidates, generateCandidates } = useBehaviorData();
  const { platforms, publishContent, fetchPlatforms } = usePublishingData();
  const { currentPersona } = useAdminStore();
  const [selectedPlatform, setSelectedPlatform] = React.useState('twitter');
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [selectedCandidate, setSelectedCandidate] = React.useState<any>(null);

  React.useEffect(() => {
    fetchPlatforms();
  }, [fetchPlatforms]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await generateCandidates(selectedPlatform, 3);
      toast.success('Behavior candidates generated successfully');
    } catch (error) {
      toast.error('Failed to generate candidates');
      console.error('Generation error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublish = async (candidate: any) => {
    try {
      const result = await publishContent(candidate.id, selectedPlatform);
      toast.success(`Content published successfully! ID: ${result.publishId}`);
      setSelectedCandidate(null);
    } catch (error) {
      toast.error('Failed to publish content');
      console.error('Publish error:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Lightbulb className="h-6 w-6" />
          Behavior Generator
        </h2>
      </div>

      {/* Generation Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Generate Candidates</CardTitle>
          <CardDescription>Create behavior candidates based on current persona and perception</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Platform</label>
            <select
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="w-full p-2 border rounded-md bg-background"
            >
              {platforms.map((platform) => (
                <option key={platform} value={platform}>
                  {platform.charAt(0).toUpperCase() + platform.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Current Persona</label>
            {currentPersona ? (
              <div className="p-3 bg-muted rounded-md text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div>Empathy: {(currentPersona.affectVector.empathy * 100).toFixed(0)}%</div>
                  <div>Warmth: {(currentPersona.affectVector.warmth * 100).toFixed(0)}%</div>
                  <div>Resonance: {(currentPersona.willVector.resonanceWeight * 100).toFixed(0)}%</div>
                  <div>Complexity: {(currentPersona.languageVector.complexity * 100).toFixed(0)}%</div>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground text-sm">No persona data available</div>
            )}
          </div>

          <Button onClick={handleGenerate} disabled={isGenerating || !currentPersona}>
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                Generate 3 Candidates
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Candidates */}
      {candidates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Generated Candidates</CardTitle>
            <CardDescription>Behavior candidates ready for publishing</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {candidates.map((candidate, index) => (
              <div
                key={candidate.id}
                className={`p-4 border rounded-lg ${
                  selectedCandidate?.id === candidate.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">#{index + 1}</Badge>
                    <Badge variant="secondary">{candidate.metadata?.type || 'unknown'}</Badge>
                  </div>
                  {candidate.prediction && (
                    <div className="text-sm text-muted-foreground">
                      Resonance: {(candidate.prediction.resonanceScore * 100).toFixed(1)}%
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <Textarea
                    value={candidate.content}
                    readOnly
                    className="w-full text-sm bg-background"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => setSelectedCandidate(candidate)}
                    variant={selectedCandidate?.id === candidate.id ? 'default' : 'outline'}
                  >
                    Select
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handlePublish(candidate)}
                    disabled={selectedCandidate?.id !== candidate.id}
                  >
                    <Send className="h-3 w-3 mr-1" />
                    Publish
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};