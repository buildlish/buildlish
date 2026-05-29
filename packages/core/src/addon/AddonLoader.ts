import { Logger } from '../logger';
import fs from 'fs';
import path from 'path';

export interface AddonManifest {
  name: string;
  version: string;
  description?: string;
  author?: string;
  dependencies?: string[];
  models?: string[];
  views?: string[];
  routes?: string[];
  hooks?: {
    onInstall?: string;
    onUninstall?: string;
    onEnable?: string;
    onDisable?: string;
  };
}

export interface LoadedAddon {
  manifest: AddonManifest;
  path: string;
  models: Map<string, any>;
  views: Map<string, any>;
  routes: Map<string, any>;
  enabled: boolean;
}

export class AddonLoader {
  private static instance: AddonLoader;
  private logger = new Logger();
  private addons: Map<string, LoadedAddon> = new Map();
  private addonsPath: string;

  private constructor() {
    this.addonsPath = process.env.ADDONS_PATH || '/app/addons';
  }

  static getInstance(): AddonLoader {
    if (!AddonLoader.instance) {
      AddonLoader.instance = new AddonLoader();
    }
    return AddonLoader.instance;
  }

  async loadAddons(): Promise<void> {
    this.logger.info(`Loading addons from ${this.addonsPath}`);

    // Create addons directory if it doesn't exist
    if (!fs.existsSync(this.addonsPath)) {
      fs.mkdirSync(this.addonsPath, { recursive: true });
      this.logger.info('Created addons directory');
      return;
    }

    // Scan for addon directories
    const dirs = fs.readdirSync(this.addonsPath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);

    for (const dir of dirs) {
      try {
        await this.loadAddon(dir);
      } catch (error) {
        this.logger.error(`Failed to load addon ${dir}:`, error);
      }
    }

    this.logger.info(`Loaded ${this.addons.size} addons`);
  }

  private async loadAddon(addonName: string): Promise<void> {
    const addonPath = path.join(this.addonsPath, addonName);
    const manifestPath = path.join(addonPath, 'manifest.json');

    // Check if manifest exists
    if (!fs.existsSync(manifestPath)) {
      this.logger.warn(`No manifest found for addon ${addonName}`);
      return;
    }

    // Load manifest
    const manifest: AddonManifest = JSON.parse(
      fs.readFileSync(manifestPath, 'utf-8')
    );

    this.logger.info(`Loading addon: ${manifest.name} v${manifest.version}`);

    const loadedAddon: LoadedAddon = {
      manifest,
      path: addonPath,
      models: new Map(),
      views: new Map(),
      routes: new Map(),
      enabled: true
    };

    // Load models
    if (manifest.models) {
      for (const modelFile of manifest.models) {
        const modelPath = path.join(addonPath, modelFile);
        if (fs.existsSync(modelPath)) {
          const model = await import(/* @vite-ignore */ modelPath);
          const modelName = path.basename(modelFile, '.js');
          loadedAddon.models.set(modelName, model.default || model);
          this.logger.debug(`Loaded model: ${modelName}`);
        }
      }
    }

    // Load views
    if (manifest.views) {
      for (const viewFile of manifest.views) {
        const viewPath = path.join(addonPath, viewFile);
        if (fs.existsSync(viewPath)) {
          const view = await import(/* @vite-ignore */ viewPath);
          const viewName = path.basename(viewFile, '.js');
          loadedAddon.views.set(viewName, view.default || view);
          this.logger.debug(`Loaded view: ${viewName}`);
        }
      }
    }

    // Load routes
    if (manifest.routes) {
      for (const routeFile of manifest.routes) {
        const routePath = path.join(addonPath, routeFile);
        if (fs.existsSync(routePath)) {
          const route = await import(/* @vite-ignore */ routePath);
          const routeName = path.basename(routeFile, '.js');
          loadedAddon.routes.set(routeName, route.default || route);
          this.logger.debug(`Loaded route: ${routeName}`);
        }
      }
    }

    // Run onEnable hook if exists
    if (manifest.hooks?.onEnable) {
      const hookPath = path.join(addonPath, manifest.hooks.onEnable);
      if (fs.existsSync(hookPath)) {
        const hook = await import(/* @vite-ignore */ hookPath);
        if (hook.default) {
          await hook.default();
        }
      }
    }

    this.addons.set(manifest.name, loadedAddon);
    this.logger.info(`Successfully loaded addon: ${manifest.name}`);
  }

  getAddon(name: string): LoadedAddon | undefined {
    return this.addons.get(name);
  }

  getAllAddons(): LoadedAddon[] {
    return Array.from(this.addons.values());
  }

  getEnabledAddons(): LoadedAddon[] {
    return this.getAllAddons().filter(addon => addon.enabled);
  }

  async enableAddon(name: string): Promise<void> {
    const addon = this.addons.get(name);
    if (!addon) {
      throw new Error(`Addon ${name} not found`);
    }

    addon.enabled = true;

    // Run onEnable hook
    if (addon.manifest.hooks?.onEnable) {
      const hookPath = path.join(addon.path, addon.manifest.hooks.onEnable);
      if (fs.existsSync(hookPath)) {
        const hook = await import(/* @vite-ignore */ hookPath);
        if (hook.default) {
          await hook.default();
        }
      }
    }

    this.logger.info(`Enabled addon: ${name}`);
  }

  async disableAddon(name: string): Promise<void> {
    const addon = this.addons.get(name);
    if (!addon) {
      throw new Error(`Addon ${name} not found`);
    }

    addon.enabled = false;

    // Run onDisable hook
    if (addon.manifest.hooks?.onDisable) {
      const hookPath = path.join(addon.path, addon.manifest.hooks.onDisable);
      if (fs.existsSync(hookPath)) {
        const hook = await import(/* @vite-ignore */ hookPath);
        if (hook.default) {
          await hook.default();
        }
      }
    }

    this.logger.info(`Disabled addon: ${name}`);
  }

  // Get all models from enabled addons
  getAddonModels(): Map<string, any> {
    const allModels = new Map<string, any>();

    for (const addon of this.getEnabledAddons()) {
      for (const [name, model] of addon.models) {
        allModels.set(`${addon.manifest.name}.${name}`, model);
      }
    }

    return allModels;
  }

  // Get all views from enabled addons
  getAddonViews(): Map<string, any> {
    const allViews = new Map<string, any>();

    for (const addon of this.getEnabledAddons()) {
      for (const [name, view] of addon.views) {
        allViews.set(`${addon.manifest.name}.${name}`, view);
      }
    }

    return allViews;
  }

  // Get all routes from enabled addons
  getAddonRoutes(): Map<string, any> {
    const allRoutes = new Map<string, any>();

    for (const addon of this.getEnabledAddons()) {
      for (const [name, route] of addon.routes) {
        allRoutes.set(`${addon.manifest.name}.${name}`, route);
      }
    }

    return allRoutes;
  }
}