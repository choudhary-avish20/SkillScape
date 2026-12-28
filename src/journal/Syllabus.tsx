import { useKeys } from "../app/Keys";
import { useEffect, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { client } from "../lib/supabase/client";
import type { Unit } from "./plan";

type Subject = { name: string; units: Unit[] };
const messages: Record<string, string> = {
  upload_limit: "This upload is too large for the server. Try a smaller PDF.",
  empty_document: "No text found. Try a clearer PDF.",
  too_long: "Try a shorter PDF containing just one subject.",
  timeout: "Reading took too long. Try a smaller PDF.",
  mapping_failed:
    "We couldn’t identify the units. Try a clearer syllabus or enter them below.",
  expected_pdf: "Choose a PDF file.",
  not_configured: "PDF import is unavailable. You can still enter units below.",
  sign_in_required: "Sign in again to import a PDF.",
};
export function Syllabus({
  apply,
  busy,
  onBusy,
}: {
  apply: (subject: Subject) => void;
  busy: boolean;
  onBusy: (active: boolean) => void;
}) {
  const { keys, manage } = useKeys();
  const picker = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [list, setList] = useState<Subject[]>([]);
  const [message, say] = useState("");
  const [indic, setIndic] = useState(false);
  const [partial, warn] = useState(false);
  useEffect(() => () => active.current?.abort(), []);
  function choose(s: Subject) {
    apply(s);
    setList([]);
    say("Check the imported units and topics before continuing.");
  }
  async function read(file: File) {
    setList([]);
    warn(false);
    if (!file.size || file.size > 15 * 1024 * 1024)
      return say("Choose a PDF up to 15 MB.");
    if ((await file.slice(0, 5).text()) !== "%PDF-")
      return say("Choose a PDF file.");
    const controller = new AbortController();
    active.current = controller;
    onBusy(true);
    say("Reading your syllabus…");
    try {
      const token = (await client!.auth.getSession()).data.session
        ?.access_token;
      if (!token) throw Error("sign_in_required");
      const res = await fetch("/api/curriculum/import", {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + token,
          "X-Sarvam-Key": keys.Sarvam,
          "Content-Type": "application/pdf",
          "X-Request-ID": crypto.randomUUID(),
          "X-Language": indic ? "indic" : "en-IN",
        },
        body: file,
        signal: controller.signal,
      });
      if (res.status === 413) throw Error("upload_limit");
      const data = await res.json();
      if (!res.ok) throw Error(res.status === 429 ? "limit" : data.error);
      if (controller.signal.aborted) return;
      warn(data.partial);
      if (data.subjects.length === 1) choose(data.subjects[0]);
      else {
        setList(data.subjects);
        say("Which subject are you learning?");
      }
    } catch (err) {
      if (!controller.signal.aborted)
        say(
          (err as Error).message === "limit"
            ? "Import limit reached. Try again later."
            : (messages[(err as Error).message] ??
                "Couldn’t read that PDF. Try again or enter the units below."),
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
        onBusy(false);
      }
    }
  }
  return (
    <div className="syllabus">
      <input
        ref={picker}
        hidden
        style={{ display: "none" }}
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }}
      />
      {busy ? (
        <button
          type="button"
          className="plain"
          onClick={() => {
            active.current?.abort();
            active.current = null;
            onBusy(false);
            say("");
          }}
        >
          Cancel import
        </button>
      ) : (
        <>
          <button
            type="button"
            className="import-pdf"
            onClick={() =>
              keys.Sarvam ? picker.current?.click() : manage("Sarvam")
            }
          >
            <FileUp size={18} /> Import syllabus PDF
          </button>
          <small>Up to 15 MB · Sent to Sarvam for processing</small>
          <label>
            <input
              type="checkbox"
              checked={indic}
              onChange={(e) => setIndic(e.target.checked)}
            />{" "}
            Includes Indian-language text
          </label>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {partial && (
        <p role="alert">
          Some pages couldn’t be read. Check for missing topics.
        </p>
      )}
      {list.map((s, i) => (
        <button
          key={i}
          type="button"
          className="plain"
          onClick={() => choose(s)}
        >
          {s.name} · {s.units.length} units
        </button>
      ))}
    </div>
  );
}
