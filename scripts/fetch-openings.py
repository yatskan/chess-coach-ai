"""Fetch a pinned public CC0 opening-data snapshot; no accounts or game data."""
import json
import pathlib
import urllib.request

root = pathlib.Path(__file__).resolve().parents[1]
destination = root / 'vendor' / 'lichess-openings'
destination.mkdir(parents=True, exist_ok=True)
headers = {'User-Agent': 'ChessCoach-local-development', 'Accept': 'application/vnd.github+json'}
request = urllib.request.Request('https://api.github.com/repos/lichess-org/chess-openings/commits/master', headers=headers)
with urllib.request.urlopen(request, timeout=30) as response:
    revision = json.load(response)['sha']
for name in ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv', 'README.md']:
    url = f'https://raw.githubusercontent.com/lichess-org/chess-openings/{revision}/{name}'
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as response:
        payload = response.read()
    (destination / name).write_bytes(payload)
(destination / 'SOURCE.json').write_text(json.dumps({
    'repository': 'https://github.com/lichess-org/chess-openings',
    'revision': revision,
    'license': 'CC0-1.0',
    'retrieved': '2026-11-14',
}, indent=2) + '\n')
print(f'Fetched public opening data at {revision}; no user game was sent.')
