import { readDB } from "@/lib/store";
import { aiEnabled } from "@/lib/ai";
import { redirectUri, xConfigured } from "@/lib/x";
import { disconnectMeta, disconnectX } from "../actions";
import { metaConfigured, metaRedirectUri } from "@/lib/meta";
import { SubmitButton } from "../submit-button";
import { logout } from "../../login/actions";
import { authConfigured } from "@/lib/session";
import { usingPostgres } from "@/lib/store";

export default async function SettingsPage({ searchParams }: PageProps<"/studio/settings">) {
  const { x: xState, meta: metaState, msg } = await searchParams;
  const db = await readDB();

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="font-display text-3xl font-semibold">Settings</h1>

      {xState === "connected" && <p className="rounded-xl bg-wash p-3 text-sm">X connected.</p>}
      {xState === "error" && <p className="rounded-xl bg-takewash text-take p-3 text-sm">X login failed: {String(msg ?? "unknown error")}</p>}
      {xState === "missing" && <p className="rounded-xl bg-takewash text-take p-3 text-sm">Add X_CLIENT_ID and X_CLIENT_SECRET to .env.local first, then restart the dev server.</p>}

      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">X</h2>
          <span className={`font-mono text-xs ${db.x ? "text-ok" : "text-ink3"}`}>{db.x ? `connected as @${db.x.username ?? "?"}` : "not connected"}</span>
        </div>
        {!xConfigured() ? (
          <p className="text-sm text-ink2">App keys missing. See the README, section “Connecting X”. Callback URL to register: <code className="font-mono text-xs break-all">{redirectUri()}</code></p>
        ) : db.x ? (
          <form action={disconnectX}>
            <SubmitButton className="btn btn-ghost" pending="…">Disconnect</SubmitButton>
          </form>
        ) : (
          <a href="/api/x/connect" className="btn self-start">Connect X</a>
        )}
      </section>

      {metaState === "connected" && <p className="rounded-xl bg-wash p-3 text-sm">Facebook and Instagram connected.</p>}
      {metaState === "error" && <p className="rounded-xl bg-takewash text-take p-3 text-sm">Facebook login failed: {String(msg ?? "unknown error")}</p>}
      {metaState === "missing" && <p className="rounded-xl bg-takewash text-take p-3 text-sm">Add META_APP_ID and META_APP_SECRET first (see the README, “Connecting Facebook and Instagram”).</p>}

      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Facebook &amp; Instagram</h2>
          <span className={`font-mono text-xs ${db.meta ? "text-ok" : "text-ink3"}`}>{db.meta ? "connected" : "not connected"}</span>
        </div>
        {db.meta ? (
          <>
            <p className="text-sm text-ink2">
              Page: <b className="font-medium text-ink">{db.meta.pageName}</b>
              {" · "}Instagram: {db.meta.igUsername ? <b className="font-medium text-ink">@{db.meta.igUsername}</b> : <span className="text-warn">not linked to the Page</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              <a href="/api/meta/connect" className="btn btn-ghost">Reconnect</a>
              <form action={disconnectMeta}>
                <SubmitButton className="btn btn-ghost" pending="…">Disconnect</SubmitButton>
              </form>
            </div>
          </>
        ) : metaConfigured() ? (
          <a href="/api/meta/connect" className="btn self-start">Connect Facebook &amp; Instagram</a>
        ) : (
          <p className="text-sm text-ink2">Meta app keys missing. Redirect URI to register: <code className="font-mono text-xs break-all">{metaRedirectUri()}</code></p>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">AI</h2>
          <span className={`font-mono text-xs ${aiEnabled() ? "text-ok" : "text-ink3"}`}>{aiEnabled() ? "on" : "off"}</span>
        </div>
        <p className="text-sm text-ink2">
          {aiEnabled() ? "Clean with AI and drafts use the AI Gateway model (free tier by default)." : "Add AI_GATEWAY_API_KEY to .env.local to turn on Clean with AI and drafts. Without it, basic fixes only."}
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Storage &amp; access</h2>
          <span className="font-mono text-xs text-ink3">{usingPostgres() ? "Neon Postgres" : "local file"}</span>
        </div>
        <p className="text-sm text-ink2">{authConfigured() ? "The studio is password protected." : "No studio password set (fine locally; required online)."}</p>
        {authConfigured() && (
          <form action={logout}>
            <SubmitButton className="btn btn-ghost" pending="…">Sign out</SubmitButton>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-2">
        <h2 className="font-display text-lg font-semibold">Coming next</h2>
        <p className="text-sm text-ink2">Threads, then YouTube.</p>
      </section>
    </div>
  );
}
