"use client";

import { useId, useState, type FormEvent } from "react";

type Status = { readonly kind: "idle" } | { readonly kind: "error"; readonly message: string } | { readonly kind: "done" };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "Join the AGC Fam" sign-up. Client-side validation only for now. */
export const Join = () => {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const inputId = useId();
  const messageId = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!EMAIL_PATTERN.test(email)) {
      setStatus({ kind: "error", message: "Please enter a valid email address, like name@example.com." });
      return;
    }
    // TODO(backend): send `email` to the mailing-list provider (e.g. a Next.js route handler).
    setStatus({ kind: "done" });
    event.currentTarget.reset();
  };

  return (
    <section aria-labelledby={`${inputId}-title`} className="grid justify-items-center gap-4 px-4 py-[clamp(70px,9vw,120px)] text-center md:px-[5vw]">
      <h2 id={`${inputId}-title`} className="text-[clamp(40px,5vw,64px)] text-deep">
        Join the AGC Fam
      </h2>
      <p className="max-w-[540px] text-muted">First looks at new drops, behind-the-scenes from the studio, styling ideas and giveaways.</p>
      <form onSubmit={submit} noValidate className="mt-2.5 flex w-[min(520px,100%)] flex-wrap justify-center gap-2.5">
        <label htmlFor={inputId} className="sr-only">
          Email address
        </label>
        <input
          id={inputId}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="Your email address"
          aria-invalid={status.kind === "error"}
          aria-describedby={messageId}
          onChange={() => status.kind === "error" && setStatus({ kind: "idle" })}
          className="min-h-[50px] flex-[1_1_240px] border-[1.5px] border-[#cdbba6] bg-white px-4 text-base text-ink placeholder:text-[#7d6a6f] aria-[invalid=true]:border-wine"
        />
        <button type="submit" className="min-h-[50px] bg-wine px-[26px] text-sm font-semibold text-[#fbf6ef] transition-[background-color,transform] duration-200 hover:bg-deep active:scale-[0.97]">
          Join the Fam
        </button>
      </form>
      <p id={messageId} role="status" className="min-h-[1.4em] text-sm font-semibold text-wine">
        {status.kind === "error" && status.message}
        {status.kind === "done" && "Welcome to the Fam — you're on the list. Watch your inbox for the next drop."}
      </p>
    </section>
  );
};
