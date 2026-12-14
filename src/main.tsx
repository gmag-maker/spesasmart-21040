import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { attivaProtezione } from './protezione';

// sono Mr. Wolf: risolvo problemi
attivaProtezione();

createRoot(document.getElementById('root')!).render(<App />);
