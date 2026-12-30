import { summarizeReports } from "../../shared/reports";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Resource, Avatar } from "../ui";
import { type Overview } from "../../shared/access";
export default function Reports() {
  return (
    <>
      <div className="hero">
        <small>WORKSPACE</small>
        <h1>Project reports</h1>
        <p>Progress across the whole team, including archived projects</p>
      </div>
      <Resource<Overview[]> slot="reports" path="reports">
        {(rows) => {
          const { count, done, overdue, workload } = summarizeReports(rows);
          return (
            <>
              <div className="metrics">
                {[
                  ["Total tasks", count],
                  ["Completed", done],
                  ["Open tasks", count - done],
                  ["Overdue", overdue],
                ].map(([label, n]) => (
                  <div className="panel metric" key={label}>
                    <small>{label}</small>
                    <strong>{Number(n).toLocaleString("en-US")}</strong>
                  </div>
                ))}
              </div>
              <div className="reports">
                {rows.map(({ id, name, counts, archived, overdue }) => {
                  const n = counts.done + counts.todo + counts.in_progress,
                    percent = n ? Math.round((100 * counts.done) / n) : 0;
                  return (
                    <Link
                      className="panel"
                      key={id}
                      to={"/projects/" + id + "/tasks"}
                    >
                      <ArrowUpRight />
                      <h2>{name}</h2>
                      {archived && <small>ARCHIVED</small>}
                      <strong>{percent}%</strong>
                      <progress
                        aria-label={name + " progress"}
                        max={100}
                        value={percent}
                      />
                      <p>
                        {counts.done} of {n} done
                      </p>
                      <p>
                        {counts.todo} to do · {counts.in_progress} in progress
                      </p>
                      <p>{overdue} overdue</p>
                    </Link>
                  );
                })}
              </div>
              <h2 className="section-title">Assignee workload</h2>
              <div className="panel workload">
                <div className="workload-row labels">
                  <span>Assignee</span>
                  <span>Total</span>
                  <span>Open</span>
                  <span>Overdue</span>
                </div>
                {workload.map((person) => (
                  <div className="workload-row" key={person.id}>
                    <Avatar id={person.id} />
                    <span>{person.total}</span>
                    <span>{person.total - person.done}</span>
                    <span>{person.overdue}</span>
                  </div>
                ))}
              </div>
            </>
          );
        }}
      </Resource>
    </>
  );
}
