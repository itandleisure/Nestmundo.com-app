# Maakt src/pages/kind/vakken/kaartdata.ts (landkaarten voor Topografie).
# Bronnen (vooraf downloaden in een map, die je als eerste argument meegeeft):
#  - Natural Earth (publiek domein): ne_10m_admin_1_states_provinces, ne_10m_admin_0_countries,
#    ne_50m_admin_0_countries, ne_110m_admin_0_countries (geojson uit github.com/nvkelso/natural-earth-vector),
#    vereenvoudigd met mapshaper naar es.json, es_bg.json, nl_bg.json, eu.json, world.json.
#  - Provincies van Nederland: CBS/PDOK (CC BY 4.0), provincie_2023.geojson uit github.com/cartomap/nl (gh-pages), als prov.geojson.
# Gebruik: python3 maak.py <map-met-bronnen> src/pages/kind/vakken/kaartdata.ts   (mapshaper moet beschikbaar zijn)
import json, math, os, sys, subprocess
D = sys.argv[1]; OUT = sys.argv[2]
MS = os.environ.get("MAPSHAPER", "mapshaper")
def load(f): return json.load(open(f"{D}/{f}"))
def inner(f, field):
    subprocess.run([MS, "-i", f"{D}/{f}", "-points", "inner", "-o", f"{D}/_pts.json", "format=geojson"], check=True, capture_output=True)
    return {x["properties"][field]: x["geometry"]["coordinates"] for x in load("_pts.json")["features"] if x["geometry"]}

def merc(lon, lat): return lon, -math.degrees(math.log(math.tan(math.pi/4 + math.radians(lat)/2)))
def equal_earth(lon, lat):
    A1,A2,A3,A4 = 1.340264,-0.081106,0.000893,0.003796
    M = math.sqrt(3)/2
    p = math.asin(M*math.sin(math.radians(lat))); p2=p*p; p6=p2*p2*p2
    x = math.radians(lon)*math.cos(p)/(M*(A1+3*A2*p2+p6*(7*A3+9*A4*p2)))
    y = p*(A1+A2*p2+p6*(A3+A4*p2))
    return x*57.3, -y*57.3

class Kaart:
    def __init__(s, proj, bbox, width=1000, shift=None):
        s.proj = proj; s.shift = shift or (lambda lon, lat, key: (lon, lat))
        lats=(bbox[1], 0 if bbox[1]<0<bbox[3] else bbox[1], bbox[3])
        x0=min(proj(bbox[0],l)[0] for l in lats); x1=max(proj(bbox[2],l)[0] for l in lats)
        y0=proj(bbox[0],bbox[3])[1]; y1=proj(bbox[0],bbox[1])[1]
        s.x0, s.y0 = x0, y0; s.k = width/(x1-x0); s.w = width; s.h = round((y1-y0)*s.k)
    def pt(s, lon, lat, key=None):
        lon, lat = s.shift(lon, lat, key)
        x,y = s.proj(lon, lat); return round((x-s.x0)*s.k,1), round((y-s.y0)*s.k,1)
    def path(s, geom, key=None):
        polys = geom["coordinates"] if geom["type"]=="MultiPolygon" else [geom["coordinates"]]
        out=[]
        for poly in polys:
            for ring in poly:
                pts=[]; last=None
                for lon,lat in ring:
                    p = s.pt(lon,lat,key); p=(round(p[0]),round(p[1]))
                    if p!=last: pts.append(p); last=p
                if len(pts)<3: continue
                out.append("M"+"L".join(f"{x} {y}" for x,y in pts)+"Z")
        return "".join(out)

def bouw(naam, k, data, field, namen, bg=None, waterfile=None, bgfile_field=None, punten=None, labelfile=None, vragen=None):
    lbl = inner(labelfile or data, field)
    geb=[]
    for f in load(data)["features"]:
        key=f["properties"][field]
        if key not in namen or not f["geometry"] or key not in lbl: continue
        lx,ly = k.pt(*lbl[key], key)
        d=k.path(f["geometry"], key)
        import re as _re
        nums=[float(n) for n in _re.findall(r"-?[\d.]+", d)]; xs=nums[0::2]; ys=nums[1::2]
        geb.append({"id":key, "naam":namen[key], "d":d, "x":lx, "y":ly, "g":round(max(max(xs)-min(xs),max(ys)-min(ys))),
                    **({"vraag":False} if vragen is not None and key not in vragen else {})})
    achter=[]
    if bg:
        for f in load(bg)["features"]:
            if f["geometry"]: achter.append(k.path(f["geometry"]))
    for f in load(data)["features"]:
        if f["geometry"] and f["properties"][field] not in namen: achter.append(k.path(f["geometry"]))
    water=[]
    pts=[{"naam":n, **dict(zip(("x","y"),k.pt(lon,lat)))} for n,lon,lat in (punten or [])]
    return {"id":naam, "w":k.w, "h":k.h, "gebieden":sorted(geb,key=lambda g:g["naam"]), "achter":achter, "water":water, "punten":pts}

NL = {n:n for n in ["Drenthe","Flevoland","Friesland","Gelderland","Groningen","Limburg","Noord-Brabant","Noord-Holland","Overijssel","Utrecht","Zeeland","Zuid-Holland"]}
nlk = Kaart(merc, (3.2,50.7,7.3,53.6), 800)
nl = bouw("nl", nlk, "prov.geojson", "statnaam", {**NL, "Fryslân":"Friesland"}, bg="nl_bg.json", punten=[
 ("Amsterdam",4.90,52.37),("Rotterdam",4.48,51.92),("Den Haag",4.30,52.08),("Utrecht",5.12,52.09),("Eindhoven",5.47,51.44),
 ("Groningen",6.57,53.22),("Maastricht",5.69,50.85),("Zwolle",6.09,52.51),("Arnhem",5.90,51.98),("Leeuwarden",5.80,53.20),
 ("Middelburg",3.61,51.50),("'s-Hertogenbosch",5.30,51.69),("Haarlem",4.64,52.38),("Lelystad",5.47,52.52),("Assen",6.56,52.99),
 ("Nijmegen",5.86,51.84),("Enschede",6.89,52.22),("Tilburg",5.09,51.56),("Breda",4.78,51.59),("Almere",5.22,52.37)])

ES = {"Andalucía":"Andalusië","Aragón":"Aragón","Asturias":"Asturië","Islas Baleares":"Balearen","Canary Is.":"Canarische Eilanden",
 "Cantabria":"Cantabrië","Castilla-La Mancha":"Castilië-La Mancha","Castilla y León":"Castilië en León","Cataluña":"Catalonië",
 "Extremadura":"Extremadura","Galicia":"Galicië","La Rioja":"La Rioja","Madrid":"Madrid","Murcia":"Murcia","Foral de Navarra":"Navarra",
 "País Vasco":"Baskenland","Valenciana":"Valencia"}
def es_shift(lon, lat, key):
    if key=="Canary Is." or (key is None and lon < -12.5 and lat < 30.5): return lon+7.2, lat+6.7
    return lon, lat
esk = Kaart(merc, (-11.2,34.0,4.6,44.0), 1000, es_shift)
es = bouw("es", esk, "es.json", "region", ES, bg="es_bg.json", punten=[
 ("Madrid",-3.70,40.42),("Barcelona",2.17,41.39),("Valencia",-0.38,39.47),("Sevilla",-5.98,37.39),("Málaga",-4.42,36.72),
 ("Bilbao",-2.93,43.26),("Zaragoza",-0.88,41.65),("Granada",-3.60,37.18),("Palma",2.65,39.57),("Alicante",-0.48,38.35),
 ("Santiago de Compostela",-8.54,42.88),("Córdoba",-4.78,37.89),("Murcia",-1.13,37.99),("Salamanca",-5.66,40.97),("Toledo",-4.02,39.86)])
# Canarische eilanden: kader rond de verschoven eilanden
cx0,cy0 = esk.pt(-18.3+0,27.5,"Canary Is."); cx1,cy1 = esk.pt(-13.2,29.5,"Canary Is.")
es["kader"] = [round(min(cx0,cx1))-8, round(min(cy0,cy1))-8, round(abs(cx1-cx0))+16, round(abs(cy1-cy0))+16]

EU = {"Albania":"Albanië","Austria":"Oostenrijk","Belgium":"België","Bulgaria":"Bulgarije","Bosnia and Herz.":"Bosnië en Herzegovina",
 "Belarus":"Belarus","Switzerland":"Zwitserland","Czechia":"Tsjechië","Germany":"Duitsland","Denmark":"Denemarken","Spain":"Spanje",
 "Estonia":"Estland","Finland":"Finland","France":"Frankrijk","United Kingdom":"Verenigd Koninkrijk","Greece":"Griekenland",
 "Croatia":"Kroatië","Hungary":"Hongarije","Ireland":"Ierland","Iceland":"IJsland","Italy":"Italië","Kosovo":"Kosovo",
 "Lithuania":"Litouwen","Luxembourg":"Luxemburg","Latvia":"Letland","Moldova":"Moldavië","North Macedonia":"Noord-Macedonië",
 "Montenegro":"Montenegro","Netherlands":"Nederland","Norway":"Noorwegen","Poland":"Polen","Portugal":"Portugal","Romania":"Roemenië",
 "Russia":"Rusland","Serbia":"Servië","Slovakia":"Slowakije","Slovenia":"Slovenië","Sweden":"Zweden","Ukraine":"Oekraïne","Turkey":"Turkije",
 "Cyprus":"Cyprus","Malta":"Malta"}
EUVRAAG = set(EU) - {"Turkey","Cyprus","Malta","Kosovo","Russia"} | {"Russia"}
euk = Kaart(merc, (-25,34,42,71.5), 1000)
eu = bouw("europa", euk, "eu.json", "NAME", EU, vragen=EUVRAAG - {"Turkey","Cyprus","Malta"}, punten=[
 ("Amsterdam",4.90,52.37),("Madrid",-3.70,40.42),("Parijs",2.35,48.86),("Berlijn",13.40,52.52),("Londen",-0.13,51.51),
 ("Rome",12.50,41.90),("Brussel",4.35,50.85),("Lissabon",-9.14,38.72),("Wenen",16.37,48.21),("Kopenhagen",12.57,55.68),
 ("Oslo",10.75,59.91),("Stockholm",18.07,59.33),("Helsinki",24.94,60.17),("Warschau",21.01,52.23),("Athene",23.73,37.98),
 ("Dublin",-6.26,53.35),("Praag",14.42,50.08),("Boedapest",19.04,47.50),("Bern",7.45,46.95),("Reykjavik",-21.9,64.15)])

W = {"Europe":"Europa","Asia":"Azië","Africa":"Afrika","North America":"Noord-Amerika","South America":"Zuid-Amerika",
     "Oceania":"Oceanië","Antarctica":"Antarctica"}
wk = Kaart(equal_earth, (-180,-86,180,84), 1000)
wereld = bouw("wereld", wk, "world.json", "CONTINENT", W, punten=[
 ("Atlantische Oceaan",-35,15),("Stille Oceaan",-140,0),("Indische Oceaan",80,-20),("Noordelijke IJszee",0,84),("Zuidelijke Oceaan",60,-58)])
# Grote labels zelf: de 'inner' punten van werelddelen liggen soms raar
for g in wereld["gebieden"]:
    fix={"Europe":(20,52),"Asia":(95,48),"Africa":(20,5),"North America":(-100,45),"South America":(-60,-15),"Oceania":(135,-25),"Antarctica":(40,-82)}[g["id"]]
    g["x"],g["y"]=wk.pt(*fix)
# wereld: kaart smaller maken (geen 2x zo veel ruimte voor Antarctica)
kaarten={"nl":nl,"es":es,"europa":eu,"wereld":wereld}
with open(OUT,"w") as f:
    f.write("// Landkaarten voor Topografie, met code gemaakt uit Natural Earth (publiek domein, naturalearthdata.com)\n// en voor de provincies van Nederland uit CBS/PDOK (CC BY 4.0, via github.com/cartomap/nl).\n")
    f.write("// Niet met de hand aanpassen: opnieuw maken met scripts/kaarten/maak.py.\n")
    f.write('import type { Kaart } from "./kaart";\n\n')
    for k,v in kaarten.items():
        f.write(f"export const KAART_{k.upper()}: Kaart = {json.dumps(v, ensure_ascii=False, separators=(',',':'))};\n\n")
print({k:(v['w'],v['h'],len(v['gebieden'])) for k,v in kaarten.items()})
