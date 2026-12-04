#!/usr/bin/env python3
"""Alerts for the site's automation, sent only when something changes state.

    python3 scripts/ops/alert.py raise <key> "<message>"    # sent once; repeated raises of the same key stay quiet
    python3 scripts/ops/alert.py clear <key> ["<message>"]  # a resolved message, only if the key was raised
    python3 scripts/ops/alert.py status

Every alert is written to ~/.local/state/protocol-lab/alerts.log. It is also sent to Telegram when the environment
has PRTS_ALERT_TG_TOKEN and PRTS_ALERT_TG_CHAT (callers source ~/.config/protocol-lab/secrets.env, as npm run deploy
does); without them the log is the only channel. Routine runs never alert: only a state flip does (a version update
waiting for review, a step that failed three times in a row), so a stuck state produces one message, not one per run.
"""
import datetime
import json
import os
import sys
import urllib.parse
import urllib.request

STATE_DIR = os.path.expanduser(os.environ.get('PRTS_STATE_DIR', '~/.local/state/protocol-lab'))
STATE = os.path.join(STATE_DIR, 'alerts.json')
LOG = os.path.join(STATE_DIR, 'alerts.log')
CN = datetime.timezone(datetime.timedelta(hours=8))


def _load():
    try:
        with open(STATE, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _save(s):
    os.makedirs(STATE_DIR, exist_ok=True)
    with open(STATE + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(s, f, ensure_ascii=False, indent=1)
    os.replace(STATE + '.tmp', STATE)


def _send(text):
    """log it; send it to Telegram when configured. Returns the channel used."""
    now = datetime.datetime.now(CN).isoformat(timespec='seconds')
    os.makedirs(STATE_DIR, exist_ok=True)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(f'{now} {text}\n')
    token, chat = os.environ.get('PRTS_ALERT_TG_TOKEN'), os.environ.get('PRTS_ALERT_TG_CHAT')
    if not (token and chat):
        return 'log'
    body = urllib.parse.urlencode({'chat_id': chat, 'text': text, 'disable_web_page_preview': 'true'}).encode()
    try:
        urllib.request.urlopen(f'https://api.telegram.org/bot{token}/sendMessage', body, timeout=20).read()
        return 'telegram'
    except Exception as e:   # never let a failed alert break the run that raised it
        with open(LOG, 'a', encoding='utf-8') as f:
            f.write(f'{now} !! telegram send failed: {type(e).__name__}\n')
        return 'log'


def raise_(key, message):
    s = _load()
    if key in s:
        return False
    s[key] = {'at': datetime.datetime.now(CN).isoformat(timespec='minutes'), 'message': message}
    _save(s)
    _send('⚠ ' + message)
    return True


def clear(key, message=None):
    s = _load()
    if key not in s:
        return False
    del s[key]
    _save(s)
    if message:
        _send('✓ ' + message)
    return True


def main(argv):
    if len(argv) >= 3 and argv[0] == 'raise':
        print('raised' if raise_(argv[1], argv[2]) else 'already raised', argv[1])
    elif len(argv) >= 2 and argv[0] == 'clear':
        print('cleared' if clear(argv[1], argv[2] if len(argv) > 2 else None) else 'not raised', argv[1])
    elif argv[:1] == ['status']:
        print(json.dumps(_load(), ensure_ascii=False, indent=1))
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
