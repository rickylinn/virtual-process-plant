import {
  BookOpen,
  Sun,
  Moon,
  PanelLeft,
  Activity,
  Workflow,
  Settings,
} from "lucide-react";
import { useState, useEffect, type ReactNode } from "react";
import type { Panel } from "../components/Controls";
import { Modal, Options } from "../components/Inputs";

function usePreference<T extends string>(key: string, choices: readonly T[]) {
  const [value, set] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return choices.find((v) => v === saved) ?? choices[0];
    } catch {
      return choices[0];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Keep in memory. */
    }
  }, [value, key]);
  return [value, set] as const;
}

export function Layout({
  children,
  cascade = false,
  serverSettings,
  open,
}: {
  children: ReactNode;
  cascade?: boolean;
  serverSettings?: ReactNode;
  open: (n: Panel) => void;
}) {
  const [expanded, expand] = useState(false);
  const [settings, showSettings] = useState(false);
  const [theme, setTheme] = usePreference("theme", ["light", "dark"] as const);
  const [accent, setAccent] = usePreference("accent", [
    "Teal",
    "Indigo",
    "Green",
  ] as const);
  const [motion, setMotion] = usePreference("motion", [
    "System",
    "Reduced",
  ] as const);
  const dark = theme === "dark";
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.dataset.accent = accent;
    root.dataset.motion = motion;
  }, [dark, accent, motion]);
  return (
    <div className={expanded ? "shell expanded" : "shell"}>
      <header className="topbar">
        <button
          className="icon toggle"
          onClick={() => expand(!expanded)}
          aria-expanded={expanded}
          aria-label="Toggle sidebar"
        >
          <PanelLeft />
        </button>
        <div className="brand">
          <Activity className="brandMark" aria-hidden="true" />
          Virtual Process Plant
        </div>
        <button className="guide" onClick={() => open("PID guide")}>
          <BookOpen />
          <span className="max-[400px]:sr-only">
            {cascade ? "Rig guide" : "PID guide"}
          </span>
        </button>
        <button
          className="icon"
          aria-label={dark ? "Light theme" : "Dark theme"}
          onClick={() => setTheme(dark ? "light" : "dark")}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      <aside>
        <nav aria-label="Applications">
          <a
            href="#workspace"
            className={cascade ? "" : "current"}
            aria-current={cascade ? undefined : "page"}
            aria-label="PID Control Simulator"
            title="PID Control Simulator"
            onClick={() => {
              if (window.innerWidth <= 1260) expand(false);
            }}
          >
            <Activity />
            <span>PID Control Simulator</span>
          </a>
          <a
            href="#cascade"
            className={cascade ? "current" : ""}
            aria-current={cascade ? "page" : undefined}
            aria-label="Three Cascade Tank"
            title="Three Cascade Tank"
            onClick={() => {
              if (window.innerWidth <= 1260) expand(false);
            }}
          >
            <Workflow />
            <span>Three Cascade Tank</span>
          </a>
        </nav>
        <button
          onClick={() => showSettings(true)}
          aria-label="Application settings"
          title="Application settings"
        >
          <Settings />
          <span>Application settings</span>
        </button>
      </aside>
      {expanded && (
        <button
          aria-label="Close navigation"
          className="backdrop"
          onClick={() => expand(false)}
        />
      )}
      <main id="workspace">{children}</main>
      {settings && (
        <Modal
          title="Application settings"
          size="settings"
          close={() => showSettings(false)}
        >
          <h3 className="settings-heading">Appearance</h3>
          <div className="formrow">
            Theme
            <Options
              name="Theme"
              options={["Light", "Dark"]}
              value={dark ? "Dark" : "Light"}
              choose={(v) => setTheme(v === "Dark" ? "dark" : "light")}
            />
          </div>
          <div className="formrow">
            Accent color
            <Options<typeof accent>
              name="Accent color"
              options={["Teal", "Indigo", "Green"]}
              value={accent}
              choose={setAccent}
            />
          </div>
          <div className="formrow">
            Motion
            <Options<typeof motion>
              name="Motion"
              options={["System", "Reduced"]}
              value={motion}
              choose={setMotion}
            />
          </div>
          <p>
            Applies across the application and saves in this browser. Reduced
            motion keeps readings live.
          </p>
          {serverSettings && (
            <section className="server-settings" aria-label="Modbus TCP server">
              <h3 className="settings-heading">Modbus TCP server</h3>
              {serverSettings}
            </section>
          )}
          <footer>
            <button className="primary" onClick={() => showSettings(false)}>
              Done
            </button>
          </footer>
        </Modal>
      )}
    </div>
  );
}
