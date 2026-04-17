#!/bin/bash

echo "🚀 Starting Buildlish Docker Environment..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from .env.example..."
    cp .env.example .env
fi

# Stop any existing containers
echo "🔄 Stopping existing containers..."
docker-compose down

# Build and start services
echo "🏗️  Building Docker images..."
docker-compose build

echo "🚀 Starting services..."
docker-compose up -d

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check service health
echo "🔍 Checking service status..."
docker-compose ps

# Create MinIO bucket if needed
echo "📦 Creating MinIO storage bucket..."
docker-compose exec -T minio mc alias set myminio http://localhost:9000 buildlish_admin buildlish_secret_2024 2>/dev/null || true
docker-compose exec -T minio mc mb myminio/buildlish-storage 2>/dev/null || true

echo ""
echo "✅ Buildlish is ready!"
echo ""
echo "🌐 Services:"
echo "   - App:        http://localhost:3000"
echo "   - Web UI:     http://localhost:5173"
echo "   - PgAdmin:    http://localhost:5050 (admin@buildlish.com / admin)"
echo "   - MinIO:      http://localhost:9001 (buildlish_admin / buildlish_secret_2024)"
echo "   - MailHog:    http://localhost:8025"
echo ""
echo "📊 Database:"
echo "   - Host:       localhost:5432"
echo "   - Database:   buildlish"
echo "   - User:       buildlish"
echo "   - Password:   buildlish_secret_2024"
echo ""
echo "🔥 Redis:"
echo "   - Host:       localhost:6379"
echo ""
echo "📝 Logs:"
echo "   docker-compose logs -f app"
echo ""
echo "🛑 To stop:"
echo "   ./scripts/stop-docker.sh"