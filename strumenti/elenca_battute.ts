// Elenco [nome del file, testo] delle battute, per strumenti/registra_battute.py
import { BATTUTE, nomeAudio } from '../src/battute';
console.log(JSON.stringify(Object.values(BATTUTE).flat().map(b => [nomeAudio(b), b])));
