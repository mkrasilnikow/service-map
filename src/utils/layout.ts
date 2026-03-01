/**
 * @file Auto-layout using dagre (horizontal LR layout).
 *
 * Uses @dagrejs/dagre to produce a proper directed-graph layout
 * with rankdir='LR' — nodes flow left to right.
 */

import dagre from '@dagrejs/dagre';
import type { GraphNode, GraphEdge } from '../types';
import { NODE_W, NODE_H } from '../constants/nodeTypes';

/** Horizontal gap between columns */
const RANKSEP = 80;
/** Vertical gap between nodes in the same column */
const NODESEP = 40;

/**
 * Compute auto-layout positions for a set of nodes based on their edges.
 * Uses dagre LR layout: nodes are ranked left-to-right by dependency depth.
 *
 * @param nodes - Array of graph nodes (positions will be overwritten).
 * @param edges - Array of graph edges defining dependencies.
 * @returns New array of nodes with updated x/y positions.
 */
export function computeLayout(nodes: GraphNode[], edges: GraphEdge[]): GraphNode[] {
  if (nodes.length === 0) return [];

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', ranksep: RANKSEP, nodesep: NODESEP, marginx: 60, marginy: 60 });

  for (const node of nodes) {
    g.setNode(node.id, { width: node.width ?? NODE_W, height: node.height ?? NODE_H });
  }

  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  return nodes.map(node => {
    const pos = g.node(node.id);
    // dagre returns center coordinates — convert to top-left origin
    return {
      ...node,
      x: pos.x - (node.width ?? NODE_W) / 2,
      y: pos.y - (node.height ?? NODE_H) / 2,
    };
  });
}
