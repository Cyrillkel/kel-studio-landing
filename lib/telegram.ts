import { lookup } from "node:dns";
import { request } from "node:https";
import type { LookupFunction } from "node:net";

// A TCP connection to the relay can succeed and then stall during TLS.
// Rotate its DNS answers between attempts, keeping the hostname for TLS.
function relayLookup(attempt: number): LookupFunction {
  return (host, options, done) => {
    lookup(host, { all: true, hints: options.hints }, (error, addresses) => {
      if (error || !addresses.length) return done(error ?? new Error("No relay address"), "");
      addresses.sort((a, b) => a.family - b.family || a.address.localeCompare(b.address));
      const familySize = addresses.filter((a) => a.family === addresses[0].family).length;
      const first = (attempt - 1) % familySize;
      if (options.all) return done(null, [...addresses.slice(first), ...addresses.slice(0, first)]);
      done(null, addresses[first].address, addresses[first].family);
    });
  };
}

export class TelegramRetry extends Error {
  constructor(message: string, readonly waitMs = 0) {
    super(message);
  }
}

// One request at a time. Telegram echoes the message and chat in its response.
// Never log the URL (bot token), request body or raw reply.
export async function postTelegram(url: string, body: unknown, signal: AbortSignal, attempt: number) {
  const payload = JSON.stringify(body);
  const { status, data } = await new Promise<{ status: number; data: string }>((resolve, reject) => {
    const req = request(url, {
      method: "POST",
      agent: false,
      lookup: relayLookup(attempt),
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) },
      signal,
    }, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { data += chunk; });
      response.on("error", reject);
      response.on("end", () => resolve({ status: response.statusCode ?? 0, data }));
    });
    const handshake = setTimeout(() => req.destroy(new TelegramRetry("TLS handshake timeout")), 2000);
    req.on("socket", (socket) => socket.once("secureConnect", () => clearTimeout(handshake)));
    req.on("close", () => clearTimeout(handshake));
    req.on("error", reject);
    req.end(payload);
  });

  let reply;
  try {
    reply = JSON.parse(data);
  } catch {
    // The relay may return an HTML error page, even with a 2xx status.
    throw new TelegramRetry(`relay HTTP ${status}, invalid response`);
  }
  if (status === 200 && reply?.ok === true && Number.isInteger(reply.result?.message_id)) return true;
  const code = Number(reply?.error_code) || status;
  if (reply?.ok === false && code >= 400 && code < 500 && code !== 429 && code !== 408) {
    console.error(`telegram: Bot API rejected message (${code})`);
    return false;
  }
  const waitMs = code === 429 ? Number(reply?.parameters?.retry_after) * 1000 : 0;
  throw new TelegramRetry(`Bot API or relay error (${code})`, waitMs || 0);
}
