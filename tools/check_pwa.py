#!/usr/bin/env python3
"""
Automated PWA, offline, asset, and deployment readiness validator for M2 BLOCKS.
Zero external dependencies beyond Python 3 + Pillow (for PNG dimension checks).
"""

import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
passed = 0
failed = 0


def check(name: str, fn) -> None:
    global passed, failed
    try:
        fn()
        passed += 1
        print(f"PASS: {name}")
    except Exception as exc:
        failed += 1
        print(f"FAIL: {name}\n  {exc}")


def check_manifest() -> None:
    manifest_path = ROOT / "manifest.json"
    assert manifest_path.is_file(), "manifest.json missing"
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    for field in ("id", "name", "short_name", "start_url", "scope", "display", "icons"):
        assert field in data and data[field], f"Missing manifest field: {field}"

    purposes = set()
    for icon in data["icons"]:
        p = ROOT / icon["src"]
        assert p.is_file() and p.stat().st_size > 0, f"Missing/empty icon: {icon['src']}"
        with Image.open(p) as im:
            assert im.format == "PNG", f"{icon['src']} is not PNG"
            assert f"{im.width}x{im.height}" == icon["sizes"], (
                f"{icon['src']} size {im.width}x{im.height} != {icon['sizes']}"
            )
        purposes.add(icon.get("purpose", "any"))

    assert "any" in purposes and "maskable" in purposes, "Manifest must include both any and maskable icons"


def check_html_pages() -> None:
    for rel in ("index.html", "donation/support.html"):
        html_path = ROOT / rel
        assert html_path.is_file(), f"Missing {rel}"
        text = html_path.read_text(encoding="utf-8")
        assert '<html lang="en">' in text, f"{rel}: missing lang attribute"
        assert 'name="viewport"' in text, f"{rel}: missing viewport meta"
        assert "<title>" in text, f"{rel}: missing <title>"
        if rel == "index.html":
            for element_id in (
                "mode-select", "mode-description", "mode-progress",
                "game-board", "score", "best-score", "next-block",
                "undo-button", "restart-button", "help-button",
                "help-dialog", "help-close", "help-done"
            ):
                assert f'id="{element_id}"' in text, f"index.html: missing required UI id {element_id}"
        assert not re.search(r'(?:src|href)=["\']https?://', text), f"{rel}: external CDN URL found"

        base = html_path.parent
        for attr_val in re.findall(r'(?:src|href)=["\']([^"\']+)["\']', text):
            if attr_val.startswith(("http://", "https://", "#", "mailto:")):
                continue
            clean_val = attr_val.split("#", 1)[0].split("?", 1)[0]
            target = (base / clean_val).resolve()
            if clean_val.endswith("/") or target.is_dir():
                assert target.is_dir() and (target / "index.html").is_file(), (
                    f"{rel}: broken directory reference {attr_val}"
                )
            else:
                assert target.is_file(), f"{rel}: broken reference {attr_val}"


def check_sw() -> None:
    sw_path = ROOT / "sw.js"
    assert sw_path.is_file(), "sw.js missing"
    res = subprocess.run(["node", "--check", str(sw_path)], capture_output=True, text=True)
    assert res.returncode == 0, f"sw.js syntax error: {res.stderr}"

    text = sw_path.read_text(encoding="utf-8")
    m = re.search(r"APP_FILES\s*=\s*\[(.*?)\];", text, re.S)
    assert m, "APP_FILES not found in sw.js"
    entries = re.findall(r'"([^"]+)"', m.group(1))

    for entry in entries:
        target = ROOT / ("index.html" if entry == "./" else entry.lstrip("./"))
        assert target.is_file(), f"APP_FILES missing target: {entry}"

    assert "./donation/config.js" in entries, "donation/config.js not in APP_FILES"
    for icon_name in (
        "icon-192.png",
        "icon-512.png",
        "icon-192-maskable.png",
        "icon-512-maskable.png",
        "apple-touch-icon.png",
        "favicon-32x32.png",
        "favicon-16x16.png",
    ):
        assert f"./assets/icons/{icon_name}" in entries, f"{icon_name} missing from APP_FILES"

    assert 'event.request.mode === "navigate"' in text, "HTML fallback not gated on navigation"
    assert "SKIP_WAITING" in text, "SKIP_WAITING handler missing"
    assert "event.waitUntil(networkPromise)" in text, "Synchronous event.waitUntil(networkPromise) missing"


def check_donation_consistency() -> None:
    brief = (ROOT / "PROJECT_BRIEF.md").read_text(encoding="utf-8")
    cfg = (ROOT / "donation/config.js").read_text(encoding="utf-8")
    support = (ROOT / "donation/support.html").read_text(encoding="utf-8")

    addr = "TE5jGt6oHhyfYU4kiUTsXCC2t35hctRM45"
    assert addr in brief and addr in cfg, "Configured TRC20 address mismatch"
    assert "./config.js" in support, "support.html does not import ./config.js"
    assert "wallet" not in support.lower() or "no payment or wallet connection" in support.lower()


def check_js_syntax() -> None:
    for js_file in sorted((ROOT / "js").glob("*.js")) + [ROOT / "donation/config.js"]:
        res = subprocess.run(
            ["node", "--check", "--input-type=module"],
            input=js_file.read_text(encoding="utf-8"),
            capture_output=True,
            text=True,
        )
        assert res.returncode == 0, f"Syntax error in {js_file.relative_to(ROOT)}: {res.stderr}"


def main() -> None:
    check("Manifest fields & PNG icon dimensions", check_manifest)
    check("HTML viewport, accessibility, local paths & zero CDN", check_html_pages)
    check("Service Worker precache, navigate fallback & lifetime", check_sw)
    check("Donation config consistency & informational-only guard", check_donation_consistency)
    check("ES module syntax across js/ and donation/config.js", check_js_syntax)

    print(f"\nSummary: {passed} passed, {failed} failed.")
    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
