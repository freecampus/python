(() => {
  const workerURL = new URL("python-worker.js", document.currentScript.src);
  const blocks = document.querySelectorAll("main pre.python > code");
  if (!blocks.length || !window.Worker || !window.WebAssembly) return;

  const cells = [];
  let worker;
  let active;

  function reset(message) {
    worker?.terminate();
    worker = null;
    for (const cell of cells) {
      cell.output.textContent = "";
      cell.status.textContent = "";
      cell.restart.hidden = true;
    }
    if (active) finish(message);
  }

  function finish(message) {
    active.status.textContent = message;
    active.run.textContent = "Run Python";
    active.editor.readOnly = false;
    active.answers.readOnly = false;
    active = null;
    for (const cell of cells) {
      cell.run.disabled = false;
      cell.edit.disabled = false;
      cell.restart.disabled = false;
    }
  }

  function run(cell) {
    if (active) {
      reset("Stopped. Python restarted for this lesson.");
      return;
    }
    active = cell;
    for (const other of cells) {
      other.run.disabled = other !== cell;
      other.restart.disabled = true;
    }
    cell.run.textContent = "Stop";
    cell.edit.disabled = true;
    cell.editor.readOnly = true;
    cell.answers.readOnly = true;
    cell.output.textContent = "";
    const execute = () => {
      cell.status.textContent = "Running…";
      worker.postMessage({
        code: cell.editor.value,
        input: cell.answers.hidden ? "" : cell.answers.value + "\n",
      });
    };
    if (worker) return execute();

    cell.status.textContent = "Loading Python…";
    function failed() {
      reset(
        "Python unavailable. Check your connection, retry, or open the notebook.",
      );
    }
    try {
      worker = new Worker(workerURL, { type: "module" });
    } catch {
      failed();
      return;
    }
    worker.onerror = failed;
    worker.onmessage = ({ data }) => {
      if (!active) return;
      if (data.ready) return execute();
      if (data.status) {
        active.status.textContent = data.status;
        return;
      }
      active.output.textContent = data.output;
      active.restart.hidden = false;
      finish(
        data.ok
          ? data.output
            ? "Output"
            : "Ran without output."
          : "Check the code and earlier steps.",
      );
    };
  }

  for (const [index, block] of blocks.entries()) {
    const source =
      block.closest(".code-copy-outer-scaffold") || block.closest("pre");
    const original = block.textContent;
    const panel = document.createElement("div");
    panel.className = "fc-python";
    source.after(panel);

    // These examples need an OS process, a graphical backend or native libraries.
    if (
      /^\s*(?:from|import)\s+(?:subprocess|getpass|matplotlib|seaborn|torch|tensorflow|hypothesis)\b/m.test(
        original,
      )
    ) {
      panel.textContent =
        "Use the notebook or a local Python environment for this example.";
      continue;
    }

    panel.innerHTML = `
      <textarea class="fc-editor" spellcheck="false" autocapitalize="off" autocorrect="off" hidden></textarea>
      <label hidden>Answers for input() · one per line
        <textarea class="fc-answers" rows="2" spellcheck="false" hidden></textarea>
      </label>
      <div class="fc-python-actions">
        <button type="button" class="btn btn-primary">Run Python</button>
        <button type="button" class="btn btn-outline-primary">Edit</button>
        <button type="button" class="btn btn-link" hidden>Restart Python</button>
      </div>
      <div role="status" aria-live="polite" aria-atomic="true">
        <span></span>
        <pre></pre>
      </div>`;
    const [runButton, edit, restart] = panel.querySelectorAll("button");
    const [editor, answers] = panel.querySelectorAll("textarea");
    const status = panel.querySelector("span");
    const output = panel.querySelector("pre");
    const cell = {
      run: runButton,
      edit,
      restart,
      editor,
      answers,
      status,
      output,
    };
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", `Python example ${index + 1}`);
    cells.push(cell);
    editor.value = original;
    editor.rows = Math.min(22, original.split("\n").length + 1);
    editor.setAttribute("aria-label", `Python example ${index + 1}`);
    function updateInput() {
      answers.hidden = !/\binput\s*\(/.test(editor.value);
      answers.parentElement.hidden = answers.hidden;
    }
    updateInput();
    function clearResult() {
      output.textContent = "";
      status.textContent = "";
    }
    editor.oninput = () => {
      updateInput();
      clearResult();
    };
    answers.oninput = clearResult;
    runButton.onclick = () => run(cell);
    edit.onclick = () => {
      source.hidden = !source.hidden;
      editor.hidden = !source.hidden;
      edit.textContent = editor.hidden ? "Edit" : "Restore original";
      if (editor.hidden) {
        editor.value = original;
        updateInput();
        clearResult();
      } else {
        editor.focus();
      }
    };
    restart.onclick = () => {
      active = cell;
      reset(
        "Python restarted. Run earlier examples again to restore their values.",
      );
      runButton.focus();
    };
  }

  if (cells.length) {
    const note = document.createElement("details");
    note.className = "fc-python-help";
    note.innerHTML = `
      <summary>How to run Python on this page</summary>
      <p>Choose Run Python to download Python on first use. Examples on this page share variables and temporary files. Run earlier steps if a name is missing. Stop or Restart Python clears the session.</p>
      <p>Only run code you trust. Copy edits before leaving. Colab and the JupyterLab download start from the original lesson. Use them or a local setup for plots, project files and unsupported packages.</p>`;
    document.querySelector("#title-block-header").after(note);
  }
})();
