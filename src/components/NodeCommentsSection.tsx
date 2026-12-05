import { useEffect, useState } from 'react';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import type { EditorNode } from '../types/editor';
import { getNodeComments } from '../utils/nodeComments';

interface NodeCommentsSectionProps {
  selectedNode: EditorNode;
  onAddNodeComment: (nodeId: string, text: string) => void;
  onDeleteNodeComment: (nodeId: string, commentId: string) => void;
}

export function NodeCommentsSection({
  selectedNode,
  onAddNodeComment,
  onDeleteNodeComment,
}: NodeCommentsSectionProps) {
  const [commentDraft, setCommentDraft] = useState('');

  useEffect(() => {
    setCommentDraft('');
  }, [selectedNode.id]);

  const comments = getNodeComments(selectedNode);

  return (
    <section
      aria-label="Comments"
      data-testid="inspector-comments-section"
      className="space-y-2.5 p-3 bg-amber-50/40 rounded-xl border border-amber-200/80"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <h3 className="text-[11px] font-bold text-slate-700 tracking-wide">
            Comments
          </h3>
        </div>
        <span className="text-[10px] font-mono font-semibold text-amber-700 tabular-nums">
          {comments.length}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = commentDraft.trim();
          if (!trimmed) return;
          onAddNodeComment(selectedNode.id, trimmed);
          setCommentDraft('');
        }}
        className="flex gap-1.5"
      >
        <input
          type="text"
          data-testid="node-comment-input"
          aria-label="Notatka do komponentu"
          placeholder="Dodaj notatkę do komponentu..."
          value={commentDraft}
          onChange={(e) => setCommentDraft(e.target.value)}
          className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-amber-200 rounded-md text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
        <button
          type="submit"
          data-testid="add-node-comment-btn"
          disabled={!commentDraft.trim()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-300 text-white text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Dodaj
        </button>
      </form>

      {comments.length > 0 ? (
        <div
          data-testid="node-comment-list"
          className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5"
        >
          {comments.map((comment) => {
            const formattedTime = new Date(comment.createdAt).toLocaleTimeString(
              'pl-PL',
              {
                hour: '2-digit',
                minute: '2-digit',
              }
            );
            return (
              <div
                key={comment.id}
                data-testid={`node-comment-item-${comment.id}`}
                className="p-2 bg-white border border-amber-200/80 rounded-lg flex items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs text-slate-800 leading-snug break-words">
                    {comment.text}
                  </p>
                  <span className="block text-[10px] font-mono text-slate-400">
                    {formattedTime}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid={`delete-node-comment-btn-${comment.id}`}
                  aria-label="Usuń notatkę"
                  onClick={() =>
                    onDeleteNodeComment(selectedNode.id, comment.id)
                  }
                  className="p-1 text-slate-400 hover:text-red-600 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[10px] text-slate-500">
          Brak notatek dla tego elementu. Dodane komentarze pojawią się w drzewie warstw.
        </p>
      )}
    </section>
  );
}
