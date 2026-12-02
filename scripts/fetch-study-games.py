#!/usr/bin/env python3
"""Fetch a small pinned public PGN corpus. No user game data is sent."""
import json,pathlib,urllib.request
root=pathlib.Path(__file__).resolve().parents[1]/'vendor'/'study-games'
root.mkdir(parents=True,exist_ok=True)
repo='niklasf/python-chess'
with urllib.request.urlopen(f'https://api.github.com/repos/{repo}/commits/master',timeout=30) as r:
    revision=json.load(r)['sha']
files=['kasparov-deep-blue-1997.pgn','nepomniachtchi-liren-game1.pgn','molinari-bordais-1979.pgn']
for name in files:
    url=f'https://raw.githubusercontent.com/{repo}/{revision}/data/pgn/{name}'
    with urllib.request.urlopen(url,timeout=30) as r: (root/name).write_bytes(r.read())
with urllib.request.urlopen(f'https://raw.githubusercontent.com/{repo}/{revision}/LICENSE.txt',timeout=30) as r:
    (root/'LICENSE.txt').write_bytes(r.read())
(root/'SOURCE.json').write_text(json.dumps({'repository':f'https://github.com/{repo}','revision':revision,'files':files,'license':'GPL-3.0-or-later','note':'Public factual game records from source test data; no implementation or teaching commentary copied into the runtime.'},indent=2)+'\n')
print('Fetched',len(files),'public PGN fixtures at',revision)
