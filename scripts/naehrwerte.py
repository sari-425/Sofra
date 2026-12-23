#!/usr/bin/env python3
"""Erzeugt src/content/naehrwerte.json aus USDA FoodData Central, SR Legacy (gemeinfrei).

Aufruf: python3 scripts/naehrwerte.py <entpackter Ordner mit food.csv und food_nutrient.csv>
Download: https://fdc.nal.usda.gov/download-datasets
"""
import csv, json, pathlib, re, sys

src = pathlib.Path(sys.argv[1])
root = pathlib.Path(__file__).resolve().parent.parent
ids = set(re.findall(r"fdc: (\d+)", (root / "src/content/zutaten.ts").read_text()))
FIELDS = {"1008": "kcal", "1003": "protein", "1004": "fat", "1005": "carbs", "1079": "fiber"}
out = {i: {} for i in ids}
for r in csv.DictReader(open(src / "food.csv")):
    if r["fdc_id"] in ids:
        out[r["fdc_id"]]["source"] = r["description"]
for r in csv.DictReader(open(src / "food_nutrient.csv")):
    if r["fdc_id"] in ids and r["nutrient_id"] in FIELDS:
        out[r["fdc_id"]][FIELDS[r["nutrient_id"]]] = float(r["amount"])
for i, v in out.items():
    missing = {"source", "kcal", "protein", "fat", "carbs"} - v.keys()
    if missing:
        sys.exit(f"FDC {i}: es fehlt {missing}")
    v.setdefault("fiber", 0)
(root / "src/content/naehrwerte.json").write_text(json.dumps(dict(sorted(out.items())), ensure_ascii=False, indent=1) + "\n")
print(len(out), "Einträge")
