import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docsSidebar: [
    'intro',
    {
      type: 'category',
      label: 'Getting Started',
      items: [
        'getting-started/installation',
      ],
    },
    {
      type: 'category',
      label: 'Core Concepts',
      items: [
        'core-concepts/architecture',
        'core-concepts/models',
        'core-concepts/views',
        'core-concepts/widgets',
        'core-concepts/business-logic',
        'core-concepts/security',
        'core-concepts/api',
        'core-concepts/i18n',
        'core-concepts/document-templates',
      ],
    },
    {
      type: 'category',
      label: 'Guides',
      items: [
        'guides/module-tutorial',
      ],
    },
  ],
};

export default sidebars;
