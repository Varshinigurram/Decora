import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, ArrowRight, UserPlus } from 'lucide-react';
import { useAuth } from './AuthContext';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';

const AuthGateContext = createContext(null);

const DEFAULT_GATE = {
  isOpen: false,
  title: 'Sign In Required',
  description: 'Please sign in or create a Décora account to save items and manage your personal workspace.',
  returnTo: null,
};

export function AuthGateProvider({ children }) {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [gateState, setGateState] = useState(DEFAULT_GATE);
  const [pendingAction, setPendingAction] = useState(null);

  // Close modal automatically if session becomes authenticated
  useEffect(() => {
    if (isAuthenticated && gateState.isOpen) {
      setGateState(DEFAULT_GATE);
    }
  }, [isAuthenticated, gateState.isOpen]);

  /**
   * Checks authentication before a personal action.
   * If authenticated, runs `onAuthenticated()` immediately and returns true.
   * If unauthenticated, opens the centralized AuthGateModal and returns false.
   */
  const requireAuth = useCallback(
    (options = {}, onAuthenticated) => {
      if (isAuthLoading) {
        return false;
      }

      if (isAuthenticated) {
        if (typeof onAuthenticated === 'function') {
          onAuthenticated();
        }
        return true;
      }

      const returnTo = options.returnTo || {
        pathname: location.pathname,
        search: location.search,
      };

      setPendingAction(options.pendingAction || null);
      setGateState({
        isOpen: true,
        title: options.title || DEFAULT_GATE.title,
        description: options.description || DEFAULT_GATE.description,
        returnTo,
      });

      return false;
    },
    [isAuthLoading, isAuthenticated, location.pathname, location.search]
  );

  const dismissGate = useCallback(() => {
    setGateState(DEFAULT_GATE);
    setPendingAction(null);
  }, []);

  const handleProceedToAuth = useCallback(
    (targetPath) => {
      const returnTo = gateState.returnTo || {
        pathname: location.pathname,
        search: location.search,
      };
      const authMessage = gateState.description;

      // Close modal while preserving pendingAction for post-login completion
      setGateState(DEFAULT_GATE);
      navigate(targetPath, {
        state: {
          from: returnTo,
          authMessage,
        },
      });
    },
    [gateState.returnTo, gateState.description, location.pathname, location.search, navigate]
  );

  const consumePendingAction = useCallback(
    (expectedType) => {
      if (!pendingAction) return null;
      if (expectedType && pendingAction.type !== expectedType) return null;
      const action = pendingAction;
      setPendingAction(null);
      return action;
    },
    [pendingAction]
  );

  const clearPendingAction = useCallback(() => {
    setPendingAction(null);
  }, []);

  return (
    <AuthGateContext.Provider
      value={{
        requireAuth,
        dismissGate,
        pendingAction,
        consumePendingAction,
        clearPendingAction,
      }}
    >
      {children}

      <Modal
        isOpen={gateState.isOpen}
        onClose={dismissGate}
        subtitle="Account Required"
        title={gateState.title}
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3 p-3.5 bg-ivory-subtle border border-sand/50 rounded">
            <Lock className="w-4 h-4 text-forest shrink-0 mt-0.5" />
            <p className="text-sm text-charcoal-muted leading-relaxed">
              {gateState.description}
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <Button
              variant="primary"
              size="lg"
              className="w-full flex items-center justify-center gap-2"
              onClick={() => handleProceedToAuth('/login')}
            >
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </Button>

            <Button
              variant="secondary"
              size="md"
              className="w-full flex items-center justify-center gap-2"
              onClick={() => handleProceedToAuth('/register')}
            >
              <UserPlus className="w-4 h-4 text-forest" />
              <span>Create Account</span>
            </Button>
          </div>

          <div className="pt-2 border-t border-sand/30 text-center">
            <button
              type="button"
              onClick={dismissGate}
              className="text-xs text-taupe hover:text-charcoal transition-colors"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      </Modal>
    </AuthGateContext.Provider>
  );
}

export function useAuthGate() {
  const context = useContext(AuthGateContext);
  if (!context) {
    throw new Error('useAuthGate must be used within an AuthGateProvider');
  }
  return context;
}
