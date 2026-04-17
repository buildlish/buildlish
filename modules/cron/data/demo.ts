export const seedCronDemo = async () => {
  // Demo data is seeded by ModuleLoader from manifest.json `demo` field
  // This function is a no-op hook for manual seeding
}

/**
 * Demo cron jobs — seeded automatically by ModuleLoader.
 * Only loaded when BUILDLISH_DEMO=true or LOAD_DEMO_DATA=true.
 */
export default {
  model: 'cron_jobs',
  noupdate: true,
  records: [
    {
      xmlid: 'cron_test_health_ping',
      name: 'Health Ping (Test)',
      code: 'test_health_ping',
      description: 'Test cron job — pings the health endpoint every minute to verify the cron system works.',
      schedule: '* * * * *',
      jobType: 'api_call',
      targetUrl: 'http://localhost:8010/health',
      httpMethod: 'GET',
      enabled: true,
      priority: 99,
      timeout: 5000,
      maxRetries: 1,
    },
  ],
}
