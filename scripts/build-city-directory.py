"""Rebuild city suggestions from GeoNames and the Destatis city register."""
import io
import json
import re
import unicodedata
import urllib.request
import zipfile
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
GEO_URL = 'https://download.geonames.org/export/dump/cities15000.zip'
DE_URL = 'https://www.destatis.de/DE/Themen/Laender-Regionen/Regionales/Gemeindeverzeichnis/Administrativ/05-staedte.xlsx?__blob=publicationFile&v=13'
OTHER = 'City not yet listed'
PLACE_CODES = {'PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPLC', 'PPLG'}

def norm(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.casefold()) if c.isalnum())

def download(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'PlanetHike city directory build'}), timeout=80) as response:
        return response.read()

def main():
    source = (ROOT / 'app/locations.ts').read_text()
    legacy = {code: re.findall(r"'([^']*)'", cities) for code, cities in re.findall(r"code: '([A-Z]{2})'.*?cities: \[([^\]]*)\]", source)}
    assert len(legacy) == 54, f'Expected 54 participation countries, found {len(legacy)}'
    directory = {code: {} for code in legacy}
    archive = zipfile.ZipFile(io.BytesIO(download(GEO_URL)))
    for line in archive.read('cities15000.txt').decode('utf-8').splitlines():
        x = line.split('\t')
        code, population = x[8], int(x[14] or 0)
        if code not in directory or code in {'DE', 'SG'} or x[7] not in PLACE_CODES or population < 150_000:
            continue
        aliases = {norm(name) for name in [x[1], x[2], *x[3].split(',')] if name}
        name = next((name for name in legacy[code] if name != OTHER and norm(name) in aliases), x[1])
        key, old = norm(name), directory[code].get(norm(name))
        if old is None or population > old['population']:
            directory[code][key] = {'name': name, 'population': population}
    book = openpyxl.load_workbook(io.BytesIO(download(DE_URL)), read_only=True, data_only=True)
    records = list(book['Städte'].values)
    assert '31.12.2024' in records[0][0]
    de = sorted(((row[2], row[5]) for row in records[2:] if isinstance(row[5], int) and row[2]), key=lambda v: -v[1])[:100]
    assert len(de) == 100 and sum(p >= 150_000 for _, p in de) == 56 and de[-1][1] == 86163
    common = {'München': 'Munich', 'Köln': 'Cologne', 'Frankfurt am Main': 'Frankfurt'}
    for official, population in de:
        official = official.split(',')[0].strip()
        name = common.get(official, official)
        directory['DE'][norm(name)] = {'name': name, 'population': population}
    # Singapore Department of Statistics, end-June 2026 total population (city-state).
    directory['SG']['singapore'] = {'name': 'Singapore', 'population': 6208500}
    assert len(directory['DE']) == 100 and all(directory.values())
    output = {code: sorted(entries.values(), key=lambda row: (-row['population'], row['name'].casefold())) for code, entries in sorted(directory.items())}
    assert all(0 < len(row['name']) <= 80 for records in output.values() for row in records)
    # One row per country for compact, reviewable diffs.
    payload = '{\n' + ',\n'.join('  '+json.dumps(code)+': '+json.dumps(rows, ensure_ascii=False, separators=(',',':')) for code,rows in output.items()) + '\n}\n'
    (ROOT / 'app/cityDirectory.data.json').write_text(payload, encoding='utf-8')
    print(f'{len(output)} countries, {sum(map(len,output.values()))} directory cities, {len(output["DE"])} in Germany')

if __name__ == '__main__':
    main()
