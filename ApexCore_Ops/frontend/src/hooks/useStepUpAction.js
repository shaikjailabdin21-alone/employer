import { useState, useCallback } from 'react';
import { getApiErrorMessage } from '../services/api';

/**
 * Reusable hook managing Admin Step-up Security prompt state and execution flow.
 * Eliminates repeated stepUpCallback / try-catch / cleanup boilerplate across admin modules.
 */
export function useStepUpAction(addToast) {
  const [pendingAction, setPendingAction] = useState(null);

  const requestStepUp = useCallback((fn, label = 'perform this sensitive operation') => {
    setPendingAction({ fn, label });
  }, []);

  const closeStepUp = useCallback(() => {
    setPendingAction(null);
  }, []);

  const handleVerified = useCallback(
    async (stepUpAuth) => {
      const current = pendingAction;
      if (!current?.fn) {
        setPendingAction(null);
        return;
      }
      try {
        await current.fn(stepUpAuth);
      } catch (err) {
        addToast?.(getApiErrorMessage(err), 'error');
      } finally {
        setPendingAction(null);
      }
    },
    [pendingAction, addToast]
  );

  return {
    isOpen: Boolean(pendingAction),
    actionLabel: pendingAction?.label || 'perform this sensitive operation',
    requestStepUp,
    closeStepUp,
    handleVerified,
  };
}
