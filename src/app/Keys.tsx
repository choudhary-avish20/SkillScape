"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { validKey, type Provider } from "../companion/user-key";
import { Modal } from "./overlays";
import type { Playground } from "./demo/playground";
type Keys = Record<Provider, string>;
const empty: Keys = { Gemini: "", Sarvam: "" };
async function accountSend(path: string, init: RequestInit) {
  const { client } = await import("../lib/supabase/client");
  const token = (await client!.auth.getSession()).data.session?.access_token;
  if (!token) throw Error("sign_in_required");
  const headers = new Headers(init.headers);
  headers.set("Authorization", "Bearer " + token);
  return fetch(path, { ...init, headers });
}
function demoSend(path: string, init: RequestInit) {
  return fetch("/api/demo/" + path.split("/").at(-1), {
    ...init,
    credentials: "omit",
    redirect: "error",
  });
}
const Context = createContext({
  demo: undefined as Playground | undefined,
  send: accountSend,
  keys: empty,
  manage: (_provider?: Provider) => {},
});
export function useKeys() {
  return useContext(Context);
}
export function KeyMenu({
  children,
  demo,
}: {
  children: ReactNode;
  demo?: Playground;
}) {
  const [keys, set] = useState(empty);
  const [prompt, show] = useState<Provider | "all" | undefined>(
    demo ? "all" : undefined,
  );
  const [error, report] = useState("");
  function manage(provider?: Provider) {
    report("");
    show(provider ?? "all");
  }
  return (
    <Context.Provider
      value={{ keys, manage, demo, send: demo ? demoSend : accountSend }}
    >
      {children}
      {prompt && (
        <Modal
          title={demo ? "Try SkillScape" : "Your AI keys"}
          busy={false}
          close={() => show(undefined)}
        >
          {demo && (
            <p>
              Explore a sample city without signing in. Refreshing resets your
              changes and clears your keys.
            </p>
          )}
          <p>
            {prompt === "all"
              ? "Use your own provider accounts for AI features."
              : "Add your " + prompt + " key to use this feature."}{" "}
            You can journal and assign practice manually without keys.
          </p>
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const next = { ...keys };
              for (const provider of ["Gemini", "Sarvam"] as const) {
                const value = String(data.get(provider) ?? "").trim();
                if (!value) continue;
                if (!validKey(value)) {
                  report(
                    "Check your " + provider + " key and paste only the key.",
                  );
                  return;
                }
                next[provider] = value;
              }
              set(next);
              show(undefined);
            }}
          >
            {(["Gemini", "Sarvam"] as const).map((p) => (
              <div key={p}>
                <label>
                  {p} {keys[p] ? "· Added" : ""}
                  <input
                    type="password"
                    autoComplete="new-password"
                    autoFocus={prompt === p}
                    spellCheck={false}
                    name={p}
                    placeholder={
                      keys[p] ? "Replace key (optional)" : p + " API key"
                    }
                  />
                </label>
                <small>
                  {p === "Gemini"
                    ? "Automatic building placement"
                    : "Voice, weekly replay, summaries and PDF import"}
                </small>
                {keys[p] && (
                  <button
                    type="button"
                    className="plain"
                    onClick={() => set({ ...keys, [p]: "" })}
                  >
                    Remove {p} key
                  </button>
                )}
              </div>
            ))}
            <p>
              <small>
                Keys stay in memory. Each AI request passes the relevant key
                through SkillScape’s server to that provider. Provider charges
                may apply.
              </small>
            </p>
            {error && <p role="alert">{error}</p>}
            <button>Use keys</button>
            <button
              type="button"
              className="plain"
              onClick={() => show(undefined)}
            >
              {demo && !keys.Sarvam && !keys.Gemini
                ? "Explore without keys"
                : "Cancel"}
            </button>
          </form>
        </Modal>
      )}
    </Context.Provider>
  );
}
