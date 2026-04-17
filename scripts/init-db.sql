-- Create database schema for Buildlish
-- This script creates the basic tables needed for authentication and tenant functionality

-- Companies table (Master tenant table)
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    legal_name VARCHAR(200),
    email VARCHAR(255),
    phone VARCHAR(20),
    website VARCHAR(255),
    address JSONB,
    tax_id VARCHAR(50),
    registration_number VARCHAR(50),
    status VARCHAR(20) DEFAULT 'active',
    default_currency VARCHAR(3) DEFAULT 'USD',
    default_language VARCHAR(5) DEFAULT 'en-US',
    timezone VARCHAR(50) DEFAULT 'UTC',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    display_name VARCHAR(200),
    avatar TEXT,
    phone VARCHAR(20),
    status VARCHAR(20) DEFAULT 'pending',
    type VARCHAR(20) DEFAULT 'employee',
    roles JSONB DEFAULT '[]',
    permissions JSONB DEFAULT '[]',
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    language VARCHAR(5) DEFAULT 'en-US',
    timezone VARCHAR(50) DEFAULT 'UTC',
    last_login_at TIMESTAMPTZ,
    last_login_ip INET,
    login_count INTEGER DEFAULT 0,
    failed_login_attempts INTEGER DEFAULT 0,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

-- Sessions table
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    refresh_token VARCHAR(500),
    expires_at TIMESTAMPTZ NOT NULL,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Departments table
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);

-- Add company reference to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES departments(id) ON DELETE SET NULL;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_company_id ON users(company_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_companies_code ON companies(code);

-- Insert default company
INSERT INTO companies (code, name, email, status)
VALUES ('DEFAULT', 'Buildlish Technologies', 'info@buildlish.com', 'active')
ON CONFLICT (code) DO NOTHING;

-- Get the company ID for the default company
DO $$
DECLARE
    company_uuid UUID;
BEGIN
    SELECT id INTO company_uuid FROM companies WHERE code = 'DEFAULT';

    -- Insert default admin user with hashed password
    INSERT INTO users (
        username,
        email,
        password,
        first_name,
        last_name,
        display_name,
        status,
        type,
        company_id,
        roles,
        permissions
    )
    VALUES (
        'admin',
        'admin@buildlish.com',
        '$2b$10$rQZ9J8yFwXkF5kYzqFqPNO8VfgZ/QJYwQW6YvY8kQ9wY5QJYwQW6Y', -- 'admin123'
        'System',
        'Administrator',
        'System Administrator',
        'active',
        'admin',
        company_uuid,
        '["admin", "user"]',
        '["*"]'
    )
    ON CONFLICT (email) DO NOTHING;

    -- Insert a regular user for testing
    INSERT INTO users (
        username,
        email,
        password,
        first_name,
        last_name,
        display_name,
        status,
        type,
        company_id,
        roles
    )
    VALUES (
        'user',
        'user@buildlish.com',
        '$2b$10$rQZ9J8yFwXkF5kYzqFqPNO8VfgZ/QJYwQW6YvY8kQ9wY5QJYwQW6Y', -- 'admin123'
        'Test',
        'User',
        'Test User',
        'active',
        'employee',
        company_uuid,
        '["user"]'
    )
    ON CONFLICT (email) DO NOTHING;
END $$;