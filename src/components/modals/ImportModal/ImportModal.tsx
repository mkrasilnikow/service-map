/**
 * @file ImportModal — modal dialog for importing graph data from JSON.
 *
 * Supports two import formats:
 *   - service-schema  — high-level service definitions with auto-layout.
 *   - flow (RF)       — React Flow native save/restore format.
 */

import { useRef, useState } from 'react';
import type { GraphNode, GraphEdge, RFServiceNode, RFServiceEdge, RFFlowExport } from '../../../types';
import { importServiceSchema } from '../../../utils/import';

type ImportFormat = 'service-schema' | 'flow';

export type ImportResult =
  | { format: 'service-schema'; nodes: GraphNode[]; edges: GraphEdge[] }
  | { format: 'flow'; nodes: RFServiceNode[]; edges: RFServiceEdge[]; viewport: RFFlowExport['viewport'] };

interface ImportModalProps {
  onImport: (result: ImportResult) => void;
  onClose: () => void;
}

const FORMAT_EXAMPLE = `{
  "version": "1.0",
  "services": [
    {
      "id": "user-service",
      "name": "User Service",
      "type": "spring-boot",
      "namespace": "backend",
      "integrations": [
        {
          "target": "postgres-users",
          "type": "db",
          "label": "read/write"
        }
      ]
    },
    {
      "id": "postgres-users",
      "name": "Users DB",
      "type": "postgresql",
      "namespace": "databases"
    }
  ]
}`;

function FormatInfoModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-overlay" style={{ zIndex: 200 }} onClick={onClose}>
      <div
        className="modal"
        style={{ maxWidth: 520, maxHeight: '85vh', overflowY: 'auto' }}
        onClick={e => e.stopPropagation()}
      >
        <h3>📄 Services File Format</h3>

        <p style={{ fontSize: 12, color: 'var(--text)', margin: '0 0 16px', lineHeight: 1.6 }}>
          The <strong>services</strong> format lets you describe your microservice architecture in a simple JSON file.
          The diagram is automatically laid out when you import.
        </p>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
            Example
          </div>
          <pre style={{
            background: 'var(--input-bg)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '12px 14px',
            fontSize: 11,
            lineHeight: 1.6,
            overflowX: 'auto',
            margin: 0,
            color: 'var(--text)',
          }}>{FORMAT_EXAMPLE}</pre>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
            Service Fields
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr>
                {['Field', 'Type', 'Required', 'Description'].map(h => (
                  <th key={h} style={{ textAlign: 'left', color: 'var(--muted)', fontWeight: 600, paddingBottom: 6, borderBottom: '1px solid var(--border)', paddingRight: 8, fontSize: 11 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['id', 'string', '✓', 'Unique identifier for the service'],
                ['name', 'string', '✓', 'Display name shown on the canvas'],
                ['type', 'string', '✓', 'spring-boot · nodejs · mongodb · kafka · redis · postgresql · external'],
                ['namespace', 'string', '—', 'Group name — draws a dashed box around grouped services'],
                ['integrations', 'array', '—', 'List of outgoing connections from this service'],
              ].map(([field, type, req, desc]) => (
                <tr key={field}>
                  <td style={{ padding: '5px 8px 5px 0', color: 'var(--accent)', fontFamily: 'monospace' }}>{field}</td>
                  <td style={{ padding: '5px 8px 5px 0', color: 'var(--muted)' }}>{type}</td>
                  <td style={{ padding: '5px 8px 5px 0', color: req === '✓' ? '#86efac' : 'var(--muted)', textAlign: 'center' }}>{req}</td>
                  <td style={{ padding: '5px 0', color: 'var(--text)', lineHeight: 1.4 }}>{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginBottom: 20 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
            Integration Fields
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr>
                {['Field', 'Type', 'Required', 'Description'].map(h => (
                  <th key={h} style={{ textAlign: 'left', color: 'var(--muted)', fontWeight: 600, paddingBottom: 6, borderBottom: '1px solid var(--border)', paddingRight: 8, fontSize: 11 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['target', 'string', '✓', 'id of the target service'],
                ['type', 'string', '—', 'REST · SOAP · gRPC · GraphQL · pub/sub · db · cache'],
                ['label', 'string', '—', 'Custom label shown on the arrow (e.g. "read/write")'],
              ].map(([field, type, req, desc]) => (
                <tr key={field}>
                  <td style={{ padding: '5px 8px 5px 0', color: 'var(--accent)', fontFamily: 'monospace' }}>{field}</td>
                  <td style={{ padding: '5px 8px 5px 0', color: 'var(--muted)' }}>{type}</td>
                  <td style={{ padding: '5px 8px 5px 0', color: req === '✓' ? '#86efac' : 'var(--muted)', textAlign: 'center' }}>{req}</td>
                  <td style={{ padding: '5px 0', color: 'var(--text)', lineHeight: 1.4 }}>{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="modal-actions">
          <button className="toolbar-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export function ImportModal({ onImport, onClose }: ImportModalProps) {
  const [format, setFormat] = useState<ImportFormat>('service-schema');
  const [json, setJson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [showFormatInfo, setShowFormatInfo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileLoad = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = ev => {
      setJson((ev.target?.result as string) ?? '');
      setError(null);
    };
    reader.onerror = () => setError('Failed to read file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImport = () => {
    setError(null);
    try {
      if (format === 'flow') {
        let data: unknown;
        try {
          data = JSON.parse(json);
        } catch {
          throw new Error('Invalid JSON: could not parse the input.');
        }
        if (typeof data !== 'object' || data === null || !Array.isArray((data as any).nodes)) {
          throw new Error('Invalid flow format: expected { nodes, edges, viewport }.');
        }
        const flow = data as { nodes: RFServiceNode[]; edges: RFServiceEdge[]; viewport: RFFlowExport['viewport'] };
        onImport({ format: 'flow', nodes: flow.nodes ?? [], edges: flow.edges ?? [], viewport: flow.viewport ?? { x: 0, y: 0, zoom: 1 } });
      } else {
        const result = importServiceSchema(json);
        onImport({ format: 'service-schema', nodes: result.nodes, edges: result.edges });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    }
  };

  return (
    <>
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" style={{ minWidth: 520 }} onClick={e => e.stopPropagation()}>
          <h3>⬡ IMPORT</h3>

          <label>FORMAT</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <select
              className="sidebar-input"
              value={format}
              onChange={e => setFormat(e.target.value as ImportFormat)}
              style={{ marginBottom: 0, flex: 1 }}
            >
              <option value="service-schema">services</option>
              <option value="flow">flow (RF native)</option>
            </select>
            {format === 'service-schema' && (
              <button
                className="toolbar-btn"
                title="Show services file format"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  padding: 0,
                  fontSize: 14,
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={() => setShowFormatInfo(true)}
              >
                ℹ
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <label style={{ margin: 0 }}>PASTE JSON OR LOAD FILE</label>
            <button
              className="toolbar-btn"
              style={{ marginLeft: 'auto', padding: '2px 10px', fontSize: 11 }}
              onClick={() => fileInputRef.current?.click()}
            >
              LOAD FILE
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleFileLoad}
            />
          </div>

          {fileName && (
            <div style={{ fontSize: 11, color: '#86efac', marginBottom: 4 }}>{fileName}</div>
          )}

          <textarea
            style={{ height: 200, resize: 'vertical', fontFamily: 'inherit', fontSize: 11 }}
            value={json}
            onChange={e => {
              setJson(e.target.value);
              setFileName(null);
            }}
            placeholder="Paste your JSON here..."
          />

          {error && (
            <div
              style={{
                color: '#f87171',
                fontSize: 11,
                padding: '8px 12px',
                background: '#2a0f0f',
                borderRadius: 6,
                border: '1px solid #7f1d1d',
                marginBottom: 12,
                whiteSpace: 'pre-wrap',
              }}
            >
              {error}
            </div>
          )}

          <div className="modal-actions">
            <button className="toolbar-btn" onClick={onClose}>CANCEL</button>
            <button className="toolbar-btn success" onClick={handleImport}>IMPORT</button>
          </div>
        </div>
      </div>

      {showFormatInfo && <FormatInfoModal onClose={() => setShowFormatInfo(false)} />}
    </>
  );
}
