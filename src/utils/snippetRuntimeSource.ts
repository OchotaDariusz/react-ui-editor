// Shared source for standalone HTML documents and React effects. Keeping this
// as JavaScript text avoids serializing functions rewritten by the bundler.
export const SNIPPET_RUNTIME = String.raw`function mountSnippets(entries, host, report) {
  const disposers = [];
  let stopped = false;
  function format(value) {
    if (value instanceof Error) return value.stack || String(value);
    if (typeof value !== "object" || value === null) return String(value);
    try { return JSON.stringify(value); } catch { return String(value); }
  }
  for (const { selector, snippets } of entries) {
    const root = host.matches?.(selector) ? host : host.querySelector(selector);
    if (!root) continue;
    for (const snippet of snippets) {
      if (!snippet.enabled) continue;
      const error = reason => report(snippet.name, "error", format(reason));
      const cleanup = dispose => {
        if (typeof dispose !== "function") return;
        const release = () => { try { dispose(); } catch (reason) { error(reason); } };
        if (stopped) release();
        else disposers.push(release);
      };
      const guard = callback => function (...args) {
        if (stopped) return;
        try {
          const result = callback.apply(this, args);
          if (result && typeof result.then === "function") Promise.resolve(result).catch(error);
          return result;
        } catch (reason) { error(reason); }
      };
      const on = (target, type, callback, options) => {
        if (!target || stopped) return;
        const handler = guard(callback);
        target.addEventListener(type, handler, options);
        cleanup(() => target.removeEventListener(type, handler, options));
      };
      const timeout = (callback, ms, ...args) => {
        const id = setTimeout(guard(callback), ms, ...args);
        cleanup(() => clearTimeout(id));
        return id;
      };
      const interval = (callback, ms, ...args) => {
        const id = setInterval(guard(callback), ms, ...args);
        cleanup(() => clearInterval(id));
        return id;
      };
      const logger = Object.create(console);
      for (const level of ["log", "info", "warn", "error", "debug"]) {
        logger[level] = (...args) => report(snippet.name, level, args.map(format).join(" "));
      }
      guard(() => {
        const file = "studio-snippet/" + encodeURIComponent(snippet.name) + ".js";
        const execute = new Function("root", "on", "timeout", "interval", "cleanup", "console",
          snippet.source + "\n//# sourceURL=" + file);
        const result = execute(root, on, timeout, interval, cleanup, logger);
        if (typeof result === "function") cleanup(result);
        return result;
      })();
    }
  }
  return () => {
    if (stopped) return;
    stopped = true;
    while (disposers.length) disposers.pop()();
  };
}`;
