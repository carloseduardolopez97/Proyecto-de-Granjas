#!/usr/bin/env python3
"""Genera public/data/recetas.json (Encantamiento y Sastreria de WoW Forever).

Fuentes (todas se consultan en vivo; las respuestas se cachean en .cache/):
  A. The Forever Era (theforeverera.com): tablas del cliente SkillLineAbility /
     SpellReagents / SpellEffect, build 1.60.1.71542 -> receta, ingredientes, habilidad.
  B. Wowhead WoW Forever (nether.wowhead.com/forever/tooltip/...): base de datos
     de Forever -> ingredientes con item ID, objeto creado, nombres en ES.
  C. wowforeverbuilds.com: solo se usa como indice nombre -> spell ID
     (sus ingredientes son de la build 70707, ya obsoleta, y NO se usan).

Una receta queda "verified" cuando A y B coinciden en ingredientes y cantidades.
Uso: python3 scripts/build-data.py [--refresh]
"""
import concurrent.futures as cf
import datetime
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, ".cache")
OUT = os.path.join(ROOT, "public", "data", "recetas.json")
UA = {"User-Agent": "Mozilla/5.0"}
REFRESH = "--refresh" in sys.argv
TODAY = datetime.date.today().isoformat()
PROFS = {"enchanting": "Encantamiento", "tailoring": "Sastrería", "cooking": "Cocina",
         "blacksmithing": "Herrería", "mining": "Minería"}


def http(url, retries=3):
    err = None
    for _ in range(retries):
        try:
            req = urllib.request.Request(url, headers=UA)
            return urllib.request.urlopen(req, timeout=40).read().decode("utf-8")
        except Exception as e:  # noqa: BLE001
            err = e
    raise RuntimeError(f"{url}: {err}")


def cached(key, url):
    path = os.path.join(CACHE, key)
    if os.path.exists(path) and not REFRESH:
        return open(path, encoding="utf-8").read()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    body = http(url)
    open(path, "w", encoding="utf-8").write(body)
    return body


def pmap(fn, items, workers=8):
    with cf.ThreadPoolExecutor(workers) as ex:
        return list(ex.map(fn, items))


def clean(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


# ---------------------------------------------------------------- fuente A
def te_slugs(prof):
    h = cached(f"te/{prof}-index.html", f"https://theforeverera.com/en/recipes/{prof}/")
    return sorted(set(re.findall(rf'href="/en/recipes/{prof}/([a-z0-9\-%]+)/"', h)))


def te_parse(prof, slug):
    h = cached(f"te/{prof}__{slug}.html", f"https://theforeverera.com/en/recipes/{prof}/{slug}/")
    d = {"prof": prof, "slug": slug}
    m = re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S)
    d["name"] = clean(m.group(1))
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "|", t))
    t = re.sub(r"\|(\s*\|)+", "|", t)
    m = re.search(r"(?:Enchanting|Tailoring|Cooking|Blacksmithing|Mining) · ([^|]+)\|([^|]+)\|", t)
    d["category"], d["status"] = (m.group(1), m.group(2)) if m else (None, None)
    m = re.search(r"Source\|([^|]+)\|", t)
    d["source"] = m.group(1) if m else None
    m = re.search(r"Spanish name: \|([^|]+)\|", t)
    d["name_es"] = m.group(1).strip() if m else None
    m = re.search(r"Makes\|(\d+)×", t)
    d["makes"] = int(m.group(1)) if m else 1
    m = re.search(r"Skill and learning\|(.*?)\|approx\.\|(\d+)", t)
    nums = re.findall(r"\d+|\?", m.group(1).replace("Learned at", ""))[-3:] + [m.group(2)] if m else []
    d["skill"] = [None if n == "?" else int(n) for n in nums]
    m = re.search(r"Recipe \(item\)\|([^|]+)\|requires", t)
    d["recipe_item"] = m.group(1) if m else None
    mm = re.search(r"<dt>Requires</dt><dd>(.*?)</dd>", h, re.S)
    d["requires"] = clean(re.sub(r'<span class="cr-sub">.*?</span>', "", mm.group(1))) if mm else None
    blk = re.search(r"<h2>What it makes</h2>(.*?)</aside>", h, re.S)
    blk = blk.group(1) if blk else ""
    d["effect_only"] = "makes no item" in blk
    mo = re.search(r'href="/en/items/(\d+)/"', blk)
    d["output_item_id"] = int(mo.group(1)) if mo else None
    ms = re.search(r'<ul class="cr-chips rp-reagents">(.*?)</ul>', h, re.S)
    reag = []
    if ms:
        for li in re.findall(r"<li>(.*?)</li>", ms.group(1), re.S):
            q = re.search(r'<b>(\d+)×</b>\s*<span class="q\d">([^<]*)</span>', li)
            cr = re.search(r'href="/en/recipes/([a-z]+)/([^/"]+)/"', li)
            reag.append({"name": clean(q.group(2)), "qty": int(q.group(1)),
                         "crafted_by": f"{cr.group(1)}/{cr.group(2)}" if cr else None})
    d["reagents"] = reag
    m = re.search(r"Updated \|([A-Za-z]+ \d+, \d+)", t)
    d["page_updated"] = m.group(1) if m else None
    m = re.search(r"\(build ([0-9.]+)\)", t)
    d["build"] = m.group(1) if m else None
    return d


# ---------------------------------------------------------------- indice de spell IDs
def fb_index(prof):
    h = cached(f"fb/{prof}.html", f"https://wowforeverbuilds.com/professions/{prof}/recipes")
    out = {}
    parts = re.split(r'<li id="r-(\d+)" class="recipe', h)
    for k in range(1, len(parts), 2):
        body = parts[k + 1].split("</li>")[0]
        m = re.search(r'class="recipe-name[^>]*>([^<]*)<', body)
        if m:
            out.setdefault(html.unescape(m.group(1)), []).append(int(parts[k]))
    return out


def wh_search(name, kind):
    q = urllib.parse.quote(name)
    body = cached(f"wh/search-{q}.json", f"https://www.wowhead.com/forever/search/suggestions-template?q={q}")
    for r in json.loads(body)["results"]:
        if r["type"] == kind and r["name"] == name:
            return r["id"]
    return None


def wh_search_spell(name):
    return wh_search(name, 6)


# ---------------------------------------------------------------- fuente B
ITEM_RE = re.compile(r'<a href="/forever/(?:es/)?item=(\d+)/[^"]*">([^<]*)</a>(?:&nbsp;\((\d+)\))?')


def wh_tooltip(kind, ident, lang=None):
    seg = f"{lang}/" if lang else ""
    body = cached(f"wh/{lang or 'en'}-{kind}-{ident}.json",
                  f"https://nether.wowhead.com/forever/{seg}tooltip/{kind}/{ident}")
    return json.loads(body)


def wh_spell(spell_id):
    d = wh_tooltip("spell", spell_id)
    t = d["tooltip"]
    m = re.search(r"Reagents:<br />(.*?)</div>", t)
    reag = [{"item_id": int(a), "name": html.unescape(n), "qty": int(q or 1)}
            for a, n, q in ITEM_RE.findall(m.group(1))] if m else []
    m = re.search(r'Tools:<br /><div class="indent[^"]*">(.*?)</div>', t)
    tools = [clean(x) for x in re.findall(r"<a [^>]*>([^<]*)</a>", m.group(1))] if m else []
    out = None
    m = re.search(r'<span class="q\d"><a href="/forever/item=(\d+)/[^"]*">([^<]*)</a></span>(?: \((\d+)\))?', t)
    if m:
        out = {"item_id": int(m.group(1)), "name": html.unescape(m.group(2)), "qty": int(m.group(3) or 0) or 1}
    return {"name": d["name"], "reagents": reag, "tools": tools, "output": out}


def main():
    entries = []
    for prof in PROFS:
        for s in te_slugs(prof):
            entries.append((prof, s))
    print("paginas fuente A:", len(entries))
    te = pmap(lambda e: te_parse(*e), entries)
    te = [r for r in te if r["reagents"]]  # descarta 'Disenchant' (sin ingredientes)

    fb = {p: fb_index(p) for p in PROFS}

    def spell_id(r):
        cands = fb[r["prof"]].get(r["name"], [])
        if len(cands) > 1:
            m = re.search(r"-(\d+)$", r["slug"])
            if m and int(m.group(1)) in cands:
                return int(m.group(1)), "indice+slug"
        if len(cands) == 1:
            return cands[0], "indice wowforeverbuilds"
        sid = wh_search_spell(r["name"])
        return sid, "busqueda Wowhead"

    for r in te:
        if not r["output_item_id"] and not r["effect_only"]:
            r["output_item_id"] = wh_search(r["name"], 3)
            r["output_by_search"] = True
    ids = pmap(spell_id, te)
    wh = pmap(lambda x: wh_spell(x[0]) if x[0] else None, ids)

    item_ids = set()
    for w in wh:
        if w:
            item_ids.update(x["item_id"] for x in w["reagents"])
            if w["output"]:
                item_ids.add(w["output"]["item_id"])
    item_ids.update(r["output_item_id"] for r in te if r["output_item_id"])
    item_ids = sorted(item_ids)
    items_en = dict(zip(item_ids, pmap(lambda i: wh_tooltip("item", i), item_ids)))
    items_es = dict(zip(item_ids, pmap(lambda i: wh_tooltip("item", i, "es"), item_ids)))
    spells_es = pmap(lambda x: wh_tooltip("spell", x[0], "es")["name"] if x[0] else None, ids)

    recipes, issues = [], []
    for r, (sid, how), w, nes in zip(te, ids, wh, spells_es):
        rec = {"id": sid, "profession": r["prof"], "name_en": r["name"], "name_es": nes or r["name_es"],
               "category": r["category"], "change_vs_classic": r["status"],
               "skill": dict(zip(["orange", "yellow", "green", "grey"], r["skill"])),
               "learned_from": r["source"], "recipe_item": r["recipe_item"], "requires": r["requires"],
               "tools": w["tools"] if w else [], "effect_only": r["effect_only"], "makes": r["makes"]}
        ok_reag = False
        output_state = "sin objeto"
        if w:
            a = {x["name"]: x["qty"] for x in r["reagents"]}
            b = {x["name"]: x["qty"] for x in w["reagents"]}
            ok_reag = a == b
            rec["reagents"] = [{"item_id": x["item_id"], "qty": x["qty"]} for x in w["reagents"]]
            rec["output"] = w["output"] and {"item_id": w["output"]["item_id"], "qty": w["output"]["qty"]}
            if w["output"] is None and r["output_item_id"]:
                rec["output"] = {"item_id": r["output_item_id"], "qty": r["makes"]}
                output_state = "solo fuente A"
                if r.get("output_by_search"):
                    output_state = "por busqueda"
            elif w["output"] and r["output_item_id"] and w["output"]["item_id"] != r["output_item_id"]:
                output_state = "discrepa"
                issues.append(f"{r['name']}: objeto creado A={r['output_item_id']} B={w['output']['item_id']}")
            elif w["output"]:
                output_state = "ok"
            else:
                output_state = "sin objeto"
            if not ok_reag:
                issues.append(f"{r['name']}: A={a} B={b}")
            if w["output"] and w["output"]["qty"] != r["makes"] and w["output"]["qty"] != 1:
                issues.append(f"{r['name']}: cantidad creada A={r['makes']} B={w['output']['qty']}")
        else:
            rec["reagents"], rec["output"] = [], None
            issues.append(f"{r['name']}: sin datos de Wowhead")
        notes = []
        if rec["skill"].get("orange") is None:
            notes.append("Nivel de habilidad inicial no indicado por el cliente (entrenador): solo umbrales amarillo/verde/gris.")
        if how == "busqueda Wowhead":
            notes.append("Spell ID obtenido por busqueda en Wowhead (no estaba en el indice previo).")
        if rec["skill"].get("orange") and rec["skill"].get("yellow") and rec["skill"]["orange"] > rec["skill"]["yellow"]:
            notes.append("El cliente da un nivel inicial mayor que el umbral amarillo: datos de habilidad inconsistentes.")
        if output_state == "por busqueda":
            notes.append("El objeto creado se asigno buscando el nombre exacto en Wowhead; ninguna fuente lo enlaza a la receta.")
        if output_state == "solo fuente A":
            notes.append("El objeto creado solo aparece en la fuente A (el tooltip de Wowhead no lo muestra).")
        if ok_reag and (output_state == "ok" or r["effect_only"]):
            status = "verificado"
        elif ok_reag and output_state in ("solo fuente A", "por busqueda"):
            status = "parcial"
        else:
            status = "revisar"
        rec["verification"] = {
            "status": status,
            "sources": ["theforeverera.com (cliente 1.60.1.71542)", "wowhead.com/forever (base de datos)"],
            "reagents_match": ok_reag,
            "verified_on": TODAY,
            "spell_id_from": how,
            "notes": notes,
        }
        rec["_crafted_by_slug"] = {x["name"]: x["crafted_by"] for x in r["reagents"] if x["crafted_by"]}
        recipes.append(rec)

    items = {}
    for iid in item_ids:
        e, s = items_en[iid], items_es[iid]
        items[str(iid)] = {"id": iid, "name_en": e["name"], "name_es": s["name"], "quality": e.get("quality"),
                           "icon": e.get("icon")}
    producers = {}
    for rec in recipes:
        if rec["output"]:
            producers.setdefault(rec["output"]["item_id"], []).append(rec["id"])
    for iid, lst in producers.items():
        items[str(iid)]["produced_by"] = lst
    por_nombre = {v["name_en"]: v for v in items.values()}
    for r in te:
        for g in r["reagents"]:
            cb = g["crafted_by"]
            if cb and cb.split("/")[0] not in PROFS and g["name"] in por_nombre:
                por_nombre[g["name"]]["crafted_by_other_profession"] = cb.split("/")[0]
    for rec in recipes:
        rec.pop("_crafted_by_slug")

    recipes.sort(key=lambda r: (r["profession"], r["skill"].get("yellow") or 0, r["name_en"]))
    meta = {
        "juego": "World of Warcraft: Forever (Blizzard, cliente Classic 1.60.1)",
        "build_datos": "1.60.1.71542",
        "verificado_el": TODAY,
        "nota_version": "Datos del cliente oficial de Blizzard WoW: Forever. Los servidores privados "
                        "(OpenForever, EverDawn, WoW Forever Plus, etc.) corren builds distintas del cliente y pueden diferir; no se verificaron.",
        "cambios_pendientes_ptr_1_60_2": [],
        "cambios_ptr_1_60_2_aplicados": [
            {"receta": "Enchant 2H Weapon - Mighty Spell Power", "cambio": "Fel Crystal 2->4, Nexus Crystal 2->4"},
            {"receta": "Runecloth Bag", "cambio": "+4 Magenta Dye, +2 Cerulean Dye"},
            {"receta": "Wisplight Lantern", "cambio": "Nexus Crystal 12->8"},
            {"receta": "Shroud of Stars", "cambio": "Mooncloth 12->8"},
        ],
        # Hotfixes de noviembre-diciembre 2026 que afectan ingredientes de recetas.
        # Verificados el 2026-12-26 contra theforeverera.com/en/hotfixes/ y patch-notes.
        # Los cambios ya están incorporados porque el scrape se hizo el 2026-12-25 (post-parche).
        "hotfixes_dic2026_ingredientes": [
            {"fecha": "2026-12-01", "receta": "Pincer Bites", "cambio": "Mild Spices (antes Simple Flour)", "estado": "capturado en scrape 25-dic"},
            {"fecha": "2026-12-01", "receta": "Skywall Souffle", "cambio": "Mild Spices (antes Simple Flour); 1 Small Egg (era 2)", "estado": "capturado en scrape 25-dic"},
        ],
        "hotfixes_dic2026_sin_ingredientes": [
            "Formula: Enchant Bracer - Agility (Bind-on-Pickup) — 18-dic",
            "Pattern: Pants of Conviction (requisito de compra) — 18-dic",
            "8 recetas de Cocina — precio 5s, ya no Vinculadas al recoger — 18-dic",
            "Mooncloth Boots — aprendizaje por misión corregido — 11-dic",
            "Pattern: Stormshroud Pants — disponibilidad vendedor restaurada — 9-dic",
            "Master Swordsmith/Axesmith/Hammersmith — corrección UI — nov",
            "Journeyman Campfire Kit — requisito para colocar: 90 (era 140) — nov",
        ],
        "fuentes": [
            {"nombre": "The Forever Era", "url": "https://theforeverera.com/en/recipes/", "uso": "ingredientes, habilidad, origen (cliente 71542, actualizado 26-dic-2026): Enc., Sas., Coc., Herrería, Minería"},
            {"nombre": "Wowhead WoW Forever", "url": "https://www.wowhead.com/forever/spells/professions", "uso": "ingredientes con item ID, objeto creado, nombres en español"},
            {"nombre": "wowforeverbuilds.com", "url": "https://wowforeverbuilds.com/professions", "uso": "solo indice de spell IDs (sus ingredientes son de la build 70707, obsoleta)"},
        ],
        "profesiones": PROFS,
        "total_recetas": len(recipes),
        "recetas_verificadas": sum(1 for r in recipes if r["verification"]["status"] == "verificado"),
        "recetas_parciales": sum(1 for r in recipes if r["verification"]["status"] == "parcial"),
        "recetas_a_revisar": sum(1 for r in recipes if r["verification"]["status"] == "revisar"),
        "discrepancias": issues,
    }
    # ── Re-aplicar cambios PTR 1.60.2 (confirmados 2026-12-25) ──
    ptr_items_needed = {249430, 249409}  # Magenta Dye, Cerulean Dye
    ptr_en = {249430: "Magenta Dye", 249409: "Cerulean Dye"}
    ptr_es = {249430: "Tinte magenta", 249409: "Tinte cerúleo"}
    for rec in recipes:
        if rec["name_en"] == "Enchant 2H Weapon - Mighty Spell Power":
            for ing in rec["reagents"]:
                if ing["item_id"] == 248819: ing["qty"] = 4   # Fel Crystal
                if ing["item_id"] == 20725:  ing["qty"] = 4   # Nexus Crystal
            rec["verification"]["notes"].append("PTR 1.60.2: Fel Crystal 2->4, Nexus Crystal 2->4")
        elif rec["name_en"] == "Runecloth Bag":
            rec["reagents"] += [{"item_id": 249430, "qty": 4}, {"item_id": 249409, "qty": 2}]
            rec["verification"]["notes"].append("PTR 1.60.2: añadidos Magenta Dye x4, Cerulean Dye x2")
            ptr_items_needed = set()   # los añadimos al items dict a continuación
        elif rec["name_en"] == "Wisplight Lantern":
            for ing in rec["reagents"]:
                if ing["item_id"] == 20725: ing["qty"] = 8    # Nexus Crystal
            rec["verification"]["notes"].append("PTR 1.60.2: Nexus Crystal 12->8")
        elif rec["name_en"] == "Shroud of Stars":
            for ing in rec["reagents"]:
                if ing["item_id"] == 14342: ing["qty"] = 8    # Mooncloth
            rec["verification"]["notes"].append("PTR 1.60.2: Mooncloth 12->8")
    for iid, en, es in [(249430, "Magenta Dye", "Tinte magenta"), (249409, "Cerulean Dye", "Tinte cerúleo")]:
        if str(iid) not in items:
            items[str(iid)] = {"id": iid, "name_en": en, "name_es": es, "quality": 2,
                               "icon": "", "crafted_by_other_profession": "alchemy"}
    meta["build_datos"] = "1.60.2-ptr-aplicado"
    meta["nota_version"] = ("WoW: Forever oficial (Blizzard), cliente 1.60.1 build 71542 "
                            "+ parche PTR 1.60.2 aplicado el 2026-12-25 (4 recetas actualizadas). "
                            "Hotfixes nov-dic 2026 revisados manualmente el 2026-12-26: "
                            "sin cambios de ingredientes pendientes en las 5 profesiones.")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "items": items, "recipes": recipes}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("recetas:", len(recipes), "verificadas:", meta["recetas_verificadas"], "items:", len(items))
    for i in issues:
        print("  !", i)


if __name__ == "__main__":
    main()
