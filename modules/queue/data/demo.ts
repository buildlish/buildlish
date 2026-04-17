export default {
  model: 'queue_jobs',
  noupdate: true,
  records: [
    {
      xmlid: 'queue_test_echo',
      name: 'Test Echo Job',
      queue: 'default',
      jobType: 'webhook',
      payload: { url: 'http://localhost:8011/health', method: 'GET', data: {} },
      status: 'pending',
      priority: 99,
      maxAttempts: 1,
    },
  ],
}
