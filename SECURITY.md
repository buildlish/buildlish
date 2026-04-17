# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Reporting a Vulnerability

We take security seriously. If you discover a security vulnerability in Buildlish, please report it responsibly.

**DO NOT open a public GitHub issue for security vulnerabilities.**

### How to Report

1. Email **security@buildlish.com** with:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

2. You will receive an acknowledgment within **48 hours**.

3. We will work with you to understand and validate the issue.

4. A fix will be developed and released as a patch version.

5. Once the fix is released, we will publicly disclose the vulnerability with credit to the reporter (unless you prefer to remain anonymous).

### Scope

The following are in scope:

- Authentication and authorization bypasses
- SQL injection
- Cross-site scripting (XSS)
- Remote code execution
- Privilege escalation
- Data exposure through API endpoints
- Cryptographic weaknesses

### Out of Scope

- Denial of service attacks
- Social engineering
- Issues in dependencies (report these upstream)
- Issues requiring physical access

## Security Best Practices for Deployment

1. **Never commit `.env` files** — Use `.env.example` as a template and generate unique secrets per environment.
2. **Rotate secrets regularly** — Generate JWT, session, and encryption keys with `openssl rand -hex 32`.
3. **Use HTTPS in production** — Always terminate TLS before the application.
4. **Enable rate limiting** — Configure `RATE_LIMIT_*` environment variables.
5. **Keep dependencies updated** — Run `pnpm audit` regularly.
6. **Use strong database credentials** — Never use default passwords in production.
7. **Enable audit logging** — Set `ENABLE_AUDIT_LOG=true` for compliance.
