export default {
  // Menus
  'cron.menu.jobs': 'المهام',
  'cron.menu.scheduled_jobs': 'المهام المجدولة',
  'cron.menu.execution_logs': 'سجلات التنفيذ',

  // Fields - CronJob
  'cron.field.name': 'الاسم',
  'cron.field.code': 'الرمز',
  'cron.field.description': 'الوصف',
  'cron.field.schedule': 'الجدولة (Cron)',
  'cron.field.jobType': 'نوع المهمة',
  'cron.field.targetModel': 'النموذج المستهدف',
  'cron.field.targetAction': 'الإجراء المستهدف',
  'cron.field.targetUrl': 'الرابط المستهدف',
  'cron.field.httpMethod': 'طريقة HTTP',
  'cron.field.headers': 'الترويسات',
  'cron.field.params': 'المعاملات',
  'cron.field.enabled': 'مفعّل',
  'cron.field.priority': 'الأولوية',
  'cron.field.timeout': 'المهلة (مللي ثانية)',
  'cron.field.maxRetries': 'أقصى محاولات',
  'cron.field.lastRunAt': 'آخر تشغيل',
  'cron.field.nextRunAt': 'التشغيل التالي',
  'cron.field.lastStatus': 'آخر حالة',
  'cron.field.lastError': 'آخر خطأ',
  'cron.field.runCount': 'إجمالي التشغيلات',
  'cron.field.failCount': 'إجمالي الإخفاقات',

  // Fields - CronJobLog
  'cron.field.startedAt': 'بدأ في',
  'cron.field.completedAt': 'اكتمل في',
  'cron.field.duration': 'المدة (مللي ثانية)',
  'cron.field.status': 'الحالة',
  'cron.field.triggeredBy': 'تم التشغيل بواسطة',
  'cron.field.result': 'النتيجة',
  'cron.field.error': 'الخطأ',

  // Enums
  'cron.jobType.server_action': 'إجراء خادم',
  'cron.jobType.api_call': 'استدعاء API',
  'cron.jobType.webhook': 'ويب هوك',
  'cron.status.success': 'نجاح',
  'cron.status.failed': 'فشل',
  'cron.status.running': 'قيد التشغيل',
  'cron.status.never_run': 'لم يُشغّل',
  'cron.status.timeout': 'انتهاء المهلة',
  'cron.trigger.schedule': 'مجدول',
  'cron.trigger.manual': 'يدوي',

  // Actions
  'cron.action.run_now': 'تشغيل الآن',
  'cron.action.toggle_enabled': 'تبديل التفعيل',
  'cron.action.run_now_confirm': 'تنفيذ هذه المهمة فوراً؟',

  // Filters
  'cron.filter.enabled': 'مفعّل',
  'cron.filter.disabled': 'معطّل',
  'cron.filter.failed': 'فشل',
  'cron.filter.all': 'الكل',

  // Tab names
  'cron.tab.configuration': 'الإعدادات',
  'cron.tab.execution_log': 'سجل التنفيذ',
  'cron.tab.description': 'الوصف',
  'cron.tab.details': 'التفاصيل',

  // Groups
  'cron.group.job_type': 'نوع المهمة',
  'cron.group.server_action': 'إجراء خادم',
  'cron.group.http_webhook': 'HTTP / ويب هوك',
  'cron.group.data': 'البيانات',
  'cron.group.status': 'الحالة',
  'cron.group.last_error': 'آخر خطأ',
  'cron.group.timing': 'التوقيت',
  'cron.group.result': 'النتيجة',
  'cron.group.error': 'الخطأ',
}
