export default {
  // Menus
  'queue.menu.queue': 'قائمة الانتظار',
  'queue.menu.jobs': 'المهام',
  'queue.menu.workers': 'العمّال',

  // Fields - QueueJob
  'queue.field.name': 'اسم المهمة',
  'queue.field.queue': 'قائمة الانتظار',
  'queue.field.jobType': 'النوع',
  'queue.field.payload': 'البيانات',
  'queue.field.targetModel': 'النموذج المستهدف',
  'queue.field.targetAction': 'الإجراء المستهدف',
  'queue.field.status': 'الحالة',
  'queue.field.priority': 'الأولوية',
  'queue.field.attempts': 'المحاولات',
  'queue.field.maxAttempts': 'أقصى محاولات',
  'queue.field.retryDelay': 'تأخير إعادة المحاولة (مللي ثانية)',
  'queue.field.scheduledAt': 'مجدول في',
  'queue.field.startedAt': 'بدأ في',
  'queue.field.completedAt': 'اكتمل في',
  'queue.field.duration': 'المدة (مللي ثانية)',
  'queue.field.workerId': 'العامل',
  'queue.field.result': 'النتيجة',
  'queue.field.error': 'الخطأ',
  'queue.field.module': 'الوحدة',
  'queue.field.referenceModel': 'النموذج المرجعي',
  'queue.field.referenceId': 'معرّف المرجع',

  // Fields - QueueWorker
  'queue.field.worker_name': 'العامل',
  'queue.field.queues': 'قوائم الانتظار',
  'queue.field.processedCount': 'تمت المعالجة',
  'queue.field.failedCount': 'فشلت',
  'queue.field.lastHeartbeat': 'آخر نبضة',
  'queue.field.hostname': 'المضيف',
  'queue.field.pid': 'معرّف العملية',
  'queue.field.currentJobId': 'المهمة الحالية',

  // Enums
  'queue.jobType.server_action': 'إجراء خادم',
  'queue.jobType.email': 'بريد إلكتروني',
  'queue.jobType.report': 'تقرير',
  'queue.jobType.import': 'استيراد',
  'queue.jobType.export': 'تصدير',
  'queue.jobType.webhook': 'ويب هوك',
  'queue.jobType.custom': 'مخصص',
  'queue.status.pending': 'قيد الانتظار',
  'queue.status.processing': 'قيد المعالجة',
  'queue.status.completed': 'مكتمل',
  'queue.status.failed': 'فشل',
  'queue.status.dead': 'ميت',
  'queue.status.cancelled': 'ملغى',
  'queue.workerStatus.active': 'نشط',
  'queue.workerStatus.idle': 'خامل',
  'queue.workerStatus.stopped': 'متوقف',
  'queue.workerStatus.dead': 'ميت',

  // Actions
  'queue.action.retry': 'إعادة المحاولة',
  'queue.action.cancel': 'إلغاء',
  'queue.action.retry_confirm': 'إعادة محاولة هذه المهمة الفاشلة؟',
  'queue.action.cancel_confirm': 'إلغاء هذه المهمة المعلقة؟',

  // Filters
  'queue.filter.pending': 'قيد الانتظار',
  'queue.filter.processing': 'قيد المعالجة',
  'queue.filter.failed': 'فشل',
  'queue.filter.completed': 'مكتمل',

  // Tabs
  'queue.tab.execution': 'التنفيذ',
  'queue.tab.result': 'النتيجة',
  'queue.tab.reference': 'المرجع',

  // Groups
  'queue.group.target': 'الهدف',
  'queue.group.timing': 'التوقيت',
  'queue.group.retry': 'إعادة المحاولة',
}
