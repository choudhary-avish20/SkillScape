"use client";
import { useEffect, useState } from "react";
import { KeyMenu } from "./Keys";
import { client } from "../lib/supabase/client";
import Journal from "./Journal";
export default function Home() {
  const [user, setUser] = useState<string>();
  const [message, notify] = useState("");
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, session) => {
      setUser(session?.user.id);
      if (session) notify("");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <main className={user ? "city-app" : "welcome"}>
      {!user && (
        <header>
          <strong>SkillScape</strong>
          <a className="plain" href="/sample">
            Explore sample city
          </a>
        </header>
      )}
      {!client ? (
        <section>
          <h1>Connect your journal</h1>
          <p>
            Add your Supabase project URL and publishable key to .env.local and
            restart the app. See the README for setup.
          </p>
        </section>
      ) : user ? (
        <KeyMenu key={user}>
          <Journal user={user} client={client} />
        </KeyMenu>
      ) : (
        <section>
          <small>Practice journal</small>
          <h1>Your city tells your story.</h1>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const email = String(new FormData(e.currentTarget).get("email"));
              const { error } = await client!.auth.signInWithOtp({
                email,
                options: { emailRedirectTo: location.origin },
              });
              notify(error?.message ?? "Check your inbox for a sign-in link.");
            }}
          >
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <button>Email me a sign-in link</button>
          </form>
          <p role="status">{message}</p>
        </section>
      )}
    </main>
  );
}
