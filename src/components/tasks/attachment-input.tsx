import { useId, useRef } from 'react';
import {
  TASK_FILE_ACCEPT, TASK_FILE_HINT, TASK_FILE_LIMIT, validateTaskSelection,
} from '@/domain/task-file';

interface Props {
  label: string;
  count: number;
  files: File[];
  disabled: boolean;
  error?: string;
  onChange: (files: File[]) => void;
}

export function AttachmentInput({ label, count, files, disabled, error, onChange }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const message = validateTaskSelection(files, count) || error;

  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>{label}</label>
      <input
        ref={input} type="file" multiple accept={TASK_FILE_ACCEPT} id={id}
        className="form-input project-files-input" disabled={disabled || count >= TASK_FILE_LIMIT}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? `${id}-hint ${id}-error` : `${id}-hint`}
        onChange={(event) => onChange(Array.from(event.target.files ?? []))}
      />
      <p className="form-hint" id={`${id}-hint`}>
        {count >= TASK_FILE_LIMIT ? 'Limit reached. Delete attachments on the task details page to add more files.'
          : `${TASK_FILE_HINT} ${count}/${TASK_FILE_LIMIT} attachments saved.`}
      </p>
      {files.length > 0 && (
        <div className="project-files-upload-footer">
          <span className="project-files-selected">{files.map((file) => file.name).join(', ')}</span>
          <button type="button" className="button button-small button-ghost" disabled={disabled}
            onClick={() => {
              if (input.current) input.current.value = '';
              onChange([]);
            }}>
            Clear selection
          </button>
        </div>
      )}
      {message && <p className="form-error" id={`${id}-error`} role="alert">{message}</p>}
    </div>
  );
}
