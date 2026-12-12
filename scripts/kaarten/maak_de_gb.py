# Maakt src/pages/kind/vakken/kaartdata_de_gb.ts: kaarten van Duitsland (deelstaten) en het Verenigd Koninkrijk
# (Engelse regio's plus Schotland, Wales en Noord-Ierland) voor Topografie.
# Bron: Natural Earth (publiek domein), ne_10m_admin_1_states_provinces en ne_10m_admin_0_countries (geojson,
# github.com/nvkelso/natural-earth-vector). Voorbereid met mapshaper (zie de stappen hieronder in VOORBEREIDEN).
# Namen komen uit de taalpakketten (ui.kind.vakken.kaartdata.<sleutel>); de id's zijn de Natural Earth-namen.
# Gebruik: python3 maak_de_gb.py <map-met-de.json,gb.json,bg_de.json,bg_gb.json> src/pages/kind/vakken/kaartdata_de_gb.ts
VOORBEREIDEN = """
mapshaper -i adm1.geojson -filter 'adm0_a3=="DEU"' (properties: key=name) -simplify 6% keep-shapes -filter-islands min-area=20km2 -o de.json
mapshaper -i adm1.geojson -filter 'adm0_a3=="GBR"' (key = region in Engeland, anders geonunit) -dissolve key -simplify 4% keep-shapes -filter-islands min-area=30km2 -o gb.json
mapshaper -i adm0_10m.geojson -filter 'NAME!="Germany"' -clip bbox=2,44,20,58 -simplify 3% keep-shapes -filter-islands min-area=50km2 -o bg_de.json
mapshaper -i adm0_10m.geojson -filter 'NAME!="United Kingdom"' -clip bbox=-14,47,6,63 -simplify 3% keep-shapes -filter-islands min-area=50km2 -o bg_gb.json
"""
import json, math, re, sys
D, OUT = sys.argv[1], sys.argv[2]
def load(f): return json.load(open(f"{D}/{f}"))
def merc(lon, lat): return lon, -math.degrees(math.log(math.tan(math.pi/4 + math.radians(lat)/2)))

class Kaart:
    def __init__(s, bbox, width):
        x0, y0 = merc(bbox[0], bbox[3]); x1, y1 = merc(bbox[2], bbox[1])
        s.x0, s.y0 = x0, y0; s.k = width/(x1-x0); s.w = width; s.h = round((y1-y0)*s.k)
    def pt(s, lon, lat):
        x, y = merc(lon, lat); return round((x-s.x0)*s.k, 1), round((y-s.y0)*s.k, 1)
    def path(s, geom):
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        out = []
        for poly in polys:
            for ring in poly:
                pts = []; last = None
                for lon, lat in ring:
                    p = s.pt(lon, lat); p = (round(p[0]), round(p[1]))
                    if p != last: pts.append(p); last = p
                if len(pts) < 3: continue
                out.append("M" + "L".join(f"{x} {y}" for x, y in pts) + "Z")
        return "".join(out)

def midden(geom):
    # Labelpunt: zwaartepunt van de grootste ring (simpel, goed genoeg voor deze vormen).
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    def opp(r): return abs(sum(r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1] for i in range(len(r)-1)))/2
    ring = max((p[0] for p in polys), key=opp)
    a = sum(r1[0]*r2[1]-r2[0]*r1[1] for r1, r2 in zip(ring, ring[1:]))/2 or 1e-9
    cx = sum((r1[0]+r2[0])*(r1[0]*r2[1]-r2[0]*r1[1]) for r1, r2 in zip(ring, ring[1:]))/(6*a)
    cy = sum((r1[1]+r2[1])*(r1[0]*r2[1]-r2[0]*r1[1]) for r1, r2 in zip(ring, ring[1:]))/(6*a)
    return cx, cy

def bouw(naam, k, data, bg, namen, punten, label=None):
    geb = []
    for f in load(data)["features"]:
        key = f["properties"]["key"]
        if key not in namen: continue
        d = k.path(f["geometry"])
        nums = [float(n) for n in re.findall(r"-?[\d.]+", d)]; xs = nums[0::2]; ys = nums[1::2]
        lx, ly = k.pt(*((label or {}).get(key) or midden(f["geometry"])))
        geb.append({"id": key, "naam": f"@@{namen[key]}@@", "d": d, "x": lx, "y": ly,
                    "g": round(max(max(xs)-min(xs), max(ys)-min(ys)))})
    achter = [k.path(f["geometry"]) for f in load(bg)["features"] if f["geometry"]]
    pts = [{"naam": f"@@{n}@@", **dict(zip(("x", "y"), k.pt(lon, lat)))} for n, lon, lat in punten]
    return {"id": naam, "w": k.w, "h": k.h, "gebieden": sorted(geb, key=lambda g: g["id"]), "achter": achter, "water": [], "punten": pts}

DE = {"Baden-Württemberg": "baden_wuerttemberg", "Bayern": "beieren", "Berlin": "berlijn", "Brandenburg": "brandenburg",
      "Bremen": "bremen", "Hamburg": "hamburg", "Hessen": "hessen", "Mecklenburg-Vorpommern": "mecklenburg_voor_pommeren",
      "Niedersachsen": "nedersaksen", "Nordrhein-Westfalen": "noordrijn_westfalen", "Rheinland-Pfalz": "rijnland_palts",
      "Saarland": "saarland", "Sachsen": "saksen", "Sachsen-Anhalt": "saksen_anhalt", "Schleswig-Holstein": "sleeswijk_holstein",
      "Thüringen": "thueringen"}
de = bouw("de", Kaart((5.5, 47.2, 15.3, 55.1), 800), "de.json", "bg_de.json", DE, [
    ("berlijn", 13.40, 52.52), ("hamburg", 9.99, 53.55), ("muenchen", 11.58, 48.14), ("keulen", 6.96, 50.94),
    ("frankfurt", 8.68, 50.11), ("stuttgart", 9.18, 48.78), ("duesseldorf", 6.78, 51.23), ("dortmund", 7.47, 51.51),
    ("leipzig", 12.37, 51.34), ("bremen", 8.80, 53.08), ("dresden", 13.74, 51.05), ("hannover", 9.73, 52.37),
    ("neurenberg", 11.08, 49.45), ("kiel", 10.14, 54.32), ("schwerin", 11.41, 53.63), ("potsdam", 13.06, 52.39),
    ("maagdenburg", 11.63, 52.13), ("erfurt", 11.03, 50.98), ("wiesbaden", 8.24, 50.08), ("mainz", 8.27, 50.00),
    ("saarbruecken", 6.99, 49.24), ("aken", 6.08, 50.78)],
    label={"Berlin": (13.40, 52.52), "Hamburg": (10.0, 53.55), "Bremen": (8.75, 53.1)})

GB = {"Scotland": "schotland", "Wales": "wales", "Northern Ireland": "noord_ierland", "Greater London": "londen_regio",
      "South East": "zuidoost_engeland", "South West": "zuidwest_engeland", "East": "oost_engeland", "East Midlands": "east_midlands",
      "West Midlands": "west_midlands", "North West": "noordwest_engeland", "North East": "noordoost_engeland",
      "Yorkshire and the Humber": "yorkshire"}
gb = bouw("gb", Kaart((-8.8, 49.8, 2.1, 59.5), 800), "gb.json", "bg_gb.json", GB, [
    ("londen", -0.13, 51.51), ("edinburgh", -3.19, 55.95), ("cardiff", -3.18, 51.48), ("belfast", -5.93, 54.60),
    ("birmingham", -1.90, 52.48), ("manchester", -2.24, 53.48), ("liverpool", -2.98, 53.41), ("leeds", -1.55, 53.80),
    ("glasgow", -4.25, 55.86), ("bristol", -2.59, 51.45), ("newcastle", -1.61, 54.98), ("sheffield", -1.47, 53.38),
    ("nottingham", -1.15, 52.95), ("cambridge", 0.12, 52.21), ("oxford", -1.26, 51.75), ("brighton", -0.14, 50.82),
    ("aberdeen", -2.10, 57.15), ("plymouth", -4.14, 50.38)],
    label={"Greater London": (-0.1, 51.5)})

with open(OUT, "w") as f:
    f.write("// Landkaarten van Duitsland en het Verenigd Koninkrijk voor Topografie, met code gemaakt uit Natural Earth\n")
    f.write("// (publiek domein, naturalearthdata.com). Niet met de hand aanpassen: opnieuw maken met scripts/kaarten/maak_de_gb.py.\n")
    f.write('import type { Kaart } from "./kaart";\nimport { ui } from "../../../lib/taalpakket";\n\n')
    for k, v in {"de": de, "gb": gb}.items():
        js = json.dumps(v, ensure_ascii=False, separators=(",", ":"))
        js = re.sub(r'"@@([a-z_]+)@@"', r'ui("ui.kind.vakken.kaartdata.\1")', js)
        f.write(f"export const KAART_{k.upper()}: Kaart = {js};\n\n")
print({k: (v["w"], v["h"], len(v["gebieden"]), len(v["achter"])) for k, v in {"de": de, "gb": gb}.items()})
