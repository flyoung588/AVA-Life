import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Brain, TrendingUp, Users, MessageSquare } from 'lucide-react';
import { useSystemMetrics } from '@/hooks/useApi';
import { useAdminStore } from '@/stores/adminStore';

export const Overview: React.FC = () => {
  const { metrics } = useSystemMetrics();
  const { isConnected } = useAdminStore();

  if (!metrics) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading system metrics...</div>
      </div>
    );
  }

  const stats = [
    {
      title: 'Total Perception Events',
      value: metrics.perception.totalEvents.toLocaleString(),
      icon: Brain,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      title: 'Published Content',
      value: metrics.publishing.totalPublished.toLocaleString(),
      icon: MessageSquare,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      title: 'Average Resonance',
      value: `${(metrics.feedback.averageResonanceScore * 100).toFixed(1)}%`,
      icon: TrendingUp,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
    },
    {
      title: 'Evolution Updates',
      value: metrics.evolution.totalUpdates.toLocaleString(),
      icon: Users,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">AVA Life Engine</h1>
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-muted-foreground">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <Icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Perception Activity</CardTitle>
            <CardDescription>Events per hour and emotion energy</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>Events/Hour</span>
                  <span>{metrics.perception.eventsPerHour}</span>
                </div>
                <Progress value={Math.min(metrics.perception.eventsPerHour / 100, 100)} />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>Emotion Energy</span>
                  <span>{metrics.perception.averageEmotionEnergy.toFixed(1)}</span>
                </div>
                <Progress 
                  value={Math.abs(metrics.perception.averageEmotionEnergy)} 
                  className={metrics.perception.averageEmotionEnergy > 0 ? 'bg-green-500' : 'bg-red-500'}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Platforms</CardTitle>
            <CardDescription>Most active perception sources</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {metrics.perception.topPlatforms.map((platform, index) => (
                <div key={index} className="flex items-center justify-between">
                  <span className="text-sm font-medium">{platform.platform}</span>
                  <Badge variant="secondary">{platform.count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Publishing Success Rate */}
      <Card>
        <CardHeader>
          <CardTitle>Publishing Performance</CardTitle>
          <CardDescription>Success rate and platform distribution</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Success Rate</span>
                <span>{(metrics.publishing.successRate * 100).toFixed(1)}%</span>
              </div>
              <Progress value={metrics.publishing.successRate * 100} />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(metrics.publishing.platformDistribution as Record<string, number>).map(([platform, count]) => (
                <div key={platform} className="text-center">
                  <div className="text-2xl font-bold">{count}</div>
                  <div className="text-xs text-muted-foreground capitalize">{platform}</div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Evolution Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Evolution Activity</CardTitle>
          <CardDescription>Recent updates and learning progress</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Recent Updates (24h)</span>
                <span>{metrics.evolution.recentUpdates}</span>
              </div>
              <Progress value={Math.min(metrics.evolution.recentUpdates / 50, 100)} />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Average Change Magnitude</span>
                <span>{metrics.evolution.averageDelta.toFixed(4)}</span>
              </div>
              <Progress value={Math.min(metrics.evolution.averageDelta * 1000, 100)} />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};