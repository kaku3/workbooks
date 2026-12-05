"""Import only requested, published articles from a note WXR ZIP; never extract assets."""
import argparse
import hashlib
import json
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
import xml.etree.ElementTree as ET
from zipfile import ZipFile

FOLDER = Path(__file__).resolve().parents[1] / 'docs/books/note'
NS = {'wp': 'http://wordpress.org/export/1.2/', 'content': 'http://purl.org/rss/1.0/modules/content/', 'dc': 'http://purl.org/dc/elements/1.1/'}


class ArticleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.headings = []
        self.heading = None

    def handle_starttag(self, tag, attrs):
        if tag in ('p', 'div', 'li', 'br', 'blockquote', 'figcaption', 'h1', 'h2', 'h3', 'h4'):
            self.parts.append('\n')
        if tag in ('h1', 'h2', 'h3', 'h4'):
            self.heading = []

    def handle_endtag(self, tag):
        if tag in ('p', 'div', 'li', 'blockquote', 'figcaption', 'h1', 'h2', 'h3', 'h4'):
            self.parts.append('\n')
        if tag in ('h1', 'h2', 'h3', 'h4') and self.heading is not None:
            self.headings.append(''.join(self.heading).strip())
            self.heading = None

    def handle_data(self, data):
        self.parts.append(data)
        if self.heading is not None:
            self.heading.append(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    args = parser.parse_args()
    source_ids = set()
    for magazine_file in (FOLDER / 'raw/magazines').glob('*.json'):
        magazine = json.loads(magazine_file.read_text(encoding='utf8'))
        source_ids.update(member['id'] for member in magazine['members'])
    with ZipFile(args.archive) as archive:
        names = [name for name in archive.namelist() if name.endswith('.xml') and '/' not in name]
        if len(names) != 1:
            raise ValueError('Expected a single root WXR XML file')
        xml = archive.read(names[0])
    root = ET.fromstring(xml)
    items = root.findall('channel/item')
    imported = set()
    mismatches = []
    for item in items:
        article_id = item.findtext('guid', '')
        if article_id not in source_ids or item.findtext('wp:status', '', NS) != 'publish':
            continue
        file = FOLDER / 'raw/articles' / (article_id + '.json')
        article = json.loads(file.read_text(encoding='utf8'))
        url = item.findtext('link', '')
        if url != article['url']:
            raise ValueError('Export URL does not match public article: ' + article_id)
        text = ArticleText()
        text.feed(item.findtext('content:encoded', '', NS))
        body = '\n'.join(line.strip() for line in ''.join(text.parts).splitlines() if line.strip())
        if not body:
            raise ValueError('Empty export body: ' + article_id)
        title = unescape(item.findtext('title', ''))
        if title != article['title']:
            mismatches.append({'id': article_id, 'exportTitle': title, 'publicTitle': article['title']})
        article.update({'bodyText': body, 'headings': text.headings, 'bodySource': {'type': 'user-export', 'archive': args.archive.name, 'entry': names[0]}, 'exportTitle': title})
        file.write_text(json.dumps(article, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
        imported.add(article_id)
    report = {'archive': args.archive.name, 'xmlEntry': names[0], 'xmlSha256': hashlib.sha256(xml).hexdigest(),
              'exportArticleCount': len(items), 'requiredArticleCount': len(source_ids), 'importedCount': len(imported),
              'missingIds': sorted(source_ids - imported), 'titleMismatches': mismatches,
              'magazineMembershipIncluded': False, 'tagsIncluded': bool(root.findall('channel/item/category'))}
    (FOLDER / 'export-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print(json.dumps(report, ensure_ascii=True, indent=2))
    if source_ids - imported or mismatches:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
