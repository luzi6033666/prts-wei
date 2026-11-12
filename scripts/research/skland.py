#!/usr/bin/env python3
"""Skland (森空岛) web API client — reproduces the web client's request signing.

sign = md5( hmac_sha256( path + (query|body) + timestamp + json({platform,timestamp,dId,vName}), token ) )
Token: GET /web/v1/auth/refresh (needs header cred; anonymous mode tried first).
Credentials (optional): SKLAND_CRED env, or ~/.config/protocol-lab/secrets.env (SKLAND_CRED / SKLAND_PHONE + SKLAND_PASSWORD).
"""
import hashlib, hmac, json, os, sys, time, urllib.parse, urllib.request

HOST = 'https://zonai.skland.com'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'


def load_secrets():
    p = os.path.expanduser('~/.config/protocol-lab/secrets.env')
    env = {}
    if os.path.exists(p):
        for line in open(p):
            if '=' in line and not line.lstrip().startswith('#'):
                k, v = line.strip().split('=', 1); env[k] = v
    env.update({k: v for k, v in os.environ.items() if k.startswith('SKLAND_')})
    return env


class Skland:
    def __init__(self, cred='', did=''):
        self.cred, self.did, self.token = cred, did, ''
        self.offset = 0  # server_time - local_time, learned from every response (client does the same)

    def _raw(self, method, path, query='', body=None, headers=None):
        url = HOST + path + (('?' + query) if query else '')
        data = json.dumps(body).encode() if body is not None else None
        h = {'User-Agent': UA, 'Origin': 'https://www.skland.com', 'Referer': 'https://www.skland.com/', 'Content-Type': 'application/json'}
        h.update(headers or {})
        for attempt in range(4):
            req = urllib.request.Request(url, data=data, method=method, headers=h)
            try:
                with urllib.request.urlopen(req, timeout=10) as r:
                    out = json.loads(r.read().decode())
            except urllib.error.HTTPError as e:
                out = json.loads(e.read().decode() or '{}')
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                time.sleep(1 + attempt); continue
            if str(out.get('timestamp', '')).isdigit():
                self.offset = int(out['timestamp']) - int(time.time())
            return out
        return {'code': -1, 'message': 'network error'}

    def refresh(self):
        r = self._raw('GET', '/web/v1/auth/refresh', headers={'cred': self.cred} if self.cred else {})
        if r.get('code') == 0:
            self.token = r['data']['token']
        return r

    def sign_headers(self, path, payload):
        ts = str(int(time.time()) + self.offset - 2)
        hd = {'platform': '3', 'timestamp': ts, 'dId': self.did, 'vName': '1.0.0'}
        s = path + payload + ts + json.dumps(hd, separators=(',', ':'))
        sig = hashlib.md5(hmac.new(self.token.encode(), s.encode(), hashlib.sha256).hexdigest().encode()).hexdigest()
        return {**hd, 'sign': sig, **({'cred': self.cred} if self.cred else {})}

    def get(self, path, params):
        q = urllib.parse.urlencode(params)
        for _ in range(2):
            r = self._raw('GET', path, q, headers=self.sign_headers(path, q))
            if r.get('code') in (10000, 10003):
                self.refresh(); time.sleep(1); continue
            if r.get('code') == 10001 and 'pageToken' not in params:
                return r
            return r
        return r


if __name__ == '__main__':
    env = load_secrets()
    c = Skland(cred=env.get('SKLAND_CRED', ''))
    print('refresh', json.dumps(c.refresh(), ensure_ascii=False)[:300])
    if c.token:
        print(json.dumps(c.get('/web/v2/search/item', {'keyword': sys.argv[1] if len(sys.argv) > 1 else '卫戍协议', 'gameId': 1, 'pageSize': 10, 'sortType': 2}), ensure_ascii=False)[:1500])