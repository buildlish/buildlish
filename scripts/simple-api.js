const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const port = 3000;

// Database connection
const pool = new Pool({
  connectionString: 'postgresql://tedred:tedred_secret_2024@localhost:5432/tedred_erp',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Middleware
app.use(cors({
  origin: 'http://localhost:5174',
  credentials: true
}));
app.use(express.json());

// Auth endpoints
app.post('/api/auth/login', async (req, res) => {
  try {
    console.log('Login attempt:', req.body);
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Find user by username or email
    const userQuery = `
      SELECT u.*, c.name as company_name
      FROM users u
      LEFT JOIN companies c ON u.company_id = c.id
      WHERE u.username = $1 OR u.email = $1
      AND u.deleted_at IS NULL
    `;

    const userResult = await pool.query(userQuery, [username]);

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const user = userResult.rows[0];

    // Check if user is active
    if (user.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Account is not active'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Create JWT token
    const tokenPayload = {
      userId: user.id,
      tenantId: user.company_id,
      email: user.email,
      roles: user.roles || [],
      permissions: user.permissions || [],
      metadata: {
        firstName: user.first_name,
        lastName: user.last_name,
        displayName: user.display_name
      }
    };

    const JWT_SECRET = 'your_jwt_secret_key_at_least_32_characters_long';
    const token = jwt.sign(tokenPayload, JWT_SECRET, {
      expiresIn: '1d',
      issuer: 'tedred-erp',
      audience: 'tedred-erp-api'
    });

    // Update last login
    await pool.query(
      'UPDATE users SET last_login_at = NOW(), last_login_ip = $1, login_count = COALESCE(login_count, 0) + 1 WHERE id = $2',
      [req.ip, user.id]
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        displayName: user.display_name,
        avatar: user.avatar,
        roles: user.roles,
        permissions: user.permissions,
        company: {
          id: user.company_id,
          name: user.company_name
        }
      }
    });

  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: 'connected'
  });
});

// Test database connection
app.get('/api/test-db', async (req, res) => {
  try {
    const result = await pool.query('SELECT COUNT(*) as user_count FROM users');
    res.json({
      success: true,
      userCount: result.rows[0].user_count,
      message: 'Database connection successful'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`🚀 Simple API server running on port ${port}`);
  console.log(`📊 Health check: http://localhost:${port}/health`);
  console.log(`🔍 DB test: http://localhost:${port}/api/test-db`);
});