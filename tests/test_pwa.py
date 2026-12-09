import json
import subprocess
from pathlib import Path


def test_installed_app_uses_the_full_brand_on_the_home_screen() -> None:
    manifest = json.loads(Path("docs/manifest.webmanifest").read_text())
    assert manifest["name"] == "Free Campus Python Journey"
    assert manifest["short_name"] == "Free Campus Python"


def test_install_link_waits_for_a_click_and_survives_dismissal() -> None:
    # Exercise the browser events without opening an operating-system dialog in CI.
    subprocess.run(["node", "-e", INSTALL_EVENTS], check=True)


INSTALL_EVENTS = """
const assert = require("node:assert/strict");
Object.defineProperty(global, "navigator", { value: {} });
const windowEvents = new EventTarget();
const display = Object.assign(new EventTarget(), { matches: false });
global.window = Object.assign(windowEvents, { matchMedia: () => display });
const link = Object.assign(new EventTarget(), { tagName: "A" });
const button = Object.assign(new EventTarget(), { tagName: "BUTTON" });
global.document = { querySelectorAll: () => [link, button] };
require("./docs/assets/install.js");

async function run() {
  const click = () => link.dispatchEvent(new Event("click", { cancelable: true }));
  let prompts = 0;
  function offer(outcome) {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => { prompts++; };
    event.userChoice = Promise.resolve({ outcome });
    assert.equal(window.dispatchEvent(event), false);
  }

  assert.equal(link.hidden, false);
  assert.equal(button.hidden, true);
  assert.equal(click(), true); // Ordinary navigation to the guide.
  display.matches = true;
  display.dispatchEvent(new Event("change"));
  assert.equal(link.hidden, true);
  display.matches = false;
  display.dispatchEvent(new Event("change"));
  offer("dismissed");
  assert.equal(prompts, 0);
  assert.equal(button.hidden, false);
  assert.equal(click(), false);
  await new Promise(setImmediate);
  assert.equal(prompts, 1);
  assert.equal(button.hidden, true);
  assert.equal(link.hidden, false);
  assert.equal(click(), true);

  offer("accepted");
  assert.equal(click(), false);
  await new Promise(setImmediate);
  assert.equal(prompts, 2);
  assert.equal(link.hidden, true);
  assert.equal(button.hidden, true);
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
"""
