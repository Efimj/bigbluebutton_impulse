import React, { useCallback, useEffect } from 'react';
import Styled from './styles';
import FullscreenService from '/imports/ui/components/common/fullscreen-button/service';

const BaseModal = (props) => {
  const {
    setIsOpen,
    modalName,
    children,
    isOpen,
    onRequestClose,
    className,
    overlayClassName,
    dataTest,
    priority,
  } = props;

  const closeEventHandler = useCallback(() => {
    setIsOpen(false);
  }, []);
  useEffect(() => {
    // Only add event listener if name is specified
    if (!modalName) return () => null;

    const closeEventName = `CLOSE_MODAL_${modalName.toUpperCase()}`;

    // Listen to close event on mount
    document.addEventListener(closeEventName, closeEventHandler);

    // Remove listener on unmount
    return () => {
      document.removeEventListener(closeEventName, closeEventHandler);
    };
  }, []);
  const priorityValue = priority || 'low';
  const fullscreenElement = FullscreenService.getFullscreenElement();
  const modalParent = fullscreenElement || document.querySelector('#modals-container');

  return (
    <Styled.BaseModal
      portalClassName={`modal-${priorityValue}`}
      // Capture the parent for this render: ReactModal calls both the previous
      // and current selector to detect when its pre-mounted portal must move.
      parentSelector={() => modalParent}
      ariaHideApp={!fullscreenElement}
      isOpen={isOpen}
      onRequestClose={onRequestClose}
      className={className}
      overlayClassName={overlayClassName}
      shouldReturnFocusAfterClose={false}
      data={{
        test: dataTest,
      }}
      {...props}
    >
      {children}
    </Styled.BaseModal>
  );
};

export default { BaseModal };
