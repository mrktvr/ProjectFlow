import { useEffect, useState, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  LoaderCircle,
  Layers,
  ShieldAlert,
  X,
} from "lucide-react";
import { useStateOf, useSend, read, type Slot } from "./store";
import { people } from "../shared/access";
import { STATUS_LABELS, type TaskStatus } from "../shared/domain";
export function Logo() {
  return (
    <div className="logo">
      <Layers aria-hidden="true" />
      ProjectFlow
    </div>
  );
}
export function Avatar({ id }: { id: string }) {
  const name = people.find((p) => p.id === id)?.name || "Unknown";
  return (
    <span className="person">
      <i className={id}>{name.split(" ").map((x) => x[0])}</i>
      {name}
    </span>
  );
}
export function Badge({ status }: { status: TaskStatus }) {
  return <span className={"badge " + status}>{STATUS_LABELS[status]}</span>;
}
export function Notice({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="notice" role="alert">
      <AlertCircle size={20} />
      <strong>{title}</strong>
      {children}
    </div>
  );
}
export function Denied() {
  return (
    <div className="panel centered">
      <ShieldAlert size={38} />
      <h1>Access denied</h1>
      <p>Your role cannot open this section.</p>
      <Link className="primary" to="/">
        Return to tasks
      </Link>
    </div>
  );
}
export function Loading() {
  return (
    <div className="notice" role="status">
      <LoaderCircle className="spin" size={19} />
      Loading…
    </div>
  );
}
export function Resource<T>({
  slot,
  path,
  children,
  retry,
  resetFilters,
}: {
  slot: Slot;
  path: string;
  children: (data: T) => ReactNode;
  retry?: () => void;
  resetFilters?: () => void;
}) {
  const send = useSend(),
    entry = useStateOf((s) => s.entries[slot]);
  const [round, setRound] = useState(0);
  useEffect(() => {
    const request = send(read({ slot, path }));
    return () => request.abort();
  }, [path, round, send, slot]);
  if (!entry || entry.path !== path || entry.status === "loading")
    return <Loading />;
  if (entry.status === "error")
    return entry.error?.code === 403 ? (
      <Denied />
    ) : (
      <Notice title={entry.error?.error || "Request failed"}>
        {entry.error?.code === 400 && resetFilters ? (
          <button onClick={resetFilters}>Reset filters</button>
        ) : (
          <button onClick={retry || (() => setRound((x) => x + 1))}>
            Retry
          </button>
        )}
      </Notice>
    );
  return <>{children(entry.data as T)}</>;
}

export function Modal({
  label,
  children,
  close,
  busy = false,
}: {
  label: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="line">
        <small>
          {label === "Task details" ? "TASK DETAILS" : label.toUpperCase()}
        </small>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X size={17} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
