/**
 * Customization UI components — public exports.
 *
 *   <CustomizationPanel />           — the unified Sheet-based editor
 *   <CustomizationToggleButton />    — button that opens the panel
 *
 * Mount <CustomizationPanel /> once at the AppShell level and
 * <CustomizationToggleButton /> anywhere users should be able to open it
 * (typically in the user menu or the dev/admin toolbar).
 */
export { CustomizationPanel } from './CustomizationPanel'
export { CustomizationToggleButton } from './CustomizationToggleButton'
export { OperationEditor } from './OperationEditor'
