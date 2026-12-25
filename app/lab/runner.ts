import variant from '@jitl/quickjs-singlefile-browser-release-sync';
import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline } from 'quickjs-emscripten-core';
self.onmessage = async (event: MessageEvent<{ code: string; inputs: number[][] }>) => {
  try {
    const engine = await newQuickJSWASMModuleFromVariant(variant);
    const result = event.data.inputs.map((input) => {
      const answer = engine.evalCode(event.data.code + '\n;solve(' + JSON.stringify(input) + ')', {
        memoryLimitBytes: 16 * 1024 * 1024,
        maxStackSizeBytes: 256 * 1024,
        shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 600),
      });
      return typeof answer === 'number' ? answer : null;
    });
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: String(e).slice(0, 500) });
  }
};
