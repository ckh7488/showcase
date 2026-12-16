"""Validate the catalog and local HTML/CSS links using only Python's standard library."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
from datetime import date
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.anchors = set()
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key == 'id' and value:
                self.anchors.add(value)
            elif key in ('href', 'src', 'poster') and value:
                self.links.append(value)
            elif key == 'srcset' and value and not value.startswith('data:'):
                self.links.extend(item.strip().split()[0] for item in value.split(',') if item.strip())

def is_report_redirect(folder, folders):
    """An old report URL can redirect to a registered report and mirror its downloads."""
    entry = folder / 'index.html'
    if not entry.is_file():
        return False
    page = entry.read_text(encoding='utf-8')
    target = re.search(r'<meta http-equiv="refresh" content="0;url=\.\./([a-z0-9-]+)/">', page)
    if not target or target[1] not in folders or f'href="../{target[1]}/"' not in page:
        return False
    for file in folder.iterdir():
        if file == entry:
            continue
        mirror = folder.parent / target[1] / file.name
        if file.suffix != '.json' or not mirror.is_file() or not file.is_file() or file.read_bytes() != mirror.read_bytes():
            return False
    return True


def check_flow(flow, ids, key, anchors=None):
    if not isinstance(flow, dict) or not isinstance(flow.get('steps'), list):
        return [f'{key}: flow requires steps']
    steps, errors = flow['steps'], []
    if not 3 <= len(steps) <= 6:
        errors.append(f'{key}: provide 3 to 6 stages')
    def labeled(row, fields):
        return isinstance(row, dict) and all(isinstance(row.get(k), str) and row[k].strip() for k in fields)
    for step in steps:
        if not labeled(step, ('name', 'icon')):
            errors.append(f'{key}: invalid stage')
            continue
        entries = step.get('entries', [])
        if step.get('planned') is True and entries == []:
            continue
        if step.get('planned') or not isinstance(entries, list) or not 1 <= len(entries) <= 6:
            errors.append(f'{key}: a stage needs 1 to 6 documents or planned=true')
            continue
        for entry in entries:
            if not labeled(entry, ('id', 'title', 'caption')) or entry['id'] not in ids:
                errors.append(f'{key}: unknown or incomplete flow document')
            elif 'anchor' in entry and anchors is not None:
                if not isinstance(entry['anchor'], str) or entry['anchor'] not in anchors.get(entry['id'], set()):
                    errors.append(f"{key}: missing flow section in {entry['id']}")
    side = flow.get('branch')
    if side is not None and (not labeled(side, ('name', 'id')) or side['id'] not in ids
                             or type(side.get('after')) is not int or not 1 <= side['after'] < len(steps)):
        errors.append(f'{key}: invalid side branch')
    return errors


def check_collections(projects, ids, check_link, anchors=None):
    errors, assigned = [], set()
    def walk(folders, parent=''):
        if not isinstance(folders, list):
            errors.append(f'{parent}: folders must be a list')
            return
        siblings = set()
        for folder in folders:
            if not isinstance(folder, dict):
                errors.append(f'{parent}: invalid folder')
                continue
            slug = folder.get('id')
            if not isinstance(slug, str) or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug) or slug in siblings:
                errors.append(f'{parent}: invalid or duplicate folder {slug}')
                continue
            siblings.add(slug)
            key = parent + slug
            if 'flow' in folder:
                errors.extend(check_flow(folder['flow'], ids, key, anchors))
            required = ('title','summary') if parent else ('title','summary','category')
            for field in required:
                if not isinstance(folder.get(field), str) or not folder[field].strip():
                    errors.append(f'{key}: missing {field}')
            intro = folder.get('intro', [])
            if not isinstance(intro, list) or not all(isinstance(s, str) and s.strip() for s in intro):
                errors.append(f'{key}: intro must be a list of nonempty paragraphs')
            members, children = folder.get('members', []), folder.get('folders', [])
            if not isinstance(members, list) or not (members or children):
                errors.append(f'{key}: provide report IDs or nested folders')
                continue
            for member in members:
                if not isinstance(member, str) or member not in ids or member in assigned:
                    errors.append(f'{key}: unknown or repeated report {member}')
                else:
                    assigned.add(member)
            walk(children, key+'/')
            shortcuts = folder.get('shortcuts', [])
            if not isinstance(shortcuts, list):
                errors.append(f'{key}: shortcuts must be a list')
                continue
            for ref in shortcuts:
                if (not isinstance(ref, dict) or not isinstance(ref.get('title'), str)
                        or not ref['title'].strip() or not isinstance(ref.get('path'), str)
                        or 'pin' in ref):
                    errors.append(f'{key}: invalid shortcut')
                    continue
                path = ref['path']
                url = urlsplit(path)
                if (not re.match(r'^reports/[a-z0-9-]+/', path) or url.path.split('/')[1] not in ids
                        or '..' in unquote(path) or '\\' in unquote(path)):
                    errors.append(f'{key}: invalid shortcut path {path}')
                    continue
                check_link(ROOT / 'reports.json', path)
                if url.fragment:
                    target = ROOT / unquote(url.path)
                    if target.is_dir():
                        target /= 'index.html'
                    if target.is_file() and target.resolve().is_relative_to(ROOT):
                        page = Links()
                        page.feed(target.read_text(encoding='utf-8'))
                        if unquote(url.fragment) not in page.anchors:
                            errors.append(f'{key}: missing shortcut target {path}')
    walk(projects)
    return errors


def check_document_kind(report, directories):
    kind = report.get('kind', 'main')
    owner = report.get('owner')
    if kind not in ('main', 'resource'):
        return 'invalid document kind'
    if 'planned' in report and (type(report['planned']) is not bool or (report['planned'] and kind != 'resource')):
        return 'planned reports must be resources with a boolean planned flag'
    if owner is not None and (kind != 'resource' or not isinstance(owner, str) or owner not in directories):
        return 'invalid resource owner'
    prefix = 'reports/' + (owner or report['id']) + '/'
    if owner is None:
        if report['path'] not in (prefix, prefix + 'index.html'):
            return 'path must be ' + prefix
    elif not re.fullmatch(re.escape(prefix) + r'(?!index\.html$)[a-z0-9-]+\.html', report['path']):
        return 'invalid resource path'
    return None


def validate():
    errors = []
    def check_link(source, link):
        parsed = urlsplit(link)
        if parsed.scheme in ('http', 'https', 'mailto', 'tel', 'data', 'blob') or link.startswith('//'):
            return
        if parsed.scheme or '\\' in link or link.startswith('/'):
            errors.append(f'{source.relative_to(ROOT)}: absolute or unsupported URL: {link[:100]}')
            return
        if not parsed.path:
            return
        target = (source.parent / unquote(parsed.path)).resolve()
        if not target.is_relative_to(ROOT):
            errors.append(f'{source.relative_to(ROOT)}: path leaves site: {link}')
        elif not target.exists():
            errors.append(f'{source.relative_to(ROOT)}: missing file: {link}')
        elif target.is_dir() and not (target / 'index.html').is_file():
            errors.append(f'{source.relative_to(ROOT)}: directory has no index.html: {link}')
        elif target.exists():
            # Windows resolves wrong-case paths; GitHub Pages does not.
            current = ROOT
            for part in target.relative_to(ROOT).parts:
                if part not in {child.name for child in current.iterdir()}:
                    errors.append(f'{source.relative_to(ROOT)}: path case mismatch: {link}')
                    break
                current /= part

    manifest = json.loads((ROOT / 'reports.json').read_text(encoding='utf-8'))
    if manifest.get('version') != 1 or not isinstance(manifest.get('reports'), list):
        raise ValueError('reports.json requires version: 1 and a reports array')
    ids, anchors, paths = set(), {}, set()
    folders = {r['id'] for r in manifest['reports'] if isinstance(r.get('id'), str) and 'owner' not in r}
    fields = ('id','title','summary','category','date','path','cover','coverAlt')
    for report in manifest['reports']:
        if any(not isinstance(report.get(key), str) or not report[key].strip() for key in fields):
            errors.append('Report missing a required nonempty string field')
            continue
        slug = report['id']
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug) or slug in ids:
            errors.append(f'Invalid or duplicate id: {slug}')
        ids.add(slug)
        try:
            if date.fromisoformat(report['date']).isoformat() != report['date']:
                raise ValueError()
        except ValueError:
            errors.append(f'{slug}: date must be YYYY-MM-DD')
        error = check_document_kind(report, folders)
        if error:
            errors.append(f'{slug}: {error}')
            continue
        # A resource can keep its published HTML address inside an existing report.
        owner = report.get('owner')
        prefix = f'reports/{owner or slug}/'
        if report['path'] in paths:
            errors.append(f'{slug}: duplicate document path')
        paths.add(report['path'])
        if not report['cover'].startswith(prefix) or '..' in report['cover']:
            errors.append(f'{slug}: cover must be inside its report folder')
        for key in ('path','cover'):
            check_link(ROOT / 'reports.json', report[key])
        entry = ROOT / report['path'] if owner else ROOT / prefix / 'index.html'
        if entry.is_file():
            page_links = Links(); page_links.feed(entry.read_text(encoding='utf-8'))
            anchors[slug] = page_links.anchors
            themes = [(entry.parent / unquote(urlsplit(link).path)).resolve() for link in page_links.links
                      if not urlsplit(link).scheme and not link.startswith('//')]
            if ROOT / 'assets/theme.v1.css' not in themes:
                errors.append(f'{slug}: connect ../../assets/theme.v1.css (see DESIGN.md)')
        if not isinstance(report.get('tags'), list) or not all(isinstance(t, str) and t for t in report['tags']):
            errors.append(f'{slug}: tags must be an array of nonempty strings')
    errors.extend(check_collections(manifest.get('projects', []), ids, check_link, anchors))
    for folder in (ROOT / 'reports').iterdir():
        if folder.is_dir() and folder.name not in folders and not is_report_redirect(folder, folders):
            errors.append(f'Unregistered report: {folder.name}')

    public_files = [ROOT / 'index.html']
    for folder in ('assets','reports'):
        public_files.extend(p for p in (ROOT / folder).rglob('*') if p.is_file())
    for path in public_files:
        if path.is_symlink():
            errors.append(f'Symlink is not portable: {path.relative_to(ROOT)}')
        if path.stat().st_size > 25 * 1024 * 1024:
            errors.append(f'Asset exceeds 25 MiB: {path.relative_to(ROOT)}')
        if path.suffix.lower() in ('.html','.css'):
            text = path.read_text(encoding='utf-8')
            links = []
            if path.suffix.lower() == '.html':
                parser = Links(); parser.feed(text); links.extend(parser.links)
            links.extend(m.group(2) for m in re.finditer(r'url\(\s*([\"\']?)(.*?)\1\s*\)', text))
            for link in links:
                check_link(path, link)
    if errors:
        for error in errors:
            print('ERROR:', error)
        return False
    print(f'OK: {len(ids)} report(s), {len(public_files)} public files; catalog and static local links valid.')
    return True

if __name__ == '__main__':
    sys.exit(0 if validate() else 1)
