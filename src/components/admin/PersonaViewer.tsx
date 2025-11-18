import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { User, Heart, Brain, Zap } from 'lucide-react';
import { usePersonaData } from '@/hooks/useApi';

export const PersonaViewer: React.FC = () => {
  const { currentPersona, fetchCurrentPersona } = usePersonaData();

  React.useEffect(() => {
    fetchCurrentPersona();
    const interval = setInterval(fetchCurrentPersona, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  if (!currentPersona) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading persona data...</div>
      </div>
    );
  }

  const vectors = [
    {
      name: 'Language Vector',
      icon: Brain,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      values: [
        { name: 'Metaphor Density', value: currentPersona.languageVector.metaphorDensity },
        { name: 'Cadence', value: currentPersona.languageVector.cadence },
        { name: 'Complexity', value: currentPersona.languageVector.complexity },
      ],
    },
    {
      name: 'Affect Vector',
      icon: Heart,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
      values: [
        { name: 'Empathy', value: currentPersona.affectVector.empathy },
        { name: 'Warmth', value: currentPersona.affectVector.warmth },
        { name: 'Containment', value: currentPersona.affectVector.containment },
      ],
    },
    {
      name: 'Will Vector',
      icon: Zap,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100',
      values: [
        { name: 'Resonance Weight', value: currentPersona.willVector.resonanceWeight },
        { name: 'Attention Weight', value: currentPersona.willVector.attentionWeight },
        { name: 'Creation Weight', value: currentPersona.willVector.creationWeight },
      ],
    },
    {
      name: 'Evolution Vector',
      icon: User,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
      values: [
        { name: 'Plasticity', value: currentPersona.evolutionVector.plasticity },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <User className="h-6 w-6" />
          Current Persona State
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {vectors.map((vector, index) => (
          <Card key={index}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <div className={`p-2 rounded-lg ${vector.bgColor}`}>
                    <vector.icon className={`h-4 w-4 ${vector.color}`} />
                  </div>
                  {vector.name}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {vector.values.map((value, valueIndex) => (
                <div key={valueIndex}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{value.name}</span>
                    <span>{(value.value * 100).toFixed(1)}%</span>
                  </div>
                  <Progress value={value.value * 100} />
                </div>
              ))}
              {vector.name === 'Evolution Vector' && (
                <div className="mt-4">
                  <div className="text-sm font-medium text-muted-foreground">Drift Direction</div>
                  <Badge variant="outline" className="mt-1">
                    {currentPersona.evolutionVector.driftDirection}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Value Vector */}
      <Card>
        <CardHeader>
          <CardTitle>Value Vector</CardTitle>
          <CardDescription>Core values and preferences</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span>Prioritize Resonance</span>
              <span>{(currentPersona.valueVector.prioritizeResonance * 100).toFixed(1)}%</span>
            </div>
            <Progress value={currentPersona.valueVector.prioritizeResonance * 100} />
          </div>
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span>Avoid Polarity</span>
              <span>{(currentPersona.valueVector.avoidPolarity * 100).toFixed(1)}%</span>
            </div>
            <Progress value={currentPersona.valueVector.avoidPolarity * 100} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};