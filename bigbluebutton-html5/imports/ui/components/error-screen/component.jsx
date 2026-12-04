import React, { PureComponent } from 'react';
import PropTypes from 'prop-types';
import { injectIntl } from 'react-intl';
import Session from '/imports/ui/services/storage/in-memory';
import Styled from './styles';
import intlHolder from '../../core/singletons/intlHolder';
import ErrorGuidance from './guidance-component';
import { connectionErrorCode, getErrorGuidance } from './guidance';

const propTypes = {
  error: PropTypes.shape({ message: PropTypes.string }),
  callback: PropTypes.func,
  endedReason: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  children: PropTypes.node,
};

const defaultProps = {
  callback: () => {},
  endedReason: null,
  error: {},
  children: null,
};

class ErrorScreen extends PureComponent {
  componentDidMount() {
    const { callback, endedReason } = this.props;
    // stop audio
    callback(endedReason, () => {});
  }

  render() {
    const {
      children,
      error,
      endedReason,
    } = this.props;
    const reason = connectionErrorCode(error,
      endedReason || Session.getItem('errorMessageDescription') || 'unknown');
    const guidance = getErrorGuidance(
      reason, intlHolder.getIntl()?.locale, navigator.onLine === false,
    );

    return (
      <Styled.Background>
        <ErrorGuidance guidance={guidance} />
        <div>
          {children}
        </div>
      </Styled.Background>
    );
  }
}

export default injectIntl(ErrorScreen);

export { ErrorScreen };

ErrorScreen.propTypes = propTypes;
ErrorScreen.defaultProps = defaultProps;
