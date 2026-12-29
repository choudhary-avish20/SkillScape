import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, ChevronUp, ChevronDown, Landmark } from "lucide-react";

export function Modal({
  title,
  close,
  children,
  busy,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <fieldset disabled={busy}>
        <div className="row">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </fieldset>
    </dialog>
  );
}

export function Sheet({
  title,
  close,
  children,
  busy,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy: boolean;
}) {
  const [large, expand] = useState(false);
  const drag = useRef(0);
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    sheet.current?.scrollTo(0, 0);
    sheet.current?.focus({ preventScroll: true });
    expand(false);
  }, [title]);
  return (
    <aside
      ref={sheet}
      tabIndex={-1}
      aria-label={title}
      className={"sheet card" + (large ? " expanded" : "")}
    >
      <div className="sheet-heading">
        <button
          className="handle"
          aria-expanded={large}
          aria-label={large ? "Reduce panel" : "Expand panel"}
          onPointerDown={(e) => {
            drag.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            const dy = e.clientY - drag.current;
            if (Math.abs(dy) > 15) expand(dy < 0);
          }}
          onClick={(e) => {
            if (!e.detail || Math.abs(e.clientY - drag.current) <= 15)
              expand(!large);
          }}
        >
          {large ? <ChevronDown /> : <ChevronUp />}
        </button>
        <div className="row">
          <h2>{title}</h2>
          <button
            disabled={busy}
            className="icon"
            aria-label="Close panel"
            onClick={close}
          >
            <X />
          </button>
        </div>
      </div>
      <fieldset disabled={busy}>{children}</fieldset>
    </aside>
  );
}
export function Identity({
  demo = false,
  manage,
  user,
  logout,
}: {
  demo?: boolean;
  user: string;
  manage: () => void;
  logout: () => void;
}) {
  const [open, toggle] = useState(false);
  const key = "skillscape:city:" + user;
  const [name, rename] = useState(() =>
    demo ? "Sample city" : localStorage.getItem(key) || "My city",
  );
  return (
    <>
      <button
        className="identity card"
        aria-label="City settings"
        onClick={() => toggle(true)}
      >
        <span>
          <Landmark />
        </span>
        <div>
          <small>{demo ? "Demo" : "SkillScape"}</small>
          <b>{name}</b>
        </div>
      </button>
      {open && (
        <Modal title="City settings" busy={false} close={() => toggle(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(
                new FormData(e.currentTarget).get("city"),
              ).trim();
              if (value) {
                if (!demo) localStorage.setItem(key, value);
                rename(value);
                toggle(false);
              }
            }}
          >
            <label>
              City name
              <input name="city" required maxLength={32} defaultValue={name} />
            </label>
            <p>
              {demo ? "Changes last until refresh." : "Saved on this device."}
            </p>
            <button>Save name</button>
          </form>
          <button
            className="plain"
            onClick={() => {
              toggle(false);
              manage();
            }}
          >
            AI keys
          </button>
          {!demo && (
            <a
              className="plain"
              href="/sample"
              target="_blank"
              rel="noopener noreferrer"
            >
              Explore sample city ↗
            </a>
          )}
          <button className="plain" onClick={logout}>
            {demo ? "Reset demo" : "Sign out"}
          </button>
        </Modal>
      )}
    </>
  );
}
