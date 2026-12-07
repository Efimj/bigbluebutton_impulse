import React, { useEffect, useRef, useState } from 'react';
import { setUserSettings } from '/imports/ui/core/local-states/useUserSettings';
import { setUseCurrentLocale } from '/imports/ui/core/local-states/useCurrentLocale';
import BBBWeb from '/imports/api/bbb-web-api';
import { connectionErrorCode } from '/imports/ui/components/error-screen/guidance';
import Auth from '/imports/ui/services/auth';
import { ErrorScreen } from '/imports/ui/components/error-screen/component';
import LoadingScreen from '/imports/ui/components/common/loading-screen/component';
import { fetchWithJoinRetry } from './retry';

// Covers the userMetadata retry window (75 s) while the BBB core registers a fresh join.
const CONNECTION_TIMEOUT = 90000;

interface CustomUsersSettingsProps {
  children: React.ReactNode;
}

interface Response {
  user_metadata: Array<{
    parameter: string;
    value: string;
  }>;
}

const CustomUsersSettings: React.FC<CustomUsersSettingsProps> = ({
  children,
}) => {
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const [fetched, setFetched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);

    const controller = new AbortController();
    timeoutRef.current = setTimeout(() => {
      controller.abort();
      setError('request_timeout');
      setLoading(false);
    }, CONNECTION_TIMEOUT);

    const sessionToken = Auth.sessionToken as string | null;

    if (!sessionToken) {
      clearTimeout(timeoutRef.current);
      setLoading(false);
      setError('session_missing');
      return undefined;
    }

    BBBWeb.index(controller.signal)
      .then(({ data }) => {
        const url = new URL(`${data.graphqlApiUrl}/userMetadata`);
        fetchWithJoinRetry(() => fetch(url, {
          method: 'get',
          credentials: 'include',
          headers: {
            'x-session-token': sessionToken ?? '',
          },
          signal: controller.signal,
        }), { signal: controller.signal })
          .then((resp) => {
            if (!resp.ok) throw new Error('Settings request failed', { cause: String(resp.status) });
            return resp.json();
          })
          .then((data: Response) => {
            const filteredData = data.user_metadata.map((uc) => {
              const { parameter, value } = uc;
              let parsedValue: string | boolean | string[] = '';
              try {
                parsedValue = JSON.parse(uc.value);
              } catch {
                parsedValue = value;
              }
              return { [parameter]: parsedValue };
            });
            const mergedSettings = filteredData.reduce((acc, item) => Object.assign(acc, item), {});
            setUserSettings(mergedSettings);
            if (typeof mergedSettings.bbb_override_default_locale === 'string') {
              setUseCurrentLocale(mergedSettings.bbb_override_default_locale);
            }
            setFetched(true);
            if (timeoutRef.current) {
              clearTimeout(timeoutRef.current);
            }
          }).catch((error) => {
            clearTimeout(timeoutRef.current);
            setError(connectionErrorCode(error, 'user_settings_failed'));
          })
          .finally(() => {
            setLoading(false);
          });
      }).catch((error) => {
        setLoading(false);
        clearTimeout(timeoutRef.current);
        setError(connectionErrorCode(error, 'connection_settings_failed'));
      });

    return () => {
      clearTimeout(timeoutRef.current);
      controller.abort();
    };
  }, []);

  return (
    <>
      {fetched ? children : null}
      {error ? (
        <ErrorScreen
          endedReason={error}
        />
      ) : null}
      {loading ? (
        <LoadingScreen />
      ) : null}
    </>
  );
};

export default CustomUsersSettings;
