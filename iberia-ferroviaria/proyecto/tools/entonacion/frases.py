"""Marcas de escucha a partir de las dos alineaciones ya verificadas."""
from argparse import ArgumentParser
import json
from pathlib import Path


def marks(folder, take, digest):
    row = json.loads((folder / (take["id"] + ".json")).read_text(encoding="utf-8"))
    if row["source"] != take[digest] or row["id"] != take["id"]:
        raise ValueError(f"{take['id']}: la alineación no corresponde al audio")
    words = row["words"]
    # Anticipar 60 ms para no perder la consonante al saltar.
    starts = [max(0, round(words[i][2][0] * 100) - 6)
              for i, *_ in take["phrasings"]]
    if not starts or any(a >= b for a, b in zip(starts, starts[1:])):
        raise ValueError(f"{take['id']}: revisar la división en frases")
    return [word[0] for word in words], starts


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("originales", type=Path)
    parser.add_argument("editadas", type=Path)
    args = parser.parse_args()
    data = json.loads(args.manifest.read_text(encoding="utf-8"))
    count = 0
    for take in data["takes"]:
        a, raw = marks(args.originales, take, "source")
        b, current = marks(args.editadas, take, "sha256")
        if a != b or current[-1] >= take["duration"] * 100:
            raise ValueError(f"{take['id']}: texto o duración incompatibles")
        take["cues"] = list(zip(raw, current))
        count += len(raw)
    args.manifest.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                             encoding="utf-8")
    print(f"{len(data['takes'])} diálogos · {count} pares de marcas")


if __name__ == "__main__":
    main()
