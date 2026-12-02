import { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { fetchModels, type ModelOption } from "../lib/api/automations";
import { fetchRepos, type RepoInfo } from "../lib/api/repos";
import { request } from "../lib/api/request";
import { errorMessage } from "../lib/error-message";
import type { LinearApp } from "../lib/linear-apps";
import { Button } from "../ui/button";
import { Textarea } from "../ui/input";
import { OptionSelect } from "../ui/select";
import { InlineAlert } from "../ui/state";
import { Switch } from "../ui/switch";
import { color, space, text } from "../ui/tokens.stylex";
import { McpPicker } from "./Automations";
import { ModelEffortSelect } from "./ModelEffortSelect";

const styles = stylex.create({
  form: {
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s16,
  },
  fields: {
    margin: space.s0,
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s16,
    borderStyle: "none",
    padding: space.s0,
  },
  toggle: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.s12,
    fontSize: text.label,
    color: color.fg,
  },
  label: {
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s6,
    fontSize: text.label,
    color: color.fg,
  },
  hint: { fontSize: text.label, color: color.dim },
  description: {
    margin: space.s0,
    fontSize: text.label,
    color: color.dim,
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.s8,
  },
  status: { fontSize: text.meta, color: color.faint },
});

export function LinearAppAutomation({
  app,
  onSaved,
}: {
  app: LinearApp;
  onSaved: () => void;
}) {
  const [prompt, setPrompt] = useState(app.automation?.prompt ?? "");
  const [mode, setMode] = useState<"scratch" | "ask" | "code">(
    app.automation?.mode ?? "code",
  );
  const [startMode, setStartMode] = useState<"ask" | "plan" | "implement">(
    app.startMode ?? "ask",
  );
  const [model, setModel] = useState(app.automation?.model ?? "");
  const [effort, setEffort] = useState(app.automation?.effort ?? "");
  const [repo, setRepo] = useState(app.automation?.repo ?? "");
  const [enabled, setEnabled] = useState(app.automation?.enabled ?? true);
  const [mcpAll, setMcpAll] = useState(app.automation?.mcpAll ?? false);
  const [mcpServers, setMcpServers] = useState<string[]>(
    app.automation?.mcpServers ?? [],
  );
  const [models, setModels] = useState<ModelOption[]>([]);
  const [defaultModel, setDefaultModel] = useState("");
  const [repos, setRepos] = useState<RepoInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let ignore = false;
    fetchModels()
      .then((result) => {
        if (ignore) return;
        setModels(result.models);
        setDefaultModel(result.automationDefault ?? result.default);
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setModelError(errorMessage(cause, "Could not load models"));
      });
    return () => {
      ignore = true;
    };
  }, []);
  useEffect(() => {
    let ignore = false;
    fetchRepos()
      .then((result) => {
        if (!ignore) setRepos(result);
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setRepoError(errorMessage(cause, "Could not load repositories"));
      });
    return () => {
      ignore = true;
    };
  }, []);
  // The picker watches the selected model's ladder. Keep a stored effort only
  // while the model still publishes it; otherwise fall back to the model's own
  // default instead of saving a level this model cannot run.
  const effectiveModel = model || defaultModel;
  useEffect(() => {
    if (!effort) return;
    const entry = models.find((item) => item.id === effectiveModel);
    if (entry && !entry.efforts.includes(effort)) setEffort("");
  }, [models, effectiveModel, effort]);
  const dirty =
    prompt !== (app.automation?.prompt ?? "") ||
    mode !== (app.automation?.mode ?? "code") ||
    startMode !== (app.startMode ?? "ask") ||
    model !== (app.automation?.model ?? "") ||
    effort !== (app.automation?.effort ?? "") ||
    repo !== (app.automation?.repo ?? "") ||
    enabled !== (app.automation?.enabled ?? true) ||
    mcpAll !== (app.automation?.mcpAll ?? false) ||
    JSON.stringify(mcpServers) !==
      JSON.stringify(app.automation?.mcpServers ?? []);
  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await request(`/connections/linear/apps/${encodeURIComponent(app.id)}`, {
        method: "PUT",
        body: {
          startMode,
          automation: {
            prompt,
            mode,
            model,
            effort,
            repo: repo.trim(),
            enabled,
            mcpAll,
            mcpServers: mcpAll ? [] : mcpServers,
          },
        },
        label: "Could not save Linear agent settings",
      });
      setSaved(true);
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause, "Could not save Linear agent settings"));
    }
    setSaving(false);
  }
  const defaultRepo = repos.find((item) => item.default);
  const repoOptions = [
    {
      value: "",
      label: `Instance default${defaultRepo ? ` · ${defaultRepo.label || defaultRepo.id}` : ""}`,
    },
    ...repos.map((item) => ({
      value: item.id,
      label: item.label || item.id,
    })),
    ...(repos.length > 0 && repo && !repos.some((item) => item.id === repo)
      ? [{ value: repo, label: `${repo} · not registered` }]
      : []),
  ];
  // Keep the saved model and the instance default selectable even when the
  // catalog is empty (a fresh instance with no provider configured yet).
  const pickerModels = [...models];
  for (const id of [defaultModel, model]) {
    if (id && !pickerModels.some((item) => item.id === id))
      pickerModels.push({
        id,
        provider: "pi",
        label: id,
        aliases: [],
        efforts: [],
      });
  }
  return (
    <form
      {...stylex.props(styles.form)}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {!app.automation && (
        <InlineAlert variant="warn">
          This app currently uses the legacy coding workflow. Saving these
          settings switches it to the selected task mode and instructions.
        </InlineAlert>
      )}
      <fieldset disabled={saving} {...stylex.props(styles.fields)}>
        <div {...stylex.props(styles.toggle)}>
          <span>Enable agent runs</span>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            aria-label="Enable agent runs"
          />
        </div>
        <label {...stylex.props(styles.label)}>
          Task mode
          <OptionSelect
            label="Task mode"
            value={mode}
            options={[
              { value: "scratch", label: "General task" },
              { value: "ask", label: "Repository read-only" },
              { value: "code", label: "Coding" },
            ]}
            onChange={(value) => {
              if (value === "scratch" || value === "ask" || value === "code")
                setMode(value);
            }}
          />
        </label>
        {mode !== "scratch" && (
          <label {...stylex.props(styles.label)}>
            Repository
            <OptionSelect
              label="Repository"
              value={repo}
              options={repoOptions}
              onChange={setRepo}
            />
            <span {...stylex.props(styles.hint)}>
              Coding and read-only tasks check out this repository.
            </span>
          </label>
        )}
        {mode === "code" ? (
          <label {...stylex.props(styles.label)}>
            On assignment
            <OptionSelect
              label="On assignment"
              value={startMode}
              options={[
                { value: "ask", label: "Wait for a reply" },
                { value: "plan", label: "Start planning" },
                { value: "implement", label: "Start implementation" },
              ]}
              onChange={(value) => {
                if (
                  value === "ask" ||
                  value === "plan" ||
                  value === "implement"
                )
                  setStartMode(value);
              }}
            />
            <span {...stylex.props(styles.hint)}>
              Planning posts a plan for review before coding. Implementation
              starts coding and moves the issue to In Progress.
            </span>
          </label>
        ) : (
          <p {...stylex.props(styles.description)}>
            This agent starts the assigned task as soon as an issue is assigned.
          </p>
        )}
        <label {...stylex.props(styles.label)}>
          Instructions
          <Textarea
            rows={8}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Describe what this agent should do when assigned an issue."
          />
        </label>
        <div {...stylex.props(styles.label)}>
          <span>Model</span>
          <ModelEffortSelect
            selection={{
              models: pickerModels,
              defaultModel,
              model,
              effort,
            }}
            appearance={{
              triggerVariant: "field",
              disabled: saving,
              title: "Model and reasoning effort",
            }}
            actions={{
              changeModel: setModel,
              changeEffort: setEffort,
              reset: () => {
                setModel("");
                setEffort("");
              },
            }}
          />
          <span {...stylex.props(styles.hint)}>
            Models are grouped by provider. Effort follows the selected model.
            Default follows the instance model.
          </span>
        </div>
        {modelError && <InlineAlert>{modelError}</InlineAlert>}
        {repoError && <InlineAlert>{repoError}</InlineAlert>}
        <McpPicker
          value={mcpAll ? undefined : mcpServers}
          onChange={(value) => {
            if (value === undefined) {
              setMcpAll(true);
              return;
            }
            setMcpAll(false);
            setMcpServers(value);
          }}
          allowAll
          builtInServers={["linear"]}
          requiredServers={[]}
        />
      </fieldset>
      {error && <InlineAlert>{error}</InlineAlert>}
      <div {...stylex.props(styles.actions)}>
        <Button
          type="submit"
          variant="primary"
          disabled={saving || (!dirty && app.automation !== null)}
        >
          {saving ? "Saving…" : "Save agent settings"}
        </Button>
        <span role="status" {...stylex.props(styles.status)}>
          {saved
            ? "Saved. Instructions, model, effort, and tools apply to the next turn. Task mode, assignment start, and repository apply to new assignments."
            : "Instructions, model, effort, and tools apply to the next turn. Task mode, assignment start, and repository apply to new assignments. No restart needed."}
        </span>
      </div>
    </form>
  );
}
