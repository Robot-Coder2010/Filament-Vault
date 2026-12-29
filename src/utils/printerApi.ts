declare global {
  interface Window {
    PrinterBridge?: {
      getJsonAsync?: (url: string) => void;
    };
  }
}

export interface PrinterApiResult {
  ok: boolean;
  status: number;
  payload?: unknown;
  error?: string;
}

export async function readPrinterJson(url: string): Promise<PrinterApiResult> {
  if (window.PrinterBridge?.getJsonAsync) {
    return await new Promise((resolve) => {
      const timeoutId = window.setTimeout(
        () => resolve({ ok: false, status: 0, error: 'Request timed out.' }),
        4000,
      );

      const listener = (event: Event) => {
        const detail = (event as CustomEvent<{ url?: string; result?: string }>).detail;
        if (detail?.url !== url) return;

        window.clearTimeout(timeoutId);
        window.removeEventListener('printerBridgeResult', listener);
        const result = detail.result || '';

        if (result.startsWith('__NETWORK_ERROR:')) {
          resolve({ ok: false, status: 0, error: result.slice('__NETWORK_ERROR:'.length) });
          return;
        }
        if (result.startsWith('__HTTP_STATUS:')) {
          const newline = result.indexOf('\n');
          const status = Number(result.slice('__HTTP_STATUS:'.length, newline < 0 ? undefined : newline));
          const body = newline >= 0 ? result.slice(newline + 1) : '';
          try {
            resolve({
              ok: status >= 200 && status < 300,
              status,
              payload: JSON.parse(body),
            });
          } catch {
            resolve({ ok: false, status, error: 'Printer returned non-JSON data.' });
          }
          return;
        }
        resolve({ ok: false, status: 0, error: 'Printer request failed.' });
      };

      window.addEventListener('printerBridgeResult', listener);
      window.PrinterBridge?.getJsonAsync?.(url);
    });
  }

  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      return { ok: false, status: response.status, error: `HTTP ${response.status}` };
    }
    return { ok: true, status: response.status, payload: await response.json() };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message : 'Network request failed',
    };
  }
}
