from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import shutil

from build_hand import build_hand


# A calendar month after the first successful Pages deployment.
CLOSE_AT = datetime(2027, 1, 11, 14, 14, 54, tzinfo=timezone.utc)
SOURCE = Path(__file__).with_name('index.html')
SITE_FILES = ('winter.css', 'winter-world.js', 'hand-outline.js', 'hand-control.js', 'keepsakes.webp')

NOT_FOUND = '''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>页面不存在</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.6 system-ui,sans-serif;color:#47575b;background:#fafaf7}</style>
</head><body><main>页面不存在</main></body></html>
'''

# Retire a cached page or an already-open tab while the next deployment runs.
VISITOR_CHECK = '''<script>
(() => {
  const closesAt = __CLOSE_AT_MS__;
  let timer;
  function checkAvailability() {
    clearTimeout(timer);
    const remaining = closesAt - Date.now();
    if (remaining <= 0) {
      document.documentElement.style.display = 'none';
      location.replace('./404.html');
      return;
    }
    timer = setTimeout(checkAvailability, Math.min(remaining, 86400000));
  }
  checkAvailability();
  window.addEventListener('pageshow', checkAvailability);
  document.addEventListener('visibilitychange', checkAvailability);
})();
</script>'''


def build_site(output: Path, now: datetime) -> None:
    output.mkdir(parents=True, exist_ok=True)
    (output / '404.html').write_bytes(NOT_FOUND.encode('utf-8'))
    home = output / 'index.html'
    if now >= CLOSE_AT:
        home.unlink(missing_ok=True)
        for name in SITE_FILES:
            (output / name).unlink(missing_ok=True)
        hand = output / 'hand'
        if hand.is_dir():
            shutil.rmtree(hand)
        return

    source = SOURCE.read_bytes().decode('utf-8')
    for name in SITE_FILES:
        reference = f'="./{name}"'
        if reference in source:
            version = sha256((SOURCE.parent / name).read_bytes()).hexdigest()[:12]
            source = source.replace(reference, f'="./{name}?v={version}"')
    if source.count('</title>') != 1:
        raise ValueError('Expected one page title in index.html')
    guard = VISITOR_CHECK.replace('__CLOSE_AT_MS__', str(int(CLOSE_AT.timestamp()) * 1000))
    page = source.replace('</title>', '</title>\n' + guard, 1)
    home.write_bytes(page.encode('utf-8'))
    for name in SITE_FILES:
        shutil.copyfile(SOURCE.parent / name, output / name)
    build_hand(output / 'hand')


if __name__ == '__main__':
    build_site(Path('_site'), datetime.now(timezone.utc))
