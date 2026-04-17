import React, { useState } from "react";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Palette,
  Moon,
  Sun,
  Monitor,
  Type,
  Box,
  Layout,
  Sparkles,
  RotateCcw,
  Eye,
  Save,
} from "lucide-react";
import {
  useThemeStore,
  presetThemes,
  FullTheme,
  ThemeColors,
  ThemeSidebar,
  ThemeTypography,
  ThemeChart,
} from "@/stores/theme";

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const ColorPicker: React.FC<ColorPickerProps> = ({
  label,
  value,
  onChange,
}) => {
  const [customValue, setCustomValue] = useState(value);

  const presets = [
    "0 0% 0%",
    "0 0% 9%",
    "0 0% 20%",
    "0 0% 40%",
    "0 0% 60%",
    "0 0% 80%",
    "0 0% 100%",
    "0 100% 50%",
    "30 100% 50%",
    "60 100% 50%",
    "120 100% 30%",
    "180 100% 50%",
    "210 100% 50%",
    "270 100% 50%",
    "330 100% 50%",
  ];

  return (
    <div className="space-y-2">
      <Label className="text-xs">{label}</Label>
      <div className="flex gap-2 items-center">
        <div
          className="w-8 h-8 rounded-md border cursor-pointer shrink-0"
          style={{ backgroundColor: `hsl(${value})` }}
        />
        <Input
          value={customValue}
          onChange={(e) => setCustomValue(e.target.value)}
          onBlur={() => onChange(customValue)}
          onKeyDown={(e) => e.key === "Enter" && onChange(customValue)}
          placeholder="H S L"
          className="font-mono text-xs"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {presets.map((preset) => (
          <button
            key={preset}
            onClick={() => {
              onChange(preset);
              setCustomValue(preset);
            }}
            className={cn(
              "w-5 h-5 rounded border hover:scale-110 transition-transform",
              value === preset ? "ring-2 ring-primary" : "",
            )}
            style={{ backgroundColor: `hsl(${preset})` }}
          />
        ))}
      </div>
    </div>
  );
};

export const ThemeBuilder: React.FC = () => {
  const {
    theme,
    setTheme,
    currentTheme,
    setCurrentTheme,
    updateColors,
    updateSidebar,
    updateTypography,
    updateSpacing,
    updateChart,
    setCustomCss,
    addCustomTheme,
    resetToDefault,
  } = useThemeStore();

  const [activeTab, setActiveTab] = useState("colors");
  const [previewMode, setPreviewMode] = useState(false);
  const [customThemeName, setCustomThemeName] = useState("");

  const handlePresetSelect = (preset: FullTheme) => {
    setCurrentTheme({
      ...preset,
      theme: preset.theme === "dark" ? "dark" : "light",
    });
    toast.success(`Applied "${preset.name}" theme`);
  };

  const handleSaveCustomTheme = () => {
    if (!customThemeName.trim()) {
      toast.error("Please enter a theme name");
      return;
    }
    const newTheme: FullTheme = {
      ...currentTheme,
      id: crypto.randomUUID(),
      name: customThemeName,
      isDefault: false,
    };
    addCustomTheme(newTheme);
    setCustomThemeName("");
    toast.success(`Saved "${customThemeName}" theme`);
  };

  const colorGroups = [
    {
      key: "primary",
      label: "Primary",
      colors: [
        { name: "primary", label: "Primary" },
        { name: "primaryForeground", label: "Primary Text" },
      ],
    },
    {
      key: "background",
      label: "Background & Surface",
      colors: [
        { name: "background", label: "Background" },
        { name: "foreground", label: "Text" },
        { name: "card", label: "Card" },
        { name: "cardForeground", label: "Card Text" },
        { name: "popover", label: "Popover" },
        { name: "popoverForeground", label: "Popover Text" },
      ],
    },
    {
      key: "secondary",
      label: "Secondary & Muted",
      colors: [
        { name: "secondary", label: "Secondary" },
        { name: "secondaryForeground", label: "Secondary Text" },
        { name: "muted", label: "Muted" },
        { name: "mutedForeground", label: "Muted Text" },
        { name: "accent", label: "Accent" },
        { name: "accentForeground", label: "Accent Text" },
      ],
    },
    {
      key: "semantic",
      label: "Semantic",
      colors: [
        { name: "destructive", label: "Destructive" },
        { name: "destructiveForeground", label: "Destructive Text" },
        { name: "success", label: "Success" },
        { name: "successForeground", label: "Success Text" },
        { name: "warning", label: "Warning" },
        { name: "warningForeground", label: "Warning Text" },
        { name: "info", label: "Info" },
        { name: "infoForeground", label: "Info Text" },
      ],
    },
    {
      key: "border",
      label: "Border & Input",
      colors: [
        { name: "border", label: "Border" },
        { name: "input", label: "Input" },
        { name: "ring", label: "Focus Ring" },
      ],
    },
  ];

  const sidebarColorGroups = [
    {
      key: "sidebar",
      label: "Sidebar",
      colors: [
        { name: "sidebar-background", label: "Background" },
        { name: "sidebar-foreground", label: "Text" },
        { name: "sidebar-primary", label: "Primary" },
        { name: "sidebar-primaryForeground", label: "Primary Text" },
        { name: "sidebar-accent", label: "Accent" },
        { name: "sidebar-accentForeground", label: "Accent Text" },
        { name: "sidebar-border", label: "Border" },
        { name: "sidebar-ring", label: "Focus Ring" },
      ],
    },
  ];

  const chartColors = [
    { name: "1", label: "Chart 1" },
    { name: "2", label: "Chart 2" },
    { name: "3", label: "Chart 3" },
    { name: "4", label: "Chart 4" },
    { name: "5", label: "Chart 5" },
  ];

  const radiusPresets = [
    "0",
    "0.25rem",
    "0.5rem",
    "0.75rem",
    "1rem",
    "1.5rem",
    "2rem",
    "9999px",
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Palette className="h-6 w-6" />
            Theme Builder
          </h2>
          <p className="text-muted-foreground">
            Customize colors, typography, spacing, and more
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={resetToDefault}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button
            variant={previewMode ? "default" : "outline"}
            size="sm"
            onClick={() => setPreviewMode(!previewMode)}
          >
            <Eye className="h-4 w-4 mr-2" />
            {previewMode ? "Exit Preview" : "Preview"}
          </Button>
        </div>
      </div>

      {/* Preset Themes */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            Preset Themes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {presetThemes.map((preset) => (
              <Button
                key={preset.name}
                variant={
                  currentTheme.name === preset.name && theme === preset.theme
                    ? "default"
                    : "outline"
                }
                size="sm"
                onClick={() => handlePresetSelect(preset)}
                className="gap-2"
              >
                <div
                  className="w-4 h-4 rounded-full border"
                  style={{ backgroundColor: `hsl(${preset.colors.primary})` }}
                />
                {preset.name}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Theme Mode */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Theme Mode</Label>
              <p className="text-xs text-muted-foreground">
                Choose light, dark, or system preference
              </p>
            </div>
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              <Button
                variant={theme === "light" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setTheme("light")}
              >
                <Sun className="h-4 w-4" />
              </Button>
              <Button
                variant={theme === "dark" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setTheme("dark")}
              >
                <Moon className="h-4 w-4" />
              </Button>
              <Button
                variant={theme === "system" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setTheme("system")}
              >
                <Monitor className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="colors">Colors</TabsTrigger>
          <TabsTrigger value="sidebar">Sidebar</TabsTrigger>
          <TabsTrigger value="charts">Charts</TabsTrigger>
          <TabsTrigger value="typography">Typography</TabsTrigger>
          <TabsTrigger value="spacing">Spacing</TabsTrigger>
        </TabsList>

        {/* Colors Tab */}
        <TabsContent value="colors" className="space-y-4 mt-4">
          {colorGroups.map((group) => (
            <Card key={group.key}>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">{group.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {group.colors.map((color) => (
                    <ColorPicker
                      key={color.name}
                      label={color.label}
                      value={
                        currentTheme.colors[color.name as keyof ThemeColors] ||
                        ""
                      }
                      onChange={(value) =>
                        updateColors({ [color.name]: value })
                      }
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* Sidebar Tab */}
        <TabsContent value="sidebar" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Sidebar Colors</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {sidebarColorGroups[0]?.colors.map((color) => (
                  <ColorPicker
                    key={color.name}
                    label={color.label}
                    value={
                      currentTheme.sidebar[
                        color.name.replace("sidebar-", "") as keyof ThemeSidebar
                      ] || ""
                    }
                    onChange={(value) =>
                      updateSidebar({
                        [color.name.replace("sidebar-", "")]: value,
                      })
                    }
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Charts Tab */}
        <TabsContent value="charts" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Chart Colors</CardTitle>
              <CardDescription>
                Colors used in charts and graphs
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {chartColors.map((color) => (
                  <ColorPicker
                    key={color.name}
                    label={color.label}
                    value={
                      currentTheme.chart[
                        color.name as unknown as keyof ThemeChart
                      ] || ""
                    }
                    onChange={(value) => updateChart({ [color.name]: value })}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Typography Tab */}
        <TabsContent value="typography" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Type className="h-4 w-4" />
                Font Family
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs">Sans-serif Font</Label>
                  <Input
                    value={currentTheme.typography.fontFamily}
                    onChange={(e) =>
                      updateTypography({ fontFamily: e.target.value })
                    }
                    placeholder='"Inter", ui-sans-serif, system-ui'
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Heading Font (optional)</Label>
                  <Input
                    value={currentTheme.typography.headingFont || ""}
                    onChange={(e) =>
                      updateTypography({ headingFont: e.target.value })
                    }
                    placeholder='"Inter", ui-sans-serif, system-ui'
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Monospace Font</Label>
                  <Input
                    value={currentTheme.typography.monoFont || ""}
                    onChange={(e) =>
                      updateTypography({ monoFont: e.target.value })
                    }
                    placeholder='"JetBrains Mono", ui-monospace'
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Font Sizes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "textXs", label: "Extra Small" },
                { key: "textSm", label: "Small" },
                { key: "textBase", label: "Base" },
                { key: "textLg", label: "Large" },
                { key: "textXl", label: "Extra Large" },
                { key: "text2xl", label: "2X Large" },
                { key: "text3xl", label: "3X Large" },
              ].map((size) => (
                <div key={size.key} className="flex items-center gap-4">
                  <Label className="w-24 text-xs">{size.label}</Label>
                  <Input
                    className="w-24 font-mono text-xs"
                    value={
                      currentTheme.typography[size.key as keyof ThemeTypography]
                    }
                    onChange={(e) =>
                      updateTypography({ [size.key]: e.target.value })
                    }
                  />
                  <div
                    className="text-sm"
                    style={{
                      fontSize:
                        currentTheme.typography[
                          size.key as keyof ThemeTypography
                        ],
                    }}
                  >
                    Preview
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Spacing Tab */}
        <TabsContent value="spacing" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Layout className="h-4 w-4" />
                Border Radius
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {radiusPresets.map((radius) => (
                  <Button
                    key={radius}
                    variant={
                      currentTheme.spacing.radius === radius
                        ? "default"
                        : "outline"
                    }
                    size="sm"
                    onClick={() => updateSpacing({ radius })}
                  >
                    {radius === "9999px" ? "Full" : radius}
                  </Button>
                ))}
              </div>
              <div className="mt-4">
                <Label className="text-xs">Custom Radius</Label>
                <Input
                  className="mt-1"
                  value={currentTheme.spacing.radius}
                  onChange={(e) => updateSpacing({ radius: e.target.value })}
                  placeholder="0.5rem"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Box className="h-4 w-4" />
                Layout Sizes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs">Header Height</Label>
                <Input
                  value={currentTheme.spacing.headerHeight}
                  onChange={(e) =>
                    updateSpacing({ headerHeight: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Sidebar Width</Label>
                <Input
                  value={currentTheme.spacing.sidebarWidth}
                  onChange={(e) =>
                    updateSpacing({ sidebarWidth: e.target.value })
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Custom CSS */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Custom CSS</CardTitle>
          <CardDescription>
            Add custom CSS to further customize your theme
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={currentTheme.customCss || ""}
            onChange={(e) => setCustomCss(e.target.value)}
            placeholder=".my-custom-class { /* your styles */ }"
            className="font-mono text-xs min-h-[150px]"
          />
        </CardContent>
      </Card>

      {/* Save Custom Theme */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Save Custom Theme</CardTitle>
          <CardDescription>
            Save your customizations as a new theme
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              value={customThemeName}
              onChange={(e) => setCustomThemeName(e.target.value)}
              placeholder="My Custom Theme"
              className="max-w-xs"
            />
            <Button onClick={handleSaveCustomTheme}>
              <Save className="h-4 w-4 mr-2" />
              Save
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Live Preview */}
      {previewMode && (
        <div className="fixed inset-0 bg-background/95 z-50 overflow-auto p-8">
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Live Preview</h2>
              <Button variant="outline" onClick={() => setPreviewMode(false)}>
                Close Preview
              </Button>
            </div>

            {/* Sample UI Elements */}
            <Card>
              <CardHeader>
                <CardTitle>Sample Card</CardTitle>
                <CardDescription>This is how your theme looks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Button>Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="destructive">Destructive</Button>
                </div>
                <div className="flex gap-2">
                  <span className="bg-primary text-primary-foreground px-3 py-1 rounded text-sm">
                    Primary
                  </span>
                  <span className="bg-secondary text-secondary-foreground px-3 py-1 rounded text-sm">
                    Secondary
                  </span>
                  <span className="bg-muted text-muted-foreground px-3 py-1 rounded text-sm">
                    Muted
                  </span>
                  <span className="bg-destructive text-destructive-foreground px-3 py-1 rounded text-sm">
                    Destructive
                  </span>
                  <span className="bg-success text-success-foreground px-3 py-1 rounded text-sm">
                    Success
                  </span>
                  <span className="bg-warning text-warning-foreground px-3 py-1 rounded text-sm">
                    Warning
                  </span>
                </div>
                <div className="border p-4 rounded-md">
                  <Label>Sample Input</Label>
                  <Input className="mt-1" placeholder="Type something..." />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-chart-1 p-4 rounded text-chart-1-foreground">
                    Chart 1
                  </div>
                  <div className="bg-chart-2 p-4 rounded text-chart-2-foreground">
                    Chart 2
                  </div>
                  <div className="bg-chart-3 p-4 rounded text-chart-3-foreground">
                    Chart 3
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
