import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

type AccessMode = "signin" | "signup";

const snowflakes = Array.from({ length: 42 }, (_, index) => {
  const style = {
    "--snow-left": `${(index * 37) % 100}%`,
    "--snow-duration": `${8 + ((index * 7) % 12)}s`,
    "--snow-delay": `${-((index * 13) % 19)}s`,
    "--snow-size": `${3 + (index % 4)}px`,
  } as CSSProperties;

  return <i className="snowflake" key={index} style={style} />;
});

const fairyBulbs = Array.from({ length: 16 }, (_, index) => {
  const style = {
    "--bulb-left": `${index * 6.35}%`,
    "--bulb-delay": `${(index % 7) * -0.31}s`,
  } as CSSProperties;

  return <i className="fairy-bulb" key={index} style={style} />;
});

function WinterTree({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 240 270"
      focusable="false"
    >
      <path d="m120 17 15 34h-13l29 39h-17l35 43h-20l40 48H51l40-48H71l35-43H89l29-39h-13z" fill="var(--winter-tree)" />
      <path d="m120 17 15 34h-13l29 39h-17l35 43h-20l40 48h-35l-34-41V17z" fill="var(--winter-tree-light)" opacity=".55" />
      <path d="M109 181h22v57h-22z" fill="var(--winter-trunk)" />
      <path d="m120 7 4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1z" fill="var(--winter-gold)" className="tree-star" />
      <g className="tree-lights" fill="var(--winter-gold)">
        <circle cx="110" cy="61" r="3.4" />
        <circle cx="130" cy="70" r="3.2" />
        <circle cx="99" cy="97" r="3.4" />
        <circle cx="142" cy="109" r="3.2" />
        <circle cx="81" cy="139" r="3.5" />
        <circle cx="119" cy="128" r="3.2" />
        <circle cx="160" cy="150" r="3.5" />
        <circle cx="101" cy="162" r="3.2" />
        <circle cx="132" cy="173" r="3.4" />
      </g>
      <g fill="var(--winter-berry)">
        <circle cx="121" cy="79" r="3.3" />
        <circle cx="121" cy="113" r="3.6" />
        <circle cx="101" cy="144" r="3.4" />
        <circle cx="145" cy="156" r="3.3" />
      </g>
    </svg>
  );
}

function WinterBackdrop() {
  return (
    <div className="winter-scene" aria-hidden="true">
      <div className="aurora-wash" />
      <div className="moon-glow" />
      <div className="starfield">
        {Array.from({ length: 34 }, (_, index) => {
          const style = {
            "--star-left": `${(index * 47 + 6) % 100}%`,
            "--star-top": `${(index * 29 + 4) % 56}%`,
            "--star-delay": `${(index % 9) * -0.42}s`,
          } as CSSProperties;
          return <i className="tiny-star" key={index} style={style} />;
        })}
      </div>

      <div className="fairy-wire" />
      <div className="fairy-lights">{fairyBulbs}</div>
      {snowflakes}

      <div className="shooting-star shooting-star--one" />
      <div className="shooting-star shooting-star--two" />

      <svg
        aria-hidden="true"
        className="santa-flight"
        viewBox="0 0 450 150"
        focusable="false"
      >
        <path d="M72 85c35-4 60-7 89-11" fill="none" stroke="var(--winter-gold)" strokeDasharray="3 8" strokeWidth="2" opacity=".7" />
        <g fill="none" stroke="var(--winter-gold)" strokeLinecap="round" strokeWidth="3">
          <path d="M263 78c17-8 27-16 35-26M286 76c17-7 30-10 44-12M306 75c17-3 29-3 40-2" />
          <path d="M354 75c11 0 18 2 24 6" />
        </g>
        <g fill="var(--winter-cream)" stroke="var(--winter-gold)" strokeWidth="2">
          <path d="M365 53c13-14 28-12 34-1l-9-2 5 9-11-4 2 9-12-8-8 2z" />
          <path d="M399 58c13-13 27-10 32 1l-9-2 4 9-11-4 1 9-11-8-8 2z" />
          <path d="M431 66c11-10 22-7 26 3l-8-2 3 7-9-3 1 7-9-6-7 2z" />
        </g>
        <g fill="var(--winter-berry)" stroke="var(--winter-cream)" strokeWidth="2">
          <path d="M260 72c-12-8-27-6-37 3l-11-5-8 8 15 8c14 2 29-2 41-9z" />
          <path d="M222 70c-2-9-8-13-15-13-4 0-7 3-8 7l7 3-3 6" />
          <path d="M209 58c-9-10-22-9-27 0l11 1-5 8 13-2" />
        </g>
        <path d="M213 81c-15 8-26 13-40 14" fill="none" stroke="var(--winter-gold)" strokeWidth="2" />
        <path d="M164 81c21-9 51-13 78-11l22 10-19 18-68-2-15-7z" fill="var(--winter-berry)" stroke="var(--winter-gold)" strokeWidth="2" />
        <path d="M171 92h73" stroke="var(--winter-cream)" strokeWidth="2" opacity=".8" />
        <path d="M178 101c16 9 47 10 65 1" fill="none" stroke="var(--winter-gold)" strokeLinecap="round" strokeWidth="4" />
        <circle cx="201" cy="62" r="11" fill="var(--winter-cream)" />
        <path d="M190 58c3-14 21-18 29-7l-4 7-17-2-2 8z" fill="var(--winter-berry)" />
        <path d="m211 43 2-9 7 8" fill="var(--winter-cream)" />
        <circle cx="225" cy="42" r="4" fill="var(--winter-gold)" />
        <path d="M194 67c8 2 15 3 22 2" stroke="var(--winter-berry)" strokeLinecap="round" strokeWidth="5" />
      </svg>

      <svg
        aria-hidden="true"
        className="flying-cartwheel"
        viewBox="0 0 120 120"
        focusable="false"
      >
        <circle cx="60" cy="60" r="42" fill="none" stroke="var(--winter-gold)" strokeWidth="2" />
        <circle cx="60" cy="60" r="34" fill="none" stroke="var(--winter-cream)" strokeWidth="1" opacity=".58" />
        <circle cx="60" cy="60" r="8" fill="var(--winter-berry)" stroke="var(--winter-gold)" strokeWidth="2" />
        <path d="M60 18v34m0 16v34M18 60h34m16 0h34M30 30l24 24m12 12 24 24m0-60L66 54M54 66 30 90" stroke="var(--winter-gold)" strokeWidth="2" />
        <circle cx="60" cy="18" r="3" fill="var(--winter-cream)" />
        <circle cx="102" cy="60" r="3" fill="var(--winter-cream)" />
        <circle cx="60" cy="102" r="3" fill="var(--winter-cream)" />
        <circle cx="18" cy="60" r="3" fill="var(--winter-cream)" />
      </svg>

      <div className="distant-hills" />
      <div className="village-lights">
        <i /><i /><i /><i /><i /><i /><i />
      </div>
      <WinterTree className="winter-tree winter-tree--far-left" />
      <WinterTree className="winter-tree winter-tree--left" />
      <WinterTree className="winter-tree winter-tree--center" />
      <WinterTree className="winter-tree winter-tree--right" />
      <WinterTree className="winter-tree winter-tree--far-right" />
      <div className="snowy-ground" />
    </div>
  );
}

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Merry Christmas | Campus Christmas Carnival" },
      {
        name: "description",
        content: "A festive student welcome to the campus Christmas carnival.",
      },
      { property: "og:title", content: "Merry Christmas | Campus Christmas Carnival" },
      {
        property: "og:description",
        content: "A festive student welcome to the campus Christmas carnival.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<AccessMode>("signin");
  const [introComplete, setIntroComplete] = useState(false);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) window.location.replace("/home");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIntroComplete(true);
      return;
    }

    const timer = window.setTimeout(() => setIntroComplete(true), 3400);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    try {
      if (mode === "signup") {
        const name = String(formData.get("name") ?? "").trim();
        const batch = String(formData.get("batch") ?? "").trim();
        const batchYear = String(formData.get("batch_year") ?? "").trim();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name, batch, batch_year: batchYear } },
        });

        if (error) throw error;
        if (data.session) {
          window.location.replace("/home");
          return;
        }

        setNotice("Account created. Please verify your email, then sign in. To skip email verification, disable Confirm email in Supabase Authentication settings.");
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session) throw new Error("Sign in did not create a session. Please try again.");
      window.location.replace("/home");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setNotice(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const changeMode = (nextMode: AccessMode) => {
    setMode(nextMode);
    setNotice("");
  };

  return (
    <div className="carnival-shell">
      <WinterBackdrop />

      <header className="carnival-header">
        <a className="carnival-wordmark" href="/" aria-label="Campus Christmas Carnival home">
          <span className="wordmark-star" aria-hidden="true">✦</span>
          <span>CHRISTMAS <b>CARNIVAL</b></span>
        </a>
        <div className="header-note">
          <span className="header-note-dot" />
          <span>THE MOST WONDERFUL TIME OF THE YEAR</span>
        </div>
      </header>

      <main className="carnival-main">
        <section
          className={`christmas-intro${introComplete ? " christmas-intro--finished" : ""}`}
          aria-hidden={introComplete}
        >
          <p className="intro-eyebrow">A LITTLE CAMPUS MAGIC</p>
          <h1>Merry <em>Christmas</em></h1>
          <div className="intro-rule"><span>✦</span></div>
          <p className="intro-subtitle">LET THE FESTIVITIES BEGIN</p>
          {!introComplete && (
            <button
              className="skip-intro"
              type="button"
              onClick={() => setIntroComplete(true)}
            >
              Skip intro <span aria-hidden="true">↗</span>
            </button>
          )}
        </section>

        <section
          className={`auth-layout${introComplete ? " auth-layout--visible" : ""}`}
          aria-label="Student account access"
          aria-hidden={!introComplete}
        >
          <div className="welcome-copy">
            <p className="welcome-kicker">GATHER, GLOW, CELEBRATE</p>
            <h2>Make this<br />season <em>yours.</em></h2>
            <p className="welcome-description">
              Good company, bright lights, and a little Christmas wonder — it all starts here.
            </p>
            <div className="welcome-signoff">
              <span className="signoff-line" />
              <span>YOUR CAMPUS. YOUR CARNIVAL.</span>
            </div>
          </div>

          <div className="auth-card" id="student-access-panel">
            <div className="card-flourish" aria-hidden="true"><span>✦</span></div>
            <p className="card-kicker">STUDENT ACCESS</p>
            <h2>{mode === "signin" ? "Welcome back" : "Join the celebration"}</h2>
            <p className="card-description">
              {mode === "signin" ? "Step into the season." : "Your festive story starts here."}
            </p>

            <div className="auth-tabs" role="tablist" aria-label="Choose sign in or sign up">
              <button
                aria-selected={mode === "signin"}
                className={mode === "signin" ? "auth-tab auth-tab--active" : "auth-tab"}
                onClick={() => changeMode("signin")}
                role="tab"
                type="button"
              >
                Sign In
              </button>
              <button
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "auth-tab auth-tab--active" : "auth-tab"}
                onClick={() => changeMode("signup")}
                role="tab"
                type="button"
              >
                Sign Up
              </button>
            </div>

            <form className="student-form" onSubmit={handleSubmit}>
              {mode === "signup" && (
                <>
                  <label className="field-label" htmlFor="student-name">Full Name</label>
                  <input
                    autoComplete="name"
                    className="student-input"
                    id="student-name"
                    maxLength={100}
                    name="name"
                    placeholder="Your full name"
                    required
                  />
                </>
              )}

              <label className="field-label" htmlFor="student-email">Email</label>
              <input
                autoComplete="email"
                className="student-input"
                id="student-email"
                maxLength={255}
                name="email"
                placeholder="you@college.edu"
                required
                type="email"
              />

              {mode === "signup" && (
                <>
                  <label className="field-label" htmlFor="student-year-batch">Batch Year</label>
                  <input autoComplete="off" className="student-input" id="student-year-batch" maxLength={4} name="batch_year" placeholder="e.g. 2026" pattern="[0-9]{4}" required />
                  <input type="hidden" name="batch" value="student" />
                </>
              )}

              <label className="field-label" htmlFor="student-password">Password</label>
              <input
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                className="student-input"
                id="student-password"
                minLength={8}
                name="password"
                placeholder="At least 8 characters"
                required
                type="password"
              />

              <button className="submit-access" type="submit" disabled={isSubmitting}>
                <span>{isSubmitting ? "Please wait…" : mode === "signin" ? "Sign In" : "Sign Up"}</span>
                <span className="submit-arrow" aria-hidden="true">↗</span>
              </button>
              <p className="form-notice" aria-live="polite">{notice}</p>
            </form>

            <p className="card-footnote"><span>✦</span> A little magic, made for students.</p>
          </div>
        </section>
      </main>

      <footer className="carnival-footer">
        <span>CHRISTMAS CARNIVAL</span>
        <span className="footer-divider">✦</span>
        <span>MADE BRIGHTER TOGETHER</span>
      </footer>
    </div>
  );
}