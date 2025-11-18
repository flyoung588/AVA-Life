import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, Brain, Zap, Activity, RotateCcw } from 'lucide-react';
import { useEvolutionData } from '@/hooks/useApi';
import { useAdminStore } from '@/stores/adminStore';
import { toast } from 'sonner';

export const Evolution: React.FC = () => {
  const { evolutionHistory, evolutionStats, fetchEvolutionHistory, fetchEvolutionStats } = useEvolutionData();
  const { currentPersona } = useAdminStore();
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    fetchEvolutionHistory();
    fetchEvolutionStats();
  }, [fetchEvolutionHistory, fetchEvolutionStats]);

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      await Promise.all([
        fetchEvolutionHistory(),
        fetchEvolutionStats()
      ]);
      toast.success('Evolution data refreshed');
    } catch (error) {
      toast.error('Failed to refresh evolution data');
      console.error('Refresh error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getChangeIcon = (change: number) => {
    if (change > 0) return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (change < 0) return <TrendingUp className="h-4 w-4 text-red-500 rotate-180" />;
    return <Activity className="h-4 w-4 text-gray-500" />;
  };

  const getChangeBadge = (change: number) => {
    if (change > 0) return <Badge variant="success">+{change.toFixed(1)}%</Badge>;
    if (change < 0) return <Badge variant="destructive">{change.toFixed(1)}%</Badge>;
    return <Badge variant="secondary">0%</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Brain className="h-6 w-6" />
          Evolution Engine
        </h2>
        <Button onClick={handleRefresh} disabled={isLoading} size="sm">
          <RotateCcw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Evolution Stats */}
      {evolutionStats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Total Evolutions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{evolutionStats.totalEvolutions}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {evolutionStats.successRate.toFixed(1)}% success rate
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Average Improvement</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className="text-2xl font-bold">
                  {evolutionStats.averageImprovement.toFixed(1)}%
                </div>
                {getChangeIcon(evolutionStats.averageImprovement)}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Across all metrics
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Last Evolution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm text-muted-foreground">
                {evolutionStats.lastEvolution ? 
                  new Date(evolutionStats.lastEvolution).toLocaleDateString() : 
                  'Never'
                }
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Days since last update
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Current Persona State */}
      {currentPersona && (
        <Card>
          <CardHeader>
            <CardTitle>Current Persona Evolution</CardTitle>
            <CardDescription>Latest persona vector values and their evolution</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Language Vector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    Language Vector
                  </h4>
                  {evolutionStats?.languageImprovement && 
                    getChangeBadge(evolutionStats.languageImprovement)
                  }
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Complexity:</span>
                    <span>{(currentPersona.languageVector.complexity * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Diversity:</span>
                    <span>{(currentPersona.languageVector.diversity * 100).toFixed(1)}%</span>
                  </div>
                </div>
              </div>

              {/* Affect Vector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium flex items-center gap-2">
                    <Activity className="h-4 w-4" />
                    Affect Vector
                  </h4>
                  {evolutionStats?.affectImprovement && 
                    getChangeBadge(evolutionStats.affectImprovement)
                  }
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Empathy:</span>
                    <span>{(currentPersona.affectVector.empathy * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Warmth:</span>
                    <span>{(currentPersona.affectVector.warmth * 100).toFixed(1)}%</span>
                  </div>
                </div>
              </div>

              {/* Will Vector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Will Vector
                  </h4>
                  {evolutionStats?.willImprovement && 
                    getChangeBadge(evolutionStats.willImprovement)
                  }
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Resonance:</span>
                    <span>{(currentPersona.willVector.resonanceWeight * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Drive:</span>
                    <span>{(currentPersona.willVector.driveIntensity * 100).toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Evolution History */}
      <Card>
        <CardHeader>
          <CardTitle>Evolution History</CardTitle>
          <CardDescription>Recent persona evolution events and their impact</CardDescription>
        </CardHeader>
        <CardContent>
          {evolutionHistory.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No evolution events recorded
            </div>
          ) : (
            <div className="space-y-4">
              {evolutionHistory.slice(0, 10).map((event, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{event.triggerType}</Badge>
                      <span className="text-sm text-muted-foreground">
                        {new Date(event.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {event.success ? (
                        <Badge variant="success">Success</Badge>
                      ) : (
                        <Badge variant="destructive">Failed</Badge>
                      )}
                    </div>
                  </div>

                  <div className="text-sm mb-2">
                    <span className="text-muted-foreground">Trigger:</span> {event.triggerDescription}
                  </div>

                  {event.changes && (
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      {Object.entries(event.changes).map(([key, change]) => (
                        <div key={key} className="flex items-center justify-between">
                          <span className="text-muted-foreground capitalize">{key}:</span>
                          <div className="flex items-center gap-1">
                            {getChangeIcon(change as number)}
                            <span className="font-medium">
                              {(change as number).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {event.error && (
                    <div className="mt-2 p-2 bg-destructive/10 text-destructive text-sm rounded-md">
                      Error: {event.error}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};