import { createRoot } from 'react-dom/client';
import { App } from './App.js';

const mount = document.getElementById('root');
if (mount !== null) createRoot(mount).render(<App />);
