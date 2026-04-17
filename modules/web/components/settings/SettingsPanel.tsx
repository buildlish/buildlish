import React, { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { ThemeBuilder } from "@/components/theme";
import { LayoutSettings } from "@/components/layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Palette, Layout } from "lucide-react";

interface SettingsPanelProps {
  token?: string;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  token: _token,
}) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("theme");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">{t("base.settings.title")}</h2>
        <p className="text-muted-foreground">
          {t("base.settings.description")}
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="theme" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Theme
          </TabsTrigger>
          <TabsTrigger value="layout" className="flex items-center gap-2">
            <Layout className="h-4 w-4" />
            Layout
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
