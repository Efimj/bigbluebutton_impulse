import React, { useEffect } from 'react';
import { v4 as uuid } from 'uuid';
import { setMeetingSettings } from '/imports/ui/core/local-states/useMeetingSettings';
import MeetingClientSettings from '/imports/ui/Types/meetingClientSettings';
import { ErrorScreen } from '/imports/ui/components/error-screen/component';
import LoadingScreen from '/imports/ui/components/common/loading-screen/component';
import { connectionErrorCode } from '/imports/ui/components/error-screen/guidance';
import Auth from '/imports/ui/services/auth';
import BBBWeb from '/imports/api/bbb-web-api';
import MeetingStaticDataStore from '/imports/ui/core/singletons/meetingStaticData';
import { MeetingStaticData } from '/imports/ui/Types/meetingStaticData';
import { fetchWithJoinRetry } from '/imports/ui/components/join-handler/custom-users-settings/retry';

// Covers the retry window (75 s) while the BBB core registers a fresh join.
const connectionTimeout = 90000;

type Meeting = MeetingStaticData & {
  clientSettings: {
    clientSettingsJson: MeetingClientSettings;
  };
};
interface Response {
  meeting: Array<Meeting>;
}

declare global {
  interface Window {
    meetingClientSettings: MeetingClientSettings;
  }
}

interface SettingsLoaderProps {
  children: React.ReactNode;
}

const SettingsLoader: React.FC<SettingsLoaderProps> = (props) => {
  const { children } = props;
  const [settingsFetched, setSettingsFetched] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState<boolean>(false);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    setLoading(true);

    const controller = new AbortController();
    timeoutRef.current = setTimeout(() => {
      controller.abort();
      setError('request_timeout');
      setLoading(false);
    }, connectionTimeout);

    const clientSessionUUID = uuid();
    sessionStorage.setItem('clientSessionUUID', clientSessionUUID);

    const sessionToken = Auth.sessionToken as string | null;

    if (!sessionToken) {
      clearTimeout(timeoutRef.current);
      setLoading(false);
      setError('session_missing');
      return;
    }

    BBBWeb.index(controller.signal)
      .then(({ data }) => {
        const url = new URL(`${data.graphqlApiUrl}/meetingStaticData`);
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
            clearTimeout(timeoutRef.current);
            const {
              clientSettings,
              ...staticData
            } = data?.meeting[0];
            const settings = clientSettings.clientSettingsJson;
            window.meetingClientSettings = JSON.parse(JSON.stringify(settings));
            MeetingStaticDataStore.setMeetingData(staticData);
            setMeetingSettings(settings);
            setLoading(false);
            setSettingsFetched(true);
          }).catch((error) => {
            clearTimeout(timeoutRef.current);
            setLoading(false);
            setError(connectionErrorCode(error, 'client_settings_failed'));
          });
      }).catch((error) => {
        setLoading(false);
        clearTimeout(timeoutRef.current);
        setError(connectionErrorCode(error, 'connection_settings_failed'));
      });
  }, []);

  return (
    <>
      {settingsFetched ? children : null}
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

export default SettingsLoader;
