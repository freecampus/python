(() => {
  const controls = document.querySelectorAll("[data-fc-install]");
  const standalone = window.matchMedia("(display-mode: standalone)");
  let installPrompt;
  let installed = false;

  function updateControls() {
    for (const control of controls) {
      control.hidden =
        installed ||
        standalone.matches ||
        navigator.standalone === true ||
        (control.tagName === "BUTTON" && !installPrompt);
    }
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    updateControls();
  });

  window.addEventListener("appinstalled", () => {
    installed = true;
    installPrompt = null;
    updateControls();
  });

  for (const control of controls) {
    control.addEventListener("click", async (event) => {
      if (
        !installPrompt ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      event.preventDefault();
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice.outcome === "accepted") installed = true;
      } catch {
        // The browser may withdraw the prompt. The guide still works.
        if (control.href) window.location.assign(control.href);
      } finally {
        updateControls();
      }
    });
  }

  standalone.addEventListener?.("change", updateControls);
  updateControls();

  if (window.isSecureContext && "serviceWorker" in navigator) {
    const manifest = document.querySelector('link[rel="manifest"]');
    navigator.serviceWorker
      .register(new URL("sw.js", manifest.href))
      .catch(() => {
        // The course and manual installation guide also work without the worker.
      });
  }
})();
