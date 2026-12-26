import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import type { ContentSectionItem } from '../types';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';

export function ContentCmsPage() {
  const { contentSections, setContentSections, logActivity, notify } = usePortal();
  const [editing, setEditing] = useState<ContentSectionItem | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');

  const openEdit = (item: ContentSectionItem) => {
    setEditing(item);
    setTitle(item.title);
    setSummary(item.summary);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setContentSections((prev) =>
      prev.map((c) =>
        c.id === editing.id
          ? { ...c, title, summary, lastUpdated: new Date().toISOString().slice(0, 10) }
          : c
      )
    );
    logActivity('Edited CMS Section', 'Website Content', editing.section);
    notify('Section updated', `${editing.section} saved in demo mode.`);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1D35]">Website Content Manager (CMS Demo)</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Preview and toggle public site content blocks. Changes remain local in this frontend demo and do not overwrite static public pages.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {contentSections.map((item) => (
          <div key={item.id} className="bg-white border border-slate-200 rounded-sm p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#C8A65D]">
                  {item.section}
                </span>
                <StatusText status={item.published ? 'Published' : 'Draft'} />
              </div>
              <h2 className="text-base font-bold text-[#0B1D35] mt-2">{item.title}</h2>
              <p className="text-xs text-slate-600 mt-1">{item.summary}</p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <span className="text-slate-400 tabular-nums">Updated {item.lastUpdated}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="px-2.5 py-1 font-semibold border border-slate-300 rounded-sm text-[#102C52] hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setContentSections((prev) =>
                      prev.map((c) => (c.id === item.id ? { ...c, published: !c.published } : c))
                    );
                    notify('Visibility toggled', `${item.section} is now ${!item.published ? 'Published' : 'Draft'}.`);
                  }}
                  className="px-2.5 py-1 font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
                >
                  {item.published ? 'Hide' : 'Publish'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <PortalModal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.section ?? ''}`}>
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Heading / Title</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Summary Copy</label>
            <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full rounded-sm border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Save Changes</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
