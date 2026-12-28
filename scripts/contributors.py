"""Build the shared README avatar grid from public GitHub accounts."""
import base64
import json
import os
import subprocess
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import escape
from pathlib import Path

REPO = os.getenv("GITHUB_REPOSITORY", "MartinDelophy/ai-video-editor")
TARGET = Path("docs/images/contributors.svg")
SIZE, STEP, COLUMNS = 64, 68, 12


def accounts():
    # The contributors endpoint can lag behind merged commits for hours.
    def query(path, field, paginate=False):
        args = ["gh", "api"]
        if paginate:
            args.append("--paginate")
        result = subprocess.check_output([
            *args, f"repos/{REPO}/{path}",
            "--jq", f'.[] | {field} | select(.type == "User") | [.id,.login] | @json',
        ], text=True)
        for line in result.splitlines():
            yield json.loads(line)

    people = dict(query("contributors?per_page=100", ".", paginate=True))
    for uid, login in query("commits?sha=main&per_page=100", ".author"):
        people.setdefault(uid, login)
    if not people:
        raise ValueError("Empty contributor list")
    return list(people.items())


def avatar(person):
    uid, login = person
    url = f"https://avatars.githubusercontent.com/u/{int(uid)}?s={SIZE}&v=4"
    with urllib.request.urlopen(url, timeout=30) as response:
        mime = response.headers.get_content_type()
        data = response.read()
    if mime not in ("image/png", "image/jpeg", "image/webp") or not data:
        raise ValueError(f"Unexpected avatar for {login}")
    return f"data:{mime};base64," + base64.b64encode(data).decode()


def render(people):
    width = min(len(people), COLUMNS) * STEP - (STEP - SIZE)
    height = ((len(people) - 1) // COLUMNS) * STEP + SIZE
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
        '<defs><clipPath id="round"><circle cx="32" cy="32" r="32"/></clipPath></defs>',
    ]
    with ThreadPoolExecutor(max_workers=5) as pool:
        for i, ((_, login), image) in enumerate(zip(people, pool.map(avatar, people))):
            x, y = (i % COLUMNS) * STEP, (i // COLUMNS) * STEP
            lines.extend([
                f'<g transform="translate({x} {y})"><title>{escape(login)}</title>',
                f'<image width="{SIZE}" height="{SIZE}" clip-path="url(#round)" xlink:href="{image}"/>',
                '<circle cx="32" cy="32" r="31.5" fill="none" stroke="#c0c0c0"/></g>',
            ])
    return "\n".join(lines + ["</svg>", ""])


if __name__ == "__main__":
    people = accounts()
    TARGET.write_text(render(people), encoding="utf-8")
    print(f"Rendered {len(people)} contributors")
