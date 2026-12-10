import { ConnectView } from "@/components/auth/ConnectView";
import { LoginView } from "@/components/auth/LoginView";
import { useSession } from "@/state/session";

export default function LoginScreen() {
  const serverUrl = useSession((s) => s.serverUrl);
  if (!serverUrl) {
    return <ConnectView />;
  }
  return <LoginView />;
}
