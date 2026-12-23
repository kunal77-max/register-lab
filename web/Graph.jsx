import React, { useEffect, useRef } from "react";
import cytoscape from "cytoscape";

export function paint(n) {
  return (
    ["#93d6a8", "#f5bf74", "#99b9f4", "#efa7b4", "#b49be6", "#7ed9d4"][n - 1] ||
    (n ? "hsl(" + ((n * 137) % 360) + ", 60%, 72%)" : "#c5ceca")
  );
}

export default function Graph({ data, colors }) {
  const box = useRef(null),
    instance = useRef(null);
  useEffect(() => {
    const cy = cytoscape({
      container: box.current,
      elements: [
        ...data.names.map((name, i) => ({
          data: {
            id: "v" + i,
            label: name,
            fill: paint(colors[i]),
          },
        })),
        ...data.edges.map(([a, b]) => ({
          data: { source: "v" + a, target: "v" + b },
        })),
      ],
      style: [
        {
          selector: "node",
          style: {
            width: 44,
            height: 44,
            "background-color": "data(fill)",
            label: "data(label)",
            "font-family": "monospace",
            "font-size": 13,
            "font-weight": 700,
            color: "#193b31",
            "text-valign": "center",
            "border-width": 2,
            "border-color": "#39574d",
          },
        },
        {
          selector: "edge",
          style: {
            width: 2,
            "line-color": "#83978e",
            "curve-style": "straight",
          },
        },
      ],
      layout: { name: "circle", padding: 32, avoidOverlap: true },
      minZoom: 0.04,
      maxZoom: 2,
      userZoomingEnabled: false,
    });
    const fit = () => {
      cy.resize();
      if (data.names.length) cy.fit(undefined, 32);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box.current);
    instance.current = cy;
    return () => {
      observer.disconnect();
      cy.destroy();
      instance.current = null;
    };
  }, [data, colors]);
  function zoom(factor) {
    const cy = instance.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  }
  return (
    <div className="plot">
      <div
        ref={box}
        className="canvas"
        role="img"
        aria-label={
          "Interference graph with " +
          data.names.length +
          " variables and " +
          data.edges.length +
          " edges"
        }
      />
      {!data.names.length && (
        <span className="blank">
          Constant-only program. No variables to allocate.
        </span>
      )}
      <div className="graph-tools">
        <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
          −
        </button>
        <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
          +
        </button>
        <button onClick={() => instance.current?.fit(undefined, 32)}>
          Fit
        </button>
      </div>
    </div>
  );
}
