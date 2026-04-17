import React from "react";
import {
  PanelLeft,
  PanelRight,
  Menu,
  Maximize2,
  Layout,
  Square,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useLayoutStore, layoutPresets, LayoutMode } from "@/stores/layout";

const iconMap: Record<string, React.ElementType> = {
  PanelLeft,
  PanelRight,
  Menu,
  Maximize2,
  Layout,
  Square,
};

export const LayoutSettings: React.FC = () => {
  const {
    config,
    setMode,
    updateSidebarConfig,
    updateHeaderConfig,
    updateContentConfig,
    resetToDefault,
  } = useLayoutStore();

  const handleModeChange = (mode: LayoutMode) => {
    setMode(mode);
    toast.success(`Layout changed to ${mode}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Layout className="h-6 w-6" />
          Layout Settings
        </h2>
        <p className="text-muted-foreground">
          Customize your app layout and appearance
        </p>
      </div>

      {/* Layout Modes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Layout Mode</CardTitle>
          <CardDescription>
            Choose how your app navigation appears
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {layoutPresets.map((preset) => {
              const Icon = iconMap[preset.icon] || Layout;
              const isActive = config.mode === preset.mode;

              return (
                <button
                  key={preset.id}
                  onClick={() => handleModeChange(preset.mode)}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all",
                    isActive
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50",
                  )}
                >
                  <div
                    className={cn(
                      "p-2 rounded-lg",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted",
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="text-sm font-medium">{preset.name}</div>
                  <div className="text-xs text-muted-foreground text-center">
                    {preset.description}
                  </div>
                  {isActive && (
                    <div className="absolute top-2 right-2">
                      <Check className="h-4 w-4 text-primary" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Sidebar Settings */}
      {config.mode !== "fullscreen" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <PanelLeft className="h-4 w-4" />
              Sidebar Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Collapsed by Default</Label>
                <p className="text-xs text-muted-foreground">
                  Start with sidebar collapsed
                </p>
              </div>
              <Switch
                checked={config.sidebar.collapsed}
                onCheckedChange={(checked) =>
                  updateSidebarConfig({ collapsed: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <Label>Collapsible</Label>
                <p className="text-xs text-muted-foreground">
                  Allow users to toggle sidebar
                </p>
              </div>
              <Switch
                checked={config.sidebar.collapsible}
                onCheckedChange={(checked) =>
                  updateSidebarConfig({ collapsible: checked })
                }
              />
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Sidebar Width</Label>
              <div className="flex gap-2">
                {["10rem", "12rem", "14rem", "16rem", "18rem"].map((width) => (
                  <Button
                    key={width}
                    variant={
                      config.sidebar.width === width ? "default" : "outline"
                    }
                    size="sm"
                    onClick={() => updateSidebarConfig({ width })}
                  >
                    {width}
                  </Button>
                ))}
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <Label>Sidebar Position</Label>
                <p className="text-xs text-muted-foreground">
                  Position on left or right
                </p>
              </div>
              <div className="flex gap-1 bg-muted rounded-lg p-1">
                <Button
                  variant={
                    config.sidebar.position === "left" ? "secondary" : "ghost"
                  }
                  size="sm"
                  onClick={() => updateSidebarConfig({ position: "left" })}
                >
                  <PanelLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant={
                    config.sidebar.position === "right" ? "secondary" : "ghost"
                  }
                  size="sm"
                  onClick={() => updateSidebarConfig({ position: "right" })}
                >
                  <PanelRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Header Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Menu className="h-4 w-4" />
            Header Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Show Header</Label>
              <p className="text-xs text-muted-foreground">
                Display the top header bar
              </p>
            </div>
            <Switch
              checked={config.header.visible}
              onCheckedChange={(checked) =>
                updateHeaderConfig({ visible: checked })
              }
            />
          </div>

          {config.header.visible && (
            <>
              <Separator />

              <div className="flex items-center justify-between">
                <div>
                  <Label>Sticky Header</Label>
                  <p className="text-xs text-muted-foreground">
                    Keep header visible while scrolling
                  </p>
                </div>
                <Switch
                  checked={config.header.sticky}
                  onCheckedChange={(checked) =>
                    updateHeaderConfig({ sticky: checked })
                  }
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Header Height</Label>
                <div className="flex gap-2">
                  {["2rem", "2.5rem", "3rem", "3.5rem", "4rem"].map(
                    (height) => (
                      <Button
                        key={height}
                        variant={
                          config.header.height === height
                            ? "default"
                            : "outline"
                        }
                        size="sm"
                        onClick={() => updateHeaderConfig({ height })}
                      >
                        {height}
                      </Button>
                    ),
                  )}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Content Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Square className="h-4 w-4" />
            Content Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Full Width Content</Label>
              <p className="text-xs text-muted-foreground">
                Remove side padding for maximum width
              </p>
            </div>
            <Switch
              checked={config.content.fullWidth}
              onCheckedChange={(checked) =>
                updateContentConfig({ fullWidth: checked })
              }
            />
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Content Padding</Label>
            <div className="flex gap-2">
              {["0", "0.5rem", "1rem", "1.5rem", "2rem"].map((padding) => (
                <Button
                  key={padding}
                  variant={
                    config.content.padding === padding ? "default" : "outline"
                  }
                  size="sm"
                  onClick={() => updateContentConfig({ padding })}
                >
                  {padding === "0" ? "None" : padding}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reset */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <Label>Reset Layout</Label>
              <p className="text-xs text-muted-foreground">
                Restore default layout settings
              </p>
            </div>
            <Button variant="outline" onClick={resetToDefault}>
              Reset to Default
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LayoutSettings;
