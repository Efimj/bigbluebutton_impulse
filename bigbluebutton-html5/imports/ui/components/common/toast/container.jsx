import React from 'react';
import { createPortal } from 'react-dom';
import Styled from './styles';
import { getSettingsSingletonInstance } from '/imports/ui/services/settings';
import FullscreenService from '/imports/ui/components/common/fullscreen-button/service';

const FULLSCREEN_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'];

class ToastContainer extends React.Component {
  constructor(props) {
    super(props);
    this.portalRoot = document.createElement('div');
    this.portalRoot.setAttribute('data-test', 'notificationsPortal');
    this.updatePortalParent = this.updatePortalParent.bind(this);
  }

  componentDidMount() {
    this.updatePortalParent();
    FULLSCREEN_EVENTS.forEach((name) => document.addEventListener(name, this.updatePortalParent));
  }

  // we never want this component to update since will break Toastify
  shouldComponentUpdate() {
    return false;
  }

  componentWillUnmount() {
    FULLSCREEN_EVENTS.forEach((name) => {
      document.removeEventListener(name, this.updatePortalParent);
    });
    this.portalRoot.remove();
  }

  updatePortalParent() {
    const parent = FullscreenService.getFullscreenElement() || document.body;
    // Move the same host instead of remounting Toastify and losing active toasts.
    if (this.portalRoot.parentNode !== parent) parent.appendChild(this.portalRoot);
  }

  render() {
    const Settings = getSettingsSingletonInstance();
    const { animations } = Settings.application;

    return createPortal(
      <>
        <Styled.ToastifyGlobalStyle />
        <Styled.ToastifyContainer
          closeButton={(<Styled.CloseIcon data-test="closeToastBtn" iconName="close" animations={animations} />)}
          autoClose={5000}
          toastClassName="toastClass"
          bodyClassName="toastBodyClass"
          progressClassName="toastProgressClass"
          newestOnTop={false}
          hideProgressBar={false}
          closeOnClick
          pauseOnHover
          icon={false}
          theme="colored"
        />
      </>,
      this.portalRoot,
    );
  }
}

export default ToastContainer;
