import React, { useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { SUPPORT_URL } from './guidance';

const Panel = styled.section`
  box-sizing: border-box;
  width: 100%;
  max-width: 42rem;
  padding: 1.25rem;
  margin: 0 auto;
  line-height: 1.5;
  overflow-wrap: anywhere;
  h1 { font-size: 1.65rem; line-height: 1.25; margin: 0 0 1rem; color: inherit; }
  p { margin: 0 0 1rem; }
  a { color: inherit; text-decoration: underline; font-weight: 600; }
  a:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
  small { display: block; opacity: .8; font-size: .8rem; }
`;

const ErrorGuidance = ({ guidance, hideTitle }) => {
  const [occurredAt] = useState(() => new Date().toISOString());
  const {
    title, description, action, support, code, lang,
  } = guidance;
  return (
    <Panel data-test="errorGuidance" aria-label={title}>
      {!hideTitle && <h1 data-test="errorScreenMessage">{title}</h1>}
      <p>{description}</p>
      <p>{action}</p>
      {support && (
        <p>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" data-test="errorSupportLink">
            {lang === 'ru' ? 'Техническая поддержка Импульс' : 'Impulse technical support'}
          </a>
        </p>
      )}
      <small data-test="errorReference">
        {lang === 'ru' ? 'Код' : 'Code'}
        :
        {code}
        {' '}
        ·
        {window.location.hostname}
        {' '}
        ·
        {occurredAt}
      </small>
      {support && <small>{lang === 'ru' ? 'При обращении приложите снимок этого сообщения и укажите школу и время занятия.' : 'Include a screenshot of this message, your school and the lesson time when contacting support.'}</small>}
    </Panel>
  );
};

ErrorGuidance.propTypes = {
  guidance: PropTypes.shape({
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    action: PropTypes.string.isRequired,
    support: PropTypes.bool.isRequired,
    code: PropTypes.string.isRequired,
    lang: PropTypes.string.isRequired,
  }).isRequired,
  hideTitle: PropTypes.bool,
};
ErrorGuidance.defaultProps = { hideTitle: false };

export default ErrorGuidance;
