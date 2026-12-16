import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar navbar-dark bg-primary px-3 shadow-sm">
      <span className="navbar-brand mb-0 h1">Chat App</span>
      {user && (
        <div className="d-flex align-items-center gap-3">
          <span className="text-white-50 small">
            Signed in as <strong className="text-white">{user.username}</strong>
          </span>
          <button
            type="button"
            className="btn btn-outline-light btn-sm"
            onClick={logout}
          >
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}
