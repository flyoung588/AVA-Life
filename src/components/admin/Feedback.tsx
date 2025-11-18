import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, MessageSquare, Heart, Share, Eye } from 'lucide-react';
import { usePublishingData } from '@/hooks/useApi';
import { useAdminStore } from '@/stores/adminStore';

export const Feedback: React.FC = () => {
  const { feedbackHistory } = useAdminStore();
  const { publishedContent } = usePublishingData();
  const [selectedMetric, setSelectedMetric] = React.useState<'likes' | 'shares' | 'comments' | 'views'>('likes');

  // Calculate aggregated feedback metrics
  const aggregatedMetrics = React.useMemo(() => {
    const metrics = {
      totalLikes: 0,
      totalShares: 0,
      totalComments: 0,
      totalViews: 0,
      averageEngagement: 0,
      trendingTopics: {} as Record<string, number>,
      sentimentTrend: [] as number[]
    };

    publishedContent.forEach(content => {
      if (content.feedback) {
        metrics.totalLikes += content.feedback.likes || 0;
        metrics.totalShares += content.feedback.shares || 0;
        metrics.totalComments += content.feedback.comments || 0;
        metrics.totalViews += content.feedback.views || 0;
        
        // Extract topics from content
        const words = content.content.toLowerCase().split(/\s+/);
        words.forEach(word => {
          if (word.length > 4) {
            metrics.trendingTopics[word] = (metrics.trendingTopics[word] || 0) + 1;
          }
        });

        // Calculate sentiment trend
        if (content.feedback.sentimentScore !== undefined) {
          metrics.sentimentTrend.push(content.feedback.sentimentScore);
        }
      }
    });

    const totalInteractions = metrics.totalLikes + metrics.totalShares + metrics.totalComments;
    const totalReach = metrics.totalViews || 1;
    metrics.averageEngagement = (totalInteractions / totalReach) * 100;

    return metrics;
  }, [publishedContent]);

  const topTopics = React.useMemo(() => {
    return Object.entries(aggregatedMetrics.trendingTopics)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([topic, count]) => ({ topic, count }));
  }, [aggregatedMetrics.trendingTopics]);

  const getMetricIcon = (metric: string) => {
    switch (metric) {
      case 'likes': return <Heart className="h-4 w-4" />;
      case 'shares': return <Share className="h-4 w-4" />;
      case 'comments': return <MessageSquare className="h-4 w-4" />;
      case 'views': return <Eye className="h-4 w-4" />;
      default: return null;
    }
  };

  const getMetricValue = (metric: string) => {
    switch (metric) {
      case 'likes': return aggregatedMetrics.totalLikes;
      case 'shares': return aggregatedMetrics.totalShares;
      case 'comments': return aggregatedMetrics.totalComments;
      case 'views': return aggregatedMetrics.totalViews;
      default: return 0;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <TrendingUp className="h-6 w-6" />
          Feedback & Analytics
        </h2>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {(['likes', 'shares', 'comments', 'views'] as const).map((metric) => (
          <Card key={metric}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-medium capitalize text-muted-foreground">
                  {metric}
                </div>
                {getMetricIcon(metric)}
              </div>
              <div className="text-2xl font-bold">
                {getMetricValue(metric).toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Engagement Rate */}
      <Card>
        <CardHeader>
          <CardTitle>Engagement Rate</CardTitle>
          <CardDescription>Overall audience engagement with published content</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-3xl font-bold">
                {aggregatedMetrics.averageEngagement.toFixed(1)}%
              </div>
              <div className="text-sm text-muted-foreground">
                Average across all content
              </div>
            </div>
            <div className="flex items-center gap-2">
              {aggregatedMetrics.averageEngagement > 5 ? (
                <TrendingUp className="h-6 w-6 text-green-500" />
              ) : (
                <TrendingDown className="h-6 w-6 text-red-500" />
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Trending Topics */}
      <Card>
        <CardHeader>
          <CardTitle>Trending Topics</CardTitle>
          <CardDescription>Most frequently mentioned topics in published content</CardDescription>
        </CardHeader>
        <CardContent>
          {topTopics.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No trending topics available
            </div>
          ) : (
            <div className="space-y-3">
              {topTopics.map(({ topic, count }, index) => (
                <div key={topic} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">#{index + 1}</Badge>
                    <span className="font-medium capitalize">{topic}</span>
                  </div>
                  <Badge variant="secondary">{count} mentions</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Feedback */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Feedback</CardTitle>
          <CardDescription>Latest audience interactions and sentiment</CardDescription>
        </CardHeader>
        <CardContent>
          {feedbackHistory.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No feedback data available
            </div>
          ) : (
            <div className="space-y-4">
              {feedbackHistory.slice(0, 10).map((feedback, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{feedback.platform}</Badge>
                      <span className="text-sm text-muted-foreground">
                        {new Date(feedback.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {feedback.sentimentScore > 0.5 ? (
                        <TrendingUp className="h-4 w-4 text-green-500" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-red-500" />
                      )}
                      <Badge variant={feedback.sentimentScore > 0.5 ? 'success' : 'destructive'}>
                        {(feedback.sentimentScore * 100).toFixed(0)}%
                      </Badge>
                    </div>
                  </div>
                  
                  {feedback.comment && (
                    <div className="bg-muted rounded-md p-2 mb-2">
                      <p className="text-sm italic">"{feedback.comment}"</p>
                    </div>
                  )}

                  <div className="flex gap-4 text-sm">
                    <div className="flex items-center gap-1">
                      <Heart className="h-3 w-3" />
                      <span>{feedback.likes || 0}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Share className="h-3 w-3" />
                      <span>{feedback.shares || 0}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      <span>{feedback.comments || 0}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};