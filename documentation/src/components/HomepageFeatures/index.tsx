import type {ReactNode} from 'react';
import clsx from 'clsx';
import Heading from '@theme/Heading';
import styles from './styles.module.css';

type FeatureItem = {
  title: string;
  description: ReactNode;
};

const FeatureList: FeatureItem[] = [
  {
    title: 'Modular Architecture',
    description: (
      <>
        Build self-contained modules with models, views, business logic, and translations.
        Drop them into the <code>modules/</code> directory and they auto-discover at startup.
      </>
    ),
  },
  {
    title: 'Declarative Views',
    description: (
      <>
        Define list, form, kanban, and calendar views as JSON. The framework handles rendering,
        pagination, filtering, and inline editing automatically.
      </>
    ),
  },
  {
    title: 'Built-in Business Engine',
    description: (
      <>
        Workflows, computed fields, server actions, lifecycle hooks, onchange handlers,
        and auto-incrementing sequences — all built into the model layer.
      </>
    ),
  },
  {
    title: 'Auto-Generated REST API',
    description: (
      <>
        Every model gets 14+ REST endpoints automatically — CRUD, bulk operations,
        server actions, onchange, import/export, and reports. No boilerplate.
      </>
    ),
  },
  {
    title: 'Multi-Tenant Security',
    description: (
      <>
        Three-layer security with ACL (model access), record rules (row-level filtering),
        and field security (column-level visibility). All enforced automatically.
      </>
    ),
  },
  {
    title: 'Full i18n Support',
    description: (
      <>
        UI translations with auto-discovery, field-level JSONB translations,
        RTL layout support, and a built-in translation editor widget.
      </>
    ),
  },
];

function Feature({title, description}: FeatureItem) {
  return (
    <div className={clsx('col col--4')}>
      <div className="text--center padding-horiz--md" style={{paddingTop: '2rem'}}>
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function HomepageFeatures(): ReactNode {
  return (
    <section className={styles.features}>
      <div className="container">
        <div className="row">
          {FeatureList.map((props, idx) => (
            <Feature key={idx} {...props} />
          ))}
        </div>
      </div>
    </section>
  );
}
