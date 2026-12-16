// Loaded only inside the opaque-origin, explicitly started ZIP preview.
// Never pass archive source through a function running in the editor window.
export const sitePreviewRuntime = String.raw`
(() => {
  const session = document.currentScript.dataset.session;
  const local = value => typeof value === 'string' && !/^(?:#|\/\/|[a-z][\w+.-]*:)/i.test(value.trim());
  const request = reference => new Promise(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = event => {
      port1.close();
      resolve(event.data);
    };
    parent.postMessage({ session, reference }, '*', [port2]);
  });

  // Handle relative GETs (for example gallery data) without a web server.
  const nativeFetch = window.fetch;
  window.fetch = async (input, options) => {
    if (!local(input)) return nativeFetch(input, options);
    if (options?.method && options.method.toUpperCase() !== 'GET') return new Response(null, {status: 405});
    const file = await request(input);
    return file ? new Response(file.data, {headers: {'Content-Type': file.mime}}) : new Response(null, {status: 404});
  };

  // Images inserted or changed by a gallery script have no real base URL.
  const resolveImage = async image => {
    const src = image.getAttribute('src');
    if (!src || !local(src)) return;
    const file = await request(src);
    if (file?.mime.startsWith('image/') && image.getAttribute('src') === src) {
      const reader = new FileReader();
      reader.onload = () => { if (image.getAttribute('src') === src) image.src = reader.result; };
      reader.readAsDataURL(new Blob([file.data], {type: file.mime}));
    }
  };
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes' && record.target.matches('img')) resolveImage(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches('img')) resolveImage(node);
        else node.querySelectorAll('img').forEach(resolveImage);
      }
    }
  }).observe(document, {subtree: true, childList: true, attributes: true, attributeFilter: ['src']});

  addEventListener('click', event => {
    const href = event.target.closest('a[href]')?.getAttribute('href');
    if (event.defaultPrevented || !href || href.startsWith('#')) return;
    event.preventDefault();
    if (local(href)) parent.postMessage({session, navigate: href}, '*');
  });
})();
`;
