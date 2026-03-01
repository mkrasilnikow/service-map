import { createContext, useContext } from 'react';
import type { RFServiceEdge } from '../types';

interface GraphCallbacksContextValue {
  setEdges: React.Dispatch<React.SetStateAction<RFServiceEdge[]>>;
}

export const GraphCallbacksContext = createContext<GraphCallbacksContextValue | null>(null);

export function useGraphCallbacks() {
  const ctx = useContext(GraphCallbacksContext);
  if (!ctx) throw new Error('useGraphCallbacks must be inside GraphCallbacksContext.Provider');
  return ctx;
}
