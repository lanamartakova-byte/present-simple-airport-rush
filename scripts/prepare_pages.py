"""Build immutable releases inside this project; never publish from this script."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
BASELINE = '281276da8323963ee365dc32f78bbe80416c5bcf'
CAP = 200 * 1024 * 1024

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

def snapshot(revision=None):
    if revision:
        names = git('ls-tree', '-r', '--name-only', revision).decode().splitlines()
        return {name: git('show', revision + ':' + name) for name in names
                if name == 'index.html' or name.startswith(('css/', 'js/', 'assets/', 'scripts/'))}
    names = ['index.html'] + [p.relative_to(ROOT).as_posix() for folder in ('css', 'js', 'assets', 'scripts')
                             for p in (ROOT / folder).rglob('*') if p.is_file() and not p.name.startswith('.')]
    return {name: (ROOT / name).read_bytes() for name in names}

def version(files):
    digest = hashlib.sha256()
    names = ['index.html'] + sorted(name for name in files if name.startswith(('css/', 'js/', 'assets/')))
    for name in names:
        digest.update(name.encode()); digest.update(files[name])
    digest.update(files['scripts/prepare_pages.py'])
    digest.update(files['scripts/pages-shell.html'])
    return digest.hexdigest()[:16]

def write(output, name, data):
    target = output / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data if isinstance(data, bytes) else data.encode())

def legacy(output, files, release):
    # Exact baseline runtime: supports the actually published cached HTML.
    for name, data in files.items():
        if name != 'index.html' and not name.startswith(('css/', 'js/', 'assets/')): continue
        target = 'game.html' if name == 'index.html' else name
        if name.endswith(('.html', '.css', '.js')):
            text = re.sub(r'\.(css|js|webp|png|gif|mp3|wav)(?:\?v=[A-Za-z0-9_-]+)?(?=[\x22\x27`\)])',
                          lambda m: '.' + m[1] + '?v=' + release, data.decode())
            if name == 'index.html':
                text = text.replace('</head>', f'<meta name="airport-build" content="{release}">\n<script defer src="js/deployment-refresh.js?v={release}"></script>\n</head>')
            data = text.encode()
        write(output, target, data)

def immutable(output, files, release):
    mapping = {}
    for name, data in files.items():
        if name.startswith('assets/'):
            obj = 'objects/' + hashlib.sha256(data).hexdigest() + Path(name).suffix
            write(output, obj, data)
            mapping[name] = '../../' + obj
    prefix = 'releases/' + release + '/'
    for name, data in files.items():
        if name != 'index.html' and not name.startswith(('css/', 'js/')): continue
        text = data.decode()
        # Dynamic expressions resolve through this release's immutable asset map.
        text = re.sub(r'`(assets/[^`]*\$\{[^`]+)`', lambda m: 'window.AirportRush.asset(`' + m[1] + '`)', text)
        # CSS urls resolve relative to the stylesheet; selectors match DOM src values.
        text = re.sub(r'url\([\x22\x27]?\.\./(assets/[^\x22\x27)]+)[\x22\x27]?\)',
                      lambda m: 'url("../' + mapping[m[1].split('?')[0]] + '")', text)
        for path, target in sorted(mapping.items(), key=lambda item: -len(item[0])):
            text = re.sub(re.escape(path) + r'(?:\?v=[\w-]+)?(?![\w.])', lambda m: target, text)
        if name == 'js/data.js':
            text += '\nwindow.AirportRush.asset = function (path) { return ' + json.dumps(mapping, separators=(',', ':')) + '[path] || path; };\n'
        if name == 'index.html':
            # Works both through document.write at the stable URL and direct preview entry.
            text = text.replace('<head>', '<head>\n<script>document.write(\'<base href="\' + new URL("' + prefix + '", location.href.replace(/releases\\/[a-f0-9]{16}\\/game.html.*/, "")).href + \'">\');</script>')
            text = text.replace('</head>', f'<meta name="airport-build" content="{release}">\n<script defer src="js/deployment-refresh.js"></script>\n</head>')
        write(output, prefix + ('game.html' if name == 'index.html' else name), text)


def build(output):
    if not output.is_relative_to(ROOT) or output == ROOT:
        raise SystemExit('Output must be a subdirectory inside this project')
    if output.exists():
        raise SystemExit('Output already exists; choose a fresh preview directory (no automatic deletion)')
    current = snapshot()
    release = version(current)
    baseline = snapshot(BASELINE)
    # Keep baseline and every subsequent commit; never silently prune required files.
    revisions = [BASELINE] + git('rev-list', '--reverse', BASELINE + '..HEAD').decode().splitlines()
    retained = {}
    for revision in revisions:
        files = snapshot(revision)
        identifier = version(files)
        immutable(output, files, identifier)
        retained[identifier] = revision
    immutable(output, current, release)
    legacy(output, baseline, version(baseline))
    write(output, 'legacy-game-' + version(baseline) + '.html', (output / 'game.html').read_bytes())
    # Pre-migration cached shells ignore manifest.entry and still fetch root game.html.
    write(output, 'game.html', (output / ('releases/' + release + '/game.html')).read_bytes())
    write(output, 'index.html', current['scripts/pages-shell.html'])
    write(output, 'release.json', json.dumps({'version': release, 'entry': 'releases/' + release + '/game.html'}) + '\n')
    write(output, '.nojekyll', '')
    # Count all output conservatively, including shared/current objects, against the cap.
    size = sum(p.stat().st_size for p in output.rglob('*') if p.is_file())
    write(output, 'retained-releases.json', json.dumps({'current': release, 'retained': retained, 'baseline': BASELINE, 'bytes': size}, indent=2))
    if size > CAP:
        raise SystemExit('Retention conflict: output exceeds 200 MiB; nothing pruned. Do not publish.')
    print('Candidate release:', release, '\nBuild:', output, '\nBytes:', size)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', default='_site')
    args = parser.parse_args()
    build((ROOT / args.output).resolve())
