import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="page page-narrow">
      <div className="card empty">
        <div className="empty-icon" aria-hidden>
          ?
        </div>
        <p>
          <strong>This page does not exist.</strong>
        </p>
        <Link className="btn btn-primary" to="/">
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
