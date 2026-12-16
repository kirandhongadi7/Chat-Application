import { useAuth } from "./context/AuthContext";
import AuthForm from "./components/AuthForm";
import Navbar from "./components/Navbar";
import UserList from "./components/UserList";
import ChatWindow from "./components/ChatWindow";

export default function App() {
  const { user } = useAuth();

  if (!user) {
    return <AuthForm />;
  }

  return (
    <div className="d-flex flex-column vh-100">
      <Navbar />
      <div className="container-fluid flex-grow-1 py-3" style={{ minHeight: 0 }}>
        <div className="row g-3 h-100">
          <div className="col-12 col-md-4 col-lg-3 h-100" style={{ minHeight: 0 }}>
            <UserList />
          </div>
          <div className="col-12 col-md-8 col-lg-9 h-100" style={{ minHeight: 0 }}>
            <ChatWindow />
          </div>
        </div>
      </div>
    </div>
  );
}
