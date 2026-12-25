import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { attivaProtezione } from './protezione';

// sono Mr. Wolf: risolvo problemi
attivaProtezione();

createRoot(document.getElementById('root')!).render(<App />);

// la lettura con Gemini è stata tolta: si cancella la chiave eventualmente salvata sul dispositivo
try { localStorage.removeItem('spesasmart_chiave_gemini'); } catch { /* archiviazione non disponibile */ }
