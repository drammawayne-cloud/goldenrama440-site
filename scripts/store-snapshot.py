"""Run manually from repo root. Review the public store facts before committing."""
import datetime
import json
from pathlib import Path
import re
import subprocess


def read(url):
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '30', url]).decode()


package = 'com.goldenrama440.radio'
apple = json.loads(read('https://itunes.apple.com/lookup?bundleId='+package+'&country=us'))['results'][0]
play = read('https://play.google.com/store/apps/details?id='+package+'&hl=en_US&gl=US')
if (apple['trackId'] != 6834608827 or apple['bundleId'] != package
        or 'Golden Rama Radio - Apps on Google Play' not in play):
    raise ValueError('Check store identity')
match = re.search(r'>([0-9,]+)([KM]?)\+</div><div[^>]*>Downloads</div>', play)
if not match or not isinstance(apple.get('userRatingCount'), int):
    raise ValueError('Review store format')
minimum = int(match[1].replace(',', '')) * {'': 1, 'K': 1000, 'M': 1000000}[match[2]]
path = Path('app/statistics/public.json')
reports = json.loads(path.read_text()) if path.exists() else {}
reports[datetime.datetime.now(datetime.timezone.utc).date().isoformat()] = {
    'minimum': minimum, 'ratings': apple['userRatingCount'], 'ios': apple['version']}
path.write_text(json.dumps(reports, indent=2, sort_keys=True)+'\n')
