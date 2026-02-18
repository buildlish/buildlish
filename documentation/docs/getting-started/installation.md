# Installation

Get Tedred ERP up and running on your system in just a few steps.

## Prerequisites

Before installing Tedred ERP, make sure you have the following installed:

### Required
- **Node.js** (v20.0.0 or higher)
- **pnpm** (v8.0.0 or higher)
- **Docker** and **Docker Compose** (for containerized deployment)

### Optional
- **Git** (for cloning the repository)
- **PostgreSQL** (v15 or higher, if running without Docker)
- **Redis** (v7 or higher, if running without Docker)

## Installation Methods

Choose the installation method that best fits your needs:

### Option 1: Docker Installation (Recommended)

The easiest way to get started with Tedred ERP is using Docker:

```bash
# Clone the repository
git clone https://github.com/tedred/tedred-erp.git
cd tedred-erp

# Install dependencies
pnpm install

# Start all services with Docker
./scripts/start-docker.sh
```

This will start:
- PostgreSQL database
- Redis cache
- MinIO (S3-compatible storage)
- MailHog (email testing)
- PgAdmin (database management)
- Tedred ERP application

### Option 2: Local Development Installation

For local development without Docker:

```bash
# Clone the repository
git clone https://github.com/tedred/tedred-erp.git
cd tedred-erp

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env

# Edit .env file with your local database credentials
# DATABASE_URL=postgresql://username:password@localhost:5432/tedred_erp
# REDIS_URL=redis://localhost:6379

# Start the development server
pnpm dev
```

### Option 3: Production Installation

For production deployment:

```bash
# Clone the repository
git clone https://github.com/tedred/tedred-erp.git
cd tedred-erp

# Install dependencies
pnpm install

# Build the project
pnpm build

# Start in production mode
pnpm start
```

## Verification

After installation, verify that Tedred ERP is running correctly:

### Check Application Status

Visit these URLs in your browser:

- **Main Application**: http://localhost:3000
- **Health Check**: http://localhost:3000/health
- **API Info**: http://localhost:3000/api

### Check Services (Docker installation)

- **PgAdmin**: http://localhost:5050
  - Email: `admin@tedred.com`
  - Password: `admin`

- **MinIO Console**: http://localhost:9001
  - Username: `tedred_admin`
  - Password: `tedred_secret_2024`

- **MailHog**: http://localhost:8025

### Check Database Connection

```bash
# Using Docker
docker exec -it tedred-postgres psql -U tedred -d tedred_erp -c "SELECT version();"

# Local installation
psql -h localhost -U tedred -d tedred_erp -c "SELECT version();"
```

## Environment Variables

Key environment variables you may need to configure:

```bash
# Database
DATABASE_URL=postgresql://tedred:password@localhost:5432/tedred_erp

# Redis
REDIS_URL=redis://localhost:6379

# Application
NODE_ENV=development
PORT=3000

# Security (Generate secure values for production)
JWT_SECRET=your_jwt_secret_key_at_least_32_characters_long
SESSION_SECRET=your_session_secret_key_at_least_32_characters
ENCRYPTION_KEY=your_encryption_key_must_be_32_characters_long!

# Addons
ADDONS_PATH=/app/addons

# Storage
STORAGE_PROVIDER=s3
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=tedred-storage
S3_ACCESS_KEY=tedred_admin
S3_SECRET_KEY=tedred_secret_2024
```

## Troubleshooting

### Common Issues

#### Port Already in Use
If you get a "port already in use" error:

```bash
# Find the process using the port
lsof -i :3000

# Kill the process (replace PID with actual process ID)
kill -9 <PID>

# Or use a different port
export PORT=3001
pnpm dev
```

#### Docker Issues
If Docker containers fail to start:

```bash
# Check Docker status
docker ps

# View logs for specific service
docker-compose logs app
docker-compose logs postgres

# Restart all services
docker-compose down
docker-compose up -d
```

#### Database Connection Issues
If you can't connect to the database:

1. Verify PostgreSQL is running
2. Check the `DATABASE_URL` in your `.env` file
3. Ensure the database exists:

```bash
# Create database if it doesn't exist
createdb tedred_erp
```

#### Module Resolution Errors
If you get module resolution errors:

```bash
# Clear node_modules and reinstall
rm -rf node_modules
rm -rf pnpm-lock.yaml
pnpm install

# Clear TypeScript cache
npx tsc --build --clean
```

### Getting Help

If you encounter issues not covered here:

1. Check the [troubleshooting guide](/docs/development/troubleshooting)
2. Search [existing issues](https://github.com/tedred/tedred-erp/issues)
3. Create a [new issue](https://github.com/tedred/tedred-erp/issues/new)
4. Join our [community discussions](https://github.com/tedred/tedred-erp/discussions)

## Next Steps

Now that you have Tedred ERP installed:

1. **[Quick Start Guide](/docs/getting-started/quick-start)** - Learn the basics
2. **[Docker Setup](/docs/getting-started/docker-setup)** - Deep dive into Docker configuration
3. **[Architecture Overview](/docs/architecture/overview)** - Understand how it all works
4. **[Development Guide](/docs/development/modules)** - Start building modules

---

🎉 **Congratulations!** You now have Tedred ERP running on your system.