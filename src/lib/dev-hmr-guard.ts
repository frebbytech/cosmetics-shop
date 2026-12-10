// Development-only guard against Next.js HMR infinite reload loops when running behind
// proxies/environments where HMR WebSockets are disabled (e.g. Cloud Run preview URLs).
// Exposed via window.__beautenHmrWebSocket (instead of overwriting window.WebSocket, which
// may be a getter-only property in sandboxed/instrumented browser environments).
if (
  process.env.NODE_ENV === 'development' &&
  typeof window !== 'undefined' &&
  typeof window.WebSocket === 'function'
) {
  const win = window as Window & {
    __beautenHmrWebSocket?: typeof WebSocket;
  };

  if (!win.__beautenHmrWebSocket) {
    const NativeWebSocket = window.WebSocket;
    let hmrFailures = 0;

    const isHmrUrl = (url: string | URL): boolean => {
      const s = typeof url === 'string' ? url : String(url || '');
      return /\/_next\/(?:webpack-)?hmr(?:\?|$)/.test(s);
    };

    const isLoopbackHost = (): boolean => {
      const h = window.location?.hostname;
      return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
    };

    const createNoopHmrSocket = (url: string | URL): WebSocket => {
      const listeners: Record<string, EventListenerOrEventListenerObject[]> = {};
      const noopSocket = {
        CONNECTING: 0,
        OPEN: 1,
        CLOSING: 2,
        CLOSED: 3,
        url: String(url || ''),
        readyState: 1,
        bufferedAmount: 0,
        extensions: '',
        protocol: '',
        binaryType: 'blob' as BinaryType,
        onopen: null,
        onmessage: null,
        onerror: null,
        onclose: null,
        send: () => {},
        close: () => {},
        addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
          if (!listeners[type]) listeners[type] = [];
          if (!listeners[type].includes(fn)) listeners[type].push(fn);
        },
        removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
          if (!listeners[type]) return;
          listeners[type] = listeners[type].filter((item) => item !== fn);
        },
        dispatchEvent: () => true,
      };
      return noopSocket as unknown as WebSocket;
    };

    const GuardedHmrWebSocket = function (
      this: unknown,
      url: string | URL,
      protocols?: string | string[]
    ) {
      if (!isHmrUrl(url)) {
        return protocols !== undefined
          ? new NativeWebSocket(url, protocols)
          : new NativeWebSocket(url);
      }

      if (!isLoopbackHost() || hmrFailures >= 4) {
        return createNoopHmrSocket(url);
      }

      const ws =
        protocols !== undefined
          ? new NativeWebSocket(url, protocols)
          : new NativeWebSocket(url);

      let opened = false;
      let handledFailure = false;

      ws.addEventListener('open', () => {
        opened = true;
        hmrFailures = 0;
      });

      const onFail = () => {
        if (opened || handledFailure) return;
        handledFailure = true;
        hmrFailures += 1;
        if (hmrFailures >= 4) {
          ws.onerror = null;
          ws.onclose = null;
        }
      };

      ws.addEventListener('error', onFail);
      ws.addEventListener('close', onFail);

      return ws;
    } as unknown as typeof WebSocket;

    GuardedHmrWebSocket.prototype = NativeWebSocket.prototype;
    Object.defineProperties(GuardedHmrWebSocket, {
      CONNECTING: { value: NativeWebSocket.CONNECTING },
      OPEN: { value: NativeWebSocket.OPEN },
      CLOSING: { value: NativeWebSocket.CLOSING },
      CLOSED: { value: NativeWebSocket.CLOSED },
    });

    win.__beautenHmrWebSocket = GuardedHmrWebSocket;
  }
}

export {};
