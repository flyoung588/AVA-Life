import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Settings, Brain, Zap, Globe, TrendingUp, Activity } from 'lucide-react';
import { Overview } from '@/components/admin/Overview';
import { PerceptionManager } from '@/components/admin/PerceptionManager';
import { PersonaViewer } from '@/components/admin/PersonaViewer';
import { BehaviorGenerator } from '@/components/admin/BehaviorGenerator';
import { Publisher } from '@/components/admin/Publisher';
import { Feedback } from '@/components/admin/Feedback';
import { Evolution } from '@/components/admin/Evolution';

export default function AdminPanel() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">AVA Life Admin Panel</h1>
          <p className="text-muted-foreground">
            Monitor and manage the AVA Life system's perception, persona, behavior, and evolution
          </p>
        </div>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid grid-cols-7 gap-2">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="perception" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Perception
            </TabsTrigger>
            <TabsTrigger value="persona" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Persona
            </TabsTrigger>
            <TabsTrigger value="behavior" className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Behavior
            </TabsTrigger>
            <TabsTrigger value="publisher" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Publisher
            </TabsTrigger>
            <TabsTrigger value="feedback" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Feedback
            </TabsTrigger>
            <TabsTrigger value="evolution" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Evolution
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Overview />
          </TabsContent>

          <TabsContent value="perception">
            <PerceptionManager />
          </TabsContent>

          <TabsContent value="persona">
            <PersonaViewer />
          </TabsContent>

          <TabsContent value="behavior">
            <BehaviorGenerator />
          </TabsContent>

          <TabsContent value="publisher">
            <Publisher />
          </TabsContent>

          <TabsContent value="feedback">
            <Feedback />
          </TabsContent>

          <TabsContent value="evolution">
            <Evolution />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}