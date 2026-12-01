import countdownButtonHandler from '../../../handlers/countdownButtons.js';

export default [
  {
    name: 'cuenta regresiva pausa',
    execute: countdownButtonHandler,
  },
  {
    name: 'cuenta regresiva_cancelar',
    execute: countdownButtonHandler,
  },
];
