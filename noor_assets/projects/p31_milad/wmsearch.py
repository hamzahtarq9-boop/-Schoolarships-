import sys, json, urllib.request, urllib.parse, os, re, cv2, numpy as np
UA = {'User-Agent': 'NoorReelEditor/1.0 (https://github.com/; video editing)'}
import time
def get(u):
    for k in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(15 * (k + 1))
    raise SystemExit('429')
def api(params):
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params)
    return json.loads(get(u))
def search(q, n=6, minw=1500):
    r = api(dict(action='query', format='json', generator='search', gsrsearch=f'filetype:bitmap {q}', gsrnamespace=6, gsrlimit=30,
                 prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=360))
    out = []
    for p in sorted(r.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0)):
        ii = p['imageinfo'][0]
        if ii['width'] < minw: continue
        md = ii.get('extmetadata', {}); art = re.sub('<[^>]+>', '', md.get('Artist', {}).get('value', '?')).strip()
        out.append(dict(title=p['title'], url=ii['url'], thumb=ii['thumburl'], w=ii['width'], h=ii['height'], artist=art[:60],
                        lic=md.get('LicenseShortName', {}).get('value', '?'), page=ii['descriptionurl']))
        if len(out) >= n: break
    return out
key, q = sys.argv[1], sys.argv[2]
res = search(q); json.dump(res, open(f'wm/{key}.json', 'w'), ensure_ascii=False, indent=1)
cells = []
for i, r in enumerate(res):
    try:
        time.sleep(1.5); b = get(r['thumb'])
        im = cv2.imdecode(np.frombuffer(b, np.uint8), 1); im = cv2.resize(im, (240, int(240 * im.shape[0] / im.shape[1])))[:240]
        im = cv2.copyMakeBorder(im, 0, 240 - im.shape[0], 0, 0, cv2.BORDER_CONSTANT); cv2.putText(im, str(i), (5, 25), 0, 0.9, (0, 255, 255), 2); cells.append(im)
    except Exception as e: pass
while len(cells) % 6: cells.append(np.zeros((240, 240, 3), np.uint8))
if cells: cv2.imwrite(f'wm/{key}.jpg', np.vstack([np.hstack(cells[k:k + 6]) for k in range(0, len(cells), 6)]))
print(key, len(res))
