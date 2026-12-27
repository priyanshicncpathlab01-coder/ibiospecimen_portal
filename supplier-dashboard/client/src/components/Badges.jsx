import { isNew } from '../utils/format';

const slug = (s) => String(s).toLowerCase().replace(/\s+/g, '-');

export const StatusBadge = ({ status }) => <span className={`badge status-${slug(status)}`}>{status}</span>;

export const PriorityBadge = ({ priority }) => (
  <span className={`badge priority-${slug(priority)}`}>
    {priority === 'High' && <span aria-hidden>▲ </span>}
    {priority} priority
  </span>
);

export const NewBadge = ({ createdAt }) => (isNew(createdAt) ? <span className="badge badge-new">New</span> : null);

export const Chip = ({ children, tone }) => <span className={`chip ${tone ? `chip-${tone}` : ''}`}>{children}</span>;
