import { ModelRegistry } from '@tedred/core'
import { ViewValidator } from '@tedred/core'

// Import all models
export { Company } from './Company.model'
export { User } from './User.model'
export { Language } from './Language.model'
export { Currency } from './Currency.model'
export { Country } from './Country.model'
export { State } from './State.model'
export { City } from './City.model'
export { Department } from './Department.model'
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
export { App } from './App.model'
export { ModuleData } from './ModuleData.model'
export { Timezone } from './Timezone.model'
export { UserPreference } from './UserPreference.model'
export { PaperSize } from './PaperSize.model'
export { ReportFolder } from './ReportFolder.model'
export { ImportMapping } from './ImportMapping.model'
export { ReportTemplate } from './ReportTemplate.model'

// Import for registration
import { Company } from './Company.model'
import { User } from './User.model'
import { Language } from './Language.model'
import { Currency } from './Currency.model'
import { Country } from './Country.model'
import { State } from './State.model'
import { City } from './City.model'
import { Department } from './Department.model'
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
import { App } from './App.model'
import { ModuleData } from './ModuleData.model'
import { Timezone } from './Timezone.model'
import { UserPreference } from './UserPreference.model'
import { PaperSize } from './PaperSize.model'
import { ReportFolder } from './ReportFolder.model'
import { ImportMapping } from './ImportMapping.model'
import { ReportTemplate } from './ReportTemplate.model'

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
    Department,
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
    App,
    ModuleData,
    Timezone,
    UserPreference,
    PaperSize,
    ReportFolder,
    ImportMapping,
    ReportTemplate,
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
