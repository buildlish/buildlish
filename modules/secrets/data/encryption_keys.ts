export default {
  model: 'encryption_keys',
  noupdate: true,
  records: [
    {
      xmlid: 'master_default',
      alias: 'master.default',
      description: 'Default master key — material loaded from BUILDLISH_MASTER_KEY environment variable',
      keyType: 'master',
      source: 'env',
      sourceRef: 'BUILDLISH_MASTER_KEY',
      algorithm: 'aes-256-gcm',
      isActive: true,
      isDefault: true,
    },
  ],
}
