import type { ReactNode } from 'react';
import s from './text.module.css';

export default function TextPage(props: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className={s.page}>
      <div className={s.wrap}>
        <h1 className={s.h1}>{props.title}</h1>
        {props.updated ? <p className={s.date}>Zadnja posodobitev: {props.updated}</p> : <div style={{ height: 20 }} />}
        <div className={s.body}>{props.children}</div>
      </div>
    </div>
  );
}

export { s as textStyles };
