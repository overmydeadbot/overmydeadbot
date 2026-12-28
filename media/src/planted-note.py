"""Renders media/planted-note.gif from planted-note.html. Usage: python3 media/src/planted-note.py <frames dir>"""
import pathlib, subprocess, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; page = "planted-note"; out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); FPS = 15
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    g = b.new_page(viewport={"width": 900, "height": 560}, device_scale_factor=2)
    g.goto((here / f"{page}.html").as_uri()); g.evaluate("document.fonts.ready"); g.wait_for_timeout(800)
    n = int(g.evaluate("DURATION") * FPS); prev = None
    for i in range(n):
        g.evaluate(f"render({i / FPS})"); html = g.evaluate("document.body.innerHTML"); f = out / f"{i:04d}.png"
        if html == prev: f.write_bytes((out / f"{i - 1:04d}.png").read_bytes())
        else: g.screenshot(path=str(f))
        prev = html
    b.close()
src = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(out / "%04d.png")]
subprocess.run(src + ["-vf", "scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none", str(here.parent / f"{page}.gif")], check=True)
