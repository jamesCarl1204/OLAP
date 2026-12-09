import { useState } from 'react';
import Modal from './Modal.jsx';
import { useDialog, closeDialog } from '../data/dialog.js';
import styles from '../styles/Staff.module.css';

function Body({ d }) {
  const [text, setText] = useState('');
  const prompt = d.kind === 'prompt';
  const canOk = !prompt || !d.required || text.trim().length > 0;
  const cancel = () => closeDialog(prompt ? null : undefined);
  const ok = () => canOk && closeDialog(prompt ? text : undefined);

  return (
    <Modal title={d.title} onClose={cancel}
      footer={prompt ? <>
        <button type="button" className={styles.btnGhost} onClick={cancel}>Cancel</button>
        <button type="button" className={styles.btn} disabled={!canOk} onClick={ok}>Confirm</button>
      </> : <button type="button" className={styles.btn} onClick={ok}>OK</button>}>
      <div style={{ textAlign: 'left' }}>
        <p style={{ fontSize: '0.88rem', lineHeight: 1.6 }}>{d.message}</p>
        {prompt && (
          <div className={styles.rejectBox}>
            <textarea autoFocus placeholder={d.placeholder} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function DialogHost() {
  const d = useDialog();
  return d ? <Body key={d.id} d={d} /> : null;
}