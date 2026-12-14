import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initNetlifyBadgeGuard} from './utils/netlifyBadgeGuard.ts';

initNetlifyBadgeGuard();

createRoot(document.getElementById('root')!).render(<App />);
