import React, { useState } from "react";
import { Trans } from "@lingui/macro";
import { ThemeBuilder } from "@/components/theme";
import { LayoutSettings } from "@/components/layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Palette, Layout } from "lucide-react";

interface SettingsPanelProps {
  token?: string;
}

/**
 * Reference for the Lingui migration:
 *
 *   - `<Trans>` replaces `{t("dotted.key")}` for inline copy. The
 *     source string itself is the catalog key, so `i18n:extract`
 *     picks it up automatically and translators see real English.
 *   - The legacy `useTranslation().t(...)` API still works
 *     everywhere else; this is a per-component migration, not a
 *     repo-wide rip-and-replace.
 *   - For string literals passed as props (placeholder, aria-label,
 *     etc.) use `` t`...` `` from `@lingui/macro` inside the component.
 */
export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  token: _token,
}) => {
  const [activeTab, setActiveTab] = useState("theme");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">
          <Trans>Settings</Trans>
        </h2>
        <p className="text-muted-foreground">
          <Trans>Customise theme, layout, and brand controls for this install.</Trans>
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="theme" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            <Trans>Theme</Trans>
          </TabsTrigger>
          <TabsTrigger value="layout" className="flex items-center gap-2">
            <Layout className="h-4 w-4" />
            <Trans>Layout</Trans>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="theme" className="mt-6">
          <ThemeBuilder />
        </TabsContent>

        <TabsContent value="layout" className="mt-6">
          <LayoutSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
};
