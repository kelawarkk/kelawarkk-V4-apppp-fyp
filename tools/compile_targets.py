"""Compile the AR cards into assets/targets/targets.mind using MindAR's own compiler
running in headless Chromium. Usage: python3 tools/compile_targets.py  (from project root)"""
import base64, http.server, threading, functools, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page()
    pg.on("console", lambda m: print("console:", m.text) if "error" in m.type else None)
    pg.goto("http://127.0.0.1:8765/tools/compile.html")
    pg.wait_for_function("window.ready === true", timeout=60000)
    t = time.time()
    data = pg.evaluate("compileTargets(7)")
    out = ROOT / "app/assets/targets/targets.mind"
    out.write_bytes(base64.b64decode(data))
    print("wrote", out, out.stat().st_size, "bytes in", round(time.time() - t), "s")
    b.close()
srv.shutdown()
