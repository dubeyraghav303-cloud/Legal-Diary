import React, { useEffect, useId, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';

interface HindiSetupModalProps {
  open: boolean;
  onClose: () => void;
}

export const HindiSetupModal: React.FC<HindiSetupModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss pointer-bounds fallback when closedby="any" is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-800">
            <Keyboard className="h-5 w-5" />
          </div>
          <div>
            <h1 id={titleId} className="text-base font-semibold text-slate-900">
              Windows Offline Hindi Typing Setup
            </h1>
            <p className="font-hindi text-xs text-slate-500">
              बिना इंटरनेट के हिंदी Phonetic कीबोर्ड सेटअप गाइड
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close guide"
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 px-6 py-5 text-sm leading-relaxed text-slate-700">
        <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
          <strong>Tip:</strong> When connected to the internet, Legal Diary automatically
          converts English-to-Hindi on <kbd className="rounded border bg-white px-1">Space</kbd>{' '}
          and supports Hindi voice dictation. Follow the 4 steps below once on Windows so you
          can also type Hinglish-to-Hindi <strong>100% offline</strong>.
        </p>

        <ol className="space-y-3">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              1
            </span>
            <div>
              <p className="font-medium text-slate-900">Open Windows Language Settings</p>
              <p className="text-xs text-slate-600">
                Go to <strong>Settings &rarr; Time &amp; Language &rarr; Language &amp; Region</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              2
            </span>
            <div>
              <p className="font-medium text-slate-900">Add Hindi Language</p>
              <p className="text-xs text-slate-600">
                Click <strong>Add a language</strong>, search for <strong>Hindi (हिन्दी)</strong>,
                and click <strong>Install</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              3
            </span>
            <div>
              <p className="font-medium text-slate-900">Add &ldquo;Hindi Phonetic&rdquo; Keyboard</p>
              <p className="text-xs text-slate-600">
                Click the three dots (<strong>&hellip;</strong>) next to Hindi &rarr;{' '}
                <strong>Language options</strong> &rarr; <strong>Add a keyboard</strong> &rarr;
                select <strong>Hindi Phonetic</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              4
            </span>
            <div>
              <p className="font-medium text-slate-900">Toggle Anytime with Win + Space</p>
              <p className="text-xs text-slate-600">
                Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">Win + Space</kbd>{' '}
                to switch to Hindi Phonetic. Type <code className="rounded bg-slate-100 px-1">nyayalaya</code> and press Space &rarr; <strong className="font-hindi">न्यायालय</strong>.
              </p>
            </div>
          </li>
        </ol>
      </div>

      <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
        <form method="dialog">
          <button
            value="close"
            autoFocus
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Got it
          </button>
        </form>
      </div>
    </dialog>
  );
};
