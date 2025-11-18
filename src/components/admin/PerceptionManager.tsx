import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Brain, Send, RefreshCw } from 'lucide-react';
import { usePerceptionData } from '@/hooks/useApi';
import { toast } from 'sonner';

export const PerceptionManager: React.FC = () => {
  const { currentPerception, fetchCurrentPerception, ingestPerception } = usePerceptionData();
  const [platform, setPlatform] = useState('twitter');
  const [text, setText] = useState('');
  const [isIngesting, setIsIngesting] = useState(false);

  useEffect(() => {
    fetchCurrentPerception();
    const interval = setInterval(fetchCurrentPerception, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const handleIngest = async () => {
    if (!text.trim()) {
      toast.error('Please enter some text to ingest');
      return;
    }

    setIsIngesting(true);
    try {
      await ingestPerception({
        platform,
        text: text.trim(),
        timestamp: new Date().toISOString(),
        metadata: {
          source: 'manual',
          userAgent: navigator.userAgent
        }
      });
      
      toast.success('Perception data ingested successfully');
      setText('');
      fetchCurrentPerception(); // Refresh current perception
    } catch (error) {
      toast.error('Failed to ingest perception data');
      console.error('Ingest error:', error);
    } finally {
      setIsIngesting(false);
    }
  };

  const handleRefresh = () => {
    fetchCurrentPerception();
    toast.success('Perception data refreshed');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Brain className="h-6 w-6" />
          Perception Engine
        </h2>
        <Button onClick={handleRefresh} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Manual Ingestion */}
      <Card>
        <CardHeader>
          <CardTitle>Manual Data Ingestion</CardTitle>
          <CardDescription>Manually ingest perception data for testing</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="platform">Platform</Label>
            <select
              id="platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full p-2 border rounded-md bg-background"
            >
              <option value="twitter">Twitter</option>
              <option value="weibo">Weibo</option>
              <option value="mock">Mock</option>
            </select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="text">Content Text</Label>
            <Textarea
              id="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter text content to analyze..."
              rows={4}
              className="w-full"
            />
          </div>
          
          <Button onClick={handleIngest} disabled={isIngesting || !text.trim()}>
            {isIngesting ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Ingesting...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Ingest Data
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Current Perception */}
      {currentPerception && (
        <Card>
          <CardHeader>
            <CardTitle>Current Perception Vector</CardTitle>
            <CardDescription>Latest aggregated perception data</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium text-muted-foreground">Emotion Energy</div>
                <div className="text-2xl font-bold">
                  {currentPerception.emotionEnergy > 0 ? '+' : ''}{currentPerception.emotionEnergy.toFixed(1)}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground">Velocity</div>
                <div className="text-2xl font-bold">{currentPerception.velocity.toFixed(2)}</div>
              </div>
            </div>

            <div>
              <div className="text-sm font-medium text-muted-foreground mb-2">Surge Type</div>
              <Badge variant={
                currentPerception.surgeType === 'spike' ? 'destructive' :
                currentPerception.surgeType === 'shift' ? 'warning' :
                'default'
              }>
                {currentPerception.surgeType}
              </Badge>
            </div>

            <div>
              <div className="text-sm font-medium text-muted-foreground mb-2">Dominant Topics</div>
              <div className="flex flex-wrap gap-2">
                {currentPerception.dominantTopics.map((topic: any, index: number) => (
                  <Badge key={index} variant="outline">
                    {topic.name} ({(topic.weight * 100).toFixed(0)}%)
                  </Badge>
                ))}
              </div>
            </div>

            {currentPerception.sampleTexts && currentPerception.sampleTexts.length > 0 && (
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-2">Sample Texts</div>
                <div className="space-y-2">
                  {currentPerception.sampleTexts.map((sample: any, index: number) => (
                    <div key={index} className="text-sm p-3 bg-muted rounded-md">
                      <div className="mb-1">{sample.text}</div>
                      <Badge variant="secondary">Sentiment: {sample.sentiment.toFixed(2)}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-xs text-muted-foreground">
              Last updated: {new Date(currentPerception.timestamp).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};