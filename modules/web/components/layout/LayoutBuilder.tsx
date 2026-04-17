import React, { useState, useEffect } from "react";
import {
  Layout,
  Save,
  RotateCcw,
  Eye,
  Monitor,
  Maximize2,
  Columns,
  Square,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Copy,
  Layers,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  useCanvasEditor,
  canvasTemplates,
  CanvasItem,
  BlockType,
  useBlockRegistry,
} from "@/stores/layout";

interface LayoutBuilderProps {
  onSave?: (canvas: CanvasItem) => void;
  onPreview?: () => void;
}

const iconMap: Record<string, React.ElementType> = {
  Layout,
  Square,
  Monitor,
  Maximize2,
  Columns,
};

const templateIcons: Record<string, React.ElementType> = {
  "classic-sidebar": Layout,
  topbar: Monitor,
  fullscreen: Maximize2,
  split: Columns,
  floating: Square,
};

export const LayoutBuilder: React.FC<LayoutBuilderProps> = ({
  onSave,
  onPreview,
}) => {
  const {
    canvas,
    setCanvas,
    selectedId,
    selectItem,
    addItem,
    removeItem,
    updateItem,
  } = useCanvasEditor();
  const { components } = useBlockRegistry();
  const { setLayoutType } = useThemeStore();

  const [activeTab, setActiveTab] = useState("templates");
  const [previewMode, setPreviewMode] = useState(false);
  const [customLayoutName, setCustomLayoutName] = useState("");
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(
    new Set(["root"]),
  );

  useEffect(() => {
    if (!canvas) {
      const defaultTemplate = canvasTemplates[0];
      setCanvas(defaultTemplate.canvas);
    }
  }, []);

  const handleSelectTemplate = (template: (typeof canvasTemplates)[0]) => {
    setCanvas(JSON.parse(JSON.stringify(template.canvas)));
    selectItem(null);
    toast.success(`Applied "${template.name}" layout`);
  };

  const handleAddBlock = (type: BlockType, parentId: string) => {
    const newBlock: CanvasItem = {
      id: `${type}-${Date.now()}`,
      type,
      blockType: type,
      config: {},
      style: {},
      children: [],
    };
    addItem(parentId, newBlock);
    setExpandedNodes((prev) => new Set([...prev, parentId]));
    toast.success(`Added ${type} block`);
  };

  const handleDeleteBlock = (id: string) => {
    if (id === "root") {
      toast.error("Cannot delete root layout");
      return;
    }
    removeItem(id);
    toast.success("Block deleted");
  };

  const handleDuplicateBlock = (id: string) => {
    const findItem = (
      item: CanvasItem,
      targetId: string,
    ): CanvasItem | null => {
      if (item.id === targetId) return item;
      if (item.children) {
        for (const child of item.children) {
          const found = findItem(child, targetId);
          if (found) return found;
        }
      }
      return null;
    };

    const item = canvas ? findItem(canvas, id) : null;
    if (!item || !canvas) return;

    const duplicate: CanvasItem = {
      ...JSON.parse(JSON.stringify(item)),
      id: `${item.id}-copy-${Date.now()}`,
    };

    const parentId = findParentId(canvas, id);
    if (parentId) {
      addItem(parentId, duplicate);
      toast.success("Block duplicated");
    }
  };

  const findParentId = (
    item: CanvasItem,
    targetId: string,
    parentId: string = "",
  ): string | null => {
    if (item.children) {
      for (const child of item.children) {
        if (child.id === targetId) return item.id;
        const found = findParentId(child, targetId, item.id);
        if (found) return found;
      }
    }
    return null;
  };

  const findItemById = (item: CanvasItem, id: string): CanvasItem | null => {
    if (item.id === id) return item;
    if (item.children) {
      for (const child of item.children) {
        const found = findItemById(child, id);
        if (found) return found;
      }
    }
    return null;
  };

  const toggleExpanded = (id: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const renderBlockTree = (
    item: CanvasItem,
    depth: number = 0,
  ): React.ReactNode => {
    const isSelected = selectedId === item.id;
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = expandedNodes.has(item.id);
    const component = components.find(
      (c) => c.type === item.blockType || c.type === item.type,
    );

    return (
      <div key={item.id}>
        <button
          onClick={() => selectItem(item.id)}
          className={cn(
            "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-sm transition-colors",
            isSelected
              ? "bg-primary text-primary-foreground"
              : "hover:bg-accent",
          )}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleExpanded(item.id);
              }}
              className="shrink-0"
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          ) : (
            <span className="w-3" />
          )}

          <span className="shrink-0 text-xs opacity-70">
            {component?.name?.charAt(0) || item.type.charAt(0).toUpperCase()}
          </span>

          <span className="truncate flex-1">
            {component?.name || item.type}
          </span>

          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAddBlock("container" as BlockType, item.id);
              }}
              className="p-0.5 hover:bg-accent rounded"
            >
              <Plus className="h-3 w-3" />
            </button>
            {item.id !== "root" && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDuplicateBlock(item.id);
                  }}
                  className="p-0.5 hover:bg-accent rounded"
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteBlock(item.id);
                  }}
                  className="p-0.5 hover:bg-destructive hover:text-destructive-foreground rounded"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        </button>

        {hasChildren && isExpanded && (
          <div>
            {item.children!.map((child) => renderBlockTree(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const selectedItem =
    canvas && selectedId ? findItemById(canvas, selectedId) : null;

  const handleSaveLayout = () => {
    if (!customLayoutName.trim()) {
      toast.error("Please enter a layout name");
      return;
    }
    if (onSave && canvas) {
      onSave(canvas);
    }
    toast.success(`Layout "${customLayoutName}" saved`);
  };

  const handleApplyAndUse = () => {
    if (canvas) {
      setLayoutType("sidebar");
      if (onPreview) onPreview();
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Layout className="h-5 w-5" />
            Layout Builder
          </h2>
          <p className="text-sm text-muted-foreground">
            Design your app layout with blocks
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPreviewMode(!previewMode)}
          >
            <Eye className="h-4 w-4 mr-2" />
            {previewMode ? "Edit" : "Preview"}
          </Button>
          <Button variant="default" size="sm" onClick={handleApplyAndUse}>
            <Save className="h-4 w-4 mr-2" />
            Apply Layout
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Tree */}
        <div className="w-64 border-r flex flex-col">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex flex-col h-full"
          >
            <div className="p-2 border-b">
              <TabsList className="w-full">
                <TabsTrigger value="templates" className="flex-1">
                  Templates
                </TabsTrigger>
                <TabsTrigger value="blocks" className="flex-1">
                  Blocks
                </TabsTrigger>
                <TabsTrigger value="tree" className="flex-1">
                  Tree
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent
              value="templates"
              className="flex-1 m-0 p-4 overflow-auto"
            >
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground mb-4">
                  Choose a starting template
                </p>
                {canvasTemplates.map((template) => {
                  const Icon = templateIcons[template.id] || Layout;
                  return (
                    <button
                      key={template.id}
                      onClick={() => handleSelectTemplate(template)}
                      className="w-full flex items-center gap-3 p-3 rounded-lg border hover:border-primary hover:bg-accent/50 transition-all text-left"
                    >
                      <div className="p-2 rounded bg-muted">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium text-sm">
                          {template.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {template.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </TabsContent>

            <TabsContent
              value="blocks"
              className="flex-1 m-0 p-4 overflow-auto"
            >
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground mb-2">
                  Click to add to selected block
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {components.map((comp) => (
                    <button
                      key={comp.type}
                      onClick={() =>
                        selectedId
                          ? handleAddBlock(comp.type, selectedId)
                          : handleAddBlock(comp.type, "root")
                      }
                      className="flex items-center gap-2 p-2 rounded border hover:border-primary hover:bg-accent/50 transition-all text-left text-xs"
                      title={comp.description}
                    >
                      <Layers className="h-3 w-3 shrink-0" />
                      <span className="truncate">{comp.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="tree" className="flex-1 m-0 overflow-auto">
              {canvas && <div className="p-2">{renderBlockTree(canvas)}</div>}
            </TabsContent>
          </Tabs>
        </div>

        {/* Center - Preview / Properties */}
        <div className="flex-1 flex flex-col">
          {previewMode ? (
            <div className="flex-1 bg-muted/30 p-8 overflow-auto">
              <div
                className="bg-background border rounded-lg shadow-sm"
                style={{ height: "500px" }}
              >
                <CanvasPreview canvas={canvas} />
              </div>
            </div>
          ) : (
            <div className="flex-1 p-6 overflow-auto">
              {selectedItem ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Settings className="h-4 w-4" />
                      Block Properties
                    </CardTitle>
                    <CardDescription>
                      Configure the selected block
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Basic Info */}
                    <div className="p-3 rounded-lg bg-muted">
                      <div className="font-medium text-sm">
                        {components.find(
                          (c) =>
                            c.type === selectedItem.blockType ||
                            c.type === selectedItem.type,
                        )?.name || selectedItem.type}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ID: {selectedItem.id}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDuplicateBlock(selectedItem.id)}
                        className="flex-1"
                      >
                        <Copy className="h-4 w-4 mr-1" /> Duplicate
                      </Button>
                      {selectedItem.id !== "root" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteBlock(selectedItem.id)}
                          className="flex-1 text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-1" /> Delete
                        </Button>
                      )}
                    </div>

                    <Separator />

                    {/* Visibility */}
                    <div className="flex items-center justify-between">
                      <Label>Visible</Label>
                      <Switch
                        checked={selectedItem.visible !== false}
                        onCheckedChange={(checked) =>
                          updateItem(selectedItem.id, { visible: checked })
                        }
                      />
                    </div>

                    <Separator />

                    {/* Style Editor */}
                    <div className="space-y-3">
                      <Label className="text-sm">Style</Label>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Width</Label>
                          <Input
                            className="h-8"
                            placeholder="100%"
                            value={(selectedItem.style?.width as string) || ""}
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  width: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Height</Label>
                          <Input
                            className="h-8"
                            placeholder="auto"
                            value={(selectedItem.style?.height as string) || ""}
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  height: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Padding</Label>
                          <Input
                            className="h-8"
                            placeholder="1rem"
                            value={
                              (selectedItem.style?.padding as string) || ""
                            }
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  padding: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Margin</Label>
                          <Input
                            className="h-8"
                            placeholder="0"
                            value={(selectedItem.style?.margin as string) || ""}
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  margin: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Gap</Label>
                          <Input
                            className="h-8"
                            placeholder="0.5rem"
                            value={(selectedItem.style?.gap as string) || ""}
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  gap: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Border Radius</Label>
                          <Input
                            className="h-8"
                            placeholder="0.5rem"
                            value={
                              (selectedItem.style?.borderRadius as string) || ""
                            }
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  borderRadius: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1 col-span-2">
                          <Label className="text-xs">Background</Label>
                          <Input
                            className="h-8"
                            placeholder="hsl(var(--background))"
                            value={
                              (selectedItem.style?.background as string) || ""
                            }
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  background: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1 col-span-2">
                          <Label className="text-xs">Color</Label>
                          <Input
                            className="h-8"
                            placeholder="hsl(var(--foreground))"
                            value={(selectedItem.style?.color as string) || ""}
                            onChange={(e) =>
                              updateItem(selectedItem.id, {
                                style: {
                                  ...selectedItem.style,
                                  color: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Select a block from the tree to edit its properties</p>
                    <p className="text-sm mt-2">
                      Or choose a template to get started
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Panel - Save */}
        <div className="w-64 border-l p-4">
          <div className="space-y-4">
            <div>
              <Label className="text-sm">Save Custom Layout</Label>
              <Input
                className="mt-1"
                placeholder="My Custom Layout"
                value={customLayoutName}
                onChange={(e) => setCustomLayoutName(e.target.value)}
              />
            </div>
            <Button className="w-full" onClick={handleSaveLayout}>
              <Save className="h-4 w-4 mr-2" />
              Save Layout
            </Button>

            <Separator />

            <div>
              <Label className="text-sm">Quick Actions</Label>
              <div className="mt-2 space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() =>
                    canvas &&
                    setCanvas(
                      JSON.parse(JSON.stringify(canvasTemplates[0].canvas)),
                    )
                  }
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Reset to Default
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    const json = JSON.stringify(canvas, null, 2);
                    navigator.clipboard.writeText(json);
                    toast.success("Layout JSON copied to clipboard");
                  }}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy JSON
                </Button>
              </div>
            </div>

            <Separator />

            <div>
              <Label className="text-sm">Layout Tips</Label>
              <ul className="text-xs text-muted-foreground mt-2 space-y-1">
                <li>• Click a block in the tree to edit</li>
                <li>• Use + button to add child blocks</li>
                <li>• Drag blocks to reorder</li>
                <li>• Use presets for quick starts</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Simple canvas preview component
const CanvasPreview: React.FC<{ canvas: CanvasItem | null }> = ({ canvas }) => {
  if (!canvas) return null;

  const renderItem = (item: CanvasItem): React.ReactNode => {
    const style: React.CSSProperties = {
      ...item.style,
      display: item.flex ? "flex" : undefined,
      flexDirection: item.flex?.direction === "column" ? "column" : "row",
      flexWrap: item.flex?.wrap,
      justifyContent: item.flex?.justify,
      alignItems: item.flex?.align,
      gap: item.flex?.gap || item.style?.gap,
    };

    const component =
      {
        header: "Header",
        sidebar: "Sidebar",
        content: "Content",
        footer: "Footer",
        navigation: "Nav",
        search: "🔍",
        "user-menu": "👤",
        notification: "🔔",
        slot: "⬜",
        container: "Container",
        layout: null,
      }[item.blockType || item.type] || item.type;

    if (item.visible === false) return null;

    return (
      <div
        key={item.id}
        style={style}
        className={cn(
          "border border-dashed border-muted-foreground/30 m-0.5 p-0.5",
          item.type === "layout" && "flex",
        )}
      >
        {component && (
          <div className="text-xs text-muted-foreground p-1 bg-muted/30 rounded">
            {component}
          </div>
        )}
        {item.children?.map((child) => renderItem(child))}
      </div>
    );
  };

  return (
    <div className="w-full h-full overflow-auto p-4">{renderItem(canvas)}</div>
  );
};

export default LayoutBuilder;
