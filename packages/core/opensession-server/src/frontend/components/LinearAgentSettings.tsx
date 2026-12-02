import { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { request } from "../lib/api/request";
import { errorMessage } from "../lib/error-message";
import {
  fetchLinearApps,
  linearAppCredentials,
  type LinearApp,
} from "../lib/linear-apps";
import { Button } from "../ui/button";
import { useConfirm } from "../ui/confirm";
import { Disclosure } from "../ui/disclosure";
import { Input } from "../ui/input";
import { SettingsSection } from "../ui/settings";
import { InlineAlert, ListSkeleton } from "../ui/state";
import { color, space, text, weight } from "../ui/tokens.stylex";
import { IconArrowUpRight } from "./icons";
import { CopyableCode, StateChip } from "./setup-shared";
import { LinearAppAutomation } from "./LinearAppAutomation";

const styles = stylex.create({
  stack: {
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s12,
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.s8,
    paddingInline: space.s4,
  },
  heading: {
    margin: space.s0,
    fontSize: text.itemTitle,
    fontWeight: weight.title,
    color: color.fg,
  },
  description: {
    margin: space.s0,
    paddingInline: space.s4,
    fontSize: text.label,
    color: color.dim,
  },
  card: {
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s16,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.s8,
  },
  appName: { minWidth: 0, overflowWrap: "anywhere" },
  meta: { fontSize: text.meta, color: color.faint },
  field: { minWidth: 0 },
  fieldLabel: {
    marginBottom: space.s4,
    fontSize: text.label,
    color: color.dim,
  },
  actions: { display: "flex", flexWrap: "wrap", gap: space.s8 },
  label: {
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s6,
    fontSize: text.label,
    color: color.fg,
  },
  hint: { fontSize: text.label, color: color.dim },
  note: { margin: space.s0, fontSize: text.meta, color: color.faint },
});

export function LinearAgentSettings({ onChanged }: { onChanged: () => void }) {
  const [apps, setApps] = useState<LinearApp[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirm, confirmElement] = useConfirm();
  useEffect(() => {
    let ignore = false;
    fetchLinearApps()
      .then((result) => {
        if (!ignore) {
          setApps(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!ignore)
          setError(errorMessage(cause, "Could not load Linear apps"));
      });
    return () => {
      ignore = true;
    };
  }, [reload]);
  function changed() {
    setAdding(false);
    setReload((value) => value + 1);
    onChanged();
  }
  function remove(app: LinearApp) {
    confirm({
      title: `Remove ${app.name}?`,
      description:
        "This removes the app configuration from Open Session. New runs will be rejected, but a running turn may finish. The OAuth app stays in Linear. This does not revoke its tokens.",
      confirmLabel: "Remove app",
      destructive: true,
      onConfirm: () => {
        setRemoving(app.id);
        void request(`/connections/linear/apps/${encodeURIComponent(app.id)}`, {
          method: "DELETE",
          label: "Could not remove Linear app",
        })
          .then(changed)
          .catch((cause: unknown) => {
            setError(errorMessage(cause, "Could not remove Linear app"));
          })
          .finally(() => setRemoving(null));
      },
    });
  }
  return (
    <section aria-label="Linear apps" {...stylex.props(styles.stack)}>
      <div {...stylex.props(styles.header)}>
        <h3 {...stylex.props(styles.heading)}>Linear apps</h3>
        <Button
          size="sm"
          disabled={adding || !apps}
          onClick={() => setAdding(true)}
        >
          Add app
        </Button>
      </div>
      <p {...stylex.props(styles.description)}>
        Each OAuth app has its own agent and instructions. Add its callback URL
        to the app's Redirect URLs in Linear before connecting. App and
        credential changes apply without a restart when Linear is enabled. Only
        enabling Linear requires a restart.
      </p>
      {error && (
        <InlineAlert onRetry={() => setReload((value) => value + 1)}>
          {error}
        </InlineAlert>
      )}
      {!apps && !error && <ListSkeleton rows={2} label="Loading Linear apps" />}
      {adding && (
        <SettingsSection appearance="flat" xstyle={styles.stack}>
          <h4 {...stylex.props(styles.heading)}>Add Linear app</h4>
          <LinearAppCredentials
            app={null}
            onSaved={changed}
            onCancel={() => setAdding(false)}
          />
        </SettingsSection>
      )}
      {apps?.map((app) => (
        <SettingsSection key={app.id} appearance="flat" xstyle={styles.card}>
          <div {...stylex.props(styles.row)}>
            <h4 {...stylex.props(styles.heading, styles.appName)}>
              {app.name}
            </h4>
            {app.id === "primary" && (
              <span {...stylex.props(styles.meta)}>Primary app</span>
            )}
            <StateChip
              tone={
                app.clientId &&
                app.clientSecretConfigured &&
                app.webhookConfigured
                  ? "on"
                  : "warn"
              }
              label={
                app.clientId &&
                app.clientSecretConfigured &&
                app.webhookConfigured
                  ? "Credentials saved"
                  : "Setup incomplete"
              }
            />
          </div>
          <div {...stylex.props(styles.stack)}>
            <div {...stylex.props(styles.field)}>
              <div {...stylex.props(styles.fieldLabel)}>OAuth callback URL</div>
              <CopyableCode value={app.callbackUrl} />
            </div>
            <div {...stylex.props(styles.field)}>
              <div {...stylex.props(styles.fieldLabel)}>Webhook URL</div>
              <CopyableCode value={app.webhookUrl} />
            </div>
          </div>
          <div {...stylex.props(styles.actions)}>
            {app.clientId && app.clientSecretConfigured && (
              <Button
                size="md"
                icon={<IconArrowUpRight size={20} />}
                render={
                  <a href={app.authorizeUrl} target="_blank" rel="noreferrer" />
                }
              >
                Connect
              </Button>
            )}
            {app.id !== "primary" && (
              <Button
                size="sm"
                variant="danger"
                disabled={removing !== null}
                onClick={() => remove(app)}
              >
                {removing === app.id ? "Removing…" : "Remove app"}
              </Button>
            )}
          </div>
          <Disclosure
            title="App name and credentials"
            defaultOpen={!app.clientSecretConfigured}
          >
            <LinearAppCredentials app={app} onSaved={changed} />
          </Disclosure>
          <Disclosure title="Agent instructions and tools">
            <LinearAppAutomation
              app={app}
              onSaved={() => setReload((value) => value + 1)}
            />
          </Disclosure>
        </SettingsSection>
      ))}
      {confirmElement}
    </section>
  );
}

function LinearAppCredentials({
  app,
  onSaved,
  onCancel,
}: {
  app: LinearApp | null;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(app?.name ?? "");
  const [oauthClientId, setClientId] = useState(app?.clientId ?? "");
  const [oauthClientSecret, setClientSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty =
    !app ||
    (name.trim() || "Linear") !== app.name ||
    oauthClientId.trim() !== app.clientId ||
    Boolean(oauthClientSecret.trim() || webhookSecret.trim());
  const valid =
    app !== null ||
    Boolean(
      oauthClientId.trim() && oauthClientSecret.trim() && webhookSecret.trim(),
    );
  async function save() {
    if (saving || !dirty || !valid) return;
    setSaving(true);
    setError(null);
    try {
      await request(
        app
          ? `/connections/linear/apps/${encodeURIComponent(app.id)}`
          : "/connections/linear/apps",
        {
          method: app ? "PUT" : "POST",
          body: linearAppCredentials({
            name,
            oauthClientId,
            oauthClientSecret,
            webhookSecret,
          }),
          label: "Could not save Linear app",
        },
      );
      setClientSecret("");
      setWebhookSecret("");
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause, "Could not save Linear app"));
    }
    setSaving(false);
  }
  return (
    <form
      {...stylex.props(styles.stack)}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label {...stylex.props(styles.label)}>
        App name (optional)
        <Input
          value={name}
          autoFocus={!app}
          onChange={(event) => setName(event.target.value)}
          disabled={saving}
          placeholder="Linear"
          autoComplete="off"
        />
        <span {...stylex.props(styles.hint)}>
          Shown in automation connection pickers. Leave blank to use Linear.
        </span>
      </label>
      <label {...stylex.props(styles.label)}>
        OAuth client ID
        <Input
          value={oauthClientId}
          readOnly={Boolean(app?.clientId)}
          onChange={(event) => setClientId(event.target.value)}
          disabled={saving}
          required={!app}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {app?.clientId && (
          <span {...stylex.props(styles.hint)}>
            Client ID cannot be changed after setup.
          </span>
        )}
      </label>
      <label {...stylex.props(styles.label)}>
        OAuth client secret
        <Input
          type="password"
          value={oauthClientSecret}
          onChange={(event) => setClientSecret(event.target.value)}
          placeholder={
            app?.clientSecretConfigured
              ? "Configured. Leave blank to keep."
              : "Client secret"
          }
          required={!app}
          disabled={saving}
          autoComplete="new-password"
        />
      </label>
      <label {...stylex.props(styles.label)}>
        Webhook secret
        <Input
          type="password"
          value={webhookSecret}
          onChange={(event) => setWebhookSecret(event.target.value)}
          placeholder={
            app?.webhookConfigured
              ? "Configured. Leave blank to keep."
              : "Webhook signing secret"
          }
          required={!app}
          disabled={saving}
          autoComplete="new-password"
        />
      </label>
      <p {...stylex.props(styles.note)}>
        Secrets are never shown back. Credential changes apply without a
        restart.
      </p>
      {error && <InlineAlert>{error}</InlineAlert>}
      <div {...stylex.props(styles.actions)}>
        <Button
          type="submit"
          variant="primary"
          disabled={saving || !dirty || !valid}
        >
          {saving ? "Saving…" : app ? "Save app" : "Add app"}
        </Button>
        {onCancel && (
          <Button variant="ghost" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
