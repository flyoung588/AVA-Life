import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Brain, Zap, Globe, Activity } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <div className="bg-blue-500 rounded-full p-4">
              <Brain className="h-12 w-12 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            AVA Life System
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            An autonomous AI system with perception, persona, behavior, and evolution capabilities
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center mb-4">
              <Activity className="h-8 w-8 text-blue-500 mr-3" />
              <h2 className="text-xl font-semibold">System Overview</h2>
            </div>
            <p className="text-gray-600 mb-4">
              Experience the complete Life Loop architecture with real-time perception processing, 
              dynamic persona evolution, and intelligent behavior generation.
            </p>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• Five-vector persona representation</li>
              <li>• Real-time perception aggregation</li>
              <li>• Adaptive behavior generation</li>
              <li>• Continuous evolution engine</li>
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center mb-4">
              <Zap className="h-8 w-8 text-green-500 mr-3" />
              <h2 className="text-xl font-semibold">Admin Panel</h2>
            </div>
            <p className="text-gray-600 mb-4">
              Monitor system health, manage perception data, view persona states, 
              generate behaviors, and track evolution progress through our comprehensive admin interface.
            </p>
            <Link to="/admin">
              <Button className="w-full">
                <Globe className="h-4 w-4 mr-2" />
                Access Admin Panel
              </Button>
            </Link>
          </div>
        </div>

        <div className="text-center">
          <div className="text-sm text-gray-500">
            Built with React + TypeScript + FastAPI + PostgreSQL + Redis
          </div>
        </div>
      </div>
    </div>
  );
}