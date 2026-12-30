import { useState } from "react";
import { Resource, Avatar } from "../ui";
import { type Person, policy, roles, type Role } from "../../shared/access";
import { useStateOf, useSend, write } from "../store";
export default function Access() {
  const [revision, refresh] = useState(0);
  return (
    <>
      <div className="hero">
        <small>ADMINISTRATION</small>
        <h1>Workspace access</h1>
        <p>Assign account roles and review their permissions.</p>
      </div>
      <Resource<Person[]> slot="access" path="access" key={revision}>
        {(users) => (
          <div className="panel">
            {users.map((user) => (
              <RoleEditor
                key={user.id + user.role}
                person={user}
                saved={() => refresh((x) => x + 1)}
              />
            ))}
          </div>
        )}
      </Resource>
    </>
  );
}
function RoleEditor({ person, saved }: { person: Person; saved: () => void }) {
  const self = useStateOf((s) => s.user?.id === person.id),
    send = useSend();
  const [role, setRole] = useState(person.role),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const rights = policy[person.role];
  async function save() {
    wait(true);
    warn("");
    const action = await send(
      write({ method: "PATCH", path: "access/" + person.id, body: { role } }),
    );
    wait(false);
    if (write.fulfilled.match(action)) saved();
    else warn(action.payload?.error || "Role could not be changed.");
  }
  return (
    <div className="role role-editor">
      <Avatar id={person.id} />
      <div>
        <b>{person.role}</b>
        <p>
          {rights.all ? "Team tasks" : "Own tasks"}
          {rights.manage ? " · Manage projects" : ""}
          {rights.reports ? " · Reports" : ""}
          {rights.access ? " · Manage roles" : ""}
        </p>
      </div>
      <div className="role-controls">
        <label>
          Assign role
          <select
            aria-label={"Role for " + person.name}
            disabled={busy || self}
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        {self ? (
          <p>Your own role is locked.</p>
        ) : (
          <button
            disabled={busy || role === person.role}
            onClick={() => void save()}
            aria-label={"Save role for " + person.name}
          >
            {busy ? "Saving…" : "Save role"}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
