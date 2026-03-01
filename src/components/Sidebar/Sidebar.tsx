/**
 * @file Sidebar component — properties panel shown on the right side.
 *
 * Three states:
 *   1. Node selected → shows node name (editable), type selector, ID, connections count.
 *   2. Edge selected → shows source, target, type selector, label (editable).
 *   3. Nothing selected → shows legend, usage hints, and type stats.
 *
 * @param props.selectedNode - The currently selected node (or null).
 * @param props.selectedEdge - The currently selected edge (or null).
 * @param props.nodes - All graph nodes (for stats).
 * @param props.edges - All graph edges (for connection count).
 * @param props.isDark - Whether dark theme is active.
 * @param props.onUpdateNode - Callback to update a node's properties.
 * @param props.onUpdateEdge - Callback to update an edge's properties.
 * @param props.onDelete - Callback to delete the selected element.
 */

import { useState } from 'react';
import type { GraphNode, GraphEdge, NodeTypeKey, IntegrationTypeKey } from '../../types';
import { NODE_TYPES, NODE_W, NODE_H } from '../../constants/nodeTypes';
import { EDGE_TYPES, EDGE_TYPE_KEYS } from '../../constants/edgeTypes';

/** UI string constants */
const LABELS = {
  NODE_PROPS: 'NODE PROPERTIES',
  EDGE_PROPS: 'EDGE PROPERTIES',
  LEGEND: 'LEGEND',
  STATS: 'STATS',
  NAME: 'NAME',
  TYPE: 'TYPE',
  ID: 'ID',
  CONNECTIONS: 'CONNECTIONS',
  SOURCE: 'SOURCE',
  TARGET: 'TARGET',
  LABEL: 'LABEL',
  INTEGRATION_TYPE: 'INTEGRATION TYPE',
  NAMESPACE: 'NAMESPACE',
  NAMESPACE_PLACEHOLDER: 'e.g. backend, infra',
  SIZE: 'SIZE',
  WIDTH: 'W',
  HEIGHT: 'H',
  RESET_SIZE: '↺ Reset',
  REMOVE_NODE: '✕ REMOVE NODE',
  REMOVE_EDGE: '✕ REMOVE EDGE',
  NONE: '— none —',
} as const;

interface SidebarProps {
  selectedNode: GraphNode | null;
  selectedEdge: GraphEdge | null;
  nodes: GraphNode[];
  edges: GraphEdge[];
  isDark: boolean;
  onUpdateNode: (id: string, patch: Partial<GraphNode>) => void;
  onUpdateEdge: (id: string, patch: Partial<GraphEdge>) => void;
  onDelete: () => void;
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420, maxHeight: '80vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <h3>⌨️ Keyboard Shortcuts & Usage</h3>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', marginBottom: 8, textTransform: 'uppercase' }}>Keyboard Shortcuts</div>
          {[
            ['Ctrl + A', 'Select all nodes and edges'],
            ['Ctrl + C', 'Copy selected nodes'],
            ['Ctrl + V', 'Paste copied nodes (offset by 40px)'],
            ['Delete', 'Delete selected nodes or edges'],
            ['Shift + Click', 'Add to selection (multi-select)'],
            ['Ctrl + Z / Y', 'Undo / Redo (browser history)'],
          ].map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', gap: 12, marginBottom: 6, alignItems: 'baseline' }}>
              <code style={{
                background: 'var(--input-bg)',
                border: '1px solid var(--border)',
                borderRadius: 4,
                padding: '2px 6px',
                fontSize: 11,
                whiteSpace: 'nowrap',
                color: 'var(--accent)',
                flexShrink: 0,
              }}>{key}</code>
              <span style={{ fontSize: 12, color: 'var(--text)' }}>{desc}</span>
            </div>
          ))}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', marginBottom: 8, textTransform: 'uppercase' }}>Canvas Navigation</div>
          {[
            ['Scroll wheel', 'Zoom in / out'],
            ['Click + Drag (canvas)', 'Pan the view'],
            ['Ctrl + Scroll', 'Zoom in / out'],
          ].map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', gap: 12, marginBottom: 6, alignItems: 'baseline' }}>
              <code style={{
                background: 'var(--input-bg)',
                border: '1px solid var(--border)',
                borderRadius: 4,
                padding: '2px 6px',
                fontSize: 11,
                whiteSpace: 'nowrap',
                color: 'var(--accent)',
                flexShrink: 0,
              }}>{key}</code>
              <span style={{ fontSize: 12, color: 'var(--text)' }}>{desc}</span>
            </div>
          ))}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', marginBottom: 8, textTransform: 'uppercase' }}>Working with Nodes</div>
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: 'var(--text)', lineHeight: 1.8 }}>
            <li>Click a node to select it and edit its properties in this panel</li>
            <li>Drag a node to reposition it on the canvas</li>
            <li>Hover a node to reveal connection handles on all 4 sides</li>
            <li>Drag from a handle to another node to create an edge</li>
            <li>Resize a node by dragging its corner when selected</li>
            <li>Assign a <b>namespace</b> to visually group nodes together</li>
          </ul>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginBottom: 20 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', marginBottom: 8, textTransform: 'uppercase' }}>Working with Edges</div>
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: 'var(--text)', lineHeight: 1.8 }}>
            <li>Click an edge to select it and edit its type / label</li>
            <li>Multiple parallel edges between two nodes are supported</li>
            <li>Bidirectional connections (A→B and B→A) are allowed</li>
          </ul>
        </div>

        <div className="modal-actions">
          <button className="toolbar-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  selectedNode,
  selectedEdge,
  nodes,
  edges,
  isDark,
  onUpdateNode,
  onUpdateEdge,
  onDelete,
}: SidebarProps) {
  const [showHelp, setShowHelp] = useState(false);

  const connectionCount = selectedNode
    ? edges.filter(e => e.source === selectedNode.id || e.target === selectedNode.id).length
    : 0;

  return (
    <>
      <div className="sidebar" style={{ display: 'flex', flexDirection: 'column' }}>
        {/* ── Scrollable content area ── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 0' }}>
          {selectedNode && (
            <>
              <h4>{LABELS.NODE_PROPS}</h4>

              <div className="prop-row">
                <label>{LABELS.NAME}</label>
                <input
                  className="sidebar-input"
                  value={selectedNode.name}
                  onChange={e => onUpdateNode(selectedNode.id, { name: e.target.value })}
                />
              </div>

              <div className="prop-row">
                <label>{LABELS.TYPE}</label>
                <div className="type-grid">
                  {Object.entries(NODE_TYPES).map(([key, config]) => (
                    <div
                      key={key}
                      className="type-card"
                      style={{
                        borderColor:
                          selectedNode.type === key ? config.color : (isDark ? config.borderDark : config.borderLight) + '40',
                        background:
                          selectedNode.type === key
                            ? (isDark ? config.bgDark : config.bgLight)
                            : 'var(--bg)',
                        color: config.color,
                        fontSize: 10,
                      }}
                      onClick={() => onUpdateNode(selectedNode.id, { type: key as NodeTypeKey })}
                    >
                      <div style={{ fontSize: 14 }}>{config.icon}</div>
                      <div style={{ letterSpacing: '0.03em', marginTop: 2 }}>
                        {config.label.split(' ')[0]}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="prop-row">
                <label>{LABELS.NAMESPACE}</label>
                <input
                  className="sidebar-input"
                  value={selectedNode.namespace ?? ''}
                  placeholder={LABELS.NAMESPACE_PLACEHOLDER}
                  onChange={e =>
                    onUpdateNode(selectedNode.id, { namespace: e.target.value || undefined })
                  }
                />
              </div>

              <div className="prop-row">
                <label>{LABELS.SIZE}</label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 9, color: 'var(--muted)' }}>{LABELS.WIDTH}</span>
                  <input
                    className="sidebar-input"
                    type="number"
                    style={{ width: 54 }}
                    value={selectedNode.width ?? NODE_W}
                    min={120}
                    max={400}
                    onChange={e => {
                      const v = parseInt(e.target.value, 10);
                      if (!isNaN(v)) onUpdateNode(selectedNode.id, { width: Math.min(400, Math.max(120, v)) });
                    }}
                  />
                  <span style={{ fontSize: 9, color: 'var(--muted)' }}>{LABELS.HEIGHT}</span>
                  <input
                    className="sidebar-input"
                    type="number"
                    style={{ width: 54 }}
                    value={selectedNode.height ?? NODE_H}
                    min={48}
                    max={200}
                    onChange={e => {
                      const v = parseInt(e.target.value, 10);
                      if (!isNaN(v)) onUpdateNode(selectedNode.id, { height: Math.min(200, Math.max(48, v)) });
                    }}
                  />
                  <button
                    className="toolbar-btn"
                    style={{ fontSize: 9, padding: '2px 6px' }}
                    title="Reset to default size"
                    onClick={() => onUpdateNode(selectedNode.id, { width: undefined, height: undefined })}
                  >
                    {LABELS.RESET_SIZE}
                  </button>
                </div>
              </div>

              <div className="prop-row">
                <label>{LABELS.ID}</label>
                <span style={{ fontSize: 10, color: 'var(--muted)' }}>{selectedNode.id}</span>
              </div>

              <div className="prop-row">
                <label>{LABELS.CONNECTIONS}</label>
                <span>{connectionCount}</span>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
                <button className="toolbar-btn danger" style={{ width: '100%' }} onClick={onDelete}>
                  {LABELS.REMOVE_NODE}
                </button>
              </div>
            </>
          )}

          {selectedEdge && (
            <>
              <h4>{LABELS.EDGE_PROPS}</h4>

              <div className="prop-row">
                <label>{LABELS.SOURCE}</label>
                <span>{selectedEdge.source}</span>
              </div>

              <div className="prop-row">
                <label>{LABELS.TARGET}</label>
                <span>{selectedEdge.target}</span>
              </div>

              <div className="prop-row">
                <label>{LABELS.INTEGRATION_TYPE}</label>
                <select
                  className="sidebar-input"
                  value={selectedEdge.type ?? ''}
                  onChange={e =>
                    onUpdateEdge(selectedEdge.id, {
                      type: (e.target.value || undefined) as IntegrationTypeKey | undefined,
                    })
                  }
                >
                  <option value="">{LABELS.NONE}</option>
                  {EDGE_TYPE_KEYS.map(key => (
                    <option key={key} value={key}>
                      {EDGE_TYPES[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="prop-row">
                <label>{LABELS.LABEL}</label>
                <input
                  className="sidebar-input"
                  value={selectedEdge.label ?? ''}
                  placeholder="e.g. read/write"
                  onChange={e => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
                />
              </div>

              <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
                <button className="toolbar-btn danger" style={{ width: '100%' }} onClick={onDelete}>
                  {LABELS.REMOVE_EDGE}
                </button>
              </div>
            </>
          )}

          {!selectedNode && !selectedEdge && (
            <>
              <h4>{LABELS.LEGEND}</h4>
              {Object.entries(NODE_TYPES).map(([key, config]) => (
                <div className="legend-item" key={key}>
                  <div
                    className="legend-dot"
                    style={{ background: config.color + '90', border: `1px solid ${config.color}` }}
                  />
                  <span>{config.icon} {config.label}</span>
                </div>
              ))}

              <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
                <h4>KEYBOARD SHORTCUTS</h4>
                <div className="hint">
                  {[
                    ['Ctrl + A', 'Select all'],
                    ['Ctrl + C', 'Copy selected nodes'],
                    ['Ctrl + V', 'Paste nodes'],
                    ['Delete', 'Delete selected'],
                    ['Shift + Click', 'Multi-select'],
                  ].map(([key, desc]) => (
                    <div key={key} style={{ display: 'flex', gap: 6, marginBottom: 4, alignItems: 'baseline' }}>
                      <code style={{
                        background: 'var(--input-bg)',
                        border: '1px solid var(--border)',
                        borderRadius: 3,
                        padding: '1px 4px',
                        fontSize: 9,
                        whiteSpace: 'nowrap',
                        color: 'var(--accent)',
                        flexShrink: 0,
                      }}>{key}</code>
                      <span style={{ fontSize: 10, color: 'var(--muted)' }}>{desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
                <h4>{LABELS.STATS}</h4>
                <div className="hint">
                  {Object.entries(NODE_TYPES).map(([key, config]) => {
                    const count = nodes.filter(n => n.type === key).length;
                    if (count === 0) return null;
                    return (
                      <div key={key} style={{ marginBottom: 3 }}>
                        <span style={{ color: config.color }}>{config.icon} {config.label}</span>
                        <span style={{ color: 'var(--muted)', marginLeft: 6 }}>×{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── Help button pinned to bottom ── */}
        <div style={{
          padding: '10px 16px',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'flex-end',
          flexShrink: 0,
        }}>
          <button
            className="toolbar-btn"
            title="Help — keyboard shortcuts & usage"
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              padding: 0,
              fontSize: 14,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onClick={() => setShowHelp(true)}
          >
            ?
          </button>
        </div>
      </div>

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </>
  );
}
