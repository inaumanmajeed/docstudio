import { createRoot } from 'react-dom/client';
import { content } from 'docstudio-docs';
import { DocsApp } from './DocsApp.js';

const mount = document.getElementById('root');
if (mount !== null) createRoot(mount).render(<DocsApp content={content} />);
