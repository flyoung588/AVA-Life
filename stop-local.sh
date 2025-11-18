#!/bin/bash

# AVA Life Local Deployment Stop Script

echo "🛑 Stopping AVA Life local services..."

# Stop backend process
if [ -f backend.pid ]; then
    BACKEND_PID=$(cat backend.pid)
    if kill -0 $BACKEND_PID 2>/dev/null; then
        echo "Stopping backend server (PID: $BACKEND_PID)..."
        kill $BACKEND_PID
    fi
    rm -f backend.pid
fi

# Stop frontend process
if [ -f frontend.pid ]; then
    FRONTEND_PID=$(cat frontend.pid)
    if kill -0 $FRONTEND_PID 2>/dev/null; then
        echo "Stopping frontend server (PID: $FRONTEND_PID)..."
        kill $FRONTEND_PID
    fi
    rm -f frontend.pid
fi

# Stop Docker containers (if running)
if command -v docker &> /dev/null && docker info &> /dev/null; then
    echo "Stopping Docker containers..."
    docker stop ava-life-postgres-local 2>/dev/null || true
    docker stop ava-life-redis-local 2>/dev/null || true
    
    echo "Removing Docker containers..."
    docker rm ava-life-postgres-local 2>/dev/null || true
    docker rm ava-life-redis-local 2>/dev/null || true
fi

echo "✅ AVA Life local services stopped successfully!"

# Clean up any remaining Node.js processes
echo "Cleaning up remaining processes..."
pkill -f "node.*dist/server.js" 2>/dev/null || true
pkill -f "vite.*preview" 2>/dev/null || true

echo "🧹 Cleanup completed!"