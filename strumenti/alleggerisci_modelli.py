"""Prepara i modelli di lettura per il telefono a partire da PP-OCRv6 small (PaddleOCR, Apache 2.0).

1. il lettore conserva solo i caratteri che servono per una lista in italiano (da 18.710 a poco piu' di 100)
2. i pesi si salvano a 16 bit: il file si dimezza, la lettura non cambia

Uso: pip install onnx rapidocr && python strumenti/alleggerisci_modelli.py <cartella dei modelli di rapidocr>
"""
import json, sys
import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

CARATTERI = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789àèéìòùÀÈÉÌÒÙ.,'’\"-+/×&%():;*@½°€"


def a_16_bit(modello):
    g = modello.graph
    cast = []
    for i, init in enumerate(list(g.initializer)):
        a = numpy_helper.to_array(init)
        if a.dtype != np.float32 or a.size < 256:
            continue
        nome = init.name
        g.initializer.remove(init)
        g.initializer.append(numpy_helper.from_array(a.astype(np.float16), nome + "_16"))
        cast.append(helper.make_node("Cast", [nome + "_16"], [nome], to=TensorProto.FLOAT, name=f"cast16_{i}"))
    nodi = cast + list(g.node)
    del g.node[:]
    g.node.extend(nodi)


origine = sys.argv[1]
det = onnx.load(f"{origine}/PP-OCRv6_det_small.onnx")
a_16_bit(det)
onnx.save(det, "public/lettore/trova.onnx")

rec = onnx.load(f"{origine}/PP-OCRv6_rec_small.onnx")
dizionario = [p.value for p in rec.metadata_props if p.key == "character"][0].split("\n")
classi = [""] + dizionario + [" "]  # 0 = nessun carattere
for init in list(rec.graph.initializer):
    if init.name == "linear_8.w_0":
        pesi = init
    elif init.name == "linear_8.b_0":
        soglie = init
w, b = numpy_helper.to_array(pesi), numpy_helper.to_array(soglie)
assert w.shape[1] == len(classi), (w.shape, len(classi))
tenuti = [0] + [classi.index(c) for c in CARATTERI if c in classi] + [len(classi) - 1]
print("mancano nel modello:", [c for c in CARATTERI if c not in classi])
for vecchio, a in ((pesi, w[:, tenuti]), (soglie, b[tenuti])):
    rec.graph.initializer.remove(vecchio)
    rec.graph.initializer.append(numpy_helper.from_array(a.copy(), vecchio.name))
del rec.metadata_props[:]
del rec.graph.value_info[:]
rec.graph.output[0].type.tensor_type.shape.dim[2].dim_value = len(tenuti)
a_16_bit(rec)
onnx.save(rec, "public/lettore/leggi.onnx")
json.dump([classi[i] for i in tenuti], open("src/caratteri.json", "w", encoding="utf-8"), ensure_ascii=False)
