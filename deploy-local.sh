#!/bin/bash

# AVA Life Local Production Deployment Script
set -e

echo "🚀 Starting AVA Life local production deployment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if pnpm is installed
if ! command -v pnpm &> /dev/null; then
    echo "📦 Installing pnpm..."
    npm install -g pnpm
fi

# Install dependencies
echo "📦 Installing dependencies..."
pnpm install

# Build backend
echo "🔨 Building backend..."
pnpm run build:clean

# Build frontend
echo "🔨 Building frontend..."
pnpm run build:frontend

# Setup environment
echo "⚙️ Setting up environment..."
cp .env.production .env.local 2>/dev/null || echo "Using existing environment configuration"

# Start PostgreSQL and Redis (if available)
echo "🗄️ Starting database services..."
if command -v docker &> /dev/null && docker info &> /dev/null; then
    echo "Starting PostgreSQL and Redis with Docker..."
    docker run -d --name ava-life-postgres-local \
        -e POSTGRES_DB=ava_life_db \
        -e POSTGRES_USER=ava_user \
        -e POSTGRES_PASSWORD=ava_password \
        -p 5432:5432 \
        postgres:15-alpine || echo "PostgreSQL might already be running"
    
    docker run -d --name ava-life-redis-local \
        -p 6379:6379 \
        redis:7-alpine || echo "Redis might already be running"
    
    sleep 10
else
    echo "⚠️ Docker not available. Please ensure PostgreSQL and Redis are running manually."
    echo "   PostgreSQL: localhost:5432 (db: ava_life_db, user: ava_user, pass: ava_password)"
    echo "   Redis: localhost:6379"
fi

# Start backend server
echo "🚀 Starting backend server..."
cd api && NODE_ENV=production node dist/serverClean.js &
BACKEND_PID=$!

# Wait for backend to start
sleep 5

# Start frontend server
echo "🚀 Starting frontend server..."
cd .. && pnpm run preview &
FRONTEND_PID=$!

# Create PID file for easy management
echo "$BACKEND_PID" > backend.pid
echo "$FRONTEND_PID" > frontend.pid

echo ""
echo "🎉 AVA Life local deployment completed!"
echo ""
echo "📋 Service URLs:"
echo "   Frontend: http://localhost:4173"
echo "   Backend API: http://localhost:3001/api"
echo "   PostgreSQL: localhost:5432"
echo "   Redis: localhost:6379"
echo ""
echo "🔧 Management commands:"
echo "   View processes: ps aux | grep -E '(node|vite)'"
echo "   Stop services: pkill -F backend.pid && pkill -F frontend.pid"
echo "   View logs: tail -f logs/*.log"
echo ""
echo "⚠️ To stop the services, run: ./stop-local.sh"

# Keep script running to maintain processes
wait