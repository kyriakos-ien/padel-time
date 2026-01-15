import { useState, useCallback } from 'react';
import { getErrorMessage } from '../services/api';

interface UseApiState<T> {
    data: T | null;
    loading: boolean;
    error: string | null;
}

interface UseApiReturn<T, P extends unknown[]> extends UseApiState<T> {
    execute: (...params: P) => Promise<T | null>;
    reset: () => void;
    setData: (data: T | null) => void;
}

/**
 * Generic hook for API calls with loading and error handling
 */
export function useApi<T, P extends unknown[] = []>(
    apiFunction: (...params: P) => Promise<T>
): UseApiReturn<T, P> {
    const [state, setState] = useState<UseApiState<T>>({
        data: null,
        loading: false,
        error: null,
    });

    const execute = useCallback(
        async (...params: P): Promise<T | null> => {
            setState(prev => ({ ...prev, loading: true, error: null }));

            try {
                const result = await apiFunction(...params);
                setState({ data: result, loading: false, error: null });
                return result;
            } catch (error) {
                const errorMessage = getErrorMessage(error);
                setState({ data: null, loading: false, error: errorMessage });
                return null;
            }
        },
        [apiFunction]
    );

    const reset = useCallback(() => {
        setState({ data: null, loading: false, error: null });
    }, []);

    const setData = useCallback((data: T | null) => {
        setState(prev => ({ ...prev, data }));
    }, []);

    return {
        ...state,
        execute,
        reset,
        setData,
    };
}

/**
 * Hook for API calls that execute immediately on mount
 */
export function useApiOnMount<T>(
    apiFunction: () => Promise<T>,
    dependencies: unknown[] = []
): UseApiState<T> & { refetch: () => Promise<T | null> } {
    const { data, loading, error, execute } = useApi(apiFunction);

    // Execute on mount and when dependencies change
    useState(() => {
        execute();
    });

    return {
        data,
        loading,
        error,
        refetch: execute,
    };
}

export default useApi;
