import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, Globe, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { usePublishingData } from '@/hooks/useApi';
import { toast } from 'sonner';

export const Publisher: React.FC = () => {
  const { publishedContent, platforms, getPublishStatus } = usePublishingData();
  const [refreshing, setRefreshing] = React.useState<string | null>(null);

  const handleRefreshStatus = async (publishId: string) => {
    setRefreshing(publishId);
    try {
      await getPublishStatus(publishId);
      toast.success('Status updated successfully');
    } catch (error) {
      toast.error('Failed to update status');
      console.error('Status refresh error:', error);
    } finally {
      setRefreshing(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'published':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <Globe className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      published: 'success',
      failed: 'destructive',
      pending: 'warning',
      default: 'secondary'
    } as const;
    
    return (
      <Badge variant={variants[status as keyof typeof variants] || 'secondary'}>
        {status}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Globe className="h-6 w-6" />
          Publisher & Content History
        </h2>
        <div className="text-sm text-muted-foreground">
          {platforms.length} platforms configured
        </div>
      </div>

      {/* Platform Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {platforms.map((platform) => (
          <Card key={platform}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium capitalize">{platform}</div>
                  <div className="text-sm text-muted-foreground">
                    {publishedContent.filter(p => p.platform === platform).length} posts
                  </div>
                </div>
                <Badge variant="outline" className="capitalize">
                  {platform}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Published Content History */}
      <Card>
        <CardHeader>
          <CardTitle>Published Content</CardTitle>
          <CardDescription>Recent content published across all platforms</CardDescription>
        </CardHeader>
        <CardContent>
          {publishedContent.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No content has been published yet
            </div>
          ) : (
            <div className="space-y-4">
              {publishedContent.map((content) => (
                <div key={content.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(content.status)}
                      <div>
                        <div className="font-medium capitalize">{content.platform}</div>
                        <div className="text-sm text-muted-foreground">
                          {new Date(content.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(content.status)}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRefreshStatus(content.id)}
                        disabled={refreshing === content.id}
                      >
                        <RefreshCw className={`h-3 w-3 ${refreshing === content.id ? 'animate-spin' : ''}`} />
                      </Button>
                    </div>
                  </div>
                  
                  <div className="bg-muted rounded-md p-3 mb-2">
                    <p className="text-sm">{content.content}</p>
                  </div>

                  {content.feedback && (
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Likes:</span>
                        <span className="font-medium">{content.feedback.likes || 0}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Shares:</span>
                        <span className="font-medium">{content.feedback.shares || 0}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Comments:</span>
                        <span className="font-medium">{content.feedback.comments || 0}</span>
                      </div>
                    </div>
                  )}

                  {content.error && (
                    <div className="mt-2 p-2 bg-destructive/10 text-destructive text-sm rounded-md">
                      Error: {content.error}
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