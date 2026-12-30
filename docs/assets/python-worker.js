import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

// One interpreter per lesson. Keep the runner's own names out of learner code.
const python = await loadPyodide();
const helpers = python.runPython("dict()");
const evaluate = python.runPython(
  `
import io
import sys
import traceback
from contextlib import redirect_stdout, redirect_stderr
from pyodide.code import eval_code_async
from __main__ import __dict__ as namespace


class Output(io.StringIO):
    def write(self, text):
        remaining = 16000 - self.tell()
        if remaining > 0:
            super().write(text[:remaining])
        if remaining >= 0 and len(text) > remaining:
            super().write("\\n… Output truncated.")
        return len(text)


async def evaluate(source, answers):
    output = Output()
    previous = sys.stdin
    sys.stdin = io.StringIO(answers)
    try:
        with redirect_stdout(output), redirect_stderr(output):
            result = await eval_code_async(
                source, globals=namespace, filename="lesson.py", dedent=False
            )
            sys.displayhook(result)
    except BaseException as error:
        # Start at the learner's code, skipping the WebAssembly machinery.
        trace = error.__traceback__
        while trace and trace.tb_frame.f_code.co_filename != "lesson.py":
            trace = trace.tb_next
        traceback.print_exception(error.with_traceback(trace), file=output)
        return False, output.getvalue()
    finally:
        sys.stdin = previous
    return True, output.getvalue()


evaluate
`,
  { globals: helpers },
);
helpers.destroy();

self.onmessage = async ({ data }) => {
  try {
    await python.loadPackagesFromImports(data.code, {
      messageCallback: (status) => self.postMessage({ status }),
    });
    const result = await evaluate(data.code, data.input);
    const [ok, output] = result.toJs();
    result.destroy();
    self.postMessage({ ok, output });
  } catch (error) {
    self.postMessage({ ok: false, output: error.message });
  }
};
self.postMessage({ ready: true });
