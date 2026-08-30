import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Mail, Lock, User, ArrowRight, Loader2, Home, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { t } from "@/lib/i18n";
import { SEO } from "@/components/SEO";
import { recordAuthLoginDiagnostic } from "@/services/authDiagnosticsService";
type UserRole = "student" | "teacher" | "parent";
interface InvitationData {
  id: string;
  inviter_id: string;
  relationship_type: string;
  inviter_name?: string;
}

// Floating letters for background
const floatingLetters = [{
  text: "Ә",
  position: "top-[10%] left-[5%]",
  size: "2.2rem",
  floatY: -12,
  duration: 5
}, {
  text: "Һ",
  position: "top-[20%] right-[8%]",
  size: "1.8rem",
  floatY: 10,
  duration: 6
}, {
  text: "Ө",
  position: "bottom-[30%] left-[3%]",
  size: "1.6rem",
  floatY: -8,
  duration: 7
}, {
  text: "Ү",
  position: "bottom-[20%] right-[5%]",
  size: "1.5rem",
  floatY: 12,
  duration: 5.5
}, {
  text: "ᠮᠣᠩᠭᠣᠯ",
  position: "top-[45%] right-[12%]",
  size: "1.2rem",
  floatY: -10,
  duration: 6.5
}];
const getRoleOptions = () => [{
  value: "student" as UserRole,
  label: "👧 " + t("student"),
  description: t("studentDesc")
}, {
  value: "teacher" as UserRole,
  label: "📚 " + t("teacher"),
  description: t("teacherDesc")
}, {
  value: "parent" as UserRole,
  label: "👨‍👩‍👧 " + t("parent"),
  description: t("parentDesc")
}];
const Auth = () => {
  const [searchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(searchParams.get("mode") !== "register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>("student");
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [invitationData, setInvitationData] = useState<InvitationData | null>(null);
  const [isLoadingInvite, setIsLoadingInvite] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const displayNameInputRef = useRef<HTMLInputElement>(null);
  const loginInFlightRef = useRef(false);
  const loginAttemptIdRef = useRef<string>(crypto.randomUUID());
  const loginRequestCountRef = useRef(0);
  const processedInviteKeyRef = useRef<string | null>(null);
  const {
    signIn,
    signUp,
    user
  } = useAuth();
  const navigate = useNavigate();
  const {
    toast
  } = useToast();

  const syncAutofilledCredentials = useCallback(() => {
    const autofilledEmail = emailInputRef.current?.value.trim().toLowerCase();
    const autofilledPassword = passwordInputRef.current?.value;

    if (autofilledEmail) {
      setEmail(previous => previous === autofilledEmail ? previous : autofilledEmail);
    }
    if (autofilledPassword) {
      setPassword(previous => previous === autofilledPassword ? previous : autofilledPassword);
    }
  }, []);

  useEffect(() => {
    const delays = [0, 120, 350, 800, 1500, 2500];
    const timers = delays.map(delay => window.setTimeout(syncAutofilledCredentials, delay));
    return () => timers.forEach(window.clearTimeout);
  }, [syncAutofilledCredentials, isLogin]);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown(c => c - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Check for invitation token in URL
  useEffect(() => {
    const inviteToken = searchParams.get("invite_token");
    const inviteId = searchParams.get("invite");
    if (inviteToken) {
      loadInvitationByToken(inviteToken);
    } else if (inviteId) {
      // Direct invite link with supervisor ID - load inviter info
      loadInviterInfo(inviteId);
    }
  }, [searchParams]);

  // Load inviter info for direct links
  const loadInviterInfo = async (inviterId: string) => {
    setIsLoadingInvite(true);
    try {
      // Use secure RPC function to get inviter info
      const {
        data: inviterInfo,
        error
      } = await supabase.rpc("get_inviter_info", {
        _inviter_id: inviterId
      });
      if (error) {
        console.error("Error loading inviter info:", error);
        // Still proceed but with default values
        setInvitationData({
          id: "",
          inviter_id: inviterId,
          relationship_type: "teacher"
        });
      } else if (inviterInfo && inviterInfo.length > 0) {
        const info = inviterInfo[0];
        setInvitationData({
          id: "",
          inviter_id: inviterId,
          relationship_type: info.relationship_type,
          inviter_name: info.display_name
        });
      } else {
        // Inviter not found or has no valid role
        toast({
          title: t("invitationInvalid"),
          description: t("userNotFound"),
          variant: "destructive"
        });
        navigate("/");
        return;
      }

      // Не форсируем режим регистрации - позволяем пользователю выбрать
      // setIsLogin(false) - убрано, чтобы можно было войти с существующим аккаунтом
      setSelectedRole("student");
    } catch (error) {
      console.error("Error in loadInviterInfo:", error);
      setInvitationData({
        id: "",
        inviter_id: inviterId,
        relationship_type: "teacher"
      });
      setIsLogin(false);
      setSelectedRole("student");
    } finally {
      setIsLoadingInvite(false);
    }
  };
  const loadInvitationByToken = async (token: string) => {
    setIsLoadingInvite(true);
    try {
      // Use secure RPC function instead of direct table access
      const {
        data: invitation,
        error
      } = await supabase.rpc("get_invitation_by_token", {
        _token: token
      });
      if (error) throw error;
      if (!invitation || invitation.length === 0) {
        toast({
          title: t("invitationNotFound"),
          description: t("invitationExpired"),
          variant: "destructive"
        });
        return;
      }
      const inv = invitation[0];

      // Load inviter's name
      const {
        data: inviterProfile
      } = await supabase.from("profiles").select("display_name").eq("id", inv.inviter_id).single();
      setInvitationData({
        id: inv.id,
        inviter_id: inv.inviter_id,
        relationship_type: inv.relationship_type,
        inviter_name: inviterProfile?.display_name
      });

      // Не форсируем режим регистрации - позволяем пользователю выбрать
      setSelectedRole("student");
    } catch (error) {
      console.error("Error loading invitation:", error);
        toast({
          title: t("error"),
          description: t("inviteError"),
          variant: "destructive"
        });
    } finally {
      setIsLoadingInvite(false);
    }
  };
  useEffect(() => {
    if (user) {
      // Honor same-origin `next` redirect (used by MCP OAuth consent flow).
      const nextParam = searchParams.get("next");
      if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
        navigate(nextParam, { replace: true });
        return;
      }
      // If user is logged in and there's an invitation, handle join for existing user
      const inviteToken = searchParams.get("invite_token");
      const inviteId = searchParams.get("invite");
      if (inviteToken || inviteId) {
        handleExistingUserJoin(user.id, inviteToken, inviteId);
      } else {
        // Check user role and redirect accordingly
        checkUserRoleAndRedirect(user.id);
      }
    }
  }, [user, searchParams]);

  const handleExistingUserJoin = async (userId: string, inviteToken: string | null, inviteId: string | null) => {
    const inviteKey = inviteToken ? `token:${inviteToken}` : inviteId ? `direct:${inviteId}` : null;
    if (inviteKey && processedInviteKeyRef.current === `${userId}:${inviteKey}`) return;
    if (inviteKey) processedInviteKeyRef.current = `${userId}:${inviteKey}`;

    try {
      let inviterId: string | null = null;
      if (inviteToken) {
        // Use secure RPC function to accept invitation
        const {
          data: accepted,
          error
        } = await supabase.rpc("accept_invitation", {
          _token: inviteToken,
          _user_id: userId
        });
        if (error) {
          console.error("Error accepting invitation:", error);
          toast({
            title: t("error"),
            description: t("joinError"),
            variant: "destructive"
          });
          navigate("/dashboard");
          return;
        }
        if (!accepted) {
          toast({
            title: t("invitationInvalid"),
            description: t("invitationExpired"),
            variant: "destructive"
          });
          navigate("/dashboard");
          return;
        }

        // Get invitation data to show success message
        const {
          data: invData
        } = await supabase.rpc("get_invitation_by_token", {
          _token: inviteToken
        });
        if (invData && invData.length > 0) {
          inviterId = invData[0].inviter_id;
        }
      } else if (inviteId) {
        inviterId = inviteId;

        // Use secure RPC function to accept direct invite with role validation
        const {
          data: accepted,
          error: inviteError
        } = await supabase.rpc("accept_direct_invite", {
          _inviter_id: inviteId,
          _user_id: userId
        });
        if (inviteError) {
          console.error("Error accepting direct invite:", inviteError);
          toast({
            title: t("error"),
            description: t("joinTeacherError"),
            variant: "destructive"
          });
          navigate("/dashboard");
          return;
        }
        if (!accepted) {
          toast({
            title: t("invitationInvalid"),
            description: t("notTeacher"),
            variant: "destructive"
          });
          navigate("/dashboard");
          return;
        }
      }
      if (!inviterId && !inviteId) {
        navigate("/dashboard");
        return;
      }

      // Get inviter name for toast
      const {
        data: inviter
      } = await supabase.from("profiles").select("display_name").eq("id", inviterId || inviteId).single();
      toast({
        title: t("joinedSuccess"),
        description: t("joinedTeacher", { name: inviter?.display_name || t("teacher") })
      });
      navigate("/dashboard");
    } catch (error) {
      console.error("Error joining teacher:", error);
      toast({
        title: t("error"),
        description: t("joinError"),
        variant: "destructive"
      });
      navigate("/dashboard");
    }
  };
  const checkUserRoleAndRedirect = async (userId: string) => {
    const {
      data: roles
    } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const hasTeacherOrParentRole = roles?.some(r => r.role === "teacher" || r.role === "parent");
    if (hasTeacherOrParentRole) {
      navigate("/supervisor");
    } else {
      navigate("/dashboard");
    }
  };
  const handleResendConfirmation = async (targetEmail: string) => {
    const normalizedEmail = targetEmail.trim().toLowerCase();
    if (!normalizedEmail) return;
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo: `${window.location.origin}/` },
      });
      if (error) throw error;
      toast({
        title: t("resendSuccess"),
        description: t("resendSuccessDesc"),
      });
    } catch (err: any) {
      toast({
        title: t("resendError"),
        description: err?.message ?? "",
        variant: "destructive",
      });
    }
  };

  const handlePasswordReset = async () => {
    syncAutofilledCredentials();
    const normalizedEmail = (emailInputRef.current?.value || email).trim().toLowerCase();
    if (!normalizedEmail) {
      toast({
        title: t("error"),
        description: t("enterEmailForReset"),
        variant: "destructive",
      });
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      toast({
        title: t("passwordResetError"),
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: t("passwordResetSent"),
      description: t("passwordResetSentDesc"),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    syncAutofilledCredentials();

    const form = e.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    const submittedEmail = String(formData.get("email") ?? emailInputRef.current?.value ?? email).trim().toLowerCase();
    const submittedPassword = String(formData.get("password") ?? passwordInputRef.current?.value ?? password);
    const submittedDisplayName = String(formData.get("displayName") ?? displayNameInputRef.current?.value ?? displayName).trim();

    setEmail(submittedEmail);
    setPassword(submittedPassword);
    if (submittedDisplayName) setDisplayName(submittedDisplayName);

    if (isLogin && loginInFlightRef.current) {
      await recordAuthLoginDiagnostic({
        phase: "duplicate_submit_blocked",
        attempt_id: loginAttemptIdRef.current,
        email: submittedEmail,
        login_request_count: loginRequestCountRef.current,
        duplicate_blocked: true,
        invite_mode: searchParams.get("invite_token") ? "token" : searchParams.get("invite") ? "direct" : null,
      });
      return;
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        loginInFlightRef.current = true;
        loginRequestCountRef.current += 1;
        const attemptId = loginAttemptIdRef.current;
        const inviteMode = searchParams.get("invite_token") ? "token" : searchParams.get("invite") ? "direct" : null;
        const { data: sessionBefore } = await supabase.auth.getSession();
        const activeSession = sessionBefore.session;

        if (activeSession?.user) {
          await recordAuthLoginDiagnostic({
            phase: "existing_session",
            attempt_id: attemptId,
            email: submittedEmail,
            active_session_before: true,
            active_session_user_matches: activeSession.user.email?.trim().toLowerCase() === submittedEmail,
            login_request_count: loginRequestCountRef.current,
            invite_mode: inviteMode,
          });
          const inviteToken = searchParams.get("invite_token");
          const inviteId = searchParams.get("invite");
          if (inviteToken || inviteId) {
            await handleExistingUserJoin(activeSession.user.id, inviteToken, inviteId);
          } else {
            await checkUserRoleAndRedirect(activeSession.user.id);
          }
          return;
        }

        const lookupBeforeLogin = await recordAuthLoginDiagnostic({
          phase: "before_login",
          attempt_id: attemptId,
          email: submittedEmail,
          active_session_before: false,
          login_request_count: loginRequestCountRef.current,
          duplicate_auth_requests: loginRequestCountRef.current > 1,
          invite_mode: inviteMode,
        });

        const { error, data: authData } = await signIn(submittedEmail, submittedPassword);
        if (error) {
          await recordAuthLoginDiagnostic({
            phase: "login_failure",
            attempt_id: attemptId,
            email: submittedEmail,
            active_session_before: false,
            auth_error_name: error.name,
            auth_error_message: error.message,
            auth_error_status: (error as any).status,
            auth_error_code: (error as any).code,
            auth_response: {
              name: error.name,
              message: error.message,
              status: (error as any).status ?? null,
              code: (error as any).code ?? null,
              provider_lookup: lookupBeforeLogin,
            },
            login_request_count: loginRequestCountRef.current,
            duplicate_auth_requests: loginRequestCountRef.current > 1,
            invite_mode: inviteMode,
          });
          const authErrorCode = (error as any).code;
          const authErrorStatus = (error as any).status;
          const isInvalidCredentials = authErrorCode === "invalid_credentials" || error.message === "Invalid login credentials";
          const providerReason = [
            authErrorCode ? `code: ${authErrorCode}` : null,
            authErrorStatus ? `status: ${authErrorStatus}` : null,
            error.message,
          ].filter(Boolean).join(" · ");
          const userFacingReason = isInvalidCredentials && lookupBeforeLogin?.user_exists
            ? t("storedPasswordMismatch")
            : providerReason;
          if (error.message.includes("security purposes") || error.message.includes("rate limit")) {
            const match = error.message.match(/after (\d+) seconds/);
            const seconds = match ? parseInt(match[1]) : 15;
            setCooldown(seconds);
            toast({
              title: t("waitAMoment"),
              description: t("securityWait", { n: seconds }),
              variant: "destructive"
            });
          } else if (error.message.toLowerCase().includes("email not confirmed")) {
            toast({
              title: t("emailNotConfirmed"),
              description: t("emailNotConfirmedDesc"),
              variant: "destructive",
              action: (
                <button
                  type="button"
                  onClick={() => handleResendConfirmation(submittedEmail)}
                  className="text-sm font-medium underline whitespace-nowrap"
                >
                  {t("resendConfirmation")}
                </button>
              ),
            });
          } else {
            toast({
              title: t("loginError"),
              description: userFacingReason,
              variant: "destructive",
              action: isInvalidCredentials ? (
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="text-sm font-medium underline whitespace-nowrap"
                >
                  {t("resetPassword")}
                </button>
              ) : undefined,
            });
          }
        } else {
          await recordAuthLoginDiagnostic({
            phase: "login_success",
            attempt_id: attemptId,
            email: submittedEmail,
            active_session_before: false,
            login_request_count: loginRequestCountRef.current,
            duplicate_auth_requests: loginRequestCountRef.current > 1,
            auth_response: {
              user_id: (authData as any)?.user?.id ?? null,
              session_present: Boolean((authData as any)?.session),
            },
            invite_mode: inviteMode,
          });
          toast({
            title: t("welcomeLogin"),
            description: t("loginSuccess")
          });
        }
      } else {
        if (!submittedDisplayName) {
          toast({
            title: t("error"),
            description: t("pleaseEnterName"),
            variant: "destructive"
          });
          setIsLoading(false);
          return;
        }
        if (!termsAccepted) {
          toast({
            title: t("consentRequired"),
            description: t("acceptTerms"),
            variant: "destructive"
          });
          setIsLoading(false);
          return;
        }
        const {
          error,
          user: newUser
        } = await signUp(submittedEmail, submittedPassword, submittedDisplayName);
        if (error) {
          if (error.message.includes("already registered")) {
            toast({
              title: t("userExists"),
              description: t("emailAlreadyRegistered"),
              variant: "destructive"
            });
          } else if (error.message.includes("security purposes") || error.message.includes("rate limit")) {
            const match = error.message.match(/after (\d+) seconds/);
            const seconds = match ? parseInt(match[1]) : 15;
            setCooldown(seconds);
            toast({
              title: t("waitAMoment"),
              description: t("securityWait", { n: seconds }),
              variant: "destructive"
            });
          } else {
            toast({
              title: t("registrationError"),
              description: error.message,
              variant: "destructive"
            });
          }
        } else {
          // Check if email confirmation is pending: signUp returns user but no session.
          const { data: sessionData } = await supabase.auth.getSession();
          const activeSession = sessionData.session;

          if (!activeSession) {
            // Email confirmation required — DO NOT touch DB yet (RLS would block writes
            // since auth.uid() is null until the user confirms and signs in).
            // Stash pending signup intent so we can finalize role/consent on first login.
            try {
              localStorage.setItem(
                "pending_signup",
                JSON.stringify({
                  email: submittedEmail,
                  role: selectedRole,
                  inviteToken: searchParams.get("invite_token"),
                  inviteId: searchParams.get("invite"),
                })
              );
            } catch {
              // ignore storage errors
            }
            toast({
              title: t("checkEmailTitle"),
              description: t("checkEmailDescription", { email: submittedEmail }),
            });
            return;
          }

          const userId = activeSession.user.id;

          // Record consent
          await supabase.from("user_consents").insert({
            user_id: userId,
            terms_version: "1.0",
            privacy_version: "1.0",
          });

          // Set role via secure RPC (trigger creates default 'student' role)
          if (selectedRole !== "student") {
            await supabase.rpc("set_initial_role", {
              _user_id: userId,
              _role: selectedRole,
            });
          }

          // If invited, accept invitation
          if (invitationData) {
            const inviteToken = searchParams.get("invite_token");
            if (inviteToken) {
              await supabase.rpc("accept_invitation", {
                _token: inviteToken,
                _user_id: userId,
              });
            } else {
              const { data: accepted } = await supabase.rpc("accept_direct_invite", {
                _inviter_id: invitationData.inviter_id,
                _user_id: userId,
              });
              if (!accepted) {
                toast({
                  title: t("warning"),
                  description: t("teacherLinkWarning"),
                  variant: "destructive",
                });
              }
            }
          }

          toast({
            title: t("registrationSuccess"),
            description: invitationData
              ? t("joinedTeacher", { name: invitationData.inviter_name || t("teacher") })
              : t("welcomeRegistration"),
          });
        }
      }
    } catch (err) {
      toast({
        title: t("error"),
        description: t("unexpectedError"),
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
      if (isLogin) {
        loginInFlightRef.current = false;
        loginAttemptIdRef.current = crypto.randomUUID();
        loginRequestCountRef.current = 0;
      }
    }
  };
  if (isLoadingInvite) {
    return <div className="min-h-screen bg-primary flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>;
  }
  return <div className="min-h-screen bg-primary flex items-center justify-center p-6 overflow-hidden relative">
      <SEO title="Вход и регистрация — ТОЛКЪ" description="Войдите или создайте аккаунт ученика, учителя или родителя на платформе ТОЛКЪ." path="/auth" />
      {/* Floating letters background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {floatingLetters.map((item, index) => <motion.div key={index} animate={{
        opacity: [0.15, 0.3, 0.15],
        y: [0, item.floatY, 0]
      }} transition={{
        duration: item.duration,
        repeat: Infinity
      }} className={`absolute ${item.position} text-white font-bold select-none`} style={{
        fontSize: item.size
      }}>
            {item.text}
          </motion.div>)}
        
        {/* Decorative shapes */}
        <motion.div animate={{
        y: [0, -15, 0]
      }} transition={{
        duration: 5,
        repeat: Infinity
      }} className="absolute top-20 right-[10%] w-14 h-14 bg-secondary rounded-full shadow-lg" />
        <motion.div animate={{
        scale: [1, 1.1, 1]
      }} transition={{
        duration: 4,
        repeat: Infinity
      }} className="absolute bottom-32 left-[8%] w-10 h-10 bg-accent rounded-2xl shadow-lg rotate-12" />
        <motion.div animate={{
        y: [0, 10, 0]
      }} transition={{
        duration: 4.5,
        repeat: Infinity
      }} className="absolute top-1/3 left-[5%] w-12 h-12 bg-green rounded-full shadow-lg" />
      </div>

      <motion.div initial={{
      opacity: 0,
      y: 20
    }} animate={{
      opacity: 1,
      y: 0
    }} className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <motion.img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-32 mx-auto mb-2 object-contain" initial={{
          scale: 0.8,
          opacity: 0
        }} animate={{
          scale: 1,
          opacity: 1
        }} transition={{
          delay: 0.2
        }} />
          <span className="text-3xl font-normal text-white font-some-time-later tracking-[0.05em] block mb-4">ТОЛКЪ</span>
          
          <p className="text-white/80 text-lg">
            {isLogin ? t("welcomeBack") : invitationData ? t("joinLearning") : t("letsGetAcquainted")}
          </p>
        </div>

        {/* Invitation Banner - показываем и при входе, и при регистрации */}
        {invitationData && <motion.div initial={{
        opacity: 0,
        y: -10
      }} animate={{
        opacity: 1,
        y: 0
      }} className="bg-secondary/20 backdrop-blur-sm rounded-2xl p-4 mb-4 border border-secondary/30">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-secondary rounded-full flex items-center justify-center">
                <UserPlus className="w-6 h-6 text-secondary-foreground" />
              </div>
              <div>
                <p className="text-white font-medium">
                  {t("inviterInvites", { name: invitationData.inviter_name || t("teacher") })}
                </p>
                <Badge variant="secondary" className="mt-1">
                  {invitationData.relationship_type === "parent" ? t("parent") : t("teacher")}
                </Badge>
                <p className="text-white/70 text-xs mt-1">
                  {isLogin ? t("loginToJoin") : t("registerToJoin")}
                </p>
              </div>
            </div>
          </motion.div>}

        {/* Auth Card */}
        <motion.div layout className="bg-white rounded-3xl shadow-2xl p-8">
          <h1 className="text-2xl font-bold text-foreground text-center mb-6">
            {isLogin ? t("loginTitle") : t("createAccount")}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && <>
                {/* Role Selection - hidden if invited */}
                {!invitationData && <motion.div initial={{
              opacity: 0,
              height: 0
            }} animate={{
              opacity: 1,
              height: "auto"
            }} className="space-y-2">
                    <Label className="text-foreground font-semibold">{t("whoAreYou")}</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {getRoleOptions().map(role => <motion.button key={role.value} type="button" whileHover={{
                  scale: 1.02
                }} whileTap={{
                  scale: 0.98
                }} onClick={() => setSelectedRole(role.value)} className={`p-3 rounded-2xl border-2 transition-all text-center ${selectedRole === role.value ? "border-primary bg-primary/10" : "border-muted hover:border-primary/50"}`}>
                          <span className="text-2xl block mb-1">{role.label.split(" ")[0]}</span>
                          <span className="text-xs text-muted-foreground">{role.description}</span>
                        </motion.button>)}
                    </div>
                  </motion.div>}

                {/* Name input */}
                <motion.div initial={{
              opacity: 0,
              height: 0
            }} animate={{
              opacity: 1,
              height: "auto"
            }} className="space-y-2">
                  <Label htmlFor="name" className="text-foreground font-semibold">
                    {selectedRole === "student" || invitationData ? t("whatsYourName") : t("yourName")}
                  </Label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input ref={displayNameInputRef} id="name" name="displayName" type="text" placeholder={t("enterName")} value={displayName} onChange={e => setDisplayName(e.target.value)} className="pl-12 h-12 text-lg rounded-2xl border-2 border-muted focus:border-primary" />
                  </div>
                </motion.div>
              </>}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground font-semibold">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input ref={emailInputRef} id="email" name="email" type="email" inputMode="email" autoComplete="username email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="email@example.com" value={email} onAnimationStart={syncAutofilledCredentials} onFocus={syncAutofilledCredentials} onInput={e => setEmail(e.currentTarget.value.trim().toLowerCase())} onChange={e => setEmail(e.target.value.trim().toLowerCase())} required className="pl-12 h-12 text-lg rounded-2xl border-2 border-muted focus:border-primary" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground font-semibold">
                {t("password")}
              </Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input ref={passwordInputRef} id="password" name="password" type="password" autoComplete={isLogin ? "current-password" : "new-password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="••••••••" value={password} onAnimationStart={syncAutofilledCredentials} onFocus={syncAutofilledCredentials} onInput={e => setPassword(e.currentTarget.value)} onChange={e => setPassword(e.target.value)} required minLength={6} className="pl-12 h-12 text-lg rounded-2xl border-2 border-muted focus:border-primary" />
              </div>
            </div>

            {isLogin && (
              <div className="-mt-2 text-right">
                <button type="button" onClick={handlePasswordReset} className="text-sm font-semibold text-primary hover:underline">
                  {t("forgotPassword")}
                </button>
              </div>
            )}

            {!isLogin && (
              <div className="flex items-start gap-3">
                <Checkbox
                  id="terms"
                  checked={termsAccepted}
                  onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                  className="mt-1"
                />
                <label htmlFor="terms" className="text-sm text-muted-foreground leading-snug cursor-pointer">
                  {t("iAccept")}{" "}
                  <a href="/terms" target="_blank" className="text-primary hover:underline font-medium">
                    {t("termsOfService")}
                  </a>{" "}
                  {t("and")}{" "}
                  <a href="/privacy" target="_blank" className="text-primary hover:underline font-medium">
                    {t("privacyPolicy")}
                  </a>
                </label>
              </div>
            )}

             <Button type="submit" disabled={isLoading || cooldown > 0 || (!isLogin && !termsAccepted)} className="w-full bg-primary text-white font-bold text-lg h-12 rounded-2xl shadow-lg hover:bg-primary/90 gap-2">
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : cooldown > 0 ? t("waitSeconds", { n: cooldown }) : <>
                  {isLogin ? t("login") : t("register")}
                  <ArrowRight className="w-5 h-5" />
                </>}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button type="button" onClick={() => setIsLogin(!isLogin)} className="text-primary font-semibold hover:underline">
              {isLogin ? t("noAccount") : t("hasAccount")}
            </button>
          </div>
        </motion.div>

        {/* Back to home */}
        <div className="text-center mt-6">
          <button onClick={() => navigate("/")} className="text-white/80 hover:text-white transition-colors flex items-center gap-2 mx-auto">
            <Home className="w-4 h-4" />
            {t("backToHome")}
          </button>
        </div>
      </motion.div>
    </div>;
};
export default Auth;