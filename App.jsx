import { useEffect, useRef, useState } from "react";
import AdminLoginPage from "./AdminLoginPage";
import BloodBankTemplate from "./BloodBankTemplate";
import LoginPage from "./LoginPage";
import Homepage from "../User/Homepage.jsx";
import {
  isAuthorizedAdminEmail,
  isPasswordAuthConfigured,
  registerUserAccount,
  signInAdminWithGoogle,
  signInAdminWithPassword,
  signInUserWithPassword,
  signOutAdminSession,
} from "./services/authService";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

let googleScriptPromise;
let googleInitialized = false;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Google sign-in could not be loaded. Check your connection."));
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

function decodeCredential(credential) {
  const encodedPayload = credential.split(".")[1];
  const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function getInitialAuthMode() {
  return window.location.pathname.startsWith("/admin") ? "admin" : "user";
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState(getInitialAuthMode);
  const [loginError, setLoginError] = useState("");

  const googleButtonRef = useRef(null);
  const authModeRef = useRef(authMode);
  authModeRef.current = authMode;

  useEffect(() => {
    const handlePopState = () => {
      setAuthMode(getInitialAuthMode());
      setLoginError("");
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || user) return undefined;
    let active = true;

    const handleGoogleResponse = async (response) => {
      try {
        const profile = decodeCredential(response.credential);
        if (!profile.email || !profile.email_verified) {
          setLoginError("Google did not provide a verified email address.");
          return;
        }

        const isAdmin = isAuthorizedAdminEmail(profile.email);
        if (authModeRef.current === "admin" && !isAdmin) {
          setLoginError(
            "This Google account is not authorized for admin access. Use an admin email listed in VITE_ADMIN_EMAILS or return to user sign-in.",
          );
          return;
        }

        if (isAdmin && isPasswordAuthConfigured()) {
          const adminUser = await signInAdminWithGoogle(response.credential);
          setLoginError("");
          setUser({
            ...adminUser,
            picture: profile.picture || "",
          });
          return;
        }

        setLoginError("");
        setUser({
          email: profile.email,
          name: profile.name || profile.email,
          picture: profile.picture || "",
          role: isAdmin ? "admin" : "user",
          authMethod: "google",
        });
      } catch (err) {
        setLoginError(err?.message || "Could not read the Google sign-in response. Please try again.");
      }
    };

    const renderGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleButtonRef.current) return;
      if (!googleInitialized) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse,
        });
        googleInitialized = true;
      }
      googleButtonRef.current.innerHTML = "";
      const buttonWidth = Math.min(300, Math.max(200, Math.floor(googleButtonRef.current.clientWidth || 300)));
      window.google.accounts.id.renderButton(
        googleButtonRef.current,
        { theme: "outline", size: "large", shape: "rectangular", text: "continue_with", width: buttonWidth },
      );
    };

    loadGoogleIdentityServices()
      .then(() => {
        if (active) renderGoogleButton();
      })
      .catch((loadError) => {
        if (active) setLoginError(loadError.message);
      });

    return () => {
      active = false;
    };
  }, [user, authMode]);

  const navigateAuthMode = (nextMode) => {
    const nextPath = nextMode === "admin" ? "/admin" : "/";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    setLoginError("");
    setAuthMode(nextMode);
  };

  const handleAdminPasswordLogin = async (credentials) => {
    setLoginError("");
    try {
      const adminUser = await signInAdminWithPassword(credentials);
      setUser(adminUser);
    } catch (authError) {
      setLoginError(authError.message);
    }
  };

  const handleUserPasswordLogin = async (credentials) => {
    setLoginError("");
    try {
      const loggedInUser = await signInUserWithPassword(credentials);
      setUser(loggedInUser);
    } catch (authError) {
      setLoginError(authError.message);
    }
  };

  const handleUserRegister = async (details) => {
    setLoginError("");
    try {
      const createdUser = await registerUserAccount(details);
      setUser(createdUser);
    } catch (registerError) {
      setLoginError(registerError.message);
    }
  };

  if (!user) {
    if (authMode === "admin") {
      return (
        <AdminLoginPage
          googleConfigured={Boolean(GOOGLE_CLIENT_ID)}
          passwordAuthConfigured={isPasswordAuthConfigured()}
          googleButtonRef={googleButtonRef}
          error={loginError}
          onPasswordSubmit={handleAdminPasswordLogin}
          onBackToUserLogin={() => navigateAuthMode("user")}
        />
      );
    }

    return (
      <LoginPage
        configured={Boolean(GOOGLE_CLIENT_ID)}
        error={loginError}
        googleButtonRef={googleButtonRef}
        onPasswordSubmit={handleUserPasswordLogin}
        onRegisterSubmit={handleUserRegister}
        onClearError={() => setLoginError("")}
        onOpenAdminLogin={() => navigateAuthMode("admin")}
      />
    );
  }

  const signOut = () => {
    if (user.role === "admin") {
      signOutAdminSession();
    }
    setUser(null);
    setLoginError("");
    if (window.google?.accounts?.id) window.google.accounts.id.disableAutoSelect();
  };

  if (user.role === "admin") {
    return (
      <BloodBankTemplate
        user={user}
        onSignOut={signOut}
      />
    );
  }

  return <Homepage user={user} onSignOut={signOut} />;
}
