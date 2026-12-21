import { createRoot } from 'react-dom/client';
import { App } from './app';
import './styles/base.css';
import './styles/layout.css';
import './styles/tables.css';
import './styles/planning.css';
import './styles/principal-shell.css';
import './styles/footer.css';

const root = document.getElementById('root');
if (!root) throw new Error('Falta la raíz de PowerChost.');
createRoot(root).render(<App />);
