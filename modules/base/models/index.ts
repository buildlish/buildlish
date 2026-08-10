import { ModelRegistry } from '@buildlish/core'
import { ViewValidator } from '@buildlish/core'

// Import all models
export { Company } from './Company.model'
export { User } from './User.model'
export { Language } from './Language.model'
export { Currency } from './Currency.model'
export { Country } from './Country.model'
export { State } from './State.model'
export { City } from './City.model'
// Department lives in hrms.employees as `hr_departments`. Cross-cutting
// modules (sales, purchase, expenses, …) reference that table directly.
export { Branch } from './Branch.model'
export { Group } from './Group.model'
export { Role } from './Role.model'
export { Permission } from './Permission.model'
export { RolePermission } from './RolePermission.model'
export { GroupRole } from './GroupRole.model'
export { UserGroup } from './UserGroup.model'
export { RecordRule } from './RecordRule.model'
export { Session } from './Session.model'
export { Activity } from './Activity.model'
export { LogMessage } from './LogMessage.model'
export { Setting } from './Setting.model'
export { Sequence } from './Sequence.model'
export { Menu } from './Menu.model'
export { Action } from './Action.model'
export { View } from './View.model'
export { Config } from './Config.model'
export { ModuleData } from './ModuleData.model'
export { ModuleMigration } from './ModuleMigration.model'
export { ResourceVersion } from './ResourceVersion.model'
export { Timezone } from './Timezone.model'
export { UserPreference } from './UserPreference.model'
export { PaperSize } from './PaperSize.model'
export { ReportFolder } from './ReportFolder.model'
export { ImportMapping } from './ImportMapping.model'
export { ReportTemplate } from './ReportTemplate.model'
export { Attachment } from './Attachment.model'
export { Webhook } from './Webhook.model'
export { WebhookDelivery } from './WebhookDelivery.model'
export { ReportSchedule } from './ReportSchedule.model'
export { ReportDelivery } from './ReportDelivery.model'
export { OAuthClient } from './OAuthClient.model'
export { OAuthToken } from './OAuthToken.model'
export { OAuthCode } from './OAuthCode.model'
export { Integration } from './Integration.model'
export { IntegrationLog } from './IntegrationLog.model'
export { ModuleModel } from './Module.model'
export type { ModuleInterface } from './Module.model'
export { CompanyTheme } from './CompanyTheme.model'
export { Surface } from './Surface.model'
export { AppCategory } from './AppCategory.model'

// Import for registration
import { Company } from './Company.model'
import { User } from './User.model'
import { Language } from './Language.model'
import { Currency } from './Currency.model'
import { Country } from './Country.model'
import { State } from './State.model'
import { City } from './City.model'
import { Branch } from './Branch.model'
import { Group } from './Group.model'
import { Role } from './Role.model'
import { Permission } from './Permission.model'
import { RolePermission } from './RolePermission.model'
import { GroupRole } from './GroupRole.model'
import { UserGroup } from './UserGroup.model'
import { RecordRule } from './RecordRule.model'
import { Session } from './Session.model'
import { Activity } from './Activity.model'
import { LogMessage } from './LogMessage.model'
import { Setting } from './Setting.model'
import { Sequence } from './Sequence.model'
import { Menu } from './Menu.model'
import { Action } from './Action.model'
import { View } from './View.model'
import { Config } from './Config.model'
import { ModuleData } from './ModuleData.model'
import { ModuleMigration } from './ModuleMigration.model'
import { ResourceVersion } from './ResourceVersion.model'
import { Timezone } from './Timezone.model'
import { UserPreference } from './UserPreference.model'
import { PaperSize } from './PaperSize.model'
import { ReportFolder } from './ReportFolder.model'
import { ImportMapping } from './ImportMapping.model'
import { ReportTemplate } from './ReportTemplate.model'
import { Attachment } from './Attachment.model'
import { Webhook } from './Webhook.model'
import { WebhookDelivery } from './WebhookDelivery.model'
import { ReportSchedule } from './ReportSchedule.model'
import { ReportDelivery } from './ReportDelivery.model'
import { OAuthClient } from './OAuthClient.model'
import { OAuthToken } from './OAuthToken.model'
import { OAuthCode } from './OAuthCode.model'
import { Integration } from './Integration.model'
import { IntegrationLog } from './IntegrationLog.model'
import { ModuleModel } from './Module.model'
import { CompanyTheme } from './CompanyTheme.model'
import { Surface } from './Surface.model'
import { AppCategory } from './AppCategory.model'

// Register all models with the registry
export const registerBaseModels = async (): Promise<void> => {
  const models = [
    Company,
    User,
    Language,
    Currency,
    Country,
    State,
    City,
    Branch,
    Group,
    Role,
    Permission,
    RolePermission,
    GroupRole,
    UserGroup,
    RecordRule,
    Session,
    Activity,
    LogMessage,
    Setting,
    Sequence,
    Menu,
    Action,
    View,
    Config,
    ModuleData,
    ModuleMigration,
    ResourceVersion,
    Timezone,
    UserPreference,
    PaperSize,
    ReportFolder,
    ImportMapping,
    ReportTemplate,
    Attachment,
    Webhook,
    WebhookDelivery,
    ReportSchedule,
    ReportDelivery,
    OAuthClient,
    OAuthToken,
    OAuthCode,
    Integration,
    IntegrationLog,
    ModuleModel,
    CompanyTheme,
    Surface,
    AppCategory,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    // Validate views if they exist
    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}
