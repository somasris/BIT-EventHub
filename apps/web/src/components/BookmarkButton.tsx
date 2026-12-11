import { Bookmark } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { useSavedEvents } from '../features/member/useSavedEvents';

interface BookmarkButtonProps {
  eventId: string;
  eventTitle?: string;
  variant?: 'compact' | 'default';
}

export function BookmarkButton({ eventId, eventTitle, variant = 'default' }: BookmarkButtonProps) {
  const { isAuthenticated } = useAuth();
  const { isSaved, toggleSave, isMutatingEvent } = useSavedEvents();
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const saved = isAuthenticated && isSaved(eventId);
  const busy = isMutatingEvent(eventId);

  async function handleClick() {
    setActionError(null);
    if (!isAuthenticated) {
      setShowLoginPrompt((prev) => !prev);
      return;
    }

    try {
      await toggleSave(eventId);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update saved event.');
    }
  }

  return (
    <div className="relative inline-flex flex-col items-end">
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={busy}
        aria-pressed={saved}
        aria-label={
          saved
            ? `Remove ${eventTitle ?? 'event'} from saved events`
            : `Save ${eventTitle ?? 'event'}`
        }
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition disabled:opacity-60 ${
          variant === 'compact' ? 'px-2.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'
        } ${
          saved
            ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/30'
            : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
        }`}
      >
        <Bookmark className={`h-4 w-4 ${saved ? 'fill-indigo-400 text-indigo-300' : ''}`} />
        <span>{busy ? 'Saving...' : saved ? 'Saved' : 'Save'}</span>
      </button>

      {showLoginPrompt && !isAuthenticated ? (
        <div
          role="alert"
          className="mt-2 w-60 rounded-xl border border-amber-500/40 bg-slate-950 p-3 text-xs text-slate-200 shadow-lg"
        >
          <p className="font-medium text-amber-200">Sign in required</p>
          <p className="mt-0.5 text-slate-400">
            Log in as an approved member to save events to your bookmarks.
          </p>
          <Link
            to="/login"
            className="mt-2 inline-block rounded-md bg-indigo-500 px-2.5 py-1 font-semibold text-white hover:bg-indigo-400"
          >
            Sign in to save
          </Link>
        </div>
      ) : null}

      {actionError ? (
        <p role="alert" className="mt-1 text-xs text-rose-300">
          {actionError}
        </p>
      ) : null}
    </div>
  );
}
