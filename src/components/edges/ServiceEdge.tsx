import { useRef } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react';
import { EDGE_TYPES } from '../../constants/edgeTypes';
import { useTheme } from '../../context/ThemeContext';
import { useGraphCallbacks } from '../../context/GraphCallbacksContext';
import type { RFServiceEdge, IntegrationTypeKey } from '../../types';

export function ServiceEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
}: EdgeProps<RFServiceEdge>) {
  const { isDark } = useTheme();
  const { setEdges } = useGraphCallbacks();
  const { screenToFlowPosition } = useReactFlow();
  const isDraggingBend = useRef(false);

  // ── Parallel edge curvature ─────────────────────────────────────────────────
  const parallelIndex = typeof data?.parallelIndex === 'number' ? data.parallelIndex : 0;
  const parallelTotal = typeof data?.parallelTotal === 'number' ? data.parallelTotal : 1;
  const autoCurvature =
    parallelTotal > 1
      ? 0.1 + (parallelIndex / Math.max(parallelTotal - 1, 1)) * 0.6
      : 0.25;

  // Default bezier path + auto midpoint (labelX/Y)
  const [, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: autoCurvature,
  });

  // ── Bend point ──────────────────────────────────────────────────────────────
  const hasBend = data?.bendX !== undefined && data?.bendY !== undefined;
  const bendX = hasBend ? (data!.bendX as number) : labelX;
  const bendY = hasBend ? (data!.bendY as number) : labelY;

  // Quadratic bezier control point that makes B(0.5) pass through (bendX, bendY):
  //   B(0.5) = 0.25*S + 0.5*C + 0.25*T = M  ⟹  C = 2M - 0.5S - 0.5T
  const cpX = 2 * bendX - 0.5 * sourceX - 0.5 * targetX;
  const cpY = 2 * bendY - 0.5 * sourceY - 0.5 * targetY;
  const edgePath = `M${sourceX},${sourceY} Q${cpX},${cpY} ${targetX},${targetY}`;

  // ── Bend drag handlers ──────────────────────────────────────────────────────
  const handleBendMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    isDraggingBend.current = true;

    const onMouseMove = (me: MouseEvent) => {
      if (!isDraggingBend.current) return;
      const pos = screenToFlowPosition({ x: me.clientX, y: me.clientY });
      setEdges(eds =>
        eds.map(ed =>
          ed.id === id
            ? { ...ed, data: { ...ed.data, bendX: pos.x, bendY: pos.y } }
            : ed,
        ),
      );
    };

    const onMouseUp = () => {
      isDraggingBend.current = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // Double-click on the bend handle resets the curve to its default shape
  const handleBendDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEdges(eds =>
      eds.map(ed =>
        ed.id === id
          ? { ...ed, data: { ...ed.data, bendX: undefined, bendY: undefined } }
          : ed,
      ),
    );
  };

  // ── Visual properties ───────────────────────────────────────────────────────
  const intType = data?.integrationType as IntegrationTypeKey | undefined;
  const edgeConfig = intType ? EDGE_TYPES[intType] : null;
  const customLabel = data?.label;

  const strokeColor = selected ? '#f97316' : isDark ? '#334155' : '#64748b';
  const strokeWidth = selected ? 2 : 1.5;

  // Show bend handle only when edge is selected
  const showBendHandle = selected;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray: selected ? undefined : '5 4',
        }}
      />

      <EdgeLabelRenderer>
        {/* ── Edge type / custom label badge ── */}
        {(edgeConfig || customLabel) && (
          <div
            className="nodrag nopan"
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${bendX}px, ${bendY}px)`,
              pointerEvents: 'none',
              fontFamily: "'JetBrains Mono', monospace",
              ...(edgeConfig
                ? {
                    background: edgeConfig.bg,
                    color: edgeConfig.color,
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: 10,
                    fontWeight: 600,
                    border: `1px solid ${edgeConfig.color}30`,
                  }
                : {
                    color: isDark ? '#475569' : '#64748b',
                    fontSize: 10,
                  }),
            }}
          >
            {edgeConfig ? edgeConfig.label : customLabel}
          </div>
        )}

        {/* ── Bend handle (drag to reshape, double-click to reset) ── */}
        {showBendHandle && (
          <div
            className="nodrag nopan"
            title="Drag to reshape edge · Double-click to reset"
            onMouseDown={handleBendMouseDown}
            onDoubleClick={handleBendDoubleClick}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${bendX}px, ${bendY}px)`,
              cursor: 'grab',
              width: 14,
              height: 14,
              borderRadius: '50%',
              pointerEvents: 'all',
              background: hasBend
                ? (isDark ? '#f97316' : '#c2410c')
                : (isDark ? '#334155' : '#94a3b8'),
              border: `2px solid ${isDark ? '#f9731660' : '#c2410c60'}`,
              boxShadow: hasBend ? `0 0 0 3px ${isDark ? '#f9731620' : '#c2410c20'}` : undefined,
              zIndex: 10,
            }}
          />
        )}
      </EdgeLabelRenderer>
    </>
  );
}
