import { useEffect, useRef, useState, type ReactNode } from "react";
import { Field, Input, Textarea } from "../ui/input";
import * as stylex from "@stylexjs/stylex";
import { SELECTABLE } from "../ui/dialog-styles";
import { sx } from "../ui/sx";
import {
  color,
  font,
  leading,
  media,
  space,
  text,
  weight,
  controlHeight,
} from "../ui/tokens.stylex";
import { displayName } from "../brand-logos";
import { request } from "../lib/api/request";
import { errorMessage } from "../lib/error-message";
import {
  parseMcpEnvironment,
  parseMcpEnvironmentUpdates,
  parseMcpHeaderRows,
  parseMcpHeaderUpdates,
  type McpEditRow,
} from "../lib/mcp-form";
import {
  TOKEN_CONNECT_URLS,
  type McpConnection,
  type McpServerUpdateInput,
} from "../lib/mcp-connections";
import { Button } from "../ui/button";
import { Modal } from "../ui/modal";
import { OptionSelect } from "../ui/select";
import { Segmented, SegmentedOption } from "../ui/segmented";
import { InlineAlert } from "../ui/state";
import { IconPlus, IconX } from "./icons";
import {
  SettingsField,
  SettingsForm,
  SettingsFormActions,
  SettingsFormRow,
  SettingsFormTitle,
} from "../ui/settings";

const styles = stylex.create({
  body: { display: "flex", flexDirection: "column", gap: space.s16 },
  supporting: {
    fontSize: text.label,
    fontWeight: weight.regular,
    color: color.dim,
  },
  snug: { lineHeight: leading.snug },
  link: {
    textDecorationLine: "underline",
    color: {
      default: null,
      ":hover": { default: null, [media.hover]: color.fg },
    },
  },
  scope: { display: "flex", flexDirection: "column", gap: space.s6 },
  mono: { fontFamily: font.mono },
  rows: { display: "flex", flexDirection: "column", gap: space.s12 },
  row: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 2fr) minmax(0, 3fr) auto",
      [media.phone]: "minmax(0, 1fr) auto",
    },
    alignItems: "center",
    gap: space.s8,
  },
  rowHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.s8,
  },
  rowLabel: {
    fontSize: text.label,
    fontWeight: weight.medium,
    color: color.dim,
  },
  hint: { fontSize: text.meta, lineHeight: leading.snug, color: color.faint },
  queryHint: { marginTop: `calc(-1 * ${space.s8})` },
  input: { minWidth: 0 },
  rowValue: {
    minWidth: 0,
    gridColumn: { default: null, [media.phone]: "1 / -1" },
    gridRow: { default: null, [media.phone]: "2" },
  },
  remove: {
    flexShrink: 0,
    gridColumn: { default: null, [media.phone]: "2" },
    gridRow: { default: null, [media.phone]: "1" },
    width: { default: null, [media.phone]: controlHeight.touch },
    height: { default: null, [media.phone]: controlHeight.touch },
  },
  /** A little more room under the form than the settings form keeps. */
  form: {
    marginBottom: {
      default: space.s16,
      [media.phone]: space.s16,
      [media.desktop]: space.s16,
    },
  },
});

/**
 * Paste-a-token connect for providers whose hosted MCP gates OAuth client
 * registration (Vercel approves only clients it has reviewed). Any teammate
 * can mint a personal token; the server validates it live against the
 * provider's API before storing it as a grant.
 */
export function ConnectTokenDialog({
  server,
  onClose,
  onConnected,
}: {
  server: McpConnection | null;
  onClose: () => void;
  onConnected: () => void;
}) {
  const [scope, setScope] = useState<"shared" | "me">("shared");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (server) {
      setScope("shared");
      setToken("");
      setError(null);
    }
  }, [server]);
  if (!server) return null;
  const active = server;
  const tokenPage = TOKEN_CONNECT_URLS[active.name];

  async function connect() {
    if (!token.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await request(
        `/connections/mcp/${encodeURIComponent(active.name)}/token`,
        {
          method: "POST",
          body: { token: token.trim(), scope },
          label: `Could not connect ${active.name}`,
        },
      );
      onConnected();
    } catch (cause) {
      setError(errorMessage(cause, `Could not connect ${active.name}`));
    }
    setSaving(false);
  }

  return (
    <Modal.Root
      open={!!server}
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
    >
      <Modal.Content width="lg">
        <Modal.Header
          title={`Connect ${displayName(server.name)} with an API token`}
          description="The token is checked with the provider, then stored for agent runs."
        />
        <div {...stylex.props(styles.body)}>
          {tokenPage ? (
            <div {...sx([styles.supporting, styles.snug], SELECTABLE)}>
              Create a token at{" "}
              <a
                {...stylex.props(styles.link)}
                href={tokenPage.url}
                target="_blank"
                rel="noreferrer"
              >
                {tokenPage.label}
              </a>
              , then paste it here.
            </div>
          ) : null}
          <div {...stylex.props(styles.scope)}>
            <span {...sx(styles.supporting, SELECTABLE)}>Connect as</span>
            <Segmented
              label="Connect as"
              size="sm"
              value={scope}
              onValueChange={(next) => {
                if (next === "shared" || next === "me") setScope(next);
              }}
            >
              <SegmentedOption value="shared">Workspace</SegmentedOption>
              <SegmentedOption value="me">My account</SegmentedOption>
            </Segmented>
          </div>
          <Input
            type="password"
            xstyle={styles.mono}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste API token"
            autoComplete="off"
            spellCheck={false}
            aria-label="API token"
          />
          {error && <InlineAlert>{error}</InlineAlert>}
          <Modal.Footer>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!token.trim() || saving}
              onClick={() => void connect()}
            >
              {saving ? "Checking" : "Connect"}
            </Button>
          </Modal.Footer>
        </div>
      </Modal.Content>
    </Modal.Root>
  );
}

/**
 * The key/value editor shared by the add form and the edit dialog: one row per
 * header or environment variable, with the name fixed for values already saved
 * (the API never sends them back) and a blank value meaning "keep it".
 */
function McpKeyValueRows({
  label,
  hint,
  addLabel,
  itemNoun,
  namePlaceholder,
  valuePlaceholder,
  savedValuePlaceholder,
  rows,
  onChange,
}: {
  label: string;
  hint: ReactNode;
  addLabel: string;
  itemNoun: string;
  namePlaceholder: string;
  valuePlaceholder: string;
  savedValuePlaceholder: string;
  rows: McpEditRow[];
  onChange: (rows: McpEditRow[]) => void;
}) {
  function updateRow(index: number, field: "name" | "value", value: string) {
    onChange(
      rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    );
  }

  return (
    <div {...stylex.props(styles.scope)}>
      <div {...stylex.props(styles.rowHeader)}>
        <span {...stylex.props(styles.rowLabel)}>{label}</span>
        <Button
          variant="ghost"
          size="md"
          icon={<IconPlus size={20} />}
          onClick={() => onChange([...rows, { name: "", value: "" }])}
        >
          {addLabel}
        </Button>
      </div>
      <div {...stylex.props(styles.hint)}>{hint}</div>
      {rows.length > 0 && (
        <div {...stylex.props(styles.rows)}>
          {rows.map((row, index) => (
            <div key={index} {...stylex.props(styles.row)}>
              {row.saved ? (
                <Input
                  xstyle={[styles.mono, styles.input]}
                  title={row.name}
                  value={row.name}
                  readOnly
                  aria-label={`${itemNoun} ${index + 1} name`}
                />
              ) : (
                <Input
                  xstyle={[styles.mono, styles.input]}
                  value={row.name}
                  onChange={(e) => updateRow(index, "name", e.target.value)}
                  placeholder={namePlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={`${itemNoun} ${index + 1} name`}
                />
              )}
              <Input
                xstyle={[styles.mono, styles.rowValue]}
                value={row.value}
                onChange={(e) => updateRow(index, "value", e.target.value)}
                placeholder={
                  row.saved ? savedValuePlaceholder : valuePlaceholder
                }
                autoComplete="off"
                spellCheck={false}
                aria-label={
                  row.saved
                    ? `${row.name} value`
                    : `${itemNoun} ${index + 1} value`
                }
              />
              <div {...stylex.props(styles.remove)}>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<IconX size={20} />}
                  onClick={() =>
                    onChange(rows.filter((_, rowIndex) => rowIndex !== index))
                  }
                  aria-label={
                    row.saved
                      ? `Remove ${row.name}`
                      : `Remove ${itemNoun.toLowerCase()} ${index + 1}`
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AddMcpForm({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: () => void;
}) {
  const [name, setName] = useState("");
  const [transport, setTransport] = useState<"http" | "stdio">("http");
  const [url, setUrl] = useState("");
  const [command, setCommand] = useState("");
  const [args, setArgs] = useState("");
  const [env, setEnv] = useState("");
  const [headerRows, setHeaderRows] = useState<McpEditRow[]>([
    { name: "", value: "" },
  ]);
  const [allowedUsers, setAllowedUsers] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    setSaving(true);
    setError(null);
    try {
      const envValues = parseMcpEnvironment(env);
      const headerValues = parseMcpHeaderRows(headerRows);
      const allowed = allowedUsers
        .split(",")
        .map((user) => user.trim())
        .filter(Boolean);
      await request("/connections/mcp", {
        method: "POST",
        body: {
          name,
          transport,
          url: transport === "http" ? url.trim() : undefined,
          command: transport === "stdio" ? command.trim() : undefined,
          args:
            transport === "stdio"
              ? args.split(/\s+/).filter(Boolean)
              : undefined,
          env: transport === "stdio" ? envValues : undefined,
          headers: transport === "http" ? headerValues : undefined,
          allowedUsers: allowed.length ? allowed : undefined,
        },
        label: "Could not add MCP server",
      });
      onAdded();
    } catch (cause) {
      setError(errorMessage(cause, "Could not add MCP server"));
      setSaving(false);
    }
  }

  const valid =
    name.trim() && (transport === "http" ? url.trim() : command.trim());

  return (
    <SettingsForm className={stylex.props(styles.form).className}>
      <SettingsFormTitle>Add MCP server</SettingsFormTitle>

      <SettingsFormRow>
        <SettingsField>
          Name
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="github"
          />
        </SettingsField>
        <SettingsField>
          Transport
          <OptionSelect
            label="Transport"
            value={transport}
            options={[
              { value: "http", label: "http · remote MCP endpoint" },
              { value: "stdio", label: "stdio · local command" },
            ]}
            onChange={(next) => {
              if (next === "http" || next === "stdio") setTransport(next);
            }}
          />
        </SettingsField>
      </SettingsFormRow>

      {transport === "http" ? (
        <>
          <SettingsField>
            URL
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/mcp"
            />
          </SettingsField>
          <McpKeyValueRows
            label="Headers"
            hint="Sent with every request. Stored in mcp-config.json."
            addLabel="Add header"
            itemNoun="Header"
            namePlaceholder="Authorization"
            valuePlaceholder="Bearer <api-key>"
            savedValuePlaceholder="Leave blank to keep"
            rows={headerRows}
            onChange={setHeaderRows}
          />
        </>
      ) : (
        <>
          <SettingsFormRow>
            <SettingsField>
              Command
              <Input
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="~/bin/my-mcp"
              />
            </SettingsField>
            <SettingsField>
              Args (space-separated)
              <Input
                value={args}
                onChange={(e) => setArgs(e.target.value)}
                placeholder="run /path/to/server.ts"
              />
            </SettingsField>
          </SettingsFormRow>
          <SettingsField>
            Env (KEY=VALUE, one per line, stored in mcp-config.json)
            <Textarea
              xstyle={styles.mono}
              value={env}
              onChange={(e) => setEnv(e.target.value)}
              rows={2}
              placeholder={"API_KEY=${MY_API_KEY}"}
            />
          </SettingsField>
        </>
      )}

      <SettingsField>
        Allowed users (optional, comma-separated, blank for everyone)
        <Input
          value={allowedUsers}
          onChange={(e) => setAllowedUsers(e.target.value)}
          placeholder="Alice, Bob"
        />
      </SettingsField>

      {error && <InlineAlert>{error}</InlineAlert>}

      <SettingsFormActions>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={handleAdd}
          disabled={saving || !valid}
        >
          {saving ? "Adding…" : "Add server"}
        </Button>
      </SettingsFormActions>
    </SettingsForm>
  );
}

/**
 * Edit a configured server without re-entering credentials it already has:
 * secret values are never sent to the browser, so a saved header or env
 * variable stays as it is unless its value is replaced. The name and transport
 * are fixed; switching either is a remove and a re-add.
 */
export function EditMcpDialog({
  server,
  onClose,
  onSaved,
}: {
  server: McpConnection;
  onClose: () => void;
  onSaved: () => void;
}) {
  const http = server.transport === "http";
  const initialUrl = server.url ?? server.target;
  const [url, setUrl] = useState(initialUrl);
  const [command, setCommand] = useState(server.command ?? "");
  const [args, setArgs] = useState((server.args ?? []).join(" "));
  const [headerRows, setHeaderRows] = useState<McpEditRow[]>(() =>
    (server.headerNames ?? []).map((name) => ({
      name,
      value: "",
      saved: true,
    })),
  );
  const [envRows, setEnvRows] = useState<McpEditRow[]>(() =>
    (server.envKeys ?? []).map((name) => ({ name, value: "", saved: true })),
  );
  const [allowedUsers, setAllowedUsers] = useState(
    (server.allowedUsers ?? []).join(", "),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const body: McpServerUpdateInput = {
        allowedUsers: allowedUsers
          .split(",")
          .map((user) => user.trim())
          .filter(Boolean),
      };
      if (http) {
        const nextUrl = url.trim();
        if (nextUrl !== initialUrl.trim()) body.url = nextUrl;
        body.headers = parseMcpHeaderUpdates(headerRows);
      } else {
        const nextCommand = command.trim();
        if (nextCommand !== (server.command ?? "").trim()) {
          body.command = nextCommand;
        }
        const nextArgs = args.split(/\s+/).filter(Boolean);
        if (JSON.stringify(nextArgs) !== JSON.stringify(server.args ?? [])) {
          body.args = nextArgs;
        }
        body.env = parseMcpEnvironmentUpdates(envRows);
      }
      await request(`/connections/mcp/${encodeURIComponent(server.name)}`, {
        method: "PUT",
        body,
        label: `Could not update ${server.name}`,
      });
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause, `Could not update ${server.name}`));
      setSaving(false);
    }
  }

  const valid = http ? !!url.trim() : !!command.trim();
  const hasSavedHeaders = headerRows.some((row) => row.saved);
  const hasSavedEnv = envRows.some((row) => row.saved);

  return (
    <Modal.Root
      open
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
    >
      <Modal.Content width="lg" initialFocus={firstFieldRef}>
        <Modal.Header
          title={`Edit ${displayName(server.name)}`}
          description={
            http
              ? "Remote endpoint. Stored credentials stay unless you replace them."
              : "Local command. Stored environment values stay unless you replace them."
          }
        />
        <div {...stylex.props(styles.body)}>
          {http ? (
            <>
              <Field label="URL">
                <Input
                  ref={firstFieldRef}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://api.example.com/mcp"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
              {server.urlHasQuery && (
                <div {...stylex.props(styles.hint, styles.queryHint)}>
                  The saved query string is kept unless you add a new one.
                </div>
              )}
              <McpKeyValueRows
                label="Headers"
                hint={
                  hasSavedHeaders
                    ? "Sent with every request. Saved values stay unless you replace them."
                    : "Sent with every request. Stored in mcp-config.json."
                }
                addLabel="Add header"
                itemNoun="Header"
                namePlaceholder="Authorization"
                valuePlaceholder="Bearer <api-key>"
                savedValuePlaceholder="Leave blank to keep"
                rows={headerRows}
                onChange={setHeaderRows}
              />
            </>
          ) : (
            <>
              <Field label="Command">
                <Input
                  ref={firstFieldRef}
                  xstyle={styles.mono}
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="~/bin/my-mcp"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
              <Field label="Args (space-separated)">
                <Input
                  xstyle={styles.mono}
                  value={args}
                  onChange={(e) => setArgs(e.target.value)}
                  placeholder="run /path/to/server.ts"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
              <McpKeyValueRows
                label="Environment"
                hint={
                  hasSavedEnv
                    ? "Stored in mcp-config.json. Saved values stay unless you replace them."
                    : "Stored in mcp-config.json. A key with no value is read from the process environment."
                }
                addLabel="Add variable"
                itemNoun="Variable"
                namePlaceholder="API_KEY"
                valuePlaceholder="Value or ${ENV_NAME}"
                savedValuePlaceholder="Leave blank to keep"
                rows={envRows}
                onChange={setEnvRows}
              />
            </>
          )}

          <Field label="Allowed users (optional, comma-separated, blank for everyone)">
            <Input
              value={allowedUsers}
              onChange={(e) => setAllowedUsers(e.target.value)}
              placeholder="Alice, Bob"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          {error && <InlineAlert>{error}</InlineAlert>}

          <Modal.Footer>
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleSave()}
              disabled={saving || !valid}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </Modal.Footer>
        </div>
      </Modal.Content>
    </Modal.Root>
  );
}
