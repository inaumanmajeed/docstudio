import { useState } from 'react';
import { Designer } from 'docstudio/designer';
import { FeaturePreview } from './FeaturePreview.js';

export function App(): React.JSX.Element {
  const [tab, setTab] = useState<'designer' | 'preview'>('designer');
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', gap: 8, padding: 8, borderBottom: '1px solid #d8dbdc' }}>
        <button onClick={() => setTab('preview')} disabled={tab === 'preview'}>
          Feature preview
        </button>
        <button onClick={() => setTab('designer')} disabled={tab === 'designer'}>
          Designer
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        {tab === 'preview' ? (
          <FeaturePreview />
        ) : (
          <Designer
            onSubmit={({ template, data }) => {
              console.log('DocStudio Medical Report Template:', template);
              console.log('DocStudio Medical Report Data:', data);
            }}
          />
        )}
      </div>
    </div>
  );
}
