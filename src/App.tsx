/**
 * @file Root application component for the Service Map Editor.
 *
 * Uses React Flow as the canvas engine:
 *   - Custom ServiceNode and NamespaceNode for visuals
 *   - Custom ServiceEdge for styled connections with type badges
 *   - RF native Save/Restore for JSON export/import
 *   - html-to-image for PNG download
 */

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ConnectionMode,
  useReactFlow,
  reconnectEdge,
  type NodeTypes,
  type EdgeTypes,
  type Viewport,
  type Connection,
} from '@xyflow/react';
import type { RFServiceEdge } from './types';
import { ThemeContext } from './context/ThemeContext';
import { GraphCallbacksContext } from './context/GraphCallbacksContext';
import { ServiceNode } from './components/nodes/ServiceNode';
import { NamespaceNode } from './components/nodes/NamespaceNode';
import { ServiceEdge } from './components/edges/ServiceEdge';
import { useGraph } from './hooks/useGraph';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { AddNodeModal } from './components/modals/AddNodeModal';
import { ExportModal } from './components/modals/ExportModal';
import { ImportModal } from './components/modals/ImportModal';
import type { ImportResult } from './components/modals/ImportModal/ImportModal';
import { toMermaid, toExcalidraw } from './utils/export';
import type { NodeTypeKey, GraphNode, GraphEdge, RFServiceNode } from './types';

const THEME_KEY = 'service-map-theme';
const VIEWPORT_KEY = 'service-map-viewport';

const NODE_TYPES: NodeTypes = {
  service: ServiceNode,
  namespace: NamespaceNode,
};

const EDGE_TYPES: EdgeTypes = {
  service: ServiceEdge,
};

// ─── Inner app (needs ReactFlowProvider in scope) ─────────────────────────────

function AppInner() {
  const { toObject, fitView: rfFitView, setViewport } = useReactFlow();

  const {
    nodes,
    serviceNodes,
    edges,
    hasPersistedData,
    setServiceNodes,
    setEdges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addNode,
    updateNode,
    updateEdge,
    importGraphData,
    restoreFlow,
  } = useGraph();

  // Restore saved viewport once on mount (only when persisted data exists)
  const viewportRestored = useRef(false);
  useEffect(() => {
    if (!hasPersistedData || viewportRestored.current) return;
    try {
      const raw = localStorage.getItem(VIEWPORT_KEY);
      if (raw) {
        const vp = JSON.parse(raw) as Viewport;
        setTimeout(() => setViewport(vp), 50);
        viewportRestored.current = true;
      }
    } catch { /* ignore */ }
  }, [hasPersistedData, setViewport]);

  /** Persist viewport whenever the user pans/zooms */
  const onMoveEnd = useCallback((_: unknown, viewport: Viewport) => {
    localStorage.setItem(VIEWPORT_KEY, JSON.stringify(viewport));
  }, []);

  /* --- Theme --- */
  const [isDark, setIsDark] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY);
    return stored ? stored === 'dark' : true;
  });

  useEffect(() => {
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  /* --- Modals --- */
  const [showAddNode, setShowAddNode] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState(false);

  /* --- Derived selection from RF state --- */
  const selectedServiceNodes = serviceNodes.filter(n => n.selected);
  const selectedEdges = edges.filter(e => e.selected);
  // Single-selection helpers (for Sidebar)
  const selectedServiceNode =
    selectedServiceNodes.length === 1 ? selectedServiceNodes[0] : null;
  const selectedEdge = selectedEdges.length === 1 ? selectedEdges[0] : null;
  const hasSelection = selectedServiceNodes.length > 0 || selectedEdges.length > 0;
  const selectedKind: 'node' | 'edge' | null = selectedServiceNodes.length > 0
    ? 'node'
    : selectedEdges.length > 0
      ? 'edge'
      : null;

  /* --- Adapt RF nodes/edges to GraphNode/GraphEdge for Sidebar (no Sidebar changes needed) --- */
  // Sidebar shows details only when exactly one element is selected
  const selectedGraphNode = useMemo((): GraphNode | null =>
    selectedServiceNode
      ? {
          id: selectedServiceNode.id,
          name: selectedServiceNode.data.name,
          type: selectedServiceNode.data.nodeType as NodeTypeKey,
          namespace: selectedServiceNode.data.namespace,
          x: selectedServiceNode.position.x,
          y: selectedServiceNode.position.y,
          width: selectedServiceNode.width,
          height: selectedServiceNode.height,
        }
      : null,
    [selectedServiceNode],
  );

  const selectedGraphEdge = useMemo((): GraphEdge | null =>
    selectedEdge
      ? {
          id: selectedEdge.id,
          source: selectedEdge.source,
          target: selectedEdge.target,
          type: selectedEdge.data?.integrationType,
          label: selectedEdge.data?.label,
        }
      : null,
    [selectedEdge],
  );

  const graphNodes = useMemo((): GraphNode[] =>
    serviceNodes.map(n => ({
      id: n.id,
      name: n.data.name,
      type: n.data.nodeType as NodeTypeKey,
      namespace: n.data.namespace,
      x: n.position.x,
      y: n.position.y,
      width: n.width,
      height: n.height,
    })),
    [serviceNodes],
  );

  const graphEdges = useMemo((): GraphEdge[] =>
    edges.map(e => ({
      id: e.id,
      source: e.source,
      target: e.target,
      type: e.data?.integrationType,
      label: e.data?.label,
    })),
    [edges],
  );

  /* --- Delete all selected elements --- */
  const deleteSelected = useCallback(() => {
    const nodeIds = new Set(selectedServiceNodes.map(n => n.id));
    const edgeIds = new Set(selectedEdges.map(e => e.id));

    if (nodeIds.size > 0) {
      setServiceNodes(nds => nds.filter(n => !nodeIds.has(n.id)));
      // Also remove edges connected to deleted nodes
      setEdges(eds =>
        eds.filter(e => !nodeIds.has(e.source) && !nodeIds.has(e.target) && !edgeIds.has(e.id)),
      );
    } else if (edgeIds.size > 0) {
      setEdges(eds => eds.filter(e => !edgeIds.has(e.id)));
    }
  }, [selectedServiceNodes, selectedEdges, setServiceNodes, setEdges]);

  /* --- Edge reconnection (drag edge endpoint to a different node) --- */
  const onReconnect = useCallback(
    (oldEdge: RFServiceEdge, newConnection: Connection) =>
      setEdges(eds => reconnectEdge(oldEdge, newConnection, eds) as RFServiceEdge[]),
    [setEdges],
  );

  /* --- Copy / Paste --- */
  const clipboardRef = useRef<RFServiceNode[]>([]);
  // Keep a ref to current serviceNodes to avoid stale closures in keydown handler
  const serviceNodesRef = useRef(serviceNodes);
  useEffect(() => { serviceNodesRef.current = serviceNodes; }, [serviceNodes]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip when user is typing in an input / textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // Ctrl+A — select all nodes and edges
      if (e.ctrlKey && e.key === 'a') {
        e.preventDefault();
        setServiceNodes(nds => nds.map(n => ({ ...n, selected: true })));
        setEdges(eds => eds.map(ed => ({ ...ed, selected: true })));
        return;
      }

      // Ctrl+C — copy selected nodes
      if (e.ctrlKey && e.key === 'c') {
        const selected = serviceNodesRef.current.filter(n => n.selected);
        if (selected.length > 0) clipboardRef.current = selected;
        return;
      }

      // Ctrl+V — paste copied nodes with offset
      if (e.ctrlKey && e.key === 'v') {
        if (clipboardRef.current.length === 0) return;
        const OFFSET = 40;
        const newNodes: RFServiceNode[] = clipboardRef.current.map(n => ({
          ...n,
          id: `${n.id}-copy-${Math.random().toString(36).slice(2, 6)}`,
          position: { x: n.position.x + OFFSET, y: n.position.y + OFFSET },
          selected: true,
        }));
        setServiceNodes(nds => [
          ...nds.map(n => ({ ...n, selected: false })),
          ...newNodes,
        ]);
        setEdges(eds => eds.map(e => ({ ...e, selected: false })));
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setServiceNodes, setEdges]);

  /* --- Add node from modal --- */
  const handleAddNode = useCallback(
    (name: string, type: NodeTypeKey, namespace?: string) => {
      addNode(name, type, namespace);
      setShowAddNode(false);
    },
    [addNode],
  );

  /* --- Import handler --- */
  const handleImport = useCallback(
    (result: ImportResult) => {
      if (result.format === 'flow') {
        restoreFlow(result.nodes, result.edges);
        const vp = result.viewport;
        setTimeout(() => setViewport(vp), 50);
      } else {
        importGraphData(result.nodes, result.edges);
        setTimeout(() => rfFitView({ padding: 0.1, duration: 300 }), 50);
      }
      setShowImport(false);
    },
    [importGraphData, restoreFlow, setViewport, rfFitView],
  );

  const handleOpenExport = useCallback(() => {
    setShowExport(true);
  }, []);

  // Get the real viewport when opening export modal
  const getFlowJsonWithViewport = useCallback(() => {
    const flow = toObject();
    const filtered = {
      ...flow,
      nodes: flow.nodes.filter((n: { type?: string }) => n.type !== 'namespace'),
    };
    return JSON.stringify(filtered, null, 2);
  }, [toObject]);

  const [liveFlowJson, setLiveFlowJson] = useState('');

  useEffect(() => {
    if (showExport) {
      setLiveFlowJson(getFlowJsonWithViewport());
    }
  }, [showExport, getFlowJsonWithViewport]);

  const mermaid = useMemo(() => toMermaid(graphNodes, graphEdges), [graphNodes, graphEdges]);
  const excalidrawJson = useMemo(
    () => toExcalidraw(graphNodes, graphEdges),
    [graphNodes, graphEdges],
  );

  // Enrich parallel edges with parallelIndex/parallelTotal so ServiceEdge
  // can offset their curvature for visual separation.
  const parallelEdges = useMemo(() => {
    const groups = new Map<string, typeof edges>();
    for (const edge of edges) {
      const key = [edge.source, edge.target].sort().join('|||');
      const g = groups.get(key) ?? [];
      g.push(edge);
      groups.set(key, g);
    }
    return edges.map(edge => {
      const key = [edge.source, edge.target].sort().join('|||');
      const group = groups.get(key)!;
      const idx = group.indexOf(edge);
      const total = group.length;
      if (total === 1) return edge;
      return { ...edge, data: { ...edge.data, parallelIndex: idx, parallelTotal: total } };
    });
  }, [edges]);

  return (
    <ThemeContext.Provider value={{ isDark }}>
    <GraphCallbacksContext.Provider value={{ setEdges }}>
      <div className="app-root">
        <Toolbar
          hasSelection={hasSelection}
          selectedKind={selectedKind}
          selectionCount={selectedServiceNodes.length + selectedEdges.length}
          nodeCount={serviceNodes.length}
          edgeCount={edges.length}
          isDark={isDark}
          onAddNode={() => setShowAddNode(true)}
          onDelete={deleteSelected}
          onExport={handleOpenExport}
          onImport={() => setShowImport(true)}
          onToggleTheme={() => setIsDark(prev => !prev)}
        />

        <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
          <ReactFlow
            nodes={nodes}
            edges={parallelEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onReconnect={onReconnect}
            onMoveEnd={onMoveEnd}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            connectionMode={ConnectionMode.Loose}
            deleteKeyCode="Delete"
            multiSelectionKeyCode="Shift"
            fitView={!hasPersistedData}
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.1}
            maxZoom={3}
            style={{ background: 'var(--canvas-bg)' }}
          >
            <Background
              color={isDark ? '#1e3a5f' : '#e2e8f0'}
              variant={BackgroundVariant.Dots}
              gap={28}
              size={1.5}
            />
            <Controls
              style={{
                background: 'var(--btn-bg)',
                border: '1px solid var(--border)',
                borderRadius: 8,
              }}
            />
            <MiniMap
              nodeColor={isDark ? '#1e3a5f' : '#cbd5e1'}
              maskColor={isDark ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)'}
              style={{
                background: 'var(--sidebar-bg)',
                border: '1px solid var(--border)',
                borderRadius: 8,
              }}
              pannable
              zoomable
            />
          </ReactFlow>

          <Sidebar
            selectedNode={selectedGraphNode}
            selectedEdge={selectedGraphEdge}
            nodes={graphNodes}
            edges={graphEdges}
            isDark={isDark}
            onUpdateNode={updateNode}
            onUpdateEdge={updateEdge}
            onDelete={deleteSelected}
          />
        </div>

        {showAddNode && (
          <AddNodeModal
            onAdd={handleAddNode}
            onClose={() => setShowAddNode(false)}
            isDark={isDark}
          />
        )}

        {showExport && (
          <ExportModal
            mermaid={mermaid}
            flowJson={liveFlowJson}
            excalidrawJson={excalidrawJson}
            isDark={isDark}
            nodes={graphNodes}
            onClose={() => setShowExport(false)}
          />
        )}

        {showImport && (
          <ImportModal onImport={handleImport} onClose={() => setShowImport(false)} />
        )}
      </div>
    </GraphCallbacksContext.Provider>
    </ThemeContext.Provider>
  );
}

// ─── Root export wraps with ReactFlowProvider ─────────────────────────────────

export default function App() {
  return (
    <ReactFlowProvider>
      <AppInner />
    </ReactFlowProvider>
  );
}
