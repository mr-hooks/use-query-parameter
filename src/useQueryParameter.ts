import React, { SetStateAction } from 'react';

type SetQueryParameter = (
  value: SetStateAction<string>,
  options?: { history?: 'replace' | 'push' }
) => void;
export type UseQueryParameterReturn = [string, SetQueryParameter];
export type Mode = 'simple' | 'required' | 'suppress';
export type UseQueryParameter = (
  name:string,
  defaultValue?:string,
  mode?:Mode
) => UseQueryParameterReturn;

/**
 * useQueryParameter acts like useState, but keeps the url in sync.
 * This allows for bookmarking, refreshing, and link sharing in your React apps
 * @param {string} name - the name of the param in the url to sync with
 * @param {string} [defaultValue=''] - the default value to be used if the url has no such param
 * @param {'simple' | 'required' | 'suppress'} [mode='suppress'] - the mode of the sync: In
 *   'suppress' mode, the query parameter will be removed from the url if the state value ever
 *   === the passed `defaultValue` In 'required' mode, the query parameter will be added if it is
 *   not present at any time In 'simple' mode, the query parameter will neither be added nor
 *   removed unless its value changes 'suppress' is the default as this keeps your URL clean while
 *   using `useQueryParameter` for large forms
 * @return The value and a setter. Pass { history: 'push' } as the setter's second
 *   argument to add an entry to browser history for a single update.
 */
const useQueryParameter : UseQueryParameter = (name, defaultValue = '', mode = 'suppress') => {
  const [queryParameterValue, setState] = React.useState(defaultValue);
  const previousParameterValueRef = React.useRef(defaultValue);

  React.useEffect(() => {
    const syncFromUrl = () => {
      const url = new URL(window.location.href);
      const val = url.searchParams.get(name);

      // Normalize the current entry without adding history during navigation.
      if (val === null && mode === 'required') {
        url.searchParams.set(name, defaultValue);
        window.history.replaceState(window.history.state, '', url);
      } else if (val === defaultValue && mode === 'suppress') {
        url.searchParams.delete(name);
        window.history.replaceState(window.history.state, '', url);
      }

      previousParameterValueRef.current = val ?? defaultValue;
      setState(previousParameterValueRef.current);
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [name, defaultValue, mode]);

  const setQueryParameter = React.useCallback<SetQueryParameter>((nextVal, options) => {
    const value = typeof nextVal === 'function' ? nextVal(previousParameterValueRef.current) : nextVal;
    const param = mode === 'suppress' && value === defaultValue ? null : value;
    const url = new URL(window.location.href);

    if (param !== url.searchParams.get(name)) {
      if (param === null) {
        url.searchParams.delete(name);
      } else {
        url.searchParams.set(name, param);
      }
      if (options?.history === 'push') {
        window.history.pushState(window.history.state, '', url);
      } else {
        window.history.replaceState(window.history.state, '', url);
      }
    }

    previousParameterValueRef.current = value;
    setState(value);
    return value;
  }, [name, defaultValue, mode]);

  return [queryParameterValue, setQueryParameter];
};

export default useQueryParameter;
