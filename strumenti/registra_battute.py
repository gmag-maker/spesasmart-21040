"""Registra le battute di src/battute.ts con una voce neurale italiana (Kokoro, voce if_sara),
precedute da un fischio di richiamo, a una o a due tonalità. Gira solo sul computer: l'app usa gli MP3 già pronti.

  npx tsx strumenti/elenca_battute.ts > battute.json
  pip install kokoro-onnx soundfile        (serve anche ffmpeg)
  modelli: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  python strumenti/registra_battute.py battute.json CARTELLA_MODELLI public/battute
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

SR = 24000
# pronunce che il fonetizzatore sbaglia
CORREZIONI = {'aʃʊɡˈatɪ': 'aʃˈuɡatɪ', 'kapˈita': 'kˈapita', 'volˈɛva': 'volˈeva', 'fˈaːi': 'fˈaj', 'dˈaːi': 'dˈaj',
              # dialetto romagnolo: gh'è, pataca
              'dʒˌiˈakːa': 'ɡˈɛ', 'pˈataka': 'patˈaka', 'bˈɛvɪ': 'bˈevɪ', 'bˈota': 'bˈɔta'}
# (inizio Hz, fine Hz, secondi, pausa dopo)
FISCHI = [
    [(1500, 2500, .16, .07), (2500, 2050, .26, .28)],
    [(1900, 1900, .10, .06), (1900, 1900, .10, .06), (1900, 2800, .24, .28)],
    [(2300, 1700, .18, .06), (1700, 2600, .28, .28)],
]
# doppia tonalità, come i fischietti da bagnino a due canne: due note insieme
# (nota bassa Hz, nota alta Hz, secondi, pausa dopo, trillo Hz)
FISCHI_DOPPI = [
    [(2050, 2560, .13, .07, 0), (2050, 2560, .40, .28, 0)],     # corto e lungo
    [(2350, 2940, .22, .04, 0), (1850, 2310, .36, .28, 0)],     # alto e basso
    [(2100, 2620, .12, .06, 0), (2100, 2620, .48, .28, 26)],    # corto e lungo trillato
]

def fischio(note):
    rng, pezzi = np.random.default_rng(7), []
    for a, b, durata, pausa in note:
        t = np.arange(int(SR * durata)) / SR
        x = t / durata
        f = a + (b - a) * (3 * x**2 - 2 * x**3) + 12 * np.sin(2 * np.pi * 6 * t)
        fase = 2 * np.pi * np.cumsum(f) / SR
        inviluppo = np.minimum(1, np.minimum(t / .02, (durata - t) / .05)).clip(0)
        soffio = np.convolve(rng.normal(size=t.size), [1, -1], 'same') * .012
        pezzi += [(np.sin(fase) + .06 * np.sin(2 * fase) + soffio) * inviluppo * .22, np.zeros(int(SR * pausa))]
    return np.concatenate(pezzi)

def fischio_doppio(note):
    rng, pezzi = np.random.default_rng(11), []
    for bassa, alta, durata, pausa, trillo in note:
        t = np.arange(int(SR * durata)) / SR
        attacco = 1 - .06 * np.exp(-t / .012)  # la nota sale appena parte il fiato
        voci = 0
        for f, forza in ((bassa, 1), (alta, .8)):
            fase = 2 * np.pi * np.cumsum(f * attacco * (1 + .004 * np.sin(2 * np.pi * (trillo or 5) * t))) / SR
            voci = voci + forza * (np.sin(fase) + .05 * np.sin(2 * fase))
        if trillo: voci = voci * (.7 + .3 * np.sin(2 * np.pi * trillo * t))
        inviluppo = np.minimum(1, np.minimum(t / .012, (durata - t) / .04)).clip(0)
        soffio = np.convolve(rng.normal(size=t.size), [1, -1], 'same') * .03
        pezzi += [(voci + soffio) * inviluppo * .13, np.zeros(int(SR * pausa))]
    return np.concatenate(pezzi)

# un fischio semplice e uno doppio, alternati
RICHIAMI = [f for coppia in zip(map(fischio, FISCHI), map(fischio_doppio, FISCHI_DOPPI)) for f in coppia]

def salva(audio, dove):
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, audio, SR)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w.name, '-ac', '1', '-b:a', '48k', '-map_metadata', '-1', str(dove)], check=True)

elenco, modelli, uscita = json.load(open(sys.argv[1], encoding='utf-8')), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
uscita.mkdir(parents=True, exist_ok=True)
# si registrano solo le battute nuove; quelle tolte dall'elenco si cancellano (per rifarne una, eliminare il suo MP3)
nomi = {nome for nome, _ in elenco}
for v in uscita.glob('*.mp3'):
    if v.stem not in nomi: v.unlink()
k = Kokoro(str(modelli / 'kokoro-v1.0.onnx'), str(modelli / 'voices-v1.0.bin'))
for i, (nome, testo) in enumerate(elenco):
    if (uscita / f'{nome}.mp3').exists(): continue
    fonemi = k.tokenizer.phonemize(testo, 'it')
    for a, b in CORREZIONI.items(): fonemi = fonemi.replace(a, b)
    voce, _ = k.create(fonemi, voice='if_sara', speed=1.0, is_phonemes=True)
    salva(np.concatenate([RICHIAMI[i % len(RICHIAMI)], voce / np.abs(voce).max() * .85, np.zeros(SR // 10)]), uscita / f'{nome}.mp3')
