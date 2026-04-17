#!/bin/bash

echo "🛑 Stopping Buildlish Docker Environment..."

# Stop all containers
docker-compose down

echo "✅ All services stopped."