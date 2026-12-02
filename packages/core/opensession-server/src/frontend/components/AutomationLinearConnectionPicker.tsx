import { useEffect, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import {
  fetchAutomationLinearConnections,
  linearConnectionKey,
  linearConnectionLabel,
  type AutomationLinearConnection,
  type AutomationLinearConnectionOption,
} from "../lib/automation-linear-connection";
import { BASE_PATH } from "../lib/base";
import { errorMessage } from "../lib/error-message";
import { Button } from "../ui/button";
import { Select } from "../ui/select";
import { InlineAlert } from "../ui/state";
import {
  color,
  controlHeight,
  geometry,
  media,
  space,
  text,
  weight,
} from "../ui/tokens.stylex";

const styles = stylex.create({
  root: {
    display: "flex",
    minWidth: 0,
    flexDirection: "column",
    gap: space.s6,
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    gap: space.s8,
  },
  label: {
    fontSize: text.label,
    fontWeight: weight.medium,
    color: color.fg,
  },
  manage: {
    marginInlineStart: "auto",
    fontSize: text.label,
    color: color.dim,
    textDecoration: "underline",
    display: { default: "inline", [media.phone]: "inline-flex" },
    minHeight: { default: null, [media.phone]: controlHeight.touch },
    alignItems: "center",
  },
  trigger: { width: "100%" },
  option: {
    display: "block",
    maxWidth: geometry.menuMaxWidth,
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
  hint: { fontSize: text.label, color: color.faint },
  error: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.s8,
  },
});

export function AutomationLinearConnectionPicker({
  value,
  onChange,
}: {
  value: AutomationLinearConnection | null;
  onChange: (connection: AutomationLinearConnection | null) => void;
}) {
  const [connections, setConnections] = useState<
    AutomationLinearConnectionOption[]
  >([]);
  const [state, setState] = useState<
    { kind: "loading" } | { kind: "ready" } | { kind: "error"; message: string }
  >({ kind: "loading" });
  const [request, setRequest] = useState(0);

  useEffect(() => {
    let ignore = false;
    fetchAutomationLinearConnections().then(
      (next) => {
        if (ignore) return;
        setConnections(next);
        setState({ kind: "ready" });
      },
      (cause: unknown) => {
        if (ignore) return;
        setState({
          kind: "error",
          message: errorMessage(cause, "Could not load Linear connections"),
        });
      },
    );
    return () => {
      ignore = true;
    };
  }, [request]);

  const selectedKey = value ? linearConnectionKey(value) : "";
  const missing =
    value &&
    state.kind === "ready" &&
    !connections.some(
      (connection) => linearConnectionKey(connection) === selectedKey,
    );
  const options = [
    { value: "", label: "No app connection" },
    ...connections.map((connection) => ({
      value: linearConnectionKey(connection),
      label: linearConnectionLabel(connection, connections),
    })),
    ...(value &&
    !connections.some(
      (connection) => linearConnectionKey(connection) === selectedKey,
    )
      ? [
          {
            value: selectedKey,
            label: `${value.appId} · ${value.organizationId}${missing ? " · unavailable" : ""}`,
          },
        ]
      : []),
  ];

  return (
    <div {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.header)}>
        <span {...stylex.props(styles.label)}>Linear connection</span>
        <a
          {...stylex.props(styles.manage)}
          href={`${BASE_PATH}/settings/integrations`}
        >
          Manage Linear apps
        </a>
      </div>
      <Select.Root
        value={selectedKey}
        items={options}
        disabled={state.kind === "loading"}
        onValueChange={(key) => {
          if (key === null) return;
          if (!key) onChange(null);
          else {
            const connection = connections.find(
              (item) => linearConnectionKey(item) === key,
            );
            if (connection)
              onChange({
                appId: connection.appId,
                organizationId: connection.organizationId,
              });
          }
        }}
      >
        <Select.Trigger
          aria-label="Linear connection"
          xstyle={styles.trigger}
        />
        <Select.Popup>
          {options.map((option) => (
            <Select.Item key={option.value} value={option.value}>
              <span {...stylex.props(styles.option)}>{option.label}</span>
            </Select.Item>
          ))}
        </Select.Popup>
      </Select.Root>
      {state.kind === "loading" ? (
        <span role="status" {...stylex.props(styles.hint)}>
          Loading Linear connections…
        </span>
      ) : state.kind === "error" ? (
        <InlineAlert>
          <div {...stylex.props(styles.error)}>
            <span>{state.message}</span>
            <Button
              size="sm"
              variant="soft"
              onClick={() => {
                setState({ kind: "loading" });
                setRequest((current) => current + 1);
              }}
            >
              Try again
            </Button>
          </div>
        </InlineAlert>
      ) : missing ? (
        <InlineAlert>
          This Linear connection is unavailable. Reconnect the app or choose
          another connection. Runs will not use another account.
        </InlineAlert>
      ) : connections.length === 0 ? (
        <span {...stylex.props(styles.hint)}>
          Connect a Linear app in Settings to use it here. No separate MCP setup
          needed.
        </span>
      ) : (
        <span {...stylex.props(styles.hint)}>
          {value
            ? "Runs use this app's Linear tools and sign-in, not a personal account."
            : "Choose an app to give this automation Linear tools. No separate MCP setup needed."}
        </span>
      )}
    </div>
  );
}
