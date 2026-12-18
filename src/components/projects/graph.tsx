"use client";

import dagre from "@dagrejs/dagre";
import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { NODE_STATUS, type Checklist, type ChecklistNode } from "@/lib/work";

const WIDTH = 184;
const HEIGHT = 56;

export function StatusMark({ status }: { status: ChecklistNode["status"] }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative size-3 shrink-0 border border-ink",
        status === "NOT_APPLICABLE" && "border-grey-50",
      )}
    >
      {(status === "DONE" || status === "IN_PROGRESS") && (
        <span
          className={cn("absolute inset-y-0 left-0 bg-ink", status === "DONE" ? "w-full" : "w-1/2")}
        />
      )}
    </span>
  );
}

/** Left-to-right layout computed from the edges; nothing is placed by hand. */
export function Graph({ data, onOpen }: { data: Checklist; onOpen: (key: string) => void }) {
  const layout = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: "LR", nodesep: 12, ranksep: 56, marginx: 8, marginy: 8 });
    g.setDefaultEdgeLabel(() => ({}));
    for (const node of data.nodes) g.setNode(node.key, { width: WIDTH, height: HEIGHT });
    for (const [from, to] of data.edges) g.setEdge(from, to);
    dagre.layout(g);
    return {
      width: g.graph().width ?? 0,
      height: g.graph().height ?? 0,
      at: new Map(data.nodes.map((n) => [n.key, g.node(n.key)])),
    };
  }, [data]);

  return (
    <div className="overflow-auto rounded border border-grey-85">
      <div className="relative" style={{ width: layout.width, height: layout.height }}>
        <svg className="absolute inset-0" width={layout.width} height={layout.height} aria-hidden>
          {data.edges.map(([from, to]) => {
            const a = layout.at.get(from)!;
            const b = layout.at.get(to)!;
            const start = a.x + WIDTH / 2;
            const end = b.x - WIDTH / 2;
            return (
              <path
                key={`${from}-${to}`}
                d={`M${start} ${a.y}H${(start + end) / 2}V${b.y}H${end}`}
                className="fill-none stroke-ink"
              />
            );
          })}
        </svg>
        {data.nodes.map((node) => {
          const point = layout.at.get(node.key)!;
          return (
            <button
              key={node.key}
              type="button"
              onClick={() => onOpen(node.key)}
              aria-label={`${node.label}, ${NODE_STATUS[node.status]}`}
              className={cn(
                "absolute flex items-center gap-2 rounded border border-ink bg-paper px-2 text-left text-sm hover:bg-grey-95",
                node.type === "FINAL" && "border-2 font-semibold",
                node.status === "NOT_APPLICABLE" && "border-grey-50 text-grey-50 line-through",
              )}
              style={{
                left: point.x - WIDTH / 2,
                top: point.y - HEIGHT / 2,
                width: WIDTH,
                height: HEIGHT,
              }}
            >
              <StatusMark status={node.status} />
              <span className="line-clamp-2">{node.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
