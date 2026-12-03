"""Print what the ElevenLabs account offers: the voice named ELI, the text-to-speech models and the tier.

Usage: python3 video/scripts/eleven_info.py [voice name]
"""

from __future__ import annotations

import sys

import requests

from keys import key

API = "https://api.elevenlabs.io"


def main() -> None:
    name = sys.argv[1] if len(sys.argv) > 1 else "ELI"
    h = {"xi-api-key": key("ELEVENLABS_API_KEY")}

    r = requests.get(f"{API}/v2/voices", headers=h, params={"search": name, "page_size": 100}, timeout=60)
    print("voices:", r.status_code)
    if r.ok:
        for v in r.json().get("voices", []):
            print(f"  {v['name']!r} id={v['voice_id']} category={v.get('category')} "
                  f"labels={v.get('labels')} fine_tuning={ {k: s for k, s in (v.get('fine_tuning') or {}).get('state', {}).items()} }")
            print(f"     settings={v.get('settings')} high_quality_models={v.get('high_quality_base_model_ids')}")
    else:
        print(r.text[:400])

    r = requests.get(f"{API}/v1/models", headers=h, timeout=60)
    print("models:", r.status_code)
    if r.ok:
        for m in r.json():
            if m.get("can_do_text_to_speech"):
                print(f"  {m['model_id']}: {m.get('name')} | style={m.get('can_use_style')} "
                      f"speaker_boost={m.get('can_use_speaker_boost')} max_chars={m.get('max_characters_request_subscribed_user')}")

    r = requests.get(f"{API}/v1/user/subscription", headers=h, timeout=60)
    print("subscription:", r.status_code)
    if r.ok:
        s = r.json()
        print(f"  tier={s.get('tier')} chars used {s.get('character_count')} of {s.get('character_limit')}")


if __name__ == "__main__":
    main()
