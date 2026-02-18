#!/bin/bash

echo "🛑 Stopping Tedred ERP Docker Environment..."

# Stop all containers
docker-compose down

echo "✅ All services stopped."