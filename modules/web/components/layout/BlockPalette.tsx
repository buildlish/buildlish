import React, { useState } from "react";
import {
  Layout,
  Square,
  Menu,
  Search,
  Bell,
  User,
  ChevronRight,
  FileText,
  BarChart3,
  CreditCard,
  LayoutGrid,
  Heading,
  Box,
  Trash2,
  Copy,
  Monitor,
  Maximize2,
  Columns,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  useBlockRegistry,
  canvasTemplates,
  CanvasItem,
  BlockType,
} from "@/stores/layout";

const iconMap: Record<string, React.ElementType> = {
  Layout,
  Square,
  Menu,
  Search,
  Bell,
  User,
  ChevronRight,
  FileText,
  BarChart3,
  CreditCard,
  LayoutGrid,
  Heading,
  Box,
  Monitor,
  Maximize2,
  Columns,
};

const BlockIcon: React.FC<{ type: string; className?: string }> = ({
  type,
  className,
}) => {
  const iconName =
    type.charAt(0).toUpperCase() +
    type.slice(1).replace(/-([a-z])/g, (g) => g[1]?.toUpperCase() || "");
  const Icon = iconMap[iconName] || Box;
  return <Icon className={className} />;
};

interface BlockPaletteProps {
  onAddBlock: (type: BlockType, parentId: string) => void;
  parentId: string;
}

export const BlockPalette: React.FC<BlockPaletteProps> = ({
  onAddBlock,
  parentId,
}) => {
  const { components } = useBlockRegistry();
  const [search, setSearch] = useState("");

  const categories = [
    { id: "layout", label: "Layout", icon: Layout },
    { id: "navigation", label: "Navigation", icon: Menu },
    { id: "content", label: "Content", icon: FileText },
    { id: "display", label: "Display", icon: CreditCard },
    { id: "input", label: "Input", icon: Input },
  ];

  const filteredComponents = components.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.type.includes(search.toLowerCase()),
  );

  const getComponentsByCategory = (category: string) =>
    filteredComponents.filter((c) => c.category === category);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search blocks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>

      <ScrollArea className="h-[300px]">
        {categories.map((category) => {
          const categoryComponents = getComponentsByCategory(category.id);
          if (categoryComponents.length === 0) return null;

          const Icon = category.icon;

          return (
            <div key={category.id} className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{category.label}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {categoryComponents.map((component) => (
                  <button
                    key={component.type}
                    onClick={() => onAddBlock(component.type, parentId)}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded-md border hover:bg-accent hover:text-accent-foreground transition-colors text-left",
                      "text-xs",
                    )}
                    title={component.description}
                  >
                    <BlockIcon
                      type={component.type}
                      className="h-4 w-4 shrink-0"
                    />
                    <span className="truncate">{component.name}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </ScrollArea>
    </div>
  );
};

interface BlockPropertiesProps {
  selectedItem: CanvasItem | null;
  onUpdate: (updates: Partial<CanvasItem>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

export const BlockProperties: React.FC<BlockPropertiesProps> = ({
  selectedItem,
  onUpdate,
  onDelete,
  onDuplicate,
}) => {
  const { getComponent } = useBlockRegistry();

  if (!selectedItem) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
        Select a block to edit its properties
      </div>
    );
  }

  const component = getComponent(
    (selectedItem.blockType || selectedItem.type) as BlockType,
  );

  const handleStyleChange = (key: string, value: string | number) => {
    onUpdate({
      style: {
        ...selectedItem.style,
        [key]: value,
      },
    });
  };

  const handleConfigChange = (key: string, value: any) => {
    onUpdate({
      config: {
        ...selectedItem.config,
        [key]: value,
      },
    });
  };

  const styleFields = [
    {
      key: "width",
      label: "Width",
      type: "text" as const,
      placeholder: "100%",
    },
    {
      key: "height",
      label: "Height",
      type: "text" as const,
      placeholder: "auto",
    },
    {
      key: "minWidth",
      label: "Min Width",
      type: "text" as const,
      placeholder: "0",
    },
    {
      key: "minHeight",
      label: "Min Height",
      type: "text" as const,
      placeholder: "0",
    },
    {
      key: "maxWidth",
      label: "Max Width",
      type: "text" as const,
      placeholder: "none",
    },
    {
      key: "maxHeight",
      label: "Max Height",
      type: "text" as const,
      placeholder: "none",
    },
    {
      key: "padding",
      label: "Padding",
      type: "text" as const,
      placeholder: "1rem",
    },
    { key: "margin", label: "Margin", type: "text" as const, placeholder: "0" },
    { key: "gap", label: "Gap", type: "text" as const, placeholder: "0.5rem" },
    {
      key: "borderRadius",
      label: "Border Radius",
      type: "text" as const,
      placeholder: "0",
    },
  ];

  const flexFields = [
    {
      key: "flexDirection",
      label: "Direction",
      type: "select" as const,
      options: [
        { value: "row", label: "Row" },
        { value: "column", label: "Column" },
        { value: "row-reverse", label: "Row Reverse" },
        { value: "column-reverse", label: "Column Reverse" },
      ],
    },
    {
      key: "justifyContent",
      label: "Justify",
      type: "select" as const,
      options: [
        { value: "flex-start", label: "Start" },
        { value: "flex-end", label: "End" },
        { value: "center", label: "Center" },
        { value: "space-between", label: "Space Between" },
        { value: "space-around", label: "Space Around" },
      ],
    },
    {
      key: "alignItems",
      label: "Align",
      type: "select" as const,
      options: [
        { value: "flex-start", label: "Start" },
        { value: "flex-end", label: "End" },
        { value: "center", label: "Center" },
        { value: "stretch", label: "Stretch" },
      ],
    },
    {
      key: "flexWrap",
      label: "Wrap",
      type: "select" as const,
      options: [
        { value: "nowrap", label: "No Wrap" },
        { value: "wrap", label: "Wrap" },
        { value: "wrap-reverse", label: "Wrap Reverse" },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Block Info */}
      <div className="flex items-center gap-2 p-3 rounded-md bg-muted">
        <BlockIcon
          type={selectedItem.blockType || selectedItem.type}
          className="h-5 w-5"
        />
        <div>
          <div className="font-medium text-sm">
            {component?.name || selectedItem.type}
          </div>
          <div className="text-xs text-muted-foreground">
            {component?.description}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onDuplicate}
          className="flex-1"
        >
          <Copy className="h-4 w-4 mr-1" /> Copy
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          className="flex-1 text-destructive"
        >
          <Trash2 className="h-4 w-4 mr-1" /> Delete
        </Button>
      </div>

      <Separator />

      {/* Visibility */}
      <div className="flex items-center justify-between">
        <Label>Visible</Label>
        <Switch
          checked={selectedItem.visible !== false}
          onCheckedChange={(checked) => onUpdate({ visible: checked })}
        />
      </div>

      <Separator />

      {/* Style Properties */}
      <div>
        <h4 className="text-sm font-medium mb-3">Style</h4>
        <div className="space-y-3">
          {styleFields.map((field) => (
            <div key={field.key} className="space-y-1">
              <Label className="text-xs">{field.label}</Label>
              {field.type === "select" ? (
                <Select
                  value={
                    (selectedItem.style[
                      field.key as keyof typeof selectedItem.style
                    ] as string) || ""
                  }
                  onValueChange={(value) => handleStyleChange(field.key, value)}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options?.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="h-8"
                  placeholder={field.placeholder}
                  value={
                    (selectedItem.style[
                      field.key as keyof typeof selectedItem.style
                    ] as string) || ""
                  }
                  onChange={(e) => handleStyleChange(field.key, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <Separator />

      {/* Flex Properties */}
      <div>
        <h4 className="text-sm font-medium mb-3">Flex Layout</h4>
        <div className="space-y-3">
          {flexFields.map((field) => (
            <div key={field.key} className="space-y-1">
              <Label className="text-xs">{field.label}</Label>
              <Select
                value={
                  (selectedItem.flex?.[
                    field.key as keyof typeof selectedItem.flex
                  ] as string) || ""
                }
                onValueChange={(value) => {
                  const currentFlex = selectedItem.flex || {};
                  onUpdate({
                    flex: {
                      ...currentFlex,
                      [field.key]: value,
                    },
                  });
                }}
              >
                <SelectTrigger className="h-8">
                  <SelectValue placeholder="Select..." />
                </SelectTrigger>
                <SelectContent>
                  {field.options?.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
      </div>

      <Separator />

      {/* Position Properties */}
      <div>
        <h4 className="text-sm font-medium mb-3">Position</h4>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Position Type</Label>
            <Select
              value={selectedItem.position?.type || "static"}
              onValueChange={(value: any) => {
                const currentPos = selectedItem.position || {};
                onUpdate({
                  position: {
                    ...currentPos,
                    type: value,
                  },
                });
              }}
            >
              <SelectTrigger className="h-8">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="static">Static</SelectItem>
                <SelectItem value="relative">Relative</SelectItem>
                <SelectItem value="absolute">Absolute</SelectItem>
                <SelectItem value="fixed">Fixed</SelectItem>
                <SelectItem value="sticky">Sticky</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {selectedItem.position?.type !== "static" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Top</Label>
                  <Input
                    className="h-8"
                    placeholder="0"
                    value={selectedItem.position?.top || ""}
                    onChange={(e) => {
                      const currentPos = selectedItem.position || {
                        type: "relative",
                      };
                      onUpdate({
                        position: { ...currentPos, top: e.target.value },
                      });
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Bottom</Label>
                  <Input
                    className="h-8"
                    placeholder="auto"
                    value={selectedItem.position?.bottom || ""}
                    onChange={(e) => {
                      const currentPos = selectedItem.position || {
                        type: "relative",
                      };
                      onUpdate({
                        position: { ...currentPos, bottom: e.target.value },
                      });
                    }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Left</Label>
                  <Input
                    className="h-8"
                    placeholder="0"
                    value={selectedItem.position?.left || ""}
                    onChange={(e) => {
                      const currentPos = selectedItem.position || {
                        type: "relative",
                      };
                      onUpdate({
                        position: { ...currentPos, left: e.target.value },
                      });
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Right</Label>
                  <Input
                    className="h-8"
                    placeholder="auto"
                    value={selectedItem.position?.right || ""}
                    onChange={(e) => {
                      const currentPos = selectedItem.position || {
                        type: "relative",
                      };
                      onUpdate({
                        position: { ...currentPos, right: e.target.value },
                      });
                    }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Z-Index</Label>
                <Input
                  className="h-8"
                  type="number"
                  placeholder="0"
                  value={selectedItem.position?.zIndex?.toString() || ""}
                  onChange={(e) => {
                    const currentPos = selectedItem.position || {
                      type: "relative",
                    };
                    onUpdate({
                      position: {
                        ...currentPos,
                        zIndex: parseInt(e.target.value) || 0,
                      },
                    });
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <Separator />

      {/* Custom Props from Component Schema */}
      {component?.schema?.props && (
        <div>
          <h4 className="text-sm font-medium mb-3">Component Properties</h4>
          <div className="space-y-3">
            {Object.entries(component.schema.props).map(
              ([key, schema]: [string, any]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{schema.label}</Label>
                  {schema.type === "select" ? (
                    <Select
                      value={selectedItem.config[key] || schema.default || ""}
                      onValueChange={(value) => handleConfigChange(key, value)}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {schema.options?.map((opt: any) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : schema.type === "boolean" ? (
                    <Switch
                      checked={selectedItem.config[key] || false}
                      onCheckedChange={(checked) =>
                        handleConfigChange(key, checked)
                      }
                    />
                  ) : (
                    <Input
                      className="h-8"
                      type={schema.type === "number" ? "number" : "text"}
                      placeholder={schema.default?.toString() || ""}
                      value={selectedItem.config[key]?.toString() || ""}
                      onChange={(e) => handleConfigChange(key, e.target.value)}
                    />
                  )}
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface TemplateGalleryProps {
  onSelectTemplate: (template: (typeof canvasTemplates)[0]) => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  onSelectTemplate,
}) => {
  const templateIcons: Record<string, React.ElementType> = {
    "classic-sidebar": Layout,
    topbar: Monitor,
    fullscreen: Maximize2,
    split: Columns,
    floating: Square,
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {canvasTemplates.map((template) => {
        const Icon = templateIcons[template.id] || Layout;

        return (
          <button
            key={template.id}
            onClick={() => onSelectTemplate(template)}
            className="group relative flex flex-col items-center p-4 rounded-lg border-2 border-dashed hover:border-primary hover:bg-accent/50 transition-all"
          >
            <div className="mb-3 p-3 rounded-lg bg-muted group-hover:bg-primary/10 transition-colors">
              <Icon className="h-6 w-6" />
            </div>
            <div className="text-sm font-medium">{template.name}</div>
            <div className="text-xs text-muted-foreground text-center mt-1">
              {template.description}
            </div>
          </button>
        );
      })}
    </div>
  );
};
