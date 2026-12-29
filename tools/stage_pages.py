"""Build an explicit, clean Pages artifact; no tests, backups or local data."""
from pathlib import Path
from shutil import copyfile
import sys
import re
ROOT = Path(__file__).resolve().parents[1]
ASSETS = ['.nojekyll', 'index.html', 'site.css', 'demo.mjs', 'demo-state.mjs', 'oled-demo-frame.mjs', 'configurator/index.html', 'configurator/style.css', 'configurator/app.mjs', 'configurator/workspace.mjs', 'configurator/core.mjs', 'configurator/keycodes.mjs', 'configurator/profile.mjs', 'configurator/physical-view.mjs', 'configurator/bundle.mjs', 'configurator/bundle-ui.mjs', 'configurator/host-style.css']
def stage(destination):
    destination = Path(destination).resolve()
    destination.mkdir(parents=True, exist_ok=False)
    for name in ASSETS:
        source = ROOT / "site" / name
        if not source.is_file() or source.is_symlink():
            raise ValueError(f"Missing or linked asset: {name}")
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)
    # Keep the desktop renderer in source, but exclude the actual experimental
    # integration panel and planner script from the hosted artifact. The inert
    # hidden marker/anchor keep the shared workspace DOM contract without controls.
    html_path = destination / "configurator/index.html"
    html = html_path.read_text(encoding="utf8")
    html, n = re.subn(r'<script type="module" src="\./host-ui\.mjs"></script>', '', html)
    if n != 1: raise ValueError("Unexpected host script markup")
    html, n = re.subn(r'<button id="tabIntegrations"[^>]*>.*?</button>', '<span id="tabIntegrations" hidden></span>', html, flags=re.S)
    if n != 1: raise ValueError("Unexpected native tab markup")
    start = html.index('<div id="panelIntegrations"')
    end = html.index('</main>', start)
    html = html[:start] + '<div id="panelIntegrations" hidden><div id="unlockIntegrationsAnchor" hidden></div></div>' + html[end:]
    if any(text in html for text in ('id="hostPanel"', 'id="hostLocal"', 'id="hostSimulate"', 'src="./host-ui.mjs"')):
        raise ValueError("Unexpected host controls in Pages artifact")
    html_path.write_text(html, encoding="utf8", newline="\n")
    print(f"Staged {len(ASSETS)} allowlisted Pages assets.")
if __name__ == "__main__":
    stage(sys.argv[1])
