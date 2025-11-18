#!/bin/bash
# Force recompile all TypeScript files
echo "Force recompiling TypeScript files..."

# Clear all caches
rm -rf api/dist
rm -rf node_modules/.cache
rm -rf .tsbuildinfo 2>/dev/null || true

# Kill any running TypeScript processes
pkill -f tsc || true

# Wait a moment for processes to die
sleep 2

# Force recompile with fresh cache
echo "Running TypeScript compilation..."
npx tsc -p api/tsconfig.json --incremental false

if [ $? -eq 0 ]; then
    echo "✅ TypeScript compilation successful!"
else
    echo "❌ TypeScript compilation failed"
    exit 1
fi